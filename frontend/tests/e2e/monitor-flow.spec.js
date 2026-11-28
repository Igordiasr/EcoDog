import { expect, test } from '@playwright/test';

const userId = '550e8400-e29b-41d4-a716-446655440000';
const petId = '550e8400-e29b-41d4-a716-446655440001';

test('check-in, rotina, observações e check-out usam os contratos do monitor', async ({ page }) => {
    const payload = Buffer.from(JSON.stringify({ sub: userId, roles: 'MONITOR', exp: Math.floor(Date.now() / 1000) + 600 })).toString('base64url');
    await page.addInitScript(token => sessionStorage.setItem('ecodog.auth.token', token), `header.${payload}.signature`);
    const calls = [], observations = [];
    const presence = { idAgendamento: 1, idPet: petId, nomePet: 'Luna', situacao: 'AGENDADO', dataEntrada: null, dataSaida: null };
    const activities = [
        { idParticipacaoDoPet: 10, nomeAtividade: 'Refeição', categoriaAtividade: 'ALIMENTAÇÃO', situacao: 'PENDENTE', observacao: '' },
        { idParticipacaoDoPet: 11, nomeAtividade: 'Circuito', categoriaAtividade: 'Exercício', situacao: 'PENDENTE', observacao: '' },
        { idParticipacaoDoPet: 13, nomeAtividade: 'Passeio', categoriaAtividade: 'Exercício', situacao: 'PENDENTE', observacao: '' },
    ];
    const medication = [{ idMedicacaoDoDia: 12, nomeMedicacao: 'Apoquel', status: 'PENDENTE', observacao: '' }];
    await page.route('http://localhost:8080/**', async route => {
        const request = route.request(), url = new URL(request.url());
        const headers = { 'access-control-allow-origin': 'http://localhost:5173', 'access-control-allow-methods': 'GET, POST, PUT, PATCH, OPTIONS', 'access-control-allow-headers': '*' };
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
        const method = request.method(), path = url.pathname;
        calls.push({ method, path, body: request.postDataJSON() });
        if (path.startsWith('/usuarios/')) return route.fulfill({ status: 403, headers, json: {} });
        if (path === '/checkin-checkout') return route.fulfill({ status: 200, headers, json: [presence] });
        if (path === '/checkin-checkout/1/check-in') {
            Object.assign(presence, { situacao: 'CONFIRMADO', dataEntrada: '2026-11-28T09:00:00' });
            return route.fulfill({ status: 204, headers });
        }
        if (path === '/checkin-checkout/1/check-out') {
            Object.assign(presence, { situacao: 'RETIRADO', dataSaida: '2026-11-28T17:00:00' });
            return route.fulfill({ status: 204, headers });
        }
        const feed = `/feed-monitor/pet/${petId}`;
        if (path === feed) return route.fulfill({ status: 200, headers, json: { nome: 'Luna', raca: 'SRD', nomeTutor: 'Ana', observacao: '' } });
        if (path === `${feed}/atividades`) return route.fulfill({ status: 200, headers, json: activities });
        if (path === `${feed}/medicacoes`) return route.fulfill({ status: 200, headers, json: medication });
        if (path === `${feed}/observacoes`) {
            observations.push(request.postDataJSON().observacao);
            return route.fulfill({ status: 201, headers, json: { observacao: observations.at(-1) } });
        }
        const id = Number(path.split('/').at(-1));
        if (path.startsWith(`${feed}/atividades/`)) {
            const item = activities.find(item => item.idParticipacaoDoPet === id);
            Object.assign(item, { situacao: request.postDataJSON().situacao, observacao: 'Sem observação' });
            return route.fulfill({ status: 200, headers, json: item });
        }
        if (path.startsWith(`${feed}/medicacoes/`)) {
            const item = medication.find(item => item.idMedicacaoDoDia === id);
            Object.assign(item, { status: request.postDataJSON().situacao, observacao: 'Sem observação' });
            return route.fulfill({ status: 200, headers, json: item });
        }
        return route.fulfill({ status: 404, headers, json: {} });
    });
    await page.goto('/monitor/check-in');
    let card = page.locator('[data-design-name="Painel"]').filter({ hasText: 'Luna' });
    await card.getByRole('button', { name: 'Registrar entrada' }).click();
    const checkin = page.getByRole('dialog', { name: 'Registrar entrada' });
    await checkin.getByLabel('Nome do responsável').fill('Teste UAT');
    await checkin.getByRole('button', { name: 'Confirmar', exact: true }).click();
    await expect(card.getByText('Em permanência')).toBeVisible();
    await card.getByRole('button', { name: 'Feed do Monitor' }).click();
    await expect(page.getByText('Apoquel').first()).toBeVisible();
    await expect(page.getByText('Medicação 1 e Medicação 2.')).toHaveCount(0);

    const meal = page.locator('[data-design-name="Registro de alimentação"]').filter({ hasText: 'Refeição' });
    await meal.getByLabel('Refeição', { exact: true }).selectOption({ label: 'Se alimentou' });
    await meal.locator('textarea').fill('Comeu bem');
    await meal.getByRole('button', { name: 'Salvar' }).click();
    const warning = page.getByRole('dialog', { name: 'Observação não preservada' });
    await expect(warning).toContainText('Nenhum resultado foi salvo ainda');
    expect(calls.filter(call => call.method === 'PUT')).toHaveLength(0);
    await warning.getByRole('button', { name: 'Preparar observação geral' }).click();
    const general = page.locator('[data-design-name="Observações gerais"]');
    await expect(general.locator('textarea')).toHaveValue('Refeição: Comeu bem');
    await general.getByRole('button', { name: 'Salvar' }).click();
    await expect.poll(() => observations.length).toBe(1);
    await expect(general.locator('textarea')).toHaveValue('');
    await general.locator('textarea').fill('Outra observação');
    await general.getByRole('button', { name: 'Salvar' }).click();
    await expect.poll(() => observations.length).toBe(2);
    await meal.getByRole('button', { name: 'Salvar' }).click();
    await expect(meal.getByText('Registro salvo • Se alimentou')).toBeVisible();

    const activity = page.locator('[data-design-name="Registro de rotina"]').filter({ hasText: 'Circuito' });
    await activity.getByLabel('Participação', { exact: true }).selectOption({ label: 'Participou' });
    await activity.getByRole('button', { name: 'Salvar' }).click();
    const med = page.locator('[data-design-name="Registro de rotina"]').filter({ hasText: 'Apoquel' });
    await med.getByLabel('Medicação', { exact: true }).selectOption({ label: 'Tomou' });
    await med.getByRole('button', { name: 'Salvar' }).click();
    await expect(med.getByText('Registro salvo • Tomou')).toBeVisible();
    const walk = page.locator('[data-design-name="Registro de rotina"]').filter({ hasText: 'Passeio' });
    await walk.getByLabel('Participação', { exact: true }).selectOption({ label: 'Não participou' });
    await walk.locator('textarea').fill('Estava descansando');
    await walk.getByRole('button', { name: 'Salvar' }).click();
    await expect(warning).toContainText('O resultado foi salvo, mas o servidor não preservou');
    await expect(warning.getByLabel('Observação geral')).toHaveValue('Passeio: Estava descansando');
    await warning.getByRole('button', { name: 'Preparar observação geral' }).click();
    await general.getByRole('button', { name: 'Salvar' }).click();
    await expect.poll(() => observations.length).toBe(3);
    await page.reload();
    await expect(page.getByText('Registro salvo • Se alimentou')).toBeVisible();
    await expect(page.getByText('Registro salvo • Participou')).toBeVisible();
    await expect(page.getByText('Registro salvo • Tomou')).toBeVisible();
    await page.goto('/monitor/check-in');
    card = page.locator('[data-design-name="Painel"]').filter({ hasText: 'Luna' });
    await card.getByRole('button', { name: 'Registrar saída' }).click();
    const checkout = page.getByRole('dialog', { name: 'Registrar saída' });
    await checkout.getByLabel('Nome do responsável').fill('Teste UAT');
    await checkout.getByRole('button', { name: 'Confirmar saída' }).click();
    await expect(card.getByText('Saída registrada', { exact: true }).first()).toBeVisible();
    expect(observations).toEqual(['Refeição: Comeu bem', 'Outra observação', 'Passeio: Estava descansando']);
});
