import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    const payload = Buffer.from(JSON.stringify({ sub: '550e8400-e29b-41d4-a716-446655440000', roles: 'ADMINISTRADOR', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    await page.addInitScript(token => sessionStorage.setItem('ecodog.auth.token', token), `header.${payload}.signature`);
    await page.route('**/localhost:8080/**', route => route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, json: [] }));
});

for (const path of ['/admin', '/admin/calendario', '/admin/usuarios', '/admin/clientes', '/admin/planos']) {
    for (const width of [390, 1440]) {
        test(`${path}: atalho e menu acessíveis por teclado em ${width}px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await page.goto(path);
            const menu = page.getByRole('button', { name: 'Abrir menu' });
            await expect(menu).toBeVisible();
            await page.keyboard.press('Tab');
            await expect(page.getByRole('link', { name: 'Ir para o conteúdo' })).toBeFocused();
            await page.keyboard.press('Enter');
            await expect(page.locator('main')).toBeFocused();
            await menu.focus();
            await page.keyboard.press('Enter');
            await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible();
            await page.keyboard.press('Escape');
            await expect(menu).toBeFocused();
            await expect(menu).toHaveAttribute('aria-expanded', 'false');
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        });
    }
}
