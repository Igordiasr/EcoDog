import { expect, test } from '@playwright/test';

test('cadastro: máscaras aceitam digitação, colagem e edição', async ({ page }) => {
    await page.goto('/cadastro');
    const cpf = page.getByLabel('CPF', { exact: true });
    const telefone = page.getByLabel('Telefone com DDD');
    await cpf.pressSequentially('52998224725');
    await expect(cpf).toHaveValue('529.982.247-25');
    await telefone.fill('11912345678');
    await expect(telefone).toHaveValue('(11) 91234-5678');
    await cpf.focus();
    await cpf.evaluate(input => input.setSelectionRange(4, 4));
    await cpf.press('Backspace');
    await expect(cpf).toHaveValue('529.822.472-5');
    await cpf.fill('52998224725');
    await page.getByLabel('Nome', { exact: true }).fill('Ana');
    await page.getByLabel('Sobrenome').fill('Silva');
    await page.getByLabel('E-mail').fill('ana@example.com');
    await page.getByLabel('Senha', { exact: true }).fill('senha123');
    await page.getByLabel('Confirmação de senha').fill('senha123');
    await page.getByRole('button', { name: 'Avançar' }).click();
    const cep = page.getByLabel('CEP');
    await cep.fill('12345678');
    await expect(cep).toHaveValue('12345-678');
});

test('atalho para conteúdo e menu funcionam pelo teclado', async ({ page }) => {
    await page.goto('/cadastro');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Ir para o conteúdo' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('main')).toBeFocused();
    const menu = page.getByRole('button', { name: 'Abrir menu' });
    await menu.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toHaveCount(0);
});
