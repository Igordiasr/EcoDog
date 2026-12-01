import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { BookingDates } from '../src/views/components/BookingDates';

it('apresenta as datas ordenadas, identifica anos diferentes e mantém rótulos acessíveis', () => {
    const html = renderToStaticMarkup(createElement(BookingDates, { dates: ['2027-01-02', '2026-12-30'] }));
    expect(html).toContain('30/12/2026');
    expect(html).toContain('2/1/2027');
    expect(html.indexOf('30/12/2026')).toBeLessThan(html.indexOf('2/1/2027'));
    expect(html).toContain('aria-label="30 de dezembro de 2026"');
    expect(html).toContain('dateTime="2027-01-02"');
    expect(html).not.toContain('booking-date-remove');
});

it('mantém a lista vazia compreensível', () => {
    expect(renderToStaticMarkup(createElement(BookingDates, { dates: [] }))).toContain('Nenhuma data selecionada');
});
