import { expect, test } from '@playwright/test';

const id = '550e8400-e29b-41d4-a716-446655440000';
const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const groups = [
    ['público', null, ['/', '/sobre', '/estrutura', '/entrar', '/cadastro', '/esqueceu-senha', '/redefinir-senha']],
    ['tutor', 'TUTOR', ['/tutor/pets', '/tutor/pets/novo', '/tutor/agendamento', '/tutor/diario']],
    ['monitor', 'MONITOR', ['/monitor/check-in', '/monitor/atividades', `/monitor/feed?pet=${id}`]],
    ['administrador', 'ADMINISTRADOR', ['/admin', '/admin/calendario', '/admin/usuarios', '/admin/clientes', '/admin/planos']],
];

for (const [group, role, paths] of groups) {
    for (const [device, width] of [['desktop', 1440], ['celular', 390]]) {
        test(`navegação acompanha a rolagem nas telas de ${group} no ${device}`, async ({ page }) => {
            await page.setViewportSize({ width, height: 700 });
            if (role) {
                const payload = Buffer.from(JSON.stringify({ sub: id, roles: role, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
                await page.addInitScript(token => sessionStorage.setItem('ecodog.auth.token', token), `header.${payload}.signature`);
            }
            await page.route(url => url.port === '8080', route => route.fulfill({ status: 500, headers, json: {} }));
            for (const path of paths) {
                await page.goto(path);
                const header = page.locator('.design-header, .registration-header').first();
                await expect(header).toBeVisible();
                await page.evaluate(() => { document.querySelector('.design-page, .registration-page, .forgot-password-page').style.minHeight = '2500px'; window.scrollTo(0, 500); });
                await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
                await expect.poll(async () => Math.round((await header.boundingBox()).y)).toBe(0);
                const trigger = page.getByRole('button', { name: 'Abrir menu' }).first();
                await trigger.click();
                const menu = page.getByRole('navigation', { name: 'Navegação principal' });
                await expect(menu).toBeInViewport();
                await expect(menu.getByRole('button').first()).toBeVisible();
                await page.keyboard.press('Escape');
                await expect(menu).toHaveCount(0);
            }
        });
    }
}
