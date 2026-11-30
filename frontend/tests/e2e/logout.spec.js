import { expect, test } from '@playwright/test';

const id = '550e8400-e29b-41d4-a716-446655440000';
const cors = { 'access-control-allow-origin': 'http://localhost:5173', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const token = `header.${Buffer.from(JSON.stringify({ sub: id, roles: 'TUTOR', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.signature`;

async function openProfile(page, context) {
    await context.addCookies([{ name: 'refresh_token', value: 'sessao-de-teste', domain: 'localhost', path: '/auth', httpOnly: true, sameSite: 'Lax' }]);
    await page.addInitScript(value => {
        if (!sessionStorage.getItem('test-seeded')) {
            sessionStorage.setItem('test-seeded', '1');
            sessionStorage.setItem('ecodog.auth.token', value);
        }
    }, token);
    await page.route('**/tutores/**', route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        const profile = route.request().url().includes('/conta/');
        return route.fulfill({ status: 200, headers: cors, json: profile ? { idTutor: id, nome: 'Ana', sobrenome: 'Silva', email: 'ana@example.com' } : [] });
    });
    await page.goto('/tutor/pets');
    await page.getByRole('button', { name: 'Meus Dados' }).first().click();
    await expect(page.getByRole('button', { name: 'Sair da conta' })).toBeVisible();
}

test('ao sair envia o cookie e limpa os dados da sessão', async ({ page, context }) => {
    let request;
    await page.route('**/auth/sair', async route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        request = { method: route.request().method(), headers: await route.request().allHeaders() };
        return route.fulfill({ status: 204, headers: { ...cors, 'set-cookie': 'refresh_token=; Path=/auth; Max-Age=0; HttpOnly; SameSite=Lax' } });
    });
    await page.route('**/auth/atualizar', route => route.fulfill({ status: 401, headers: cors, json: {} }));
    await openProfile(page, context);
    await page.getByRole('button', { name: 'Sair da conta' }).click();
    await expect(page).toHaveURL(/\/entrar$/);
    expect(request.method).toBe('POST');
    expect(request.headers.cookie).toContain('refresh_token=sessao-de-teste');
    expect(await page.evaluate(() => sessionStorage.getItem('ecodog.auth.token'))).toBeNull();
    expect((await context.cookies('http://localhost:8080/auth/sair')).some(item => item.name === 'refresh_token')).toBe(false);
    await page.reload();
    await page.goto('/tutor/pets');
    await expect(page).toHaveURL(/\/entrar$/);
});

test('mantém a sessão e informa o usuário quando não consegue sair', async ({ page, context }) => {
    await page.route('**/auth/sair', route => route.fulfill({ status: 500, headers: cors, json: {} }));
    await openProfile(page, context);
    await page.getByRole('button', { name: 'Sair da conta' }).click();
    await expect(page.getByRole('alert')).toHaveText('Não foi possível sair da conta. Tente novamente.');
    await expect(page).toHaveURL(/\/tutor\/pets/);
    expect(await page.evaluate(() => sessionStorage.getItem('ecodog.auth.token'))).toBe(token);
    expect((await context.cookies('http://localhost:8080/auth/sair')).some(item => item.name === 'refresh_token')).toBe(true);
});
