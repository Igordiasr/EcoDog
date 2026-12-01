import { expect, test } from '@playwright/test';

const id = '550e8400-e29b-41d4-a716-446655440000';
const groups = [
    ['público', null, ['/', '/sobre', '/estrutura', '/entrar', '/cadastro', '/esqueceu-senha', '/redefinir-senha']],
    ['tutor', 'TUTOR', ['/tutor/pets', '/tutor/pets/novo', '/tutor/agendamento', '/tutor/diario']],
    ['monitor', 'MONITOR', ['/monitor/check-in', '/monitor/atividades', '/monitor/feed']],
    ['administrador', 'ADMINISTRADOR', ['/admin', '/admin/calendario', '/admin/usuarios', '/admin/clientes', '/admin/planos']],
];

for (const [group, role, paths] of groups) {
    for (const [device, width] of [['desktop', 1440], ['celular', 390]]) {
        for (const path of paths) {
            test(`${group}: teclado e campos em ${path} (${device})`, async ({ page }) => {
                await page.setViewportSize({ width, height: 800 });
                if (role) {
                    const payload = Buffer.from(JSON.stringify({ sub: id, roles: role, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
                    await page.addInitScript(value => sessionStorage.setItem('ecodog.auth.token', value), `header.${payload}.signature`);
                }
                await page.route(url => url.port === '8080', route => route.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, json: {} }));
                await page.goto(path);
                const menu = page.getByRole('button', { name: 'Abrir menu' }).first();
                await expect(menu).toBeVisible();
                await expect(page.locator('main')).toBeVisible();
                await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
                await page.keyboard.press('Tab');
                await expect(page.getByRole('link', { name: 'Ir para o conteúdo' })).toBeFocused();
                await page.keyboard.press('Tab');
                await expect(menu).toBeFocused();
                await page.keyboard.press('Enter');
                await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible();
                await page.keyboard.press('Escape');
                await expect(menu).toBeFocused();
                await expect(menu).toHaveAttribute('aria-expanded', 'false');
                const fields = page.locator('input:not([type="hidden"]):not([aria-hidden="true"]), select:not([aria-hidden="true"]), textarea:not([aria-hidden="true"])');
                for (const field of await fields.all()) {
                    if (await field.isVisible()) {
                        await expect(field).toHaveAccessibleName(/\S/);
                        expect(await field.evaluate(element => element.tabIndex)).toBeLessThanOrEqual(0);
                    }
                }
            });
        }
    }
}
