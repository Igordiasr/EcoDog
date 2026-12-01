import { expect, test } from '@playwright/test';

const cors = { 'access-control-allow-origin': 'http://localhost:5173', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST,OPTIONS' };

async function personalData(page) {
    await page.goto('/cadastro');
    await page.getByLabel('Nome', { exact: true }).fill('Maria');
    await page.getByLabel('Sobrenome').fill('Silva');
    await page.getByLabel('E-mail').fill('maria@example.com');
    await page.getByLabel('Telefone com DDD').fill('11912345678');
    await page.getByLabel('CPF', { exact: true }).fill('52998224725');
    await page.getByLabel('Senha', { exact: true }).fill('senha123');
    await page.getByLabel('Confirmação de senha').fill('senha123');
    await page.getByRole('button', { name: 'Avançar' }).click();
}

test('cadastro envia endereço e preserva dados após conflito', async ({ page }) => {
    let calls = 0, payload;
    await page.route('**/viacep.com.br/**', route => route.fulfill({ json: { erro: true }, headers: { 'access-control-allow-origin': '*' } }));
    await page.route('**/auth/cadastrar', async route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        calls++;
        payload = route.request().postDataJSON();
        return route.fulfill(calls === 1 ? { status: 409, headers: cors, json: {} } : { status: 201, headers: cors, json: { id: '550e8400-e29b-41d4-a716-446655440000', nome: 'Maria', email: 'maria@example.com' } });
    });
    await personalData(page);
    await page.getByLabel('CEP', { exact: true }).fill('01001000');
    await page.getByLabel('Rua / Logradouro').fill('Praça da Sé');
    await page.getByLabel('Número', { exact: true }).fill('10');
    await page.getByLabel('Bairro').fill('Sé');
    await page.getByLabel('Cidade').fill('São Paulo');
    await page.getByRole('button', { name: 'Concluir cadastro' }).click();
    await expect(page.getByRole('alert')).toHaveText('E-mail ou CPF já cadastrado.');
    await expect(page.getByLabel('Rua / Logradouro')).toHaveValue('Praça da Sé');
    expect(payload.endereco).toEqual({ cep: '01001000', rua: 'Praça da Sé', numero: '10', complemento: '', bairro: 'Sé', cidade: 'São Paulo' });
    await page.getByRole('button', { name: 'Concluir cadastro' }).click();
    await expect(page).toHaveURL(/\/entrar$/);
    expect(calls).toBe(2);
});

test('consulta de CEP não apaga alterações manuais nem ao voltar entre etapas', async ({ page }) => {
    let release;
    const wait = new Promise(resolve => { release = resolve; });
    await page.route('**/viacep.com.br/**', async route => {
        await wait;
        await route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { logradouro: 'Rua da API', bairro: 'Centro', localidade: 'São Paulo' } });
    });
    await personalData(page);
    await page.getByLabel('CEP', { exact: true }).fill('01001000');
    await expect(page.getByText('Consultando CEP…')).toBeVisible();
    await page.getByLabel('Rua / Logradouro').fill('Rua manual');
    release();
    await expect(page.getByLabel('Cidade')).toHaveValue('São Paulo');
    await expect(page.getByLabel('Rua / Logradouro')).toHaveValue('Rua manual');
    await page.getByRole('button', { name: 'Voltar', exact: true }).click();
    await page.getByRole('button', { name: 'Avançar' }).click();
    await expect(page.getByLabel('Rua / Logradouro')).toHaveValue('Rua manual');
});

for (const [device, width] of [['desktop', 1280], ['mobile', 390]]) {
    test(`cadastro completo pelo teclado em ${device}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        let payload, calls = 0;
        await page.route('**/viacep.com.br/**', route => route.fulfill({ json: { erro: true }, headers: { 'access-control-allow-origin': '*' } }));
        await page.route('**/auth/cadastrar', route => {
            if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
            calls++;
            payload = route.request().postDataJSON();
            return route.fulfill({ status: 201, headers: cors, json: { id: '550e8400-e29b-41d4-a716-446655440000', nome: 'Maria', email: 'maria@example.com' } });
        });
        await page.goto('/cadastro');
        const personal = [
            ['Nome', 'Maria'], ['Sobrenome', 'Silva'], ['E-mail', 'maria@example.com'],
            ['Telefone com DDD', '11912345678'], ['CPF', '52998224725'],
            ['Senha', 'senha123'], ['Confirmação de senha', 'senhaerrada'],
        ];
        await page.getByLabel('Nome', { exact: true }).focus();
        for (let i = 0; i < personal.length; i++) {
            await expect(page.getByLabel(personal[i][0], { exact: true })).toBeFocused();
            await page.keyboard.type(personal[i][1]);
            if (i < personal.length - 1) await page.keyboard.press('Tab');
        }
        await page.keyboard.press('Enter');
        await expect(page.getByRole('alert')).toHaveText('Confira a confirmação de senha.');
        expect(calls).toBe(0);
        await page.keyboard.press('ControlOrMeta+A');
        await page.keyboard.type('senha123');
        await page.keyboard.press('Enter');
        await expect(page.getByText('Etapa 2 de 2 • Endereço')).toBeVisible();
        await page.keyboard.press('Tab');
        const address = [['CEP', '01001000'], ['Rua / Logradouro', 'Praça da Sé'], ['Número', '10'], ['Complemento (opcional)', ''], ['Bairro', 'Sé'], ['Cidade', 'São Paulo']];
        for (let i = 0; i < address.length; i++) {
            await expect(page.getByLabel(address[i][0], { exact: true })).toBeFocused();
            if (address[i][1]) await page.keyboard.type(address[i][1]);
            if (i < address.length - 1) await page.keyboard.press('Tab');
        }
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/\/entrar$/);
        expect(calls).toBe(1);
        expect(payload.endereco).toEqual({ cep: '01001000', rua: 'Praça da Sé', numero: '10', complemento: '', bairro: 'Sé', cidade: 'São Paulo' });
    });
}
