import { describe, expect, it } from 'vitest';
import design from '../src/views/design/TL07.json';
import { integratedPetDiaryDesign } from '../src/views/design/pet-diary';
import { findDesignNode } from '../src/views/design/structure-booking';

const data = { idPet: '550e8400-e29b-41d4-a716-446655440000', data: '2026-11-08', resumo: { statusRefeicao: 'Refeição concluída.', statusEngajamento: 'Uma atividade concluída.' }, atividades: [{ descricao: 'Passeio no parque' }], medicacoes: [{ nome: 'Remédio real', status: 'TOMOU' }], observacoes: 'Descansou após o passeio.' };

describe('Diário do tutor', () => {
    for (const layout of ['desktop', 'mobile']) {
        it(`preenche o protótipo ${layout} sem registros fictícios`, () => {
            const result = JSON.stringify(integratedPetDiaryDesign(design[layout], { data, pet: { nome: 'Mel', raca: 'SRD' } }, data.data));
            expect(result).toContain('Diário de Mel');
            expect(result).toContain('Passeio no parque');
            expect(result).toContain('Remédio real');
            expect(result).toContain('Descansou após o passeio.');
            expect(result).not.toContain('Participou');
            expect(result).not.toContain('Ex.: Thor');
            expect(result).toContain('Registro de refeição');
        });
        it(`exibe ausência de registros em ${layout}`, () => {
            const result = JSON.stringify(integratedPetDiaryDesign(design[layout], { data: null }, data.data));
            expect(result).toContain('Sem atividades registradas.');
            expect(result).toContain('Sem medicações registradas.');
        });
        it(`usa a foto do pet em ${layout} e não exibe a imagem de exemplo`, () => {
            const pet = { nome: 'Mel', raca: 'SRD', fotoUrl: '/uploads/pets/mel/foto.webp' };
            const result = integratedPetDiaryDesign(design[layout], { data, pet }, data.data);
            const photo = findDesignNode(result, 'Foto de Mel');
            expect(photo).toMatchObject({ tag: 'img', src: 'http://localhost:8080/uploads/pets/mel/foto.webp', petPhoto: true, children: [] });
            expect(JSON.stringify(result)).not.toContain('image-import-39.jpg');
        });
        it(`exibe foto genérica quando o pet não possui imagem em ${layout}`, () => {
            for (const fotoUrl of [undefined, null, '', 'javascript:alert(1)']) {
                const result = integratedPetDiaryDesign(design[layout], { data, pet: { nome: 'Mel', fotoUrl } }, data.data);
                const photo = findDesignNode(result, 'Foto do pet não disponível');
                expect(photo).toMatchObject({ tag: 'div', petPhoto: true, children: [] });
                expect(photo.src).toBeUndefined();
                expect(JSON.stringify(result)).not.toContain('image-import-39.jpg');
            }
        });
    }
});
