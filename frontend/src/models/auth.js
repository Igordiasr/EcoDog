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
    let generation = 0, refreshInFlight = null, cookieQueue = Promise.resolve();
    const clear = () => { token = null; storage?.removeItem(storageKey); };
    const withCookieLock = action => {
        const task = cookieQueue.then(() => globalThis.navigator?.locks
            ? globalThis.navigator.locks.request(`ecodog.auth:${baseUrl}`, action)
            : action());
        cookieQueue = task.catch(() => {});
        return task;
    };
    const saveSession = response => {
        const session = sessionFromToken(response?.token);
        if (!session) throw new Error('Não foi possível atualizar sua sessão. Tente novamente.');
        token = response.token;
        storage?.setItem(storageKey, token);
        return session;
    };
    const refresh = () => {
        if (refreshInFlight) return refreshInFlight;
        const version = generation;
        refreshInFlight = withCookieLock(async () => {
            if (version !== generation) throw new Error('Sessão alterada.');
            try {
                const previous = sessionFromToken(token || storage?.getItem(storageKey), 0);
                const response = await requestJson(baseUrl, '/auth/atualizar', { method: 'POST', withCredentials: true }, undefined, request);
                if (version !== generation) throw new Error('Sessão alterada.');
                const next = sessionFromToken(response?.token);
                if (previous && next && (previous.id !== next.id || previous.profile !== next.profile)) throw new HttpError(401, 'Sessão alterada.');
                return saveSession(response);
            } catch (error) {
                if (version === generation && error instanceof HttpError && [401, 403].includes(error.status)) clear();
                throw error;
            }
        }).finally(() => { refreshInFlight = null; });
        return refreshInFlight;
    };
    const send = async (path, body) => {
        try { return await requestJson(baseUrl, path, { method: 'POST', body, withCredentials: path === '/auth/login' }, undefined, request); }
        catch (error) {
            if (!(error instanceof HttpError)) throw error;
            const messages = { 400: 'Confira os dados informados.', 401: 'E-mail ou senha inválidos.', 403: 'Não foi possível autenticar com estas credenciais.', 409: 'E-mail ou CPF já cadastrado.' };
            throw new HttpError(error.status, messages[error.status] || error.message, error.fields);
        }
    };
    return {
        ...unavailableApi,
        async session() {
            token = token || storage?.getItem(storageKey);
            const session = token ? sessionFromToken(token) : null;
            if (session) return session;
            try { return await refresh(); }
            catch (error) {
                if (error instanceof HttpError && [401, 403].includes(error.status)) return null;
                throw error;
            }
        },
        refresh,
        async login(email, senha) {
            generation++;
            return withCookieLock(async () => saveSession(await send('/auth/login', { email, senha })));
        },
        async register(data) {
            const user = await send('/auth/cadastrar', data);
            if (!isUuid(user?.id) || typeof user.nome !== 'string' || typeof user.email !== 'string') throw new Error('Resposta de cadastro inesperada.');
            return user;
        },
        async requestPasswordReset(email) {
            await requestJson(baseUrl, '/auth/esqueci-senha', { method: 'POST', body: { email } }, undefined, request);
        },
        async resetPassword(token, novaSenha) {
            try {
                await requestJson(baseUrl, '/auth/redefinir-senha', { method: 'POST', body: { token, novaSenha } }, undefined, request);
            } catch (error) {
                if (error instanceof HttpError && error.status === 400) throw new HttpError(400, 'Não foi possível redefinir a senha. O link pode ser inválido, ter expirado ou já ter sido usado.');
                throw error;
            }
        },
        async logout() {
            generation++;
            await withCookieLock(async () => {
                await requestJson(baseUrl, '/auth/sair', { method: 'POST', withCredentials: true }, undefined, request);
                clear();
            });
        },
    };
}

export const authApi = createAuthApi(import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080');
