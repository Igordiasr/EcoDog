import { expect, it } from 'vitest';
import { toggleBookingDate, validBookingSelection, toggleCrecheWeekday } from '../src/views/design/booking';
import { availableBookingDates, bookingServiceOptions } from '../src/api/tutor-booking';

it('gera estadia contínua nos dois sentidos e reinicia após um intervalo', () => {
    const dates = toggleBookingDate(['2026-12-02'], '2026-11-29', 'Hotel');
    expect(dates).toEqual(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']);
    expect(validBookingSelection(null, dates, 'Hotel')).toBe(true);
    expect(validBookingSelection(null, [dates[0], dates[2]], 'Hotel')).toBe(false);
    expect(toggleBookingDate(dates, '2026-12-03', 'Hotel')).toEqual(['2026-12-03']);
    expect(toggleBookingDate(['2026-12-03'], '2026-12-03', 'Hotel')).toEqual([]);
});

it('mantém datas independentes no day use', () => {
    const dates = toggleBookingDate(['2026-11-16'], '2026-11-18', 'DayUse');
    expect(dates).toEqual(['2026-11-16', '2026-11-18']);
    expect(toggleBookingDate(dates, '2026-11-16', 'DayUse')).toEqual(['2026-11-18']);
});

it('seleciona planos de creche pela frequência e diárias pela modalidade', () => {
    const services = [
        { id: 1, categoria: 'CRECHE', modalidade: 'PLANO', frequencia: '2' },
        { id: 2, categoria: 'CRECHE', modalidade: 'PLANO', frequencia: '3' },
        { id: 3, categoria: 'HOTEL', modalidade: 'DIARIA' },
        { id: 4, categoria: 'DAYUSE', modalidade: 'AVULSA' },
    ];
    expect(bookingServiceOptions(services, 'CRECHE', 2).map(item => item.id)).toEqual([1]);
    expect(bookingServiceOptions(services, 'CRECHE', 3).map(item => item.id)).toEqual([2]);
    expect(bookingServiceOptions(services, 'HOTEL', 0).map(item => item.id)).toEqual([3]);
    expect(bookingServiceOptions(services, 'DAYUSE', 0).map(item => item.id)).toEqual([4]);
});

it('permite fins de semana apenas no hotel, independentemente das vagas retornadas', () => {
    const dates = ['2026-11-20', '2026-11-21', '2026-11-22'];
    const rows = dates.map(data => ({ data, vagasDisponiveis: 2 }));
    const now = new Date('2026-11-15T15:00:00Z');
    expect([...availableBookingDates(rows, 2, now, 'Hotel')]).toEqual(dates);
    for (const service of ['DayUse', 'Creche']) {
        expect([...availableBookingDates(rows, 2, now, service)]).toEqual(['2026-11-20']);
        expect(validBookingSelection(null, [dates[1]], service)).toBe(false);
        expect(validBookingSelection(null, [dates[2]], service)).toBe(false);
    }
    expect(validBookingSelection(null, dates, 'Hotel')).toBe(true);
    expect(toggleCrecheWeekday([], 6)).toEqual([]);
});
