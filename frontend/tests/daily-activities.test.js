import { describe, expect, it } from 'vitest';
import { activityDuration, dailyActivitiesDesign } from '../src/views/design/daily-activities';
import design from '../src/views/design/TL12.json';
import { content } from '../src/views/design/types';

function find(node, name) {
    if (typeof node === 'string') return;
    if (node.name === name) return node;
    return node.children?.map(child => find(child, name)).find(Boolean);
}

for (const layout of ['desktop', 'mobile']) {
    it(`não exibe o ID do pet nos cartões de atividades em ${layout}`, () => {
        const pet = { idPet: '550e8400-e29b-41d4-a716-446655440000', nome: 'Mel', idParticipacaoDoPet: 12, idAgendamento: 3 };
        const activity = { idAtividadeDoDia: 1, nome: 'Passeio', situacao: 'PENDENTE', grupos: [{ grupo: 1, petsDoGrupo: [pet] }] };
        const result = dailyActivitiesDesign(find(design[layout], 'Atividades'), { activities: [activity], activeId: 1 });
        expect(content(result)).toContain('Mel');
        expect(content(result)).not.toContain(pet.idPet);
        expect(find(result, 'Card de pet').dailyPet).toEqual(pet);
        expect(find(result, 'Dados do pet').children.some(child => child.name === 'Descrição')).toBe(false);
    });
}

describe('duração por grupo da atividade', () => {
    it('divide a duração total pela quantidade de grupos', () => {
        expect(activityDuration({ horaInicio: '09:00:00', horaFim: '10:00:00', grupos: [{ grupo: 1 }, { grupo: 2 }] })).toBe('30 min');
    });

    it('mantém a duração completa para um único grupo', () => {
        expect(activityDuration({ horaInicio: '09:00', horaFim: '10:00', grupos: [{ grupo: 1 }] })).toBe('60 min');
    });

    it('apresenta minutos fracionados quando a divisão não é exata', () => {
        expect(activityDuration({ horaInicio: '09:00', horaFim: '09:10', grupos: [{}, {}, {}] })).toBe('3,33 min');
    });

    it('considera atividades que atravessam a meia-noite', () => {
        expect(activityDuration({ horaInicio: '23:30', horaFim: '00:30', grupos: [{}, {}] })).toBe('30 min');
    });

    it('evita divisão por zero quando não há grupos', () => {
        expect(activityDuration({ horaInicio: '09:00', horaFim: '10:00', grupos: [] })).toBe('60 min');
    });

    it('preserva a indicação de duração não informada para horários inválidos', () => {
        expect(activityDuration({ horaInicio: null, horaFim: '10:00', grupos: [{}, {}] })).toBe('não informada');
    });
});
