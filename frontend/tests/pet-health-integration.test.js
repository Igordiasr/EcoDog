import { expect, it, vi } from 'vitest';
import { createPetHealthSource } from '../src/api/pet-health-api';
import { petRegistrationBody, registerTutorPet } from '../src/models/pet-registration';
import { validatePetForm } from '../src/models/pet-validation';
import { loadTutorPetDetails, petEditForm } from '../src/models/tutor-pets';

const base = 'http://localhost:8080';
const tutorId = '550e8400-e29b-41d4-a716-446655440000';
const petId = '550e8400-e29b-41d4-a716-446655440001';
const token = `header.${btoa(JSON.stringify({ sub: tutorId, roles: 'TUTOR', exp: Math.floor(Date.now() / 1000) + 600 }))}.signature`;
const session = { token, id: tutorId };
const response = data => new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
const catalog = { vacinas: [{ id: 1, name: 'V10' }], medicamentos: [{ id: 2, name: 'Dipirona' }], alergias: [{ id: 3, name: 'Frango' }] };
const draft = { nome: 'Mel', raca: 'SRD', sexo: 'F', castrado: 'Sim', nascimento: '2020-01-01', obs: 'Saudável', 'relacionamento-com-outros-pets': 'Sociável', veterinario: 'Ana', contato: '11912345678', convenio: 'Não', vacinas: [{ vacina: 'V10', data: '2025-01-01', validade: '2099-01-01' }], medicamentos: [{ remedio: 'Dipirona', dosagem: '1 comprimido', frequencia: '12 horas', emUso: 'Não' }], allergies: ['Frango'] };
const details = { idPet: petId, idTutor: tutorId, nome: 'Mel', raca: 'SRD', sexo: 'F', castrado: true, dataNascimento: '2020-01-01', observacao: 'Saudável', relacaoComOutros: 'Sociável', veterinario: 'Ana', telefoneVeterinario: '11912345678', convenio: false, fotoUrl: null, vacinasDoPet: [{ idVacina: 1, nome: 'V10', dataAplicacao: '2025-01-01', dataValidade: '2099-01-01' }], medicacoesDoPet: [{ idMedicacao: 2, nome: 'Dipirona', frequencia: '12 horas', dosagem: '1 comprimido', emUso: false }], alergiasDoPet: [{ idAlergia: 3, nome: 'Frango' }] };

it('consulta os três catálogos autenticados e cria itens com o contrato correto', async () => {
    const request = vi.fn(async (url, options) => {
        if (options.method === 'POST') return response({ idVacina: 4, nome: 'V8', tipo: 'Polivalente' });
        if (url.endsWith('/vacinas')) return response([{ idVacina: 1, nome: 'V10', tipo: 'Polivalente' }]);
        if (url.endsWith('/medicacoes')) return response([{ idMedicacao: 2, nome: 'Dipirona', tipo: 'Analgésico' }]);
        return response([{ idAlergia: 3, nome: 'Frango' }]);
    });
    const source = createPetHealthSource(base, token, request);
    expect(await source.load()).toMatchObject(catalog);
    expect(await source.createItem('vacinas', 'V8', 'Polivalente')).toMatchObject({ id: 4, name: 'V8' });
    expect(request.mock.calls.every(([, options]) => options.headers.Authorization === `Bearer ${token}`)).toBe(true);
    expect(JSON.parse(request.mock.calls[3][1].body)).toEqual({ nome: 'V8', tipo: 'Polivalente' });
});

it('envia as associações de saúde com IDs e detalhes sem perder o estado de uso', async () => {
    const request = vi.fn().mockResolvedValue(response({ idPet: petId }));
    await registerTutorPet(base, session, draft, catalog, request);
    const body = JSON.parse(request.mock.calls[0][1].body);
    expect(body.vacinasDoPet).toEqual([{ idVacina: 1, dataAplicacao: '2025-01-01', dataValidade: '2099-01-01' }]);
    expect(body.medicacoesDoPet).toEqual([{ idMedicacao: 2, dosagem: '1 comprimido', frequencia: '12 horas', emUso: false }]);
    expect(body.alergiasDoPet).toEqual([{ idAlergia: 3 }]);
    expect(() => petRegistrationBody(draft, { ...catalog, vacinas: [] })).toThrow('identificar');
});

it('impede edição sem consulta completa e rejeita foto inválida antes do cadastro', async () => {
    const request = vi.fn();
    await expect(registerTutorPet(base, session, draft, catalog, request, petId)).rejects.toThrow('Consulte os dados completos');
    await expect(registerTutorPet(base, session, { ...draft, photo: {} }, catalog, request)).rejects.toThrow('Escolha uma foto');
    expect(request).not.toHaveBeenCalled();
});

it('consulta a ficha completa e preenche dados e registros de saúde', async () => {
    const request = vi.fn().mockResolvedValue(response(details));
    const pet = await loadTutorPetDetails(base, session, petId, undefined, request);
    expect(request.mock.calls[0][0]).toBe(`${base}/tutores/${tutorId}/pets/${petId}`);
    expect(request.mock.calls[0][1].headers.Authorization).toBe(`Bearer ${token}`);
    const form = petEditForm(pet);
    expect(form.fields).toMatchObject({ nome: 'Mel', nascimento: '01/01/2020', convenio: 'Não', 'vacinas.1.vacina': 'V10', 'vacinas.1.data': '01/01/2025', 'vacinas.1.validade': '01/01/2099', 'medicamentos.2.remedio': 'Dipirona', 'medicamentos.2.emUso': 'Não' });
    expect(form.records).toEqual({ vacinas: [1], medicamentos: [2] });
    expect(form.allergies).toEqual(['Frango']);
});

it('faz PUT preservando os IDs dos registros existentes e impede remoção não suportada', async () => {
    const request = vi.fn().mockResolvedValue(response({ idPet: petId }));
    await registerTutorPet(base, session, draft, { vacinas: [], medicamentos: [], alergias: [] }, request, petId, details);
    expect(request.mock.calls[0][1].method).toBe('PUT');
    const body = JSON.parse(request.mock.calls[0][1].body);
    expect(body.vacinasDoPet[0].idVacina).toBe(1);
    expect(body.medicacoesDoPet[0]).toMatchObject({ idMedicacao: 2, emUso: false });
    expect(body.alergiasDoPet).toEqual([{ idAlergia: 3 }]);
    await expect(registerTutorPet(base, session, { ...draft, allergies: [] }, catalog, request, petId, details)).rejects.toThrow('remover registros');
    expect(request).toHaveBeenCalledTimes(1);
});

it('rejeita fichas incompletas ou de outro pet sem permitir salvar', async () => {
    for (const value of [{ ...details, vacinasDoPet: undefined }, { ...details, idPet: tutorId }, { ...details, medicacoesDoPet: [{ ...details.medicacoesDoPet[0], emUso: null }] }]) {
        await expect(loadTutorPetDetails(base, session, petId, undefined, vi.fn().mockResolvedValue(response(value)))).rejects.toThrow();
    }
});

it('não confirma uma atualização que retorna outro pet', async () => {
    const request = vi.fn().mockResolvedValue(response({ idPet: tutorId }));
    await expect(registerTutorPet(base, session, draft, catalog, request, petId, details)).rejects.toThrow('confirmar a atualização');
});

it('exige validade futura para vacina e limita relacionamento a 50 caracteres', () => {
    const fields = { nome: 'Mel', nascimento: '01/01/2020', raca: 'SRD', sexo: 'F', castrado: 'Sim', convenio: 'Não', veterinario: 'Ana', contato: '11912345678', obs: 'Saudável', 'relacionamento-com-outros-pets': 'x'.repeat(51), 'vacinas.1.vacina': 'V10', 'vacinas.1.data': '01/01/2020', 'vacinas.1.validade': '' };
    const errors = validatePetForm(fields, { vacinas: [1], medicamentos: [] }, true);
    expect(errors['vacinas.1.validade']).toBeTruthy();
    expect(errors['relacionamento-com-outros-pets']).toBeTruthy();
});
