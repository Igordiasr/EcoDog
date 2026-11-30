import { expect, it, vi } from 'vitest';
import { createClientManagementApi } from '../src/api/client-management-api';

const tutor = '550e8400-e29b-41d4-a716-446655440000';
const pet = '550e8400-e29b-41d4-a716-446655440001';
const response = body => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });

it('usa os contratos documentados, autenticação e respostas 204', async () => {
    const request = vi.fn().mockResolvedValueOnce(new Response(null, { status: 204 }))
        .mockResolvedValueOnce(response([{ idTutor: tutor }]))
        .mockResolvedValueOnce(response([{ idPet: pet, nome: 'Bob' }]))
        .mockResolvedValueOnce(response([{ idServico: 2 }]))
        .mockResolvedValueOnce(response({ idContrato: 5 }))
        .mockResolvedValueOnce(new Response(null, { status: 204 }))
        .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const api = createClientManagementApi('http://localhost:8080', 'token', request);
    expect(await api.clients('João & Bob', 2)).toEqual([]);
    const url = new URL(request.mock.calls[0][0]);
    expect(url.pathname).toBe('/gerenciamento-clientes');
    expect(url.searchParams.get('pesquisa')).toBe('João & Bob');
    expect(url.searchParams.get('pagina')).toBe('2');
    expect(request.mock.calls[0][1].headers.Authorization).toBe('Bearer token');
    await api.tutors(); await api.pets(tutor); await api.plans();
    expect(new URL(request.mock.calls[2][0]).pathname).toBe(`/gerenciamento-clientes/tutores/${tutor}/pets`);
    const body = { idTutor: tutor, idPet: pet, idServico: 2, valor: 350, diasSemana: ['SEGUNDA'], dataInicio: '2026-12-01', dataFim: null };
    await api.link(body); await api.updateValue(5, 400); await api.updateStatus(5, 'ENCERRADO');
    expect(JSON.parse(request.mock.calls[4][1].body)).toEqual(body);
    expect(request.mock.calls[4][1].method).toBe('POST');
    expect(new URL(request.mock.calls[5][0]).pathname).toBe('/gerenciamento-clientes/contratos/5');
    expect(JSON.parse(request.mock.calls[5][1].body)).toEqual({ valor: 400 });
    expect(request.mock.calls[5][1].method).toBe('PUT');
    expect(new URL(request.mock.calls[6][0]).pathname).toBe('/gerenciamento-clientes/contratos/5/status');
    expect(JSON.parse(request.mock.calls[6][1].body)).toEqual({ situacao: 'ENCERRADO' });
    expect(request.mock.calls[6][1].method).toBe('PATCH');
});
