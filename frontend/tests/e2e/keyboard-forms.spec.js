import { expect, test } from '@playwright/test';

const id = '550e8400-e29b-41d4-a716-446655440000';
const cors = { 'access-control-allow-origin': 'http://localhost:5173', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const token = `header.${Buffer.from(JSON.stringify({ sub: id, roles: 'TUTOR', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.signature`;

test.beforeEach(async ({ page }) => {
    await page.route('**/auth/atualizar', route => route.fulfill({ status: route.request().method() === 'OPTIONS' ? 204 : 401, headers: cors }));
});

for (const [device, width] of [['desktop', 1440], ['celular', 390]]) test.describe(device, () => {
test.use({ viewport: { width, height: 800 } });

test('login: navega com Tab e envia uma vez com Enter', async ({ page }) => {
    const requests = [];
    await page.route('**/auth/login', route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        requests.push(route.request().postDataJSON());
        return route.fulfill({ status: 200, headers: cors, json: { token } });
    });
    await page.route('**/tutores/**', route => route.fulfill({ status: 200, headers: cors, json: [] }));
    await page.goto('/entrar');
    await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Ir para o conteúdo' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Abrir menu' })).toBeFocused();
    await page.keyboard.press('Tab');
    const email = page.getByLabel(/^e-?mail$/i);
    const password = page.getByLabel('Senha', { exact: true });
    await expect(email).toBeFocused();
    await expect(email).toHaveAttribute('autocomplete', 'email');
    await page.keyboard.type('ana@example.com');
    await page.keyboard.press('Tab');
    await expect(password).toBeFocused();
    await expect(password).toHaveAttribute('autocomplete', 'current-password');
    await page.keyboard.press('Shift+Tab');
    await expect(email).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.type('senha123');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/tutor\/pets$/);
    expect(requests).toEqual([{ email: 'ana@example.com', senha: 'senha123' }]);
});

test('login: Enter respeita validação e informa erro da API', async ({ page }) => {
    let calls = 0;
    await page.route('**/auth/login', route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        calls++;
        return route.fulfill({ status: 401, headers: cors, json: {} });
    });
    await page.goto('/entrar');
    await page.getByLabel(/^e-?mail$/i).fill('ana@example.com');
    await page.getByLabel(/^e-?mail$/i).press('Enter');
    expect(calls).toBe(0);
    await expect(page.getByLabel('Senha', { exact: true })).toBeFocused();
    await page.keyboard.type('senha-incorreta');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('alert')).toContainText('E-mail ou senha inválidos.');
    expect(calls).toBe(1);
});

test('cadastro: percorre os campos e envia as duas etapas com Enter', async ({ page }) => {
    const requests = [];
    await page.route('**/viacep.com.br/**', route => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { erro: true } }));
    await page.route('**/auth/cadastrar', route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        requests.push(route.request().postDataJSON());
        return route.fulfill({ status: 201, headers: cors, json: { id, nome: 'Ana', email: 'ana@example.com' } });
    });
    await page.goto('/cadastro');
    await expect(page.getByLabel('Nome', { exact: true })).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Ir para o conteúdo' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Abrir menu' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'EcoDog Park' })).toBeFocused();
    const personal = [['Nome', 'Ana'], ['Sobrenome', 'Silva'], ['E-mail', 'ana@example.com'], ['Telefone com DDD', '11912345678'], ['CPF', '52998224725'], ['Senha', 'senha123'], ['Confirmação de senha', 'senha123']];
    for (const [label, value] of personal) {
        await page.keyboard.press('Tab');
        await expect(page.getByLabel(label, { exact: true })).toBeFocused();
        await page.keyboard.type(value);
    }
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status').filter({ hasText: 'Etapa 2 de 2' })).toBeVisible();
    expect(requests).toHaveLength(0);
    await expect(page.getByRole('heading', { name: 'Cadastro' })).toBeFocused();
    const address = [['CEP', '01001000'], ['Rua / Logradouro', 'Praça da Sé'], ['Número', '10'], ['Complemento (opcional)', ''], ['Bairro', 'Sé'], ['Cidade', 'São Paulo']];
    for (const [label, value] of address) {
        await page.keyboard.press('Tab');
        await expect(page.getByLabel(label, { exact: true })).toBeFocused();
        if (value) await page.keyboard.type(value);
    }
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/entrar$/);
    expect(requests).toHaveLength(1);
    expect(requests[0].endereco).toEqual({ cep: '01001000', rua: 'Praça da Sé', numero: '10', complemento: '', bairro: 'Sé', cidade: 'São Paulo' });
});
});
