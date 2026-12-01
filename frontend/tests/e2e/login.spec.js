import { expect, test } from '@playwright/test';

const id = '550e8400-e29b-41d4-a716-446655440000';
const cors = { 'access-control-allow-origin': 'http://localhost:5173', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const token = `header.${Buffer.from(JSON.stringify({ sub: id, roles: 'TUTOR', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.signature`;

test.beforeEach(async ({ page }) => {
    await page.route('**/auth/atualizar', route => route.fulfill({ status: route.request().method() === 'OPTIONS' ? 204 : 401, headers: cors }));
});

test('login de tutor envia credenciais e mantém a sessão ao recarregar', async ({ page }) => {
    let body;
    await page.route('**/auth/login', route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        body = route.request().postDataJSON();
        return route.fulfill({ status: 200, headers: cors, json: { token } });
    });
    await page.route('**/tutores/**', route => route.fulfill({ status: 200, headers: cors, json: [] }));
    await page.goto('/entrar');
    await page.getByLabel('Email').fill('ana@example.com');
    await page.getByLabel('Senha', { exact: true }).fill('senha123');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/\/tutor\/pets$/);
    expect(body).toEqual({ email: 'ana@example.com', senha: 'senha123' });
    expect(await page.evaluate(() => sessionStorage.getItem('ecodog.auth.token'))).toBe(token);
    await page.reload();
    await expect(page).toHaveURL(/\/tutor\/pets$/);
});

test('credenciais inválidas exibem erro e permitem nova tentativa', async ({ page }) => {
    let calls = 0;
    await page.route('**/auth/login', route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        calls++;
        return route.fulfill({ status: 401, headers: cors, json: {} });
    });
    await page.goto('/entrar');
    await page.getByLabel('Email').fill('ana@example.com');
    await page.getByLabel('Senha', { exact: true }).fill('errada');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByText('E-mail ou senha inválidos.')).toBeVisible();
    await expect(page.getByLabel('Email')).toHaveValue('ana@example.com');
    await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeEnabled();
    expect(calls).toBe(1);
    expect(await page.evaluate(() => sessionStorage.getItem('ecodog.auth.token'))).toBeNull();
});

for (const path of ['/tutor/pets', '/monitor/check-in', '/admin/usuarios']) {
    test(`redireciona visitante não autenticado de ${path} para o login`, async ({ page }) => {
        await page.goto(path);
        await expect(page).toHaveURL(/\/entrar$/);
    });
}

test('sessão de tutor não acessa área administrativa', async ({ page }) => {
    await page.addInitScript(value => sessionStorage.setItem('ecodog.auth.token', value), token);
    await page.goto('/admin/usuarios');
    await expect(page).toHaveURL(/\/entrar$/);
});
