import { expect, test } from '@playwright/test';

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

test('envia o token da URL e a nova senha', async ({ page }) => {
    let body, requests = 0;
    await page.route('**/auth/redefinir-senha', route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        requests++; body = route.request().postDataJSON();
        return route.fulfill({ status: 204, headers: cors });
    });
    await page.goto('/redefinir-senha?token=token-do-email');
    await page.getByLabel('Nova senha', { exact: true }).fill('NovaSenha123!');
    await page.getByLabel('Confirmar nova senha').fill('diferente');
    await page.getByRole('button', { name: 'Salvar nova senha' }).click();
    await expect(page.getByRole('alert')).toHaveText('Confira a confirmação da nova senha.');
    expect(requests).toBe(0);
    await page.getByLabel('Confirmar nova senha').fill('NovaSenha123!');
    await page.getByRole('button', { name: 'Salvar nova senha' }).click();
    await expect(page.getByRole('status')).toContainText('Senha redefinida com sucesso');
    expect(body).toEqual({ token: 'token-do-email', novaSenha: 'NovaSenha123!' });
    expect(requests).toBe(1);
    expect(new URL(page.url()).searchParams.has('token')).toBe(false);
});

test('impede envio sem token e apresenta erros para links inválidos', async ({ page }) => {
    await page.goto('/redefinir-senha');
    await expect(page.getByRole('alert')).toContainText('Link de recuperação inválido');
    await expect(page.getByRole('button', { name: 'Salvar nova senha' })).toBeDisabled();
    await page.route('**/auth/redefinir-senha', route => route.fulfill({ status: 400, headers: cors, json: {} }));
    await page.goto('/redefinir-senha?token=expirado');
    await page.getByLabel('Nova senha', { exact: true }).fill('Senha123');
    await page.getByLabel('Confirmar nova senha').fill('Senha123');
    await page.getByRole('button', { name: 'Salvar nova senha' }).click();
    await expect(page.getByRole('alert')).toContainText('O link pode ter expirado ou já ter sido usado');
});

test('solicita recuperação com a mesma confirmação para qualquer e-mail', async ({ page }) => {
    const emails = [];
    await page.route('**/auth/esqueci-senha', route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        emails.push(route.request().postDataJSON().email);
        return route.fulfill({ status: 202, headers: cors, body: '' });
    });
    await page.goto('/esqueceu-senha');
    for (const email of ['cadastrado@example.com', 'outro@example.com']) {
        await page.getByLabel('E-mail').fill(email);
        await page.getByRole('button', { name: 'Enviar link de recuperação' }).click();
        await expect(page.getByRole('status')).toHaveText('Se houver uma conta com esse e-mail, você receberá um link para criar uma nova senha. Confira também a pasta de spam.');
    }
    expect(emails).toEqual(['cadastrado@example.com', 'outro@example.com']);
});

test('informa falhas sem exibir detalhes técnicos e permite tentar novamente', async ({ page }) => {
    await page.route('**/auth/esqueci-senha', route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        return route.fulfill({ status: 500, headers: cors, json: { message: 'detalhes técnicos' } });
    });
    await page.goto('/esqueceu-senha');
    await page.getByLabel('E-mail').fill('pessoa@example.com');
    await page.getByRole('button', { name: 'Enviar link de recuperação' }).click();
    await expect(page.getByRole('alert')).toHaveText('Não foi possível concluir sua solicitação. Tente novamente em instantes.');
    await expect(page.getByRole('button', { name: 'Enviar link de recuperação' })).toBeEnabled();
});

test('a tela se adapta ao celular', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await page.goto('/redefinir-senha?token=teste');
    await expect(page.getByRole('heading', { name: 'Crie sua nova senha' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Salvar nova senha' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
