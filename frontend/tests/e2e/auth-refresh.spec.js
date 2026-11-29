import { expect, test } from '@playwright/test';

const id = '550e8400-e29b-41d4-a716-446655440000';
const cors = { 'access-control-allow-origin': 'http://localhost:5173', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const jwt = expiresAt => `header.${Buffer.from(JSON.stringify({ sub: id, roles: 'TUTOR', exp: Math.floor(expiresAt / 1000) })).toString('base64url')}.signature`;

test('renova antes de dez minutos com o cookie e mantém a página aberta', async ({ page, context }) => {
    const now = Math.floor(Date.now() / 1000) * 1000;
    const initial = jwt(now + 600000), renewed = jwt(now + 1170000);
    await page.clock.install({ time: new Date(now) });
    await context.addCookies([{ name: 'refresh_token', value: 'cookie-inicial', domain: 'localhost', path: '/auth', httpOnly: true, sameSite: 'Lax' }]);
    await page.addInitScript(token => sessionStorage.setItem('ecodog.auth.token', token), initial);
    let refreshes = 0, cookie;
    await page.route('**/auth/atualizar', async route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        refreshes++; cookie = (await route.request().allHeaders()).cookie;
        return route.fulfill({ status: 200, headers: { ...cors, 'set-cookie': 'refresh_token=cookie-renovado; Path=/auth; HttpOnly; SameSite=Lax' }, json: { token: renewed } });
    });
    await page.route('**/tutores/**', route => route.fulfill({ status: 200, headers: cors, json: [] }));
    await page.goto('/tutor/pets');
    await expect(page).toHaveURL(/\/tutor\/pets/);
    await page.clock.fastForward(570000);
    await expect.poll(() => refreshes).toBe(1);
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem('ecodog.auth.token'))).toBe(renewed);
    expect(cookie).toContain('refresh_token=cookie-inicial');
    expect((await context.cookies('http://localhost:8080/auth/atualizar')).find(item => item.name === 'refresh_token').value).toBe('cookie-renovado');
    await expect(page).toHaveURL(/\/tutor\/pets/);
});

test('tenta novamente após uma falha temporária sem encerrar a sessão', async ({ page, context }) => {
    const now = Math.floor(Date.now() / 1000) * 1000;
    const initial = jwt(now + 600000), renewed = jwt(now + 1200000);
    await page.clock.install({ time: new Date(now) });
    await context.addCookies([{ name: 'refresh_token', value: 'cookie', domain: 'localhost', path: '/auth', httpOnly: true, sameSite: 'Lax' }]);
    await page.addInitScript(token => sessionStorage.setItem('ecodog.auth.token', token), initial);
    let attempts = 0;
    await page.route('**/auth/atualizar', route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        attempts++;
        return route.fulfill({ status: attempts === 1 ? 500 : 200, headers: cors, json: attempts === 1 ? {} : { token: renewed } });
    });
    await page.route('**/tutores/**', route => route.fulfill({ status: 200, headers: cors, json: [] }));
    await page.goto('/tutor/pets');
    await page.clock.fastForward(570000);
    await expect.poll(() => attempts).toBe(1);
    await expect(page).toHaveURL(/\/tutor\/pets/);
    await page.clock.fastForward(30000);
    await expect.poll(() => attempts).toBe(2);
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem('ecodog.auth.token'))).toBe(renewed);
    await expect(page).toHaveURL(/\/tutor\/pets/);
});

test('recupera o acesso ao abrir a página usando apenas o cookie', async ({ page, context }) => {
    const token = jwt(Date.now() + 600000);
    await context.addCookies([{ name: 'refresh_token', value: 'cookie', domain: 'localhost', path: '/auth', httpOnly: true, sameSite: 'Lax' }]);
    let cookie;
    await page.route('**/auth/atualizar', async route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        cookie = (await route.request().allHeaders()).cookie;
        return route.fulfill({ status: 200, headers: cors, json: { token } });
    });
    await page.route('**/tutores/**', route => route.fulfill({ status: 200, headers: cors, json: [] }));
    await page.goto('/tutor/pets');
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem('ecodog.auth.token'))).toBe(token);
    expect(cookie).toContain('refresh_token=cookie');
    await expect(page).toHaveURL(/\/tutor\/pets/);
});
