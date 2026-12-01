import { expect, test } from '@playwright/test';

const cors = { 'access-control-allow-origin': 'http://localhost:5173', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST,OPTIONS' };

for (const [device, width] of [['desktop', 1280], ['mobile', 390]]) {
    test(`login pelo teclado em ${device}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        let calls = 0, credentials;
        await page.route('**/auth/atualizar', route => route.fulfill({ status: 401, headers: cors }));
        await page.route('**/auth/login', route => {
            if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
            calls++;
            credentials = route.request().postDataJSON();
            return route.fulfill({ status: 401, headers: cors, json: {} });
        });

        await page.goto('/entrar');
        const email = page.getByRole('textbox', { name: /e-?mail/i });
        const password = page.getByLabel('Senha', { exact: true });
        await email.focus();
        await page.keyboard.type('ana@example.com');
        await page.keyboard.press('Tab');
        await expect(password).toBeFocused();
        await page.keyboard.type('senha123');
        await page.keyboard.press('Enter');
        await expect(page.getByText('E-mail ou senha inválidos.')).toBeVisible();
        expect(credentials).toEqual({ email: 'ana@example.com', senha: 'senha123' });
        expect(calls).toBe(1);
    });
}
