import { describe, expect, it } from 'vitest';
import { moneyBRL, parseMoney } from '../src/models/dashboard-model';

describe('valores monetários administrativos', () => {
    it.each([['250,50', 25050], ['1.350,50', 135050], ['R$ 1.350,50', 135050], ['1234.5', 123450], ['1.000', 100000], ['0', 0]])('interpreta %s', (value, expected) => {
        expect(parseMoney(value)).toBe(expected);
    });
    it.each(['', '1,234', '-1', '1abc', '999999999999999999999'])('rejeita %s', value => {
        expect(parseMoney(value)).toBeNull();
    });
    it('formata em reais', () => expect(moneyBRL(135050)).toBe('R$ 1.350,50'));
});
