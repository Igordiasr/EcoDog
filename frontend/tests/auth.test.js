import { describe, expect, it, vi } from 'vitest';
import { createAuthViewModel, registrationData, registrationAddressData } from '../src/viewmodels/auth';
import { createAuthApi } from '../src/models/auth';

const fields = {
    nome: '  Maria  ', sobrenome: '  da Silva  ', 'e-mail': 'maria@example.com',
    cpf: '529.982.247-25', telefone: '(11) 91234-5678', senha: 'Senha123!',
    'confirmacao-de-senha': 'Senha123!', cep: '01001-000', rua: 'Praça da Sé',
    numero: '10', complemento: '  Apartamento 12  ', bairro: 'Sé', cidade: 'São Paulo',
};

describe('Cadastro de tutor', () => {
    it('mantém nome e sobrenome separados sem espaços nas extremidades', () => {
        expect(registrationData(fields)).toMatchObject({ nome: 'Maria', sobrenome: 'da Silva' });
    });

    it.each(['nome', 'sobrenome'])('exige o campo %s', key => {
        expect(() => registrationData({ ...fields, [key]: '   ' })).toThrow('Informe seu nome e sobrenome.');
    });

    it.each([['nome', 120], ['sobrenome', 100]])('valida o limite do campo %s enviado à API', (key, limit) => {
        expect(() => registrationData({ ...fields, [key]: 'a'.repeat(limit) })).not.toThrow();
        expect(() => registrationData({ ...fields, [key]: 'a'.repeat(limit + 1) })).toThrow('Confira o nome');
    });

    it('envia nome e sobrenome separados, preservando os demais dados', async () => {
        const api = { register: vi.fn().mockResolvedValue({ id: 1 }) };
        await createAuthViewModel(api).register(fields);
        expect(api.register).toHaveBeenCalledWith({
            nome: 'Maria', sobrenome: 'da Silva', email: 'maria@example.com', cpf: '52998224725',
            telefone: '11912345678', senha: 'Senha123!',
            endereco: { cep: '01001000', rua: 'Praça da Sé', numero: '10', complemento: 'Apartamento 12', bairro: 'Sé', cidade: 'São Paulo' },
        });
    });
    it('permite cadastro sem complemento', () => {
        expect(registrationAddressData({ ...fields, complemento: undefined }).complemento).toBe('');
    });
    it('exige senha de pelo menos 8 caracteres', () => {
        expect(() => registrationData({ ...fields, senha: '1234567', 'confirmacao-de-senha': '1234567' })).toThrow('entre 8 e 100');
        expect(registrationData({ ...fields, senha: '12345678', 'confirmacao-de-senha': '12345678' }).senha).toBe('12345678');
    });
    it.each([['rua', 150], ['numero', 10], ['complemento', 100], ['bairro', 100], ['cidade', 100]])('valida o limite de %s', (key, limit) => {
        expect(() => registrationAddressData({ ...fields, [key]: 'a'.repeat(limit) })).not.toThrow();
        expect(() => registrationAddressData({ ...fields, [key]: 'a'.repeat(limit + 1) })).toThrow();
    });
    it('envia o cadastro para a rota pública de autenticação', async () => {
        const user = { id: '550e8400-e29b-41d4-a716-446655440000', nome: 'Maria', email: 'maria@example.com' };
        const request = vi.fn().mockResolvedValue(new Response(JSON.stringify(user), { status: 201 }));
        const api = createAuthApi('http://localhost:8080', { storage: null, request });
        await createAuthViewModel(api).register(fields);
        expect(request.mock.calls[0][0]).toBe('http://localhost:8080/auth/cadastrar');
        expect(request.mock.calls[0][1].method).toBe('POST');
        expect(JSON.parse(request.mock.calls[0][1].body).endereco.cep).toBe('01001000');
    });
});
