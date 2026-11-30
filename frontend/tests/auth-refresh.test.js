import { describe, expect, it, vi } from 'vitest';
import { createAuthApi } from '../src/models/auth';

const id = '550e8400-e29b-41d4-a716-446655440000';
const jwt = (seconds = 600) => `header.${btoa(JSON.stringify({ sub: id, roles: 'TUTOR', exp: Math.floor(Date.now() / 1000) + seconds }))}.signature`;
const response = (body, status = 200) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const storage = () => {
    const data = new Map();
    return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) };
};

describe('renovação da sessão', () => {
    it('usa cookies no login, renovação e saída e atualiza o token de acesso', async () => {
        const store = storage(), oldToken = jwt(), newToken = jwt(1200);
        const request = vi.fn().mockResolvedValueOnce(response({ token: oldToken })).mockResolvedValueOnce(response({ token: newToken })).mockResolvedValueOnce(response(null, 204));
        const api = createAuthApi('http://localhost:8080', { storage: store, request });
        expect((await api.login('ana@example.com', 'Senha123')).token).toBe(oldToken);
        expect((await api.refresh()).token).toBe(newToken);
        expect((await api.session()).token).toBe(newToken);
        await api.logout();
        expect(store.getItem('ecodog.auth.token')).toBeNull();
        expect(request.mock.calls.map(([url, options]) => [new URL(url).pathname, options.credentials])).toEqual([
            ['/auth/login', 'include'], ['/auth/atualizar', 'include'], ['/auth/sair', 'include'],
        ]);
    });

    it('restaura a sessão pelo cookie quando não há token de acesso válido', async () => {
        const store = storage(), token = jwt();
        store.setItem('ecodog.auth.token', jwt(-10));
        const request = vi.fn().mockResolvedValue(response({ token }));
        const api = createAuthApi('http://localhost:8080', { storage: store, request });
        expect((await api.session()).token).toBe(token);
        expect(request.mock.calls[0][1].credentials).toBe('include');
    });

    it('compartilha uma única renovação simultânea', async () => {
        let resolve;
        const request = vi.fn(() => new Promise(done => { resolve = done; }));
        const api = createAuthApi('http://localhost:8080', { storage: storage(), request });
        const first = api.refresh(), second = api.refresh();
        await vi.waitFor(() => expect(resolve).toBeTypeOf('function'));
        resolve(response({ token: jwt() }));
        expect((await first).token).toBe((await second).token);
        expect(request).toHaveBeenCalledTimes(1);
    });

    it('mantém o acesso após falha temporária, mas limpa a sessão se o cookie for recusado', async () => {
        const store = storage(), token = jwt();
        const request = vi.fn().mockResolvedValueOnce(response({ token })).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(response({}, 401));
        const api = createAuthApi('http://localhost:8080', { storage: store, request });
        await api.login('ana@example.com', 'Senha123');
        await expect(api.refresh()).rejects.toMatchObject({ status: 0 });
        expect(store.getItem('ecodog.auth.token')).toBe(token);
        await expect(api.refresh()).rejects.toMatchObject({ status: 401 });
        expect(store.getItem('ecodog.auth.token')).toBeNull();
    });

    it('não deixa uma renovação pendente restaurar a sessão depois da saída', async () => {
        let resolve;
        const store = storage();
        const request = vi.fn().mockImplementationOnce(() => new Promise(done => { resolve = done; })).mockResolvedValueOnce(response(null, 204));
        const api = createAuthApi('http://localhost:8080', { storage: store, request });
        const pending = api.refresh();
        await vi.waitFor(() => expect(resolve).toBeTypeOf('function'));
        const logout = api.logout();
        resolve(response({ token: jwt() }));
        await expect(pending).rejects.toThrow('Sessão alterada');
        await logout;
        expect(store.getItem('ecodog.auth.token')).toBeNull();
    });

    it('não troca silenciosamente de conta quando o cookie pertence a outro usuário', async () => {
        const store = storage(), initial = jwt();
        const another = `header.${btoa(JSON.stringify({ sub: '550e8400-e29b-41d4-a716-446655440001', roles: 'TUTOR', exp: Math.floor(Date.now() / 1000) + 600 }))}.signature`;
        const request = vi.fn().mockResolvedValueOnce(response({ token: initial })).mockResolvedValueOnce(response({ token: another }));
        const api = createAuthApi('http://localhost:8080', { storage: store, request });
        await api.login('ana@example.com', 'Senha123');
        await expect(api.refresh()).rejects.toMatchObject({ status: 401 });
        expect(store.getItem('ecodog.auth.token')).toBeNull();
    });

    it('mantém a sessão quando a saída não pode ser confirmada', async () => {
        const store = storage(), token = jwt();
        const request = vi.fn().mockResolvedValueOnce(response({ token })).mockRejectedValueOnce(new Error('offline'));
        const api = createAuthApi('http://localhost:8080', { storage: store, request });
        await api.login('ana@example.com', 'Senha123');
        await expect(api.logout()).rejects.toMatchObject({ status: 0 });
        expect((await api.session()).token).toBe(token);
    });
});
