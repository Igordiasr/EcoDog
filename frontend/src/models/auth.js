import { HttpError, requestJson } from '../api/http';
import { unavailableApi } from './api';
import { isUuid } from './integration-contracts';

const storageKey = 'ecodog.auth.token';

// Claims determine presentation only. Authorization belongs to the backend.
export function sessionFromToken(token, now = Date.now()) {
    try {
        const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        const claims = JSON.parse(atob(payload));
        const profile = { TUTOR: 'tutor', MONITOR: 'monitor', ADMINISTRADOR: 'admin' }[claims.roles];
        if (!profile || !isUuid(claims.sub) || !Number.isFinite(claims.exp) || claims.exp * 1000 <= now) return null;
        return { token, id: claims.sub.toLowerCase(), profile, expiresAt: claims.exp * 1000 };
    } catch { return null; }
}

export function createAuthApi(baseUrl, { storage = globalThis.sessionStorage, request } = {}) {
    let token = null;
    let refreshing = null;
    let generation = 0;
    const clear = () => { token = null; storage?.removeItem(storageKey); };
    const send = async (path, body) => {
        try { return await requestJson(baseUrl, path, { method: 'POST', body, credentials: 'include' }, undefined, request); }
        catch (error) {
            if (!(error instanceof HttpError)) throw error;
            const messages = { 400: 'Confira os dados informados.', 401: 'E-mail ou senha inválidos.', 403: 'Não foi possível autenticar com estas credenciais.', 409: 'E-mail ou CPF já cadastrado.' };
            throw new HttpError(error.status, messages[error.status] || error.message, error.fields);
        }
    };
    const refresh = () => {
        if (refreshing) return refreshing;
        const version = generation;
        const previous = token ? sessionFromToken(token, 0) : null;
        refreshing = send('/auth/atualizar').then(response => {
            if (version !== generation) return null;
            const session = sessionFromToken(response?.token);
            if (!session || previous && (session.id !== previous.id || session.profile !== previous.profile)) throw new Error('Resposta de autenticação inválida ou expirada.');
            token = response.token;
            storage?.setItem(storageKey, token);
            return session;
        }).finally(() => { refreshing = null; });
        return refreshing;
    };
    return {
        ...unavailableApi,
        async session() {
            token = token || storage?.getItem(storageKey);
            const session = token ? sessionFromToken(token) : null;
            if (session) return session;
            if (!token || !sessionFromToken(token, 0)) { clear(); return null; }
            const version = generation;
            try { return await refresh(); } catch { if (version === generation) clear(); return null; }
        },
        refresh,
        async login(email, senha) {
            const version = ++generation;
            const response = await send('/auth/login', { email, senha });
            if (version !== generation) throw new Error('A tentativa de login foi cancelada.');
            const session = sessionFromToken(response?.token);
            if (!session) throw new Error('Resposta de autenticação inválida ou expirada.');
            token = response.token;
            storage?.setItem(storageKey, token);
            return session;
        },
        async register(data) {
            const user = await send('/auth/cadastrar', data);
            if (!isUuid(user?.id) || typeof user.nome !== 'string' || typeof user.email !== 'string') throw new Error('Resposta de cadastro inesperada.');
            return user;
        },
        async logout() {
            generation++;
            clear();
            try { await send('/auth/sair'); } catch { /* A sessão local deve ser encerrada mesmo sem rede. */ }
        },
    };
}

export const authApi = createAuthApi(import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080');
