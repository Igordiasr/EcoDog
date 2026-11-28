import { describe, expect, it, vi } from 'vitest';
import { createAuthApi } from '../src/models/auth';

const id = '550e8400-e29b-41d4-a716-446655440000';
const token = exp => `header.${btoa(JSON.stringify({ sub: id, roles: 'MONITOR', exp }))}.signature`;
const json = value => new Response(JSON.stringify(value), { status: 200, headers: { 'Content-Type': 'application/json' } });
const memory = () => {
    const values = new Map();
    return { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
};

describe('sessão com refresh do Swagger', () => {
    it('envia credenciais no login, renova uma vez e revoga no logout', async () => {
        const now = Math.floor(Date.now() / 1000);
        const request = vi.fn().mockResolvedValueOnce(json({ token: token(now + 600) }))
            .mockResolvedValueOnce(json({ token: token(now + 1200) }))
            .mockResolvedValueOnce(new Response(null, { status: 204 }));
        const storage = memory(), api = createAuthApi('http://localhost:8080', { storage, request });
        await api.login('monitor@example.com', 'Senha123');
        const [a, b] = await Promise.all([api.refresh(), api.refresh()]);
        expect(a).toEqual(b);
        expect(request).toHaveBeenCalledTimes(2);
        expect(request.mock.calls[1][0]).toBe('http://localhost:8080/auth/atualizar');
        expect(request.mock.calls.slice(0, 2).every(([, options]) => options.credentials === 'include')).toBe(true);
        await api.logout();
        expect(request.mock.calls[2][0]).toBe('http://localhost:8080/auth/sair');
        expect(request.mock.calls[2][1].credentials).toBe('include');
        expect(await api.session()).toBeNull();
    });

    it('renova um token expirado ao restaurar a sessão', async () => {
        const now = Math.floor(Date.now() / 1000), storage = memory();
        storage.setItem('ecodog.auth.token', token(now - 1));
        const request = vi.fn().mockResolvedValue(json({ token: token(now + 600) }));
        const api = createAuthApi('http://localhost:8080', { storage, request });
        expect((await api.session()).profile).toBe('monitor');
        expect(request.mock.calls[0][0]).toBe('http://localhost:8080/auth/atualizar');
    });

    it('usa a rota de cadastro documentada pelo Swagger', async () => {
        const request = vi.fn().mockResolvedValue(json({ id, nome: 'Ana', email: 'ana@example.com' }));
        const api = createAuthApi('http://localhost:8080', { storage: memory(), request });
        await api.register({ nome: 'Ana' });
        expect(request.mock.calls[0][0]).toBe('http://localhost:8080/auth/cadastrar');
    });

    it('não restaura a sessão quando logout ocorre durante a renovação', async () => {
        const now = Math.floor(Date.now() / 1000), storage = memory();
        let finish;
        const request = vi.fn().mockResolvedValueOnce(json({ token: token(now + 600) }))
            .mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
            .mockResolvedValueOnce(new Response(null, { status: 204 }));
        const api = createAuthApi('http://localhost:8080', { storage, request });
        await api.login('monitor@example.com', 'Senha123');
        const pending = api.refresh();
        await api.logout();
        finish(json({ token: token(now + 1200) }));
        expect(await pending).toBeNull();
        expect(await api.session()).toBeNull();
    });
});
