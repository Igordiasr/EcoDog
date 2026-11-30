import { HttpError, requestJson } from '../api/http';
import { sessionFromToken } from './auth';
import { isUuid, uuid } from './integration-contracts';
import { uploadPetPhoto } from '../api/pet-photo-api';
import { validatePetPhoto } from './pet-validation';

export function petRegistrationBody(draft, catalog = {}) {
    if (!['Sim', 'Não', true, false].includes(draft.convenio)) throw new Error('Informe se o pet possui convênio.');
    const idFor = (kind, name) => {
        const saved = { vacinas: ['vacinasDoPet', 'idVacina'], medicamentos: ['medicacoesDoPet', 'idMedicacao'], alergias: ['alergiasDoPet', 'idAlergia'] }[kind];
        const existing = draft.originalPet?.[saved[0]]?.find(item => item.nome === name);
        if (existing) return existing[saved[1]];
        const matches = (catalog[kind] || []).filter(item => item.name === name);
        if (matches.length !== 1 || !Number.isSafeInteger(matches[0].id) || matches[0].id < 1) throw new Error(`Não foi possível identificar ${name} no catálogo. Atualize a página e tente novamente.`);
        return matches[0].id;
    };
    return {
        nome: draft.nome, raca: draft.raca, sexo: draft.sexo,
        castrado: draft.castrado === 'Sim', dataNascimento: draft.nascimento,
        observacao: draft.obs.trim(), relacaoComOutros: draft['relacionamento-com-outros-pets'].trim(),
        veterinario: draft.veterinario, telefoneVeterinario: (draft.contato || '').replace(/\D/g, ''), convenio: draft.convenio === 'Sim' || draft.convenio === true,
        medicacoesDoPet: (draft.medicamentos || []).map(item => ({ idMedicacao: idFor('medicamentos', item.remedio), frequencia: item.frequencia, dosagem: item.dosagem, emUso: item.emUso !== 'Não' })),
        vacinasDoPet: (draft.vacinas || []).map(item => ({ idVacina: idFor('vacinas', item.vacina), dataAplicacao: item.data, dataValidade: item.validade })),
        alergiasDoPet: (draft.allergies || []).map(name => ({ idAlergia: idFor('alergias', name) })),
    };
}

export async function registerTutorPet(baseUrl, session, draft, catalog, request, petId, originalPet) {
    const authenticated = sessionFromToken(session?.token);
    if (!authenticated || authenticated.profile !== 'tutor' || authenticated.id !== String(session?.id).toLowerCase()) throw new Error('Sua sessão expirou. Entre novamente para cadastrar seu pet.');
    uuid(authenticated.id, 'tutor');
    if (petId !== undefined && !isUuid(petId)) throw new Error('Identificador do pet inválido.');
    if (petId !== undefined) {
        if (originalPet?.idPet?.toLowerCase() !== petId.toLowerCase() || originalPet?.idTutor?.toLowerCase() !== authenticated.id || !['vacinasDoPet', 'medicacoesDoPet', 'alergiasDoPet'].every(key => Array.isArray(originalPet[key]))) throw new Error('Consulte os dados completos do pet antes de salvar.');
        const current = { vacinasDoPet: (draft.vacinas || []).map(item => item.vacina), medicacoesDoPet: (draft.medicamentos || []).map(item => item.remedio), alergiasDoPet: draft.allergies || [] };
        if (Object.keys(current).some(key => originalPet[key].some(item => !current[key].includes(item.nome)))) throw new Error('Não é possível remover registros de saúde já cadastrados.');
    }
    const body = petRegistrationBody({ ...draft, originalPet }, catalog);
    if (draft.photo) {
        const error = validatePetPhoto(draft.photo);
        if (error) throw new Error(error);
    }
    try {
        const result = await requestJson(baseUrl, `/tutores/${encodeURIComponent(authenticated.id)}/pets${petId === undefined ? '' : `/${petId}`}`, { method: petId === undefined ? 'POST' : 'PUT', headers: { Authorization: `Bearer ${authenticated.token}` }, body }, undefined, request);
        if (!isUuid(result?.idPet)) throw new Error('Resposta do cadastro inesperada. Confira Meus Pets antes de tentar novamente.');
        if (petId !== undefined && result.idPet.toLowerCase() !== petId.toLowerCase()) throw new Error('Não foi possível confirmar a atualização do pet.');
        let message = petId === undefined ? 'Pet cadastrado com sucesso.' : 'Pet atualizado com sucesso.';
        if (draft.photo) {
            try {
                await uploadPetPhoto(baseUrl, session, result.idPet, draft.photo, request);
                message += ' Foto enviada, mas o sistema ainda não a vincula ao cadastro para exibição.';
            } catch {
                message += ' Não foi possível enviar a foto. Tente novamente na edição do pet.';
            }
        }
        return { ...result, message };
    } catch (error) {
        if (!(error instanceof HttpError)) throw error;
        const messages = { 400: 'Confira os dados do pet informados.', 401: 'Sua sessão expirou. Entre novamente.', 403: 'Você não tem permissão para cadastrar este pet.', 404: 'Tutor não encontrado.', 409: 'Já existe um pet cadastrado com esse nome.' };
        throw new HttpError(error.status, messages[error.status] || error.message, error.fields);
    }
}
