import { expect, test } from '@playwright/test';

const id = '550e8400-e29b-41d4-a716-446655440000';
if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) test.use({ launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } });

test.beforeEach(async ({ page }) => {
    const payload = Buffer.from(JSON.stringify({ sub: id, roles: 'MONITOR', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    await page.addInitScript(token => sessionStorage.setItem('ecodog.auth.token', token), `header.${payload}.signature`);
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, PATCH, OPTIONS', 'access-control-allow-headers': '*' };
    const pets = [
        { idAgendamento: 1, idPet: id, nomePet: 'Thor', situacao: 'AGENDADO' },
        { idAgendamento: 2, idPet: '550e8400-e29b-41d4-a716-446655440001', nomePet: 'Mel', situacao: 'CONFIRMADO', dataEntrada: '2026-11-16T09:00:00' },
        { idAgendamento: 3, idPet: '550e8400-e29b-41d4-a716-446655440002', nomePet: 'Nina', situacao: 'RETIRADO', dataEntrada: '2026-11-16T09:00:00', dataSaida: '2026-11-16T17:00:00' },
    ];
    await page.route('**/checkin-checkout**', route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
        if (route.request().method() === 'PATCH') {
            const checkOut = route.request().url().endsWith('/check-out');
            pets[0].situacao = checkOut ? 'RETIRADO' : 'CONFIRMADO';
            pets[0].dataEntrada = '2026-11-16T09:00:00';
            if (checkOut) pets[0].dataSaida = '2026-11-16T17:00:00';
            return route.fulfill({ status: 204, headers });
        }
        return route.fulfill({ status: 200, headers, json: pets });
    });
});

for (const [device, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    test(`bloqueia os acessos ao pet ausente e explica o motivo no ${device}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.goto('/monitor/check-in');
        const card = name => page.locator('[data-design-name="Painel"]').filter({ hasText: name });
        const waiting = card('Thor').getByRole('button', { name: 'Atividades' });
        const left = card('Nina').getByRole('button', { name: /Feed do Monitor|Diário do Pet/ });
        const present = card('Mel').getByRole('button', { name: /Feed do Monitor|Diário do Pet/ });
        await expect(waiting).toHaveAttribute('aria-disabled', 'true');
        await expect(left).toHaveAttribute('aria-disabled', 'true');
        await expect(present).not.toHaveAttribute('aria-disabled', 'true');
        if (device === 'desktop') await waiting.hover();
        else await waiting.click({ force: true });
        await expect(card('Thor').getByRole('tooltip').filter({ hasText: 'Aguardando check-in do pet.' }).first()).toBeVisible();
        await waiting.click({ force: true });
        await expect(page).toHaveURL(/\/monitor\/check-in/);
        await left.click({ force: true });
        await expect(card('Nina').getByRole('tooltip').filter({ hasText: 'O pet já fez check-out.' }).last()).toBeVisible();
        await present.click();
        await expect(page).toHaveURL(/\/monitor\/feed$/);
    });
}

test('atualiza os acessos após check-in e check-out', async ({ page }) => {
    await page.goto('/monitor/check-in');
    const card = page.locator('[data-design-name="Painel"]').filter({ hasText: 'Thor' });
    const activities = card.getByRole('button', { name: 'Atividades' });
    await expect(activities).toHaveAttribute('aria-disabled', 'true');
    await card.getByRole('button', { name: 'Registrar entrada' }).click();
    await page.getByLabel('Nome do responsável').fill('Ana');
    await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
    await expect(activities).not.toHaveAttribute('aria-disabled', 'true');
    await card.getByRole('button', { name: 'Registrar saída' }).click();
    await page.getByLabel('Nome do responsável').fill('Ana');
    await page.getByRole('button', { name: 'Confirmar saída' }).click();
    await expect(activities).toHaveAttribute('aria-disabled', 'true');
    await activities.click({ force: true });
    await expect(card.getByRole('tooltip').filter({ hasText: 'O pet já fez check-out.' }).first()).toBeVisible();
});
