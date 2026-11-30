import { requestJson } from './http';
import { list, uuid } from '../models/integration-contracts';

export function createClientManagementApi(baseUrl, token, request) {
    const call = (path = '', options = {}, signal) => requestJson(baseUrl, `/gerenciamento-clientes${path}`, {
        ...options, headers: token ? { Authorization: `Bearer ${token}` } : {},
    }, signal, request);
    const collection = async (path, options, signal) => list(await call(path, options, signal) ?? [], 'registros');
    const contractId = id => {
        if (!Number.isSafeInteger(Number(id)) || Number(id) <= 0) throw new Error('Contrato inválido.');
        return Number(id);
    };
    return {
        clients: (pesquisa, pagina, signal) => collection('', { query: { pesquisa: pesquisa || undefined, pagina } }, signal),
        plans: signal => collection('/planos', {}, signal),
        tutors: signal => collection('/tutores', {}, signal),
        pets: (id, signal) => collection(`/tutores/${uuid(id, 'tutor')}/pets`, {}, signal),
        link: body => call('/contratos', { method: 'POST', body }),
        updateValue: (id, valor) => call(`/contratos/${contractId(id)}`, { method: 'PUT', body: { valor } }),
        updateStatus: (id, situacao) => call(`/contratos/${contractId(id)}/status`, { method: 'PATCH', body: { situacao } }),
    };
}
