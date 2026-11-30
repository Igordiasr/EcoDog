import { requestJson } from '../api/http';
import { sessionFromToken } from './auth';
import { isUuid, uuid } from './integration-contracts';

export async function loadTutorPets(baseUrl, session, signal, request) {
    const authenticated = sessionFromToken(session?.token);
    if (!authenticated || authenticated.profile !== 'tutor' || authenticated.id !== String(session?.id).toLowerCase()) throw new Error('Sua sessão expirou. Entre novamente para consultar seus pets.');
    uuid(authenticated.id, 'tutor');
    const data = await requestJson(baseUrl, `/tutores/${encodeURIComponent(authenticated.id)}/pets`, { headers: { Authorization: `Bearer ${authenticated.token}` } }, signal, request);
    if (data === null) return [];
    if (!Array.isArray(data) || data.some(pet => !pet || !isUuid(pet.idPet) || typeof pet.nome !== 'string')) throw new Error('Resposta da lista de pets inesperada.');
    return data;
}

// The tutor list only exposes summary fields. Leave missing fields blank rather
// than presenting guessed values as the existing health record.
export function petEditFieldsFromList(pet) {
    return {
        nome: pet.nome || '', raca: pet.raca || '', sexo: pet.sexo || '',
        castrado: pet.castrado === true ? 'Sim' : pet.castrado === false ? 'Não' : '',
        nascimento: pet.dataNascimento?.split('-').reverse().join('/') || '',
        veterinario: pet.veterinario || '', contato: pet.telefoneVeterinario || '',
        convenio: typeof pet.convenio === 'boolean' ? pet.convenio ? 'Sim' : 'Não' : '',
        obs: pet.observacao || '', 'relacionamento-com-outros-pets': pet.relacaoComOutros || '',
    };
}
