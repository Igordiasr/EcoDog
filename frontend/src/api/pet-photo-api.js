import { validateApiBaseUrl } from './http';
import { sessionFromToken } from '../models/auth';
import { uuid } from '../models/integration-contracts';
import { validatePetPhoto } from '../models/pet-validation';

export async function uploadPetPhoto(baseUrl, session, petId, file, request = fetch) {
    const auth = sessionFromToken(session?.token);
    if (!auth || auth.profile !== 'tutor' || auth.id !== String(session?.id).toLowerCase()) throw new Error('Sua sessão expirou. Entre novamente.');
    uuid(petId, 'pet');
    const error = validatePetPhoto(file);
    if (error) throw new Error(error);
    const form = new FormData();
    form.append('arquivo', file);
    let response;
    try {
        response = await request(`${validateApiBaseUrl(baseUrl)}/pets/${encodeURIComponent(petId)}/foto`, {
            method: 'POST', headers: { Authorization: `Bearer ${auth.token}` }, body: form,
        });
    } catch {
        throw new Error('Não foi possível enviar a foto. Tente novamente.');
    }
    if (!response.ok) throw new Error('Não foi possível enviar a foto. Tente novamente.');
    const path = (await response.text()).trim();
    if (!new RegExp(`^/uploads/pets/${petId}/foto\\.(jpg|png|webp)$`, 'i').test(path)) throw new Error('Não foi possível confirmar o envio da foto.');
    return path;
}

export function resolvePetPhotoUrl(value, baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080') {
    if (typeof value !== 'string' || !value.trim()) return '';
    const src = value.trim();
    if (src.startsWith('/') && !src.startsWith('//')) return new URL(src, validateApiBaseUrl(baseUrl)).href;
    try {
        const url = new URL(src);
        return ['http:', 'https:', 'blob:'].includes(url.protocol) ? src : '';
    } catch { return ''; }
}
