import { expect, test } from '@playwright/test';

const petId = '550e8400-e29b-41d4-a716-446655440000';
const secondPetId = '550e8400-e29b-41d4-a716-446655440001';
const headers = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS', 'access-control-allow-headers': '*' };

test.beforeEach(async ({ page }) => {
    const payload = Buffer.from(JSON.stringify({ sub: petId, roles: 'MONITOR', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    await page.addInitScript(token => sessionStorage.setItem('ecodog.auth.token', token), `header.${payload}.signature`);
    await page.route('**/usuarios/conta', route => route.fulfill({ headers, json: { id: petId, nome: 'Ana', sobrenome: 'Silva', email: 'ana@example.com', telefone: '11912345678' } }));
    await page.route('**/checkin-checkout**', route => route.fulfill({ status: 200, headers, json: [
        { idAgendamento: 1, idPet: petId, nomePet: 'Mel', situacao: 'CONFIRMADO', dataEntrada: '2026-11-30T09:00:00' },
        { idAgendamento: 2, idPet: secondPetId, nomePet: 'Bob', situacao: 'AGENDADO' },
    ] }));
    await page.route('**/feed-monitor/pet/**', route => {
        const path = new URL(route.request().url()).pathname;
        const json = path.endsWith('/observacoes') ? [] : path.endsWith('/atividades') ? [{ idParticipacaoDoPet: 1, nomeAtividade: 'Passeio', situacao: 'PENDENTE' }]
            : path.endsWith('/medicacoes') ? [{ idMedicacaoDoDia: 1, nomeMedicacao: 'Vitamina', status: 'PENDENTE' }] : { nome: 'Mel', raca: 'Labrador', nomeTutor: 'Ana' };
        return route.fulfill({ status: 200, headers, json });
    });
    await page.route(url => url.port === '8080' && url.pathname === '/atividades', route => route.fulfill({ status: 200, headers, json: { data: '2026-11-30', atividadesDoDia: [
        { idAtividadeDoDia: 1, nome: 'Passeio', descricao: 'Passeio pelo jardim', horaInicio: '09:00:00', horaFim: '10:00:00', situacao: 'PENDENTE', grupos: [{ grupo: 1, petsDoGrupo: [{ idPet: petId, nome: 'Mel', idParticipacaoDoPet: 1, idAgendamento: 1 }] }] },
    ] } }));
});

for (const [device, width] of [['desktop', 1440], ['mobile', 390]]) {
    test(`controles do monitor são identificáveis e operáveis no ${device}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/monitor/check-in');
        const menu = page.getByRole('button', { name: 'Abrir menu' });
        await menu.focus();
        await page.keyboard.press('Enter');
        await expect(menu).toHaveAttribute('aria-expanded', 'true');
        await page.keyboard.press('Escape');
        await expect(menu).toBeFocused();
        await expect(menu).toHaveAttribute('aria-expanded', 'false');
        const checkIn = page.getByRole('button', { name: 'Registrar entrada • Bob' });
        await checkIn.focus();
        await page.keyboard.press('Enter');
        await expect(page.getByRole('dialog', { name: 'Registrar entrada' })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(checkIn).toBeFocused();

        await page.goto('/monitor/atividades');
        const activities = page.locator('[data-design-name="Atividades"]');
        await expect(activities.getByText('Passeio', { exact: true }).first()).toBeVisible();
        const activityContents = await activities.innerText();
        await page.getByRole('button', { name: 'Meus Dados' }).first().click();
        await expect(page.getByRole('dialog', { name: 'Meu Perfil' })).toBeVisible();
        expect(await activities.innerText()).toBe(activityContents);
        await page.keyboard.press('Escape');
        expect(await activities.innerText()).toBe(activityContents);
        const details = page.getByRole('button', { name: 'Detalhes • Mel' });
        await details.focus();
        await page.keyboard.press('Enter');
        await expect(page.getByRole('dialog', { name: 'Detalhes de Mel' })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(details).toBeFocused();

        await page.goto(`/monitor/feed?pet=${petId}`);
        await expect(page.getByRole('combobox', { name: 'Participação • Passeio' })).toBeVisible();
        await expect(page.getByRole('combobox', { name: 'Medicação • Vitamina' })).toBeVisible();
        await expect(page.locator('[data-design-name="Cuidados"]').getByText('Vitamina', { exact: true })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Salvar • Passeio' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Salvar • observações gerais' })).toBeVisible();
        const observation = page.getByRole('textbox', { name: 'Observações do dia' });
        await observation.focus();
        expect(await observation.evaluate(element => getComputedStyle(element).outlineStyle)).not.toBe('none');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
}
