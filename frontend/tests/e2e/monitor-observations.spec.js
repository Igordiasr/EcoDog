import { expect, test } from '@playwright/test';

const petId = '550e8400-e29b-41d4-a716-446655440000';
if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) test.use({ launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } });

test.beforeEach(async ({ page }) => {
    const payload = Buffer.from(JSON.stringify({ sub: petId, roles: 'MONITOR', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    await page.addInitScript(token => sessionStorage.setItem('ecodog.auth.token', token), `header.${payload}.signature`);
});

async function setup(page, initial, failFirst = false) {
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': '*' };
    const items = [...initial];
    let failing = failFirst;
    await page.route('**/checkin-checkout**', route => route.fulfill({ status: 200, headers, json: [{ idAgendamento: 1, idPet: petId, nomePet: 'Mel', situacao: 'CONFIRMADO', dataEntrada: '2026-11-16T09:00:00' }] }));
    await page.route('**/feed-monitor/pet/**', route => {
        const request = route.request();
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
        const path = new URL(request.url()).pathname;
        if (path.endsWith('/observacoes')) {
            if (request.method() === 'POST') {
                const { observacao } = request.postDataJSON();
                items.push({ idObservacao: items.length + 1, observacao, horario: '16:45:00' });
                return route.fulfill({ status: 201, headers, json: { observacao } });
            }
            if (failing) return route.fulfill({ status: 500, headers, json: {} });
            return route.fulfill({ status: 200, headers, json: items });
        }
        return route.fulfill({ status: 200, headers, json: path.endsWith('/atividades') || path.endsWith('/medicacoes') ? [] : { nome: 'Mel' } });
    });
    return { allowObservations: () => { failing = false; } };
}

for (const [device, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    test(`mostra e atualiza as observações gerais no ${device}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await setup(page, [{ idObservacao: 1, observacao: 'Brincou no jardim.', horario: '09:15:00' }]);
        await page.goto(`/monitor/feed?pet=${petId}`);
        const record = page.locator('[data-design-name="Observações gerais"]');
        const history = record.getByRole('region', { name: 'Observações registradas' });
        const field = record.getByRole('textbox', { name: 'Observações do dia' });
        await expect(history.getByText('Brincou no jardim.')).toBeVisible();
        await expect(history.getByText('09:15')).toBeVisible();
        expect(await field.evaluate((element, section) => !!(element.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING), await history.elementHandle())).toBe(true);
        await field.fill('Descansou após o passeio.');
        await record.getByRole('button', { name: 'Salvar' }).click();
        await expect(history.getByText('Descansou após o passeio.')).toBeVisible();
        await expect(field).toHaveValue('');
        await expect(field).toBeEnabled();
        await field.fill('Bebeu água.');
        await record.getByRole('button', { name: 'Salvar' }).click();
        await expect(history.getByText('Bebeu água.')).toBeVisible();
        await page.reload();
        await expect(history.getByText('Brincou no jardim.')).toBeVisible();
        await expect(history.getByText('Descansou após o passeio.')).toBeVisible();
        await expect(history.getByText('Bebeu água.')).toBeVisible();
    });
}

test('permite tentar novamente a consulta do histórico sem bloquear o feed', async ({ page }) => {
    const mock = await setup(page, [], true);
    await page.goto(`/monitor/feed?pet=${petId}`);
    const history = page.getByRole('region', { name: 'Observações registradas' });
    await expect(history.getByText('Não foi possível carregar as observações.')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Observações do dia' })).toBeEnabled();
    mock.allowObservations();
    await history.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(history.getByText('Nenhuma observação registrada hoje.')).toBeVisible();
});
