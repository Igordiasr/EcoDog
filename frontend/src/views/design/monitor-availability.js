import { content } from './types';
import { findDesignNode } from './structure-booking';

export function petActivityUnavailableReason(panel, integrated) {
    if (!panel) return 'Presença indisponível.';
    if (integrated) {
        const pet = panel.presencePet;
        if (pet?.situacao === 'CONFIRMADO' && !pet.dataSaidaRaw) return '';
        if (pet?.situacao === 'RETIRADO' || pet?.dataSaidaRaw) return 'O pet já fez check-out.';
        if (pet?.situacao === 'AGENDADO') return 'Aguardando check-in do pet.';
        return 'Presença indisponível.';
    }
    const status = content(findDesignNode(panel, 'Status') || '');
    if (status.includes('Em permanência')) return '';
    if (status.includes('Saída registrada')) return 'O pet já fez check-out.';
    if (status.includes('Aguardando entrada')) return 'Aguardando check-in do pet.';
    return 'Presença indisponível.';
}

export function monitorUnavailableReason(pets, petId) {
    const records = pets.filter(pet => typeof pet.idPet === 'string' && typeof petId === 'string' && pet.idPet.toLowerCase() === petId.toLowerCase());
    if (records.some(pet => pet.situacao === 'CONFIRMADO' && !pet.dataSaidaRaw)) return '';
    if (records.some(pet => pet.situacao === 'RETIRADO' || pet.dataSaidaRaw))
        return 'O pet já saiu. Não é possível atualizar suas informações após o check-out.';
    if (records.some(pet => pet.situacao === 'AGENDADO'))
        return 'O pet ainda não está presente. Aguarde o check-in para atualizar suas informações.';
    return 'O pet não possui uma presença ativa hoje. Não é possível atualizar suas informações.';
}
