import { requestJson } from './http';
import { positiveId } from '../models/integration-contracts';

const contracts = {
    vacinas: { path: 'vacinas', id: 'idVacina' },
    medicamentos: { path: 'medicacoes', id: 'idMedicacao' },
    alergias: { path: 'alergias', id: 'idAlergia' },
};

function itemFromResponse(kind, item) {
    if (!item || typeof item.nome !== 'string' || !item.nome.trim()) throw new Error('Resposta inválida do catálogo de saúde.');
    return { id: positiveId(item[contracts[kind].id], kind), name: item.nome, tipo: item.tipo };
}

export function createPetHealthSource(baseUrl, token, request) {
    const headers = { Authorization: `Bearer ${token}` };
    return {
        async load() {
            const entries = await Promise.all(Object.entries(contracts).map(async ([kind, contract]) => {
                const data = await requestJson(baseUrl, `/tutores/${contract.path}`, { headers }, undefined, request);
                if (!Array.isArray(data)) throw new Error('Resposta inválida do catálogo de saúde.');
                return [kind, data.map(item => itemFromResponse(kind, item))];
            }));
            return Object.fromEntries(entries);
        },
        async createItem(kind, name, tipo) {
            const contract = contracts[kind];
            if (!contract) throw new Error('Tipo de catálogo inválido.');
            const body = { nome: name, ...(kind === 'alergias' ? {} : { tipo }) };
            return itemFromResponse(kind, await requestJson(baseUrl, `/tutores/${contract.path}`, { method: 'POST', headers, body }, undefined, request));
        },
    };
}
