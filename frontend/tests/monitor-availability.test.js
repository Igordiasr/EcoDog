import { expect, it } from 'vitest';
import { monitorUnavailableReason, petActivityUnavailableReason } from '../src/views/design/monitor-availability';
import design from '../src/views/design/TL11.json';
const petId = '550e8400-e29b-41d4-a716-446655440000';
const otherPetId = '550e8400-e29b-41d4-a716-446655440001';

it('informa que o pet ainda não chegou', () => {
    expect(monitorUnavailableReason([{ idPet: petId, situacao: 'AGENDADO' }], petId)).toContain('Aguarde o check-in');
});
it('informa que o pet já saiu', () => {
    expect(monitorUnavailableReason([{ idPet: petId, situacao: 'RETIRADO' }], petId)).toContain('após o check-out');
});
it('libera alterações apenas para presença ativa do pet selecionado', () => {
    expect(monitorUnavailableReason([{ idPet: petId, situacao: 'CONFIRMADO' }], petId)).toBe('');
    expect(monitorUnavailableReason([{ idPet: otherPetId, situacao: 'CONFIRMADO' }], petId)).toContain('não possui uma presença ativa');
    expect(monitorUnavailableReason([{ idPet: petId, situacao: 'CONFIRMADO', dataSaidaRaw: '2026-11-16T17:00:00' }], petId)).toContain('já saiu');
});
it('controla os botões conforme a presença do agendamento', () => {
    const panel = pet => ({ presencePet: pet });
    expect(petActivityUnavailableReason(panel({ situacao: 'CONFIRMADO' }), true)).toBe('');
    expect(petActivityUnavailableReason(panel({ situacao: 'AGENDADO' }), true)).toBe('Aguardando check-in do pet.');
    expect(petActivityUnavailableReason(panel({ situacao: 'RETIRADO' }), true)).toBe('O pet já fez check-out.');
    expect(petActivityUnavailableReason(panel({ situacao: 'CONFIRMADO', dataSaidaRaw: '2026-11-16T17:00:00' }), true)).toBe('O pet já fez check-out.');
    expect(petActivityUnavailableReason(panel({ situacao: 'CANCELADO' }), true)).toBe('Presença indisponível.');
    expect(petActivityUnavailableReason(null, true)).toBe('Presença indisponível.');
});
for (const layout of ['desktop', 'mobile']) {
    it(`aplica o mesmo bloqueio aos exemplos em ${layout}`, () => {
        const panels = [];
        const visit = node => {
            if (typeof node === 'string') return;
            if (node.name === 'Painel') panels.push(node);
            node.children?.forEach(visit);
        };
        visit(design[layout]);
        expect(panels.map(panel => petActivityUnavailableReason(panel, false))).toEqual(['Aguardando check-in do pet.', '', '', 'O pet já fez check-out.']);
    });
}
