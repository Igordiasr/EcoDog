import { expect, it, vi } from 'vitest';
import { uploadPetPhoto, resolvePetPhotoUrl } from '../src/api/pet-photo-api';
import { registerTutorPet } from '../src/models/pet-registration';
import { petEditFieldsFromList } from '../src/models/tutor-pets';

const base = 'http://localhost:8080';
const tutorId = '550e8400-e29b-41d4-a716-446655440000';
const petId = '550e8400-e29b-41d4-a716-446655440001';
const token = `header.${btoa(JSON.stringify({ sub: tutorId, roles: 'TUTOR', exp: Math.floor(Date.now() / 1000) + 600 }))}.signature`;
const session = { id: tutorId, token };
const file = () => new File(['foto'], 'pet.png', { type: 'image/png' });
const path = `/uploads/pets/${petId}/foto.png`;
const draft = { nome: 'Mel', raca: 'SRD', sexo: 'F', castrado: 'Sim', nascimento: '2020-01-01', obs: 'Saudável', 'relacionamento-com-outros-pets': 'Sociável', veterinario: 'Ana', contato: '11912345678', convenio: 'Não', photo: file() };

it('envia multipart autenticado ao endpoint de foto e recebe texto simples', async () => {
    const request = vi.fn().mockResolvedValue(new Response(path));
    expect(await uploadPetPhoto(base, session, petId, file(), request)).toBe(path);
    const [url, options] = request.mock.calls[0];
    expect(url).toBe(`${base}/pets/${petId}/foto`);
    expect(options.method).toBe('POST');
    expect(options.headers).toEqual({ Authorization: `Bearer ${token}` });
    expect(options.body.get('arquivo').name).toBe('pet.png');
});

it('cadastra antes de enviar foto e não confunde falha parcial com falha do cadastro', async () => {
    const request = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ idPet: petId }))).mockResolvedValueOnce(new Response('', { status: 500 }));
    const result = await registerTutorPet(base, session, draft, {}, request);
    expect(result.idPet).toBe(petId);
    expect(result.message).toContain('Pet cadastrado com sucesso');
    expect(result.message).toContain('Não foi possível enviar a foto');
    expect(request).toHaveBeenCalledTimes(2);
});

it('informa o envio sem afirmar que o backend vinculou a imagem', async () => {
    const request = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ idPet: petId }))).mockResolvedValueOnce(new Response(path));
    const result = await registerTutorPet(base, session, draft, {}, request);
    expect(result.message).toContain('ainda não a vincula');
});

it('preenche dados disponíveis sem inventar os demais e resolve caminho da imagem no servidor', () => {
    const fields = petEditFieldsFromList({ nome: 'Mel', raca: 'SRD', sexo: 'F', castrado: true, dataNascimento: '2020-01-02' });
    expect(fields).toMatchObject({ nome: 'Mel', raca: 'SRD', sexo: 'F', castrado: 'Sim', nascimento: '02/01/2020', veterinario: '', convenio: '' });
    expect(resolvePetPhotoUrl(path, base)).toBe(`${base}${path}`);
});
