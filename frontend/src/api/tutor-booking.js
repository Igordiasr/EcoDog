import { HttpError, requestJson } from './http';
import { sessionFromToken } from '../models/auth';
import { isUuid, uuid } from '../models/integration-contracts';
import { isBookingWeekendBlocked, validBookingSelection } from '../views/design/booking';
import { loadTutorPlans } from './tutor-plans-api';

export function tutorBookingIdentity(session) {
    const auth = sessionFromToken(session?.token);
    if (!auth || auth.profile !== 'tutor' || auth.id !== String(session.id)) throw new Error('Entre novamente para consultar seu agendamento.');
    uuid(auth.id, 'tutor');
    return auth;
}
export async function bookingPets(baseUrl, session, signal, request) {
    const auth = tutorBookingIdentity(session);
    const data = await requestJson(baseUrl, '/calendario/pets', { query: { idUsuario: auth.id }, headers: { Authorization: `Bearer ${auth.token}` } }, signal, request);
    if (!Array.isArray(data) || data.some(pet => !isUuid(pet.idPet) || typeof pet.nomePet !== 'string')) throw new Error('Lista de pets inválida.');
    return data.map(pet => ({ idPet: pet.idPet, nome: pet.nomePet, ...(Object.hasOwn(pet, 'statusAdaptacao') ? { statusAdaptacao: pet.statusAdaptacao } : {}), ...(typeof pet.fotoUrl === 'string' ? { fotoUrl: pet.fotoUrl } : {}) }));
}
export function availableBookingDates(rows, petCount, today = new Date(), service) {
    const currentDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(today);
    const part = type => currentDate.find(part => part.type === type).value;
    const minimumDate = `${part('year')}-${part('month')}-${part('day')}`;
    return new Set(rows.filter(row => row.data >= minimumDate && row.vagasDisponiveis > 0 && row.vagasDisponiveis >= Math.max(1, petCount) && !isBookingWeekendBlocked(row.data, service)).map(row => row.data));
}
export function matchingBookingService(services, category, frequency) {
    const matches = bookingServiceOptions(services, category, frequency);
    return matches.length === 1 ? matches[0] : null;
}
export async function bookingExistingAppointments(baseUrl, session, signal, request) {
    return loadTutorPlans(baseUrl, session, signal, request);
}
export function selectedPetAppointments(appointments, pets, selectedIds) {
    const selected = new Set(selectedIds.map(id => String(id).toLowerCase()));
    const names = new Map(pets.filter(pet => selected.has(pet.idPet.toLowerCase())).map(pet => [pet.idPet.toLowerCase(), pet.nome.trim() || 'Pet selecionado']));
    const dates = new Map();
    for (const appointment of appointments) {
        const name = names.get(appointment.idPet.toLowerCase());
        if (!name) continue;
        for (const date of appointment.diasAgendados) {
            const bookedPets = dates.get(date) || new Set();
            bookedPets.add(name);
            dates.set(date, bookedPets);
        }
    }
    return dates;
}
export function bookingServiceOptions(services, category, frequency) {
    return services.filter(item => item.categoria === category && (category === 'CRECHE' ? item.modalidade === 'PLANO' && Number(item.frequencia) === frequency : ['DIARIA', 'AVULSA'].includes(item.modalidade)));
}
const weekdays = ['DOMINGO', 'SEGUNDA', 'TERCA', 'QUARTA', 'QUINTA', 'SEXTA', 'SABADO'];
function bookingBody(service, idsPet, dates, selectedWeekdays) {
    if (service.modalidade !== 'PLANO') {
        const category = { HOTEL: 'Hotel', DAYUSE: 'DayUse', CRECHE: 'Creche' }[service.categoria];
        if (category && !validBookingSelection(null, dates, category)) throw new Error('Confira as datas selecionadas para o serviço.');
        return { idServico: service.id, idsPet, datasUtilizacao: dates };
    }
    if (!selectedWeekdays.length || selectedWeekdays.some(day => !Number.isInteger(day) || day < 1 || day > 5) || new Set(selectedWeekdays).size !== selectedWeekdays.length || Number(service.frequencia) !== selectedWeekdays.length) throw new Error('Selecione os dias da semana correspondentes ao plano.');
    return { idServico: service.id, idsPet, dataInicioPlano: dates[0], diasSemana: [...selectedWeekdays].sort((a, b) => a - b).map(day => weekdays[day]) };
}
export async function bookingBudget(baseUrl, session, service, idsPet, dates, signal, request, selectedWeekdays = []) {
    const auth = tutorBookingIdentity(session);
    idsPet.forEach(id => uuid(id, 'pet'));
    const body = bookingBody(service, idsPet, dates, selectedWeekdays);
    const result = await requestJson(baseUrl, '/calendario/orcamentos', { method: 'POST', query: { idUsuario: auth.id }, headers: { Authorization: `Bearer ${auth.token}` }, body }, signal, request);
    if (!result || !Number.isFinite(result.valorTotal) || result.valorTotal < 0 || !Array.isArray(result.datasUtilizacao) || result.datasUtilizacao.some(date => !/^\d{4}-\d{2}-\d{2}$/.test(date))) throw new Error('Orçamento inválido retornado pelo sistema.');
    return result;
}
export async function saveTutorBooking(baseUrl, session, service, idsPet, dates, request, selectedWeekdays = []) {
    const auth = tutorBookingIdentity(session);
    if (!Number.isSafeInteger(service?.id) || service.id <= 0 || !idsPet.length || idsPet.some(id => !isUuid(id)) || !dates.length || dates.some(date => !/^\d{4}-\d{2}-\d{2}$/.test(date)) || new Set(idsPet).size !== idsPet.length || new Set(dates).size !== dates.length) throw new Error('Selecione o serviço, os pets e as datas antes de agendar.');
    const body = bookingBody(service, idsPet, dates, selectedWeekdays);
    try {
        const result = await requestJson(baseUrl, '/calendario/agendamentos', { method: 'POST', query: { idUsuario: auth.id }, headers: { Authorization: `Bearer ${auth.token}` }, body, mapError: bookingConflictMessage }, undefined, request);
        if (!result || !Number.isFinite(result.valorTotal) || result.valorTotal < 0 || typeof result.aguardandoAprovacao !== 'boolean') throw new Error('Resposta inesperada. Confira seus agendamentos antes de tentar novamente.');
        return { ...result, message: result.aguardandoAprovacao ? 'Agendamento enviado e aguardando aprovação.' : 'Agendamento realizado com sucesso.' };
    } catch (error) {
        if (!(error instanceof HttpError)) throw error;
        const messages = { 400: 'Confira os pets e as datas selecionadas.', 401: 'Sua sessão expirou. Entre novamente.', 403: 'Um dos pets selecionados não pertence ao tutor.', 404: 'O serviço selecionado não está mais disponível.', 409: 'Não foi possível agendar: as vagas, os agendamentos ou o plano mudaram. Consulte novamente.' };
        const message = error.status === 409 && error.message !== 'A operação encontrou um conflito no sistema.' ? error.message : messages[error.status] || error.message;
        const occupied = error.status === 409 && /^([\p{L}\p{N} .'-]{1,80}) já possui agendamento em (\d{2})\/(\d{2})\/(\d{4}), inclusive em outro serviço\.$/u.exec(message);
        const fields = occupied ? { ...error.fields, conflictPetName: occupied[1], conflictDate: `${occupied[4]}-${occupied[3]}-${occupied[2]}` } : error.fields;
        throw new HttpError(error.status, message, fields);
    }
}

function bookingConflictMessage(status, body) {
    if (status !== 409 || typeof body?.message !== 'string') return undefined;
    const message = body.message;
    const occupied = /^([\p{L}\p{N} .'-]{1,80}) já possui agendamento em (\d{4}-\d{2}-\d{2})\.$/u.exec(message);
    if (occupied) return `${occupied[1]} já possui agendamento em ${occupied[2].split('-').reverse().join('/')}, inclusive em outro serviço.`;
    const capacity = /^Sem vagas suficientes em (\d{4}-\d{2}-\d{2})\.$/.exec(message);
    if (capacity) return `Não há vagas suficientes em ${capacity[1].split('-').reverse().join('/')}.`;
    const plan = /^([\p{L}\p{N} .'-]{1,80}) já possui um plano ativo ou pendente$/u.exec(message);
    if (plan) return `${plan[1]} já possui um plano ativo ou pendente.`;
    return undefined;
}
