import { maskPetDate, maskPetPhone } from './pet-validation';

export const maskCpf = value => {
    const digits = value.replace(/\D/g, '').slice(0, 11);
    return digits.slice(0, 3) + (digits.length > 3 ? `.${digits.slice(3, 6)}` : '') + (digits.length > 6 ? `.${digits.slice(6, 9)}` : '') + (digits.length > 9 ? `-${digits.slice(9)}` : '');
};
export const maskCep = value => {
    const digits = value.replace(/\D/g, '').slice(0, 8);
    return digits.slice(0, 5) + (digits.length > 5 ? `-${digits.slice(5)}` : '');
};
export const inputMasks = { cpf: maskCpf, cep: maskCep, telefone: maskPetPhone, contato: maskPetPhone, data: maskPetDate };

// Preserve the caret by counting digits rather than formatting characters.
export function applyInputMask(event, mask, previous = '') {
    const input = event.currentTarget;
    const raw = input.value;
    const position = input.selectionStart ?? raw.length;
    let digits = raw.replace(/\D/g, '');
    let before = raw.slice(0, position).replace(/\D/g, '').length;
    const operation = event.nativeEvent?.inputType;
    if (digits === previous.replace(/\D/g, '') && operation?.startsWith('deleteContent')) {
        const index = operation === 'deleteContentBackward' ? before - 1 : before;
        if (index >= 0 && index < digits.length) {
            digits = digits.slice(0, index) + digits.slice(index + 1);
            if (index < before) before--;
        }
    }
    const formatted = mask(digits);
    let caret = 0, count = 0;
    while (caret < formatted.length && count < before) {
        if (/\d/.test(formatted[caret])) count++;
        caret++;
    }
    input.value = formatted;
    input.setSelectionRange(caret, caret);
    return formatted;
}
