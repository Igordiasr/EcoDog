import { requestJson } from '../api/http';
import { sessionFromToken } from './auth';
import { date, enumValue, isUuid, list, object, positiveId, text, uuid } from './integration-contracts';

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

export async function loadTutorPetDetails(baseUrl, session, petId, signal, request) {
    const authenticated = sessionFromToken(session?.token);
    if (!authenticated || authenticated.profile !== 'tutor' || authenticated.id !== String(session?.id).toLowerCase()) throw new Error('Sua sessão expirou. Entre novamente para consultar seu pet.');
    uuid(petId, 'pet');
    const pet = object(await requestJson(baseUrl, `/tutores/${encodeURIComponent(authenticated.id)}/pets/${encodeURIComponent(petId)}`, { headers: { Authorization: `Bearer ${authenticated.token}` } }, signal, request), 'pet');
    if (uuid(pet.idPet, 'pet').toLowerCase() !== petId.toLowerCase() || uuid(pet.idTutor, 'tutor').toLowerCase() !== authenticated.id) throw new Error('Não foi possível confirmar a identidade do pet.');
    for (const key of ['nome', 'raca', 'observacao', 'relacaoComOutros', 'veterinario', 'telefoneVeterinario']) text(pet[key], key);
    enumValue(pet.sexo, ['M', 'F'], 'sexo');
    if (typeof pet.castrado !== 'boolean' || typeof pet.convenio !== 'boolean') throw new Error('Não foi possível confirmar os dados do pet.');
    date(pet.dataNascimento, 'nascimento');
    if (pet.fotoUrl != null) text(pet.fotoUrl, 'foto');
    const validateItems = (items, idKey, kind) => {
        const ids = new Set();
        return list(items, kind).map(value => {
            const item = object(value, kind);
            const id = positiveId(item[idKey], kind);
            if (ids.has(id) || !text(item.nome, 'nome').trim()) throw new Error('Não foi possível confirmar os registros de saúde do pet.');
            ids.add(id);
            return item;
        });
    };
    const vacinasDoPet = validateItems(pet.vacinasDoPet, 'idVacina', 'vacinas');
    const medicacoesDoPet = validateItems(pet.medicacoesDoPet, 'idMedicacao', 'medicações');
    const alergiasDoPet = validateItems(pet.alergiasDoPet, 'idAlergia', 'alergias');
    for (const item of vacinasDoPet) { date(item.dataAplicacao, 'aplicação'); date(item.dataValidade, 'validade'); }
    for (const item of medicacoesDoPet) {
        text(item.dosagem, 'dosagem'); text(item.frequencia, 'frequência');
        if (typeof item.emUso !== 'boolean') throw new Error('Não foi possível confirmar as medicações do pet.');
    }
    for (const items of [vacinasDoPet, medicacoesDoPet, alergiasDoPet]) {
        if (new Set(items.map(item => item.nome)).size !== items.length) throw new Error('Não foi possível identificar todos os registros de saúde do pet.');
    }
    return { ...pet, vacinasDoPet, medicacoesDoPet, alergiasDoPet };
}

export function petEditForm(pet) {
    const fields = petEditFieldsFromList(pet);
    const records = { vacinas: [], medicamentos: [] };
    let sequence = 1;
    for (const item of pet.vacinasDoPet) {
        const id = sequence++;
        records.vacinas.push(id);
        fields[`vacinas.${id}.vacina`] = item.nome;
        fields[`vacinas.${id}.data`] = item.dataAplicacao.split('-').reverse().join('/');
        fields[`vacinas.${id}.validade`] = item.dataValidade.split('-').reverse().join('/');
    }
    for (const item of pet.medicacoesDoPet) {
        const id = sequence++;
        records.medicamentos.push(id);
        fields[`medicamentos.${id}.remedio`] = item.nome;
        fields[`medicamentos.${id}.dosagem`] = item.dosagem;
        fields[`medicamentos.${id}.frequencia`] = item.frequencia;
        fields[`medicamentos.${id}.emUso`] = item.emUso ? 'Sim' : 'Não';
    }
    return { fields, records, allergies: pet.alergiasDoPet.map(item => item.nome), sequence };
}
