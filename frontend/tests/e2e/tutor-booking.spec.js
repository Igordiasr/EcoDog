import { expect, test } from '@playwright/test';

const tutor = '550e8400-e29b-41d4-a716-446655440000';
const pet = '550e8400-e29b-41d4-a716-446655440001';
const secondPet = '550e8400-e29b-41d4-a716-446655440002';
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

async function mockBooking(page, category, { multipleServices = false, conflict = false, conflictMessage, twoPets = false, unavailableDates = [], existingAppointments = [], appointmentsFailOnce = false } = {}) {
    const token = `header.${Buffer.from(JSON.stringify({ sub: tutor, roles: 'TUTOR', exp: Date.parse('2026-11-15T16:00:00Z') / 1000 })).toString('base64url')}.signature`;
    await page.clock.setFixedTime(new Date('2026-11-15T15:00:00Z'));
    await page.addInitScript(token => sessionStorage.setItem('ecodog.auth.token', token), token);
    let budget, booking, calls = 0, appointmentsCalls = 0, appointmentsAvailable = !appointmentsFailOnce;
    await page.route('**/tutores/*/agendamentos', route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        appointmentsCalls++;
        if (!appointmentsAvailable) return route.fulfill({ status: 503, headers: cors, json: {} });
        return route.fulfill({ headers: cors, json: existingAppointments });
    });
    await page.route('**/calendario/**', route => {
        const request = route.request();
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        const url = new URL(request.url());
        let json;
        if (url.pathname.endsWith('/pets')) json = [{ idPet: pet, nomePet: 'Mel', statusAdaptacao: true }, { idPet: secondPet, nomePet: 'Thor', statusAdaptacao: twoPets }];
        else if (url.pathname.endsWith('/servicos')) {
            const requested = url.searchParams.get('categoria');
            const service = { id: 7, nome: requested === 'CRECHE' ? 'Creche duas vezes' : requested, categoria: requested, modalidade: requested === 'CRECHE' ? 'PLANO' : 'DIARIA', frequencia: requested === 'CRECHE' ? '2' : '', valor: 100 };
            json = multipleServices ? [service, { ...service, id: 8, nome: 'Hotel especial', valor: 150 }] : [service];
        }
        else if (url.pathname.endsWith('/disponibilidade')) {
            const year = Number(url.searchParams.get('ano')), month = Number(url.searchParams.get('mes'));
            const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
            json = Array.from({ length: days }, (_, index) => {
                const date = `${year}-${String(month).padStart(2, '0')}-${String(index + 1).padStart(2, '0')}`;
                return { data: date, categoriaServico: url.searchParams.get('servico'), capacidadeTotal: 10, vagasDisponiveis: unavailableDates.includes(date) ? 0 : 10 };
            });
        }
        else if (url.pathname.endsWith('/orcamentos')) { budget = request.postDataJSON(); json = { valorTotal: 100 * budget.idsPet.length * (budget.datasUtilizacao?.length || 1), datasUtilizacao: budget.dataInicioPlano ? [budget.dataInicioPlano] : budget.datasUtilizacao }; }
        else if (url.pathname.endsWith('/agendamentos')) {
            calls++; booking = request.postDataJSON();
            if (conflict && calls === 1) return route.fulfill({ status: 409, headers: cors, json: conflictMessage ? { message: conflictMessage } : {} });
            json = { valorTotal: 100, aguardandoAprovacao: true };
        }
        else return route.continue();
        return route.fulfill({ status: 200, headers: cors, json });
    });
    return () => ({ budget, booking, calls, appointmentsCalls, allowAppointments: () => { appointmentsAvailable = true; } });
}

const appointment = (idPet, nomePet, servico, diasAgendados) => ({ idPet, nomePet, servico, diasAgendados, quantidadeDias: diasAgendados.length, diasDaSemana: [] });

test('bloqueia as datas já agendadas dos pets selecionados em qualquer serviço', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await mockBooking(page, 'HOTEL', { twoPets: true, existingAppointments: [
        appointment(pet, 'Mel', 'DAYUSE', ['2026-11-16', '2026-12-02']),
        appointment(secondPet, 'Thor', 'CRECHE', ['2026-11-17']),
    ] });
    await page.goto('/tutor/agendamento');
    await page.getByRole('button', { name: 'Hotel', exact: true }).click();
    await page.getByRole('button', { name: 'Mel', exact: true }).click();
    const bookedMel = page.getByRole('button', { name: '16, já agendado para Mel', exact: true });
    await expect(bookedMel).toBeDisabled();
    await expect(bookedMel).toHaveCSS('border-color', 'rgb(198, 40, 40)');
    await expect(page.getByRole('button', { name: '17, disponível', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: 'Thor', exact: true }).click();
    await expect(page.getByRole('button', { name: '17, já agendado para Thor', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: 'Mel', exact: true }).click();
    await expect(page.getByRole('button', { name: '16, disponível', exact: true })).toBeEnabled();
    await expect(page.getByRole('button', { name: '17, já agendado para Thor', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: 'Mel', exact: true }).click();
    await page.getByRole('button', { name: 'Próximo mês' }).click();
    await expect(page.getByRole('button', { name: '2, já agendado para Mel', exact: true })).toBeDisabled();
});

test('não envia período de hotel contendo data já agendada', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    const result = await mockBooking(page, 'HOTEL', { existingAppointments: [appointment(pet, 'Mel', 'CRECHE', ['2026-11-18'])] });
    await page.goto('/tutor/agendamento');
    await page.getByRole('button', { name: 'Hotel', exact: true }).click();
    await page.getByRole('button', { name: 'Mel', exact: true }).click();
    await page.getByRole('button', { name: '16, disponível', exact: true }).click();
    await page.getByRole('button', { name: '20, disponível', exact: true }).click();
    await expect(page.getByRole('button', { name: '18, já agendado para Mel, selecionado', exact: true })).toBeDisabled();
    await expect(page.getByRole('heading', { name: 'Datas já agendadas' })).toBeVisible();
    await page.getByRole('button', { name: 'Agendar', exact: true }).click();
    expect(result().calls).toBe(0);
    await page.getByRole('button', { name: '21, disponível', exact: true }).click();
    await expect.poll(() => result().budget?.datasUtilizacao).toEqual(['2026-11-21']);
});

test('avisa e permite corrigir no celular data escolhida antes do pet', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    const result = await mockBooking(page, 'HOTEL', { existingAppointments: [appointment(pet, 'Mel', 'DAYUSE', ['2026-11-16'])] });
    await page.goto('/tutor/agendamento');
    await page.getByRole('button', { name: 'Hotel', exact: true }).click();
    await page.getByRole('button', { name: 'Avançar', exact: true }).click();
    await page.getByRole('button', { name: '16, disponível', exact: true }).click();
    await page.getByRole('button', { name: 'Avançar', exact: true }).click();
    await page.getByRole('button', { name: 'Mel', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Datas já agendadas' })).toBeVisible();
    await page.getByRole('button', { name: 'Alterar datas' }).click();
    await expect(page.getByRole('button', { name: '16, já agendado para Mel, selecionado', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: '17, disponível', exact: true }).click();
    await page.getByRole('button', { name: 'Avançar', exact: true }).click();
    await page.getByRole('button', { name: 'Avançar', exact: true }).click();
    await expect.poll(() => result().budget?.datasUtilizacao).toEqual(['2026-11-17']);
});

test('falha na consulta dos pets não libera datas e permite tentar novamente', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    const result = await mockBooking(page, 'HOTEL', { appointmentsFailOnce: true, existingAppointments: [appointment(pet, 'Mel', 'HOTEL', ['2026-11-16'])] });
    await page.goto('/tutor/agendamento');
    await page.getByRole('button', { name: 'Hotel', exact: true }).click();
    await page.getByRole('button', { name: 'Mel', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Não conseguimos consultar os agendamentos' })).toBeVisible();
    await expect(page.getByRole('button', { name: '16, consulta indisponível', exact: true })).toBeDisabled();
    result().allowAppointments();
    await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
    await expect(page.getByRole('button', { name: '16, já agendado para Mel', exact: true })).toBeDisabled();
    expect(result().appointmentsCalls).toBeGreaterThan(1);
    expect(result().calls).toBe(0);
});

test('informa conflito nas datas recorrentes de creche', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    const result = await mockBooking(page, 'CRECHE', { existingAppointments: [appointment(pet, 'Mel', 'HOTEL', ['2026-11-23'])] });
    await page.goto('/tutor/agendamento');
    await page.getByRole('button', { name: 'Creche', exact: true }).click();
    await page.getByRole('button', { name: 'Mel', exact: true }).click();
    await expect(page.getByRole('button', { name: '23, já agendado para Mel', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: 'Selecionar Segunda-feira' }).click();
    await expect(page.getByRole('heading', { name: 'Datas já agendadas' })).toBeVisible();
    await page.getByRole('button', { name: 'Agendar', exact: true }).click();
    expect(result().calls).toBe(0);
    await page.getByRole('button', { name: 'Limpar datas selecionadas' }).click();
    await expect(page.getByRole('heading', { name: 'Datas já agendadas' })).toHaveCount(0);
});

test('tutor solicita plano de creche com os dias da semana no desktop', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    const result = await mockBooking(page, 'CRECHE');
    await page.goto('/tutor/agendamento');
    await page.getByRole('button', { name: 'Creche', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Thor', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: 'Mel', exact: true }).click();
    await page.getByRole('button', { name: 'Selecionar Segunda-feira' }).click();
    await expect(page.getByText('Não há plano ativo para 1 dia por semana.')).toBeVisible();
    await page.getByRole('button', { name: 'Selecionar Quarta-feira' }).click();
    await expect.poll(() => result().budget).toEqual({ idServico: 7, idsPet: [pet], dataInicioPlano: '2026-11-16', diasSemana: ['SEGUNDA', 'QUARTA'] });
    await expect(page.getByText('Não há plano ativo para 1 dia por semana.')).toHaveCount(0);
    await expect(page.locator('[data-booking-total]').first()).toHaveText('R$ 100,00');
    await expect(page.locator('[data-booking-total]').first()).toBeVisible();
    await page.getByRole('button', { name: 'Agendar', exact: true }).click();
    await expect.poll(() => result().calls).toBe(1);
    expect(result().booking).toEqual(result().budget);
    await expect(page.getByText('Agendamento enviado e aguardando aprovação.').first()).toBeVisible();
});

test('tutor escolhe serviço entre opções e pode tentar novamente após conflito', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    const result = await mockBooking(page, 'HOTEL', { multipleServices: true, conflict: true });
    await page.goto('/tutor/agendamento');
    await page.getByRole('button', { name: 'Hotel', exact: true }).click();
    await page.getByRole('button', { name: 'Mel', exact: true }).click();
    await page.getByRole('button', { name: '16, disponível' }).click();
    await page.getByLabel('Serviço disponível').selectOption('8');
    await expect.poll(() => result().budget?.idServico).toBe(8);
    await page.getByRole('button', { name: 'Agendar', exact: true }).click();
    await expect(page.getByText(/Não foi possível agendar: as vagas/)).toBeVisible();
    await expect.poll(() => result().calls).toBe(1);
    await expect(page.getByText('Aguardando orçamento').first()).toBeHidden();
    await page.getByRole('button', { name: 'Agendar', exact: true }).click();
    await expect.poll(() => result().calls).toBe(2);
    expect(result().booking.idServico).toBe(8);
});

test('informa qual pet já possui agendamento ao solicitar hotel para dois pets', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    const result = await mockBooking(page, 'HOTEL', { twoPets: true, conflict: true, conflictMessage: 'Thor já possui agendamento em 2026-11-16.' });
    await page.goto('/tutor/agendamento');
    await page.getByRole('button', { name: 'Hotel', exact: true }).click();
    await page.getByRole('button', { name: 'Mel', exact: true }).click();
    await page.getByRole('button', { name: 'Thor', exact: true }).click();
    await page.getByRole('button', { name: '16, disponível' }).click();
    await expect.poll(() => result().budget?.idsPet).toEqual([pet, secondPet]);
    await expect(page.locator('[data-booking-total]').first()).toHaveText('R$ 200,00');
    await page.getByRole('button', { name: 'Agendar', exact: true }).click();
    await expect(page.getByText('Thor já possui agendamento em 16/11/2026, inclusive em outro serviço.')).toBeVisible();
    await expect(page.getByRole('button', { name: '16, já agendado para Thor, selecionado', exact: true })).toBeDisabled();
    expect(result().booking.idsPet).toEqual([pet, secondPet]);
    expect(result().calls).toBe(1);
});

test('envia os dois pets em um único pedido de hotel sem conflito', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    const result = await mockBooking(page, 'HOTEL', { twoPets: true });
    await page.goto('/tutor/agendamento');
    await page.getByRole('button', { name: 'Hotel', exact: true }).click();
    await page.getByRole('button', { name: 'Mel', exact: true }).click();
    await page.getByRole('button', { name: 'Thor', exact: true }).click();
    await page.getByRole('button', { name: '16, disponível' }).click();
    await expect.poll(() => result().budget?.idsPet).toEqual([pet, secondPet]);
    await page.getByRole('button', { name: 'Agendar', exact: true }).click();
    await expect.poll(() => result().calls).toBe(1);
    expect(result().booking).toEqual({ idServico: 7, idsPet: [pet, secondPet], datasUtilizacao: ['2026-11-16'] });
    await expect(page.getByText('Agendamento enviado e aguardando aprovação.').first()).toBeVisible();
});

for (const [device, width] of [['desktop', 1600], ['mobile', 390]]) {
    test(`fecha a confirmação de agendamento e libera a tela em ${device}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        const result = await mockBooking(page, 'HOTEL');
        await page.goto('/tutor/agendamento');
        await page.getByRole('button', { name: 'Hotel', exact: true }).click();
        if (device === 'mobile') await page.getByRole('button', { name: 'Avançar', exact: true }).click();
        await page.getByRole('button', { name: '16, disponível', exact: true }).click();
        if (device === 'mobile') await page.getByRole('button', { name: 'Avançar', exact: true }).click();
        await page.getByRole('button', { name: 'Mel', exact: true }).click();
        if (device === 'mobile') await page.getByRole('button', { name: 'Avançar', exact: true }).click();
        await expect.poll(() => result().budget?.datasUtilizacao).toEqual(['2026-11-16']);
        await page.getByRole('button', { name: 'Agendar', exact: true }).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        const button = dialog.getByRole('button', { name: 'Legal!' });
        await expect(button).toBeVisible();
        await expect(button).toHaveAttribute('data-design-name', 'Ação');
        expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
        if (device === 'mobile') {
            await button.focus();
            await page.keyboard.press('Enter');
        } else await button.click({ position: { x: 5, y: 5 } });
        await expect(dialog).toHaveCount(0);
        expect(result().calls).toBe(1);
        if (device === 'mobile') {
            await page.getByRole('button', { name: 'Voltar', exact: true }).first().click();
            await expect(page.getByRole('button', { name: 'Mel', exact: true })).toBeVisible();
        } else {
            const dayUse = page.getByRole('button', { name: 'DayUse', exact: true });
            await dayUse.click();
            await expect(dayUse).toHaveAttribute('aria-pressed', 'true');
        }
    });
}

for (const [device, width] of [['desktop', 1600], ['mobile', 390]]) {
    test(`calendário aplica cores e fins de semana em ${device}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await mockBooking(page, 'HOTEL', { unavailableDates: ['2026-11-20'] });
        await page.goto('/tutor/agendamento');
        await page.getByRole('button', { name: 'Hotel', exact: true }).click();
        if (device === 'mobile') await page.getByRole('button', { name: 'Avançar', exact: true }).click();
        await expect(page.getByRole('button', { name: '21, disponível', exact: true })).toHaveCSS('border-color', 'rgb(36, 115, 70)');
        await expect(page.getByRole('button', { name: '22, disponível', exact: true })).toBeEnabled();
        await expect(page.getByRole('button', { name: '20, indisponível', exact: true })).toHaveCSS('border-color', 'rgb(198, 40, 40)');
        if (device === 'mobile') await page.getByRole('button', { name: 'Voltar', exact: true }).click();
        await page.getByRole('button', { name: 'DayUse', exact: true }).click();
        if (device === 'mobile') await page.getByRole('button', { name: 'Avançar', exact: true }).click();
        for (const day of [21, 22]) {
            const unavailable = page.getByRole('button', { name: `${day}, indisponível`, exact: true });
            await expect(unavailable).toBeDisabled();
            await expect(unavailable).toHaveCSS('border-color', 'rgb(198, 40, 40)');
        }
        await expect(page.getByRole('button', { name: '19, disponível', exact: true })).toHaveCSS('border-color', 'rgb(36, 115, 70)');
        if (device === 'mobile') await page.getByRole('button', { name: 'Voltar', exact: true }).click();
        await page.getByRole('button', { name: 'Creche', exact: true }).click();
        if (device === 'mobile') await page.getByRole('button', { name: 'Avançar', exact: true }).click();
        for (const day of [21, 22]) await expect(page.getByRole('button', { name: `${day}, indisponível`, exact: true })).toBeDisabled();
        await expect(page.getByRole('button', { name: 'Selecionar Sábado', exact: true })).toBeDisabled();
        await expect(page.getByRole('button', { name: 'Selecionar Domingo', exact: true })).toBeDisabled();
    });
}

for (const [device, width] of [['desktop', 1600], ['mobile', 390]]) {
    test(`datas do agendamento seguem o estilo de Meus planos em ${device}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        const result = await mockBooking(page, 'DAYUSE');
        await page.goto('/tutor/agendamento');
        await page.getByRole('button', { name: 'DayUse', exact: true }).click();
        if (device === 'mobile') await page.getByRole('button', { name: 'Avançar', exact: true }).click();
        for (const day of [16, 17, 18, 19, 23, 24, 25, 26, 27, 30]) await page.getByRole('button', { name: `${day}, disponível`, exact: true }).click();
        if (device === 'mobile') await page.getByRole('button', { name: 'Avançar', exact: true }).click();
        await page.getByRole('button', { name: 'Mel', exact: true }).click();
        if (device === 'mobile') await page.getByRole('button', { name: 'Avançar', exact: true }).click();
        await expect.poll(() => result().budget?.datasUtilizacao.length).toBe(10);
        const dates = page.getByRole('list', { name: 'Datas do agendamento' }).last();
        await expect(dates.getByRole('listitem')).toHaveCount(10);
        await expect(dates.getByRole('listitem').first()).toHaveText('16/11×');
        await expect(dates.getByRole('listitem').first()).toHaveClass(/tutor-plan-date/);
        const first = await dates.getByRole('listitem').first().boundingBox();
        const last = await dates.getByRole('listitem').last().boundingBox();
        if (device === 'mobile') expect(last.y).toBeGreaterThan(first.y);
        expect(await dates.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
        await dates.getByRole('button', { name: 'Remover 2026-11-18 do carrinho' }).focus();
        await page.keyboard.press('Enter');
        await expect(dates.getByRole('listitem')).toHaveCount(9);
        await expect.poll(() => result().budget?.datasUtilizacao.length).toBe(9);
        await expect(page.locator('[data-booking-total]').first()).toHaveText('R$ 900,00');
    });
}

test('tutor seleciona data antes dos pets e solicita hotel no mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    const result = await mockBooking(page, 'HOTEL');
    await page.goto('/tutor/agendamento');
    await page.getByRole('button', { name: 'Hotel', exact: true }).click();
    await page.getByRole('button', { name: 'Avançar', exact: true }).click();
    await page.getByRole('button', { name: '16, disponível' }).click();
    await page.getByRole('button', { name: 'Avançar', exact: true }).click();
    await page.getByRole('button', { name: 'Mel', exact: true }).click();
    await page.getByRole('button', { name: 'Avançar', exact: true }).click();
    await expect.poll(() => result().budget).toEqual({ idServico: 7, idsPet: [pet], datasUtilizacao: ['2026-11-16'] });
    await expect(page.locator('[data-booking-total]').first()).toHaveText('R$ 100,00');
    await expect(page.locator('[data-booking-total]').first()).toBeVisible();
    await page.getByRole('button', { name: 'Agendar', exact: true }).click();
    await expect.poll(() => result().calls).toBe(1);
    expect(result().booking).toEqual(result().budget);
});

test('hotel seleciona período contínuo, day use datas avulsas e troca limpa as datas', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    const result = await mockBooking(page, 'HOTEL');
    await page.goto('/tutor/agendamento');
    await page.getByRole('button', { name: 'Hotel', exact: true }).click();
    await page.getByRole('button', { name: 'Mel', exact: true }).click();
    await page.getByRole('button', { name: '23, disponível' }).click();
    await page.getByRole('button', { name: '16, disponível' }).click();
    const hotelDates = Array.from({ length: 8 }, (_, index) => `2026-11-${16 + index}`);
    await expect.poll(() => result().budget?.datasUtilizacao).toEqual(hotelDates);
    for (let day = 16; day <= 23; day++) await expect(page.getByRole('button', { name: `${day}, selecionado` })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-booking-total]').first()).toHaveText('R$ 800,00');
    await expect(page.locator('[data-booking-total]').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Remover 2026-11/ })).toHaveCount(0);

    await page.getByRole('button', { name: 'DayUse', exact: true }).click();
    await expect(page.getByRole('button', { name: '16, disponível' })).toBeVisible();
    for (const day of [16, 18, 20]) await page.getByRole('button', { name: `${day}, disponível` }).click();
    await expect.poll(() => result().budget?.datasUtilizacao).toEqual(['2026-11-16', '2026-11-18', '2026-11-20']);
    await expect(page.locator('[data-booking-total]').first()).toHaveText('R$ 300,00');
    await page.getByRole('button', { name: 'Creche', exact: true }).click();
    await expect(page.getByRole('button', { name: '16, disponível' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Selecionar Segunda-feira' })).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByText(/Não há serviço ativo para a categoria e frequência/)).toHaveCount(0);
});

test('hotel envia todas as datas de estadia entre meses', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    const result = await mockBooking(page, 'HOTEL');
    await page.goto('/tutor/agendamento');
    await page.getByRole('button', { name: 'Hotel', exact: true }).click();
    await page.getByRole('button', { name: 'Mel', exact: true }).click();
    await page.getByRole('button', { name: '29, disponível' }).click();
    await page.getByRole('button', { name: 'Próximo mês' }).click();
    await page.getByRole('button', { name: '2, disponível', exact: true }).click();
    const dates = ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'];
    await expect.poll(() => result().budget?.datasUtilizacao).toEqual(dates);
    await expect(page.locator('[data-booking-total]').first()).toHaveText('R$ 400,00');
    await page.getByRole('button', { name: 'Agendar', exact: true }).click();
    await expect.poll(() => result().booking?.datasUtilizacao).toEqual(dates);
});

test('hotel valida disponibilidade de todo o período entre meses', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    const result = await mockBooking(page, 'HOTEL', { unavailableDates: ['2026-11-30'] });
    await page.goto('/tutor/agendamento');
    await page.getByRole('button', { name: 'Hotel', exact: true }).click();
    await page.getByRole('button', { name: 'Mel', exact: true }).click();
    await page.getByRole('button', { name: '29, disponível' }).click();
    await page.getByRole('button', { name: 'Próximo mês' }).click();
    await page.getByRole('button', { name: '2, disponível', exact: true }).click();
    await expect(page.getByText('Uma ou mais datas selecionadas estão indisponíveis. Escolha outras datas.')).toBeVisible();
    await page.getByRole('button', { name: 'Agendar', exact: true }).click();
    expect(result().calls).toBe(0);
    await page.getByRole('button', { name: '3, disponível', exact: true }).click();
    await expect.poll(() => result().budget?.datasUtilizacao).toEqual(['2026-12-03']);
});

test('tutor solicita plano de creche no mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    const result = await mockBooking(page, 'CRECHE');
    await page.goto('/tutor/agendamento');
    await page.getByRole('button', { name: 'Creche', exact: true }).click();
    await page.getByRole('button', { name: 'Avançar', exact: true }).click();
    await page.getByRole('button', { name: 'Selecionar Segunda-feira' }).click();
    await page.getByRole('button', { name: 'Selecionar Quarta-feira' }).click();
    await page.getByRole('button', { name: 'Avançar', exact: true }).click();
    await page.getByRole('button', { name: 'Mel', exact: true }).click();
    await page.getByRole('button', { name: 'Avançar', exact: true }).click();
    await expect.poll(() => result().budget).toEqual({ idServico: 7, idsPet: [pet], dataInicioPlano: '2026-11-16', diasSemana: ['SEGUNDA', 'QUARTA'] });
    await page.getByRole('button', { name: 'Agendar', exact: true }).click();
    await expect.poll(() => result().calls).toBe(1);
    expect(result().booking).toEqual(result().budget);
});
