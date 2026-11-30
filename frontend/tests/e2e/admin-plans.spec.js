import { expect, test } from '@playwright/test';

const id = '550e8400-e29b-41d4-a716-446655440000';
const services = [
    { idServico: 2, nome: 'Creche mensal', categoria: 'CRECHE', modalidade: 'PLANO', frequencia: '2', valor: 500, status: true },
    { idServico: 3, nome: 'Hotel por dia', categoria: 'HOTEL', modalidade: 'DIARIA', frequencia: null, valor: 100, status: false },
];

test.beforeEach(async ({ page }) => {
    const payload = Buffer.from(JSON.stringify({ sub: id, roles: 'ADMINISTRADOR', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    await page.addInitScript(token => sessionStorage.setItem('ecodog.auth.token', token), `header.${payload}.signature`);
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`lista serviços reais e permite buscar em ${viewport.width}px`, async ({ page }) => {
        await page.setViewportSize(viewport);
        let authorization;
        await page.route('**/dashboard/servicos', route => {
            authorization = route.request().headers().authorization;
            return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, json: services });
        });
        await page.goto('/admin/planos');
        const list = page.getByRole('region', { name: 'Serviços cadastrados' });
        await expect(list.getByText('Creche mensal')).toBeVisible();
        await expect(list.getByText('Hotel por dia')).toBeVisible();
        await expect(list.getByText('R$ 500,00')).toBeVisible();
        await expect(list.getByText('Inativo', { exact: true })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Criar plano', exact: true })).toBeVisible();
        await expect(list.getByRole('button', { name: 'Editar plano Creche mensal' })).toBeVisible();
        await expect(list.getByRole('switch', { name: 'Ativar plano Creche mensal' })).toBeChecked();
        await expect(list.getByRole('button', { name: 'Editar serviço Hotel por dia' })).toBeVisible();
        await expect(page.getByText('8 diárias')).toHaveCount(0);
        expect(authorization).toMatch(/^Bearer /);
        await list.getByRole('searchbox', { name: 'Buscar serviços' }).fill('creche');
        await expect(list.getByText('Creche mensal')).toBeVisible();
        await expect(list.getByText('Hotel por dia')).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
}

test('cria, edita e altera a situação de planos', async ({ page }) => {
    let records = services.map(service => ({ ...service }));
    const writes = [];
    await page.route('**/dashboard/servicos', route => route.fulfill({ json: records, headers: { 'access-control-allow-origin': '*' } }));
    await page.route('**/servicos**', async route => {
        const request = route.request();
        if (new URL(request.url()).pathname === '/dashboard/servicos') return route.fallback();
        const body = request.postDataJSON();
        writes.push({ method: request.method(), url: request.url(), body, authorization: request.headers().authorization });
        if (request.method() === 'POST') records.push({ idServico: 4, ...body });
        if (request.method() === 'PUT') records = records.map(item => item.idServico === 2 ? { ...item, ...body } : item);
        if (request.method() === 'PATCH') records = records.map(item => item.idServico === 2 ? { ...item, ...body } : item);
        await route.fulfill({ status: request.method() === 'POST' ? 201 : 200, json: {}, headers: { 'access-control-allow-origin': '*' } });
    });
    await page.goto('/admin/planos');
    await page.getByRole('button', { name: 'Criar plano', exact: true }).click();
    const create = page.getByRole('dialog', { name: 'Criar plano' });
    await create.getByLabel('Nome do plano').fill('Novo plano');
    await create.getByLabel('Frequência (dias por semana)').fill('3');
    await create.getByLabel('Valor (R$)').fill('250,50');
    await create.getByLabel('Valor (R$)').press('Tab');
    await expect(create.getByLabel('Valor (R$)')).toHaveValue('R$ 250,50');
    await create.getByRole('button', { name: 'Salvar plano' }).click();
    await expect(page.getByText('Plano criado com sucesso.')).toBeVisible();
    await expect(page.getByText('Novo plano')).toBeVisible();
    expect(writes[0].body).toEqual({ nome: 'Novo plano', categoria: 'CRECHE', modalidade: 'PLANO', frequencia: '3', valor: 250.5, status: true });
    expect(writes[0].authorization).toMatch(/^Bearer /);

    await page.getByRole('button', { name: 'Editar plano Creche mensal' }).click();
    const edit = page.getByRole('dialog', { name: 'Editar plano' });
    await expect(edit.getByLabel('Nome do plano')).toHaveValue('Creche mensal');
    await edit.getByLabel('Nome do plano').fill('Creche atualizada');
    await edit.getByRole('button', { name: 'Salvar plano' }).click();
    await expect(page.getByText('Plano atualizado com sucesso.')).toBeVisible();
    await expect(page.getByText('Creche atualizada')).toBeVisible();
    expect(writes[1]).toMatchObject({ method: 'PUT', body: { nome: 'Creche atualizada', categoria: 'CRECHE', modalidade: 'PLANO', frequencia: '2', valor: 500 } });
    expect(writes[1].url).toMatch(/\/servicos\/2$/);
    const toggle = page.getByRole('switch', { name: 'Ativar plano Creche atualizada' });
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    expect(writes[2]).toMatchObject({ method: 'PATCH', body: { status: false } });
    expect(writes[2].url).toMatch(/\/servicos\/2\/status$/);
});

test('mantém os dados e mostra erro quando a alteração falha', async ({ page }) => {
    await page.route('**/dashboard/servicos', route => route.fulfill({ json: services, headers: { 'access-control-allow-origin': '*' } }));
    await page.route('**/servicos/2/status', route => route.fulfill({ status: 500, json: {}, headers: { 'access-control-allow-origin': '*' } }));
    await page.goto('/admin/planos');
    const toggle = page.getByRole('switch', { name: 'Ativar plano Creche mensal' });
    await toggle.click();
    await expect(page.getByRole('region', { name: 'Serviços cadastrados' }).getByRole('alert')).toBeVisible();
    await expect(toggle).toBeChecked();
});

test('altera a situação de serviços de hotel e day use', async ({ page }) => {
    const catalog = [
        { idServico: 3, nome: 'Hotel por dia', categoria: 'HOTEL', modalidade: 'DIARIA', frequencia: null, valor: 100, status: true },
        { idServico: 4, nome: 'Day use avulso', categoria: 'DAYUSE', modalidade: 'AVULSA', frequencia: null, valor: 80, status: true },
    ];
    const requests = [];
    await page.route('**/dashboard/servicos', route => route.fulfill({ json: catalog, headers: { 'access-control-allow-origin': '*' } }));
    await page.route('**/servicos/*/status', route => {
        requests.push({ url: route.request().url(), method: route.request().method(), body: route.request().postDataJSON() });
        return route.fulfill({ json: {}, headers: { 'access-control-allow-origin': '*' } });
    });
    await page.goto('/admin/planos');
    for (const name of ['Hotel por dia', 'Day use avulso']) {
        const toggle = page.getByRole('switch', { name: `Ativar serviço ${name}` });
        await expect(toggle).toBeChecked();
        await toggle.click();
        await expect(toggle).not.toBeChecked();
        await toggle.click();
        await expect(toggle).toBeChecked();
    }
    expect(requests.map(({ url, method, body }) => ({ id: new URL(url).pathname, method, body }))).toEqual([
        { id: '/servicos/3/status', method: 'PATCH', body: { status: false } },
        { id: '/servicos/3/status', method: 'PATCH', body: { status: true } },
        { id: '/servicos/4/status', method: 'PATCH', body: { status: false } },
        { id: '/servicos/4/status', method: 'PATCH', body: { status: true } },
    ]);
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`edita somente nome e valor de hotel e day use em ${viewport.width}px`, async ({ page }) => {
        await page.setViewportSize(viewport);
        let records = [
            { idServico: 3, nome: 'Hotel por dia', categoria: 'HOTEL', modalidade: 'DIARIA', frequencia: '1', valor: 100, status: true },
            { idServico: 4, nome: 'Day use avulso', categoria: 'DAYUSE', modalidade: 'AVULSA', frequencia: '2', valor: 80, status: false },
        ];
        const writes = [];
        await page.route('**/dashboard/servicos', route => route.fulfill({ json: records, headers: { 'access-control-allow-origin': '*' } }));
        await page.route('**/servicos/*', route => {
            const request = route.request();
            const id = Number(new URL(request.url()).pathname.split('/').pop());
            const body = request.postDataJSON();
            writes.push({ id, method: request.method(), body });
            records = records.map(item => item.idServico === id ? { ...item, ...body } : item);
            return route.fulfill({ json: {}, headers: { 'access-control-allow-origin': '*' } });
        });
        await page.goto('/admin/planos');
        for (const [name, updated, value] of [['Hotel por dia', 'Hotel atualizado', '120'], ['Day use avulso', 'Day use atualizado', '95']]) {
            await page.getByRole('button', { name: `Editar serviço ${name}` }).click();
            const dialog = page.getByRole('dialog', { name: 'Editar serviço' });
            await expect(dialog.getByLabel('Categoria')).toHaveCount(0);
            await expect(dialog.getByLabel('Frequência (dias por semana)')).toHaveCount(0);
            await dialog.getByLabel('Nome do plano').fill(updated);
            await dialog.getByLabel('Valor (R$)').fill(value);
            await dialog.getByRole('button', { name: 'Salvar serviço' }).click();
            await expect(page.getByText(updated)).toBeVisible();
        }
        expect(writes).toEqual([
            { id: 3, method: 'PUT', body: { nome: 'Hotel atualizado', categoria: 'HOTEL', modalidade: 'DIARIA', frequencia: '1', valor: 120 } },
            { id: 4, method: 'PUT', body: { nome: 'Day use atualizado', categoria: 'DAYUSE', modalidade: 'AVULSA', frequencia: '2', valor: 95 } },
        ]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
}

test('prioriza hotel e serviços sem frequência e exibe a modalidade como alternativa', async ({ page }) => {
    const catalog = [
        { idServico: 1, nome: 'Creche', categoria: 'CRECHE', modalidade: 'PLANO', frequencia: '2', valor: 500, status: true },
        { idServico: 2, nome: 'Day use', categoria: 'DAYUSE', modalidade: 'AVULSA', frequencia: ' ', valor: 80, status: true },
        { idServico: 3, nome: 'Hotel', categoria: 'HOTEL', modalidade: 'DIARIA', frequencia: null, valor: 100, status: true },
        { idServico: 4, nome: 'Outro', categoria: 'CRECHE', modalidade: null, frequencia: null, valor: 100, status: true },
    ];
    await page.route('**/dashboard/servicos', route => route.fulfill({ json: catalog, headers: { 'access-control-allow-origin': '*' } }));
    await page.goto('/admin/planos');
    const rows = page.getByRole('region', { name: 'Serviços cadastrados' }).locator('tbody tr');
    await expect(rows).toHaveCount(4);
    await expect(rows.nth(0).locator('[data-label="Nome"]')).toHaveText('Hotel');
    await expect(rows.nth(1).locator('[data-label="Nome"]')).toHaveText('Day use');
    await expect(rows.nth(2).locator('[data-label="Nome"]')).toHaveText('Outro');
    await expect(rows.nth(3).locator('[data-label="Nome"]')).toHaveText('Creche');
    await expect(rows.nth(0).locator('[data-label="Frequência"]')).toHaveText('DIARIA');
    await expect(rows.nth(1).locator('[data-label="Frequência"]')).toHaveText('AVULSA');
    await expect(rows.nth(2).locator('[data-label="Frequência"]')).toHaveText('Não informado');
    await expect(rows.nth(3).locator('[data-label="Frequência"]')).toHaveText('2');
});

test('não inventa frequência quando o backend não a fornece', async ({ page }) => {
    let writes = 0;
    await page.route('**/dashboard/servicos', route => route.fulfill({ json: services, headers: { 'access-control-allow-origin': '*' } }));
    await page.route('**/servicos/3', route => { writes++; return route.fulfill({ json: {}, headers: { 'access-control-allow-origin': '*' } }); });
    await page.goto('/admin/planos');
    await page.getByRole('button', { name: 'Editar serviço Hotel por dia' }).click();
    const dialog = page.getByRole('dialog', { name: 'Editar serviço' });
    await dialog.getByLabel('Nome do plano').fill('Hotel atualizado');
    await dialog.getByRole('button', { name: 'Salvar serviço' }).click();
    await expect(dialog.getByRole('alert')).toContainText('o sistema exige modalidade e frequência válidas');
    await expect(dialog.getByLabel('Nome do plano')).toHaveValue('Hotel atualizado');
    expect(writes).toBe(0);
});

test('exibe erro de gravação e preserva o formulário no celular', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/dashboard/servicos', route => route.fulfill({ json: services, headers: { 'access-control-allow-origin': '*' } }));
    await page.route('**/servicos', route => route.request().method() === 'POST' ? route.fulfill({ status: 500, json: {}, headers: { 'access-control-allow-origin': '*' } }) : route.fallback());
    await page.goto('/admin/planos');
    await page.getByRole('button', { name: 'Criar plano', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Criar plano' });
    await dialog.getByLabel('Nome do plano').fill('Plano teste');
    await dialog.getByLabel('Frequência (dias por semana)').fill('2');
    await dialog.getByLabel('Valor (R$)').fill('100');
    await dialog.getByRole('button', { name: 'Salvar plano' }).click();
    await expect(dialog.getByRole('alert')).toBeVisible();
    await expect(dialog.getByLabel('Nome do plano')).toHaveValue('Plano teste');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await dialog.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dialog).toHaveCount(0);
});

test('permite nova tentativa após erro e apresenta lista vazia', async ({ page }) => {
    let retry = false;
    await page.route('**/dashboard/servicos', route => {
        return route.fulfill({ status: retry ? 200 : 500, headers: { 'access-control-allow-origin': '*' }, json: retry ? [] : {} });
    });
    await page.goto('/admin/planos');
    const list = page.getByRole('region', { name: 'Serviços cadastrados' });
    await expect(list.getByRole('alert')).toBeVisible();
    retry = true;
    await list.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(list.getByText('Nenhum serviço cadastrado.')).toBeVisible();
});
