import { expect, test } from '@playwright/test';

const tutor = '550e8400-e29b-41d4-a716-446655440000';
const pet = '550e8400-e29b-41d4-a716-446655440001';
const headers = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, PUT, PATCH, OPTIONS', 'access-control-allow-headers': '*' };

test.beforeEach(async ({ page }) => {
    const payload = Buffer.from(JSON.stringify({ sub: tutor, roles: 'ADMINISTRADOR', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    await page.addInitScript(token => sessionStorage.setItem('ecodog.auth.token', token), `header.${payload}.signature`);
});

test('consulta, vincula, edita valor e altera situação usando o contrato da API', async ({ page }) => {
    const writes = [];
    const searches = [];
    await page.route('**/gerenciamento-clientes**', async route => {
        const request = route.request();
        const url = new URL(request.url());
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
        if (request.method() !== 'GET') {
            writes.push({ path: url.pathname, method: request.method(), body: request.postDataJSON() });
            return route.fulfill(request.method() === 'POST' ? { status: 201, headers, json: { idContrato: 5 } } : { status: 204, headers });
        }
        if (url.pathname.endsWith('/tutores')) return route.fulfill({ headers, json: [{ idTutor: tutor, nome: 'Ana', sobrenome: 'Silva' }] });
        if (url.pathname.endsWith('/pets')) return route.fulfill({ headers, json: [{ idPet: pet, nome: 'Bob' }] });
        if (url.pathname.endsWith('/planos')) return route.fulfill({ headers, json: [{ idServico: 2, nome: 'Creche', categoria: 'CRECHE', frequencia: '2', valor: 300 }] });
        searches.push([url.searchParams.get('pesquisa'), url.searchParams.get('pagina')]);
        if (url.searchParams.get('pagina') === '2') return route.fulfill({ status: 204, headers });
        if (url.searchParams.get('pagina') === '1') return route.fulfill({ headers, json: [{ idPet: tutor, nomePet: 'Mel', tutor: 'João', contratos: [] }] });
        return route.fulfill({ headers, json: [{ idPet: pet, nomePet: 'Bob', tutor: 'Ana Silva', contratos: [{ idContrato: 5, servico: 'CRECHE', modalidade: 'PLANO', valor: 300, dataInicio: '2026-12-01', dataFim: null, diasSemana: ['SEGUNDA', 'QUARTA'], situacao: 'ATIVO' }] }] });
    });
    await page.goto('/admin/clientes');
    await expect(page.getByText('Tutor: Ana Silva')).toBeVisible();
    const petRow = page.locator('details.client-card').filter({ hasText: 'Tutor: Ana Silva' });
    await expect(petRow).not.toHaveAttribute('open');
    await petRow.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(petRow).toHaveAttribute('open', '');
    await expect(petRow.getByText('Período: 01/12/2026 — Não informado')).toBeVisible();
    await petRow.locator('summary').click();
    await expect(petRow).not.toHaveAttribute('open');
    await page.getByRole('searchbox').fill('Bob');
    await expect.poll(() => searches.some(([search]) => search === 'Bob')).toBe(true);
    await page.getByRole('button', { name: 'Próxima' }).click();
    await expect(page.getByText('Tutor: João')).toBeVisible();
    await expect.poll(() => searches.some(([search, page]) => search === 'Bob' && page === '2')).toBe(true);
    await expect(page.getByRole('button', { name: 'Próxima' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Anterior' }).click();
    await page.getByRole('button', { name: 'Vincular serviço' }).click();
    const link = page.getByRole('dialog', { name: 'Vincular serviço' });
    await link.getByRole('combobox', { name: 'Tutor', exact: true }).selectOption(tutor);
    await link.getByRole('combobox', { name: 'Pet', exact: true }).selectOption(pet);
    await link.getByRole('combobox', { name: 'Serviço', exact: true }).selectOption('2');
    await link.getByLabel('Valor acordado (R$)').fill('300,50');
    await link.getByLabel('Data de início').fill('2026-12-01');
    await link.getByLabel('Segunda').check();
    await link.getByLabel('Quarta').check();
    await link.getByRole('button', { name: 'Vincular', exact: true }).click();
    await expect(page.getByText('Serviço vinculado com sucesso.')).toBeVisible();
    expect(writes[0]).toEqual({ path: '/gerenciamento-clientes/contratos', method: 'POST', body: { idTutor: tutor, idPet: pet, idServico: 2, valor: 300.5, dataInicio: '2026-12-01', dataFim: null, diasSemana: ['SEGUNDA', 'QUARTA'] } });
    await expect(petRow).toBeVisible();
    await petRow.locator('summary').click();
    await page.getByRole('button', { name: 'Editar valor' }).click();
    const edit = page.getByRole('dialog', { name: 'Editar valor do contrato' });
    await edit.getByLabel('Valor (R$)').fill('1.350,50');
    await edit.getByLabel('Valor (R$)').press('Tab');
    await expect(edit.getByLabel('Valor (R$)')).toHaveValue('R$ 1.350,50');
    await edit.getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.getByText('Valor atualizado com sucesso.')).toBeVisible();
    expect(writes[1].body).toEqual({ valor: 1350.5 });
    await expect(petRow).toBeVisible();
    await petRow.locator('summary').click();
    await page.getByRole('button', { name: 'Alterar situação' }).click();
    const status = page.getByRole('dialog', { name: 'Alterar situação do contrato' });
    await status.getByLabel('Situação').selectOption('ENCERRADO');
    await status.getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.getByText('Situação atualizada com sucesso.')).toBeVisible();
    expect(writes[2]).toEqual({ path: '/gerenciamento-clientes/contratos/5/status', method: 'PATCH', body: { situacao: 'ENCERRADO' } });
});

test('cabeçalho usa menu e perfil compartilhados', async ({ page }) => {
    await page.route('**/gerenciamento-clientes**', route => route.fulfill({ status: 204, headers }));
    await page.route(`**/usuarios/administradores/${tutor}`, route => route.fulfill({ headers, json: { id: tutor, nome: 'Ana', sobrenome: 'Silva', email: 'ana@example.com', telefone: '11912345678' } }));
    await page.goto('/admin/clientes');
    await expect(page.getByRole('button', { name: 'Meus Dados' })).toBeVisible();
    await page.getByRole('button', { name: 'Meus Dados' }).click();
    await expect(page.getByText('ana@example.com')).toBeVisible();
    await page.getByRole('button', { name: 'Fechar' }).first().click();
    await page.getByRole('button', { name: 'Abrir menu' }).click();
    await expect(page.getByRole('button', { name: 'Abrir menu' })).toHaveAttribute('aria-expanded', 'true');
});

test('oculta próxima página vazia e permite tentar novamente quando a verificação falha', async ({ page }) => {
    let failNext = true;
    await page.route('**/gerenciamento-clientes**', route => {
        const url = new URL(route.request().url());
        if (url.searchParams.get('pagina') === '1') return route.fulfill(failNext ? { status: 500, headers, json: {} } : { status: 204, headers });
        return route.fulfill({ headers, json: [{ idPet: pet, nomePet: 'Bob', tutor: 'Ana', contratos: [] }] });
    });
    await page.goto('/admin/clientes');
    await expect(page.getByText('Tutor: Ana')).toBeVisible();
    await expect(page.getByRole('alert')).toContainText('Não foi possível verificar se há mais clientes.');
    await expect(page.getByRole('button', { name: 'Próxima' })).toHaveCount(0);
    failNext = false;
    const nextResponse = page.waitForResponse(response => new URL(response.url()).searchParams.get('pagina') === '1' && response.status() === 204);
    await page.getByRole('button', { name: 'Tentar novamente' }).click();
    await nextResponse;
    await expect(page.getByText('Tutor: Ana')).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Próxima' })).toHaveCount(0);
});

test('mostra erro e permite nova tentativa sem dados fictícios no celular', async ({ page }) => {
    let fail = true;
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/gerenciamento-clientes**', route => route.fulfill(fail ? { status: 500, headers, json: {} } : { status: 204, headers }));
    await page.goto('/admin/clientes');
    await expect(page.getByRole('alert')).toBeVisible();
    fail = false;
    await page.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(page.getByText('Nenhum cliente encontrado.')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('cartões de pets abrem independentemente e cabem na tela móvel', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/gerenciamento-clientes**', route => route.fulfill({ headers, json: [
        { idPet: pet, nomePet: 'Bob', tutor: 'Ana Silva', contratos: [{ idContrato: 5, servico: 'HOTEL', modalidade: 'DIARIA', valor: 150, dataInicio: '2026-12-01', dataFim: '2026-12-02', quantidadeDiarias: 2, situacao: 'ATIVO' }] },
        { idPet: tutor, nomePet: 'Mel', tutor: 'João', contratos: [] },
    ] }));
    await page.goto('/admin/clientes');
    const bob = page.locator('details.client-card').filter({ hasText: 'Tutor: Ana Silva' });
    const mel = page.locator('details.client-card').filter({ hasText: 'Tutor: João' });
    await bob.locator('summary').click();
    await expect(bob.getByText('2 diárias')).toBeVisible();
    await expect(mel).not.toHaveAttribute('open');
    await mel.locator('summary').click();
    await expect(mel.getByText('Sem contratos vigentes.')).toBeVisible();
    await expect(bob).toHaveAttribute('open', '');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('preserva o vínculo após erro e exige data final para hotel', async ({ page }) => {
    let sent;
    await page.route('**/gerenciamento-clientes**', route => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
        if (request.method() === 'POST') { sent = request.postDataJSON(); return route.fulfill({ status: 409, headers, json: {} }); }
        if (path.endsWith('/tutores')) return route.fulfill({ headers, json: [{ idTutor: tutor, nome: 'Ana' }] });
        if (path.endsWith('/pets')) return route.fulfill({ headers, json: [{ idPet: pet, nome: 'Bob' }] });
        if (path.endsWith('/planos')) return route.fulfill({ headers, json: [{ idServico: 3, nome: 'Hotel', categoria: 'HOTEL', valor: 150 }] });
        return route.fulfill({ status: 204, headers });
    });
    await page.goto('/admin/clientes');
    await page.getByRole('button', { name: 'Vincular serviço' }).click();
    const dialog = page.getByRole('dialog', { name: 'Vincular serviço' });
    await dialog.getByRole('combobox', { name: 'Tutor' }).selectOption(tutor);
    await dialog.getByRole('combobox', { name: 'Pet' }).selectOption(pet);
    await dialog.getByRole('combobox', { name: 'Serviço' }).selectOption('3');
    await dialog.getByLabel('Data de início').fill('2026-12-01');
    await expect(dialog.getByLabel('Data de fim')).toHaveAttribute('required', '');
    await dialog.getByLabel('Data de fim').fill('2026-12-02');
    await dialog.getByRole('button', { name: 'Vincular', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText('conflito');
    await expect(dialog.getByLabel('Data de fim')).toHaveValue('2026-12-02');
    expect(sent).toEqual({ idTutor: tutor, idPet: pet, idServico: 3, valor: 150, diasSemana: [], dataInicio: '2026-12-01', dataFim: '2026-12-02' });
});
