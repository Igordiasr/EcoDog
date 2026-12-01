import { expect, test } from '@playwright/test';

const id = '550e8400-e29b-41d4-a716-446655440000';
const address = { cep: '01001000', rua: 'Praça da Sé', numero: '10', complemento: '', bairro: 'Sé', cidade: 'São Paulo' };
const tutor = { idTutor: id, nome: 'Ana', sobrenome: 'Silva', cpf: '52998224725', email: 'ana@example.com', telefone: '11912345678', endereco: address };
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

async function login(page, role) {
    const payload = Buffer.from(JSON.stringify({ sub: id, roles: role, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    await page.addInitScript(token => sessionStorage.setItem('ecodog.auth.token', token), `header.${payload}.signature`);
}

test('tutor consulta CEP e salva o próprio endereço', async ({ page }) => {
    await login(page, 'TUTOR');
    let saved;
    await page.route(`**/tutores/conta/${id}`, route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        if (route.request().method() === 'PUT') saved = route.request().postDataJSON();
        return route.fulfill({ status: 200, headers: cors, json: saved ? { ...tutor, ...saved } : tutor });
    });
    await page.route('**/viacep.com.br/ws/01310100/json/', route => route.fulfill({ status: 200, headers: cors, json: { logradouro: 'Avenida Paulista', bairro: 'Bela Vista', localidade: 'São Paulo' } }));
    await page.goto('/tutor/pets');
    await page.getByRole('button', { name: 'Meus Dados' }).first().click();
    await page.getByLabel('CEP', { exact: true }).fill('01310100');
    await expect(page.getByLabel('Rua / avenida')).toHaveValue('Avenida Paulista');
    await page.getByLabel('Número', { exact: true }).fill('123');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByText('Dados atualizados com sucesso.')).toBeVisible();
    expect(saved.endereco).toEqual({ cep: '01310100', rua: 'Avenida Paulista', numero: '123', complemento: '', bairro: 'Bela Vista', cidade: 'São Paulo' });
});

test('monitor pode tentar novamente quando a consulta de perfil falha', async ({ page }) => {
    await login(page, 'MONITOR');
    let available = false;
    await page.route('**/usuarios/conta', route => route.fulfill(available
        ? { status: 200, headers: cors, json: { id, nome: 'Ana', sobrenome: 'Silva', email: 'ana@example.com', telefone: '11912345678' } }
        : { status: 403, headers: cors, json: {} }));
    await page.goto('/monitor/check-in');
    await page.getByRole('button', { name: 'Meus Dados' }).first().click();
    await expect(page.getByText('Não foi possível carregar seus dados.')).toBeVisible();
    await expect(page.getByLabel('Celular com DDD')).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Meus dados' })).toHaveCount(0);
    await expect(page.getByLabel('CEP', { exact: true })).toHaveCount(0);
    await expect(page.getByLabel('Senha atual')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Atualizar senha' })).toBeEnabled();
    available = true;
    await page.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(page.getByText('ana@example.com')).toBeVisible();
});

test('permite preencher endereço manualmente quando o CEP não é encontrado', async ({ page }) => {
    await login(page, 'TUTOR');
    let saved;
    await page.route(`**/tutores/conta/${id}`, route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        if (route.request().method() === 'PUT') saved = route.request().postDataJSON();
        return route.fulfill({ status: 200, headers: cors, json: saved ? { ...tutor, ...saved } : tutor });
    });
    await page.route('**/viacep.com.br/ws/99999999/json/', route => route.fulfill({ status: 200, headers: cors, json: { erro: true } }));
    await page.goto('/tutor/pets');
    await page.getByRole('button', { name: 'Meus Dados' }).first().click();
    await page.getByLabel('CEP', { exact: true }).fill('99999999');
    await expect(page.getByText('CEP não encontrado. Confira o CEP ou preencha o endereço manualmente.')).toBeVisible();
    await page.getByLabel('Rua / avenida').fill('Rua manual');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByText('Dados atualizados com sucesso.')).toBeVisible();
    expect(saved.endereco.rua).toBe('Rua manual');
});

test('administrador consulta dados sem oferecer edição', async ({ page }) => {
    await login(page, 'ADMINISTRADOR');
    await page.route('**/usuarios/conta', route => route.fulfill({ status: 200, headers: cors, json: { id, nome: 'Ana', sobrenome: 'Silva', email: 'ana@example.com', telefone: '11912345678' } }));
    await page.goto('/admin/planos');
    await page.getByRole('button', { name: 'Meus Dados' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Meu Perfil' });
    await expect(dialog.getByText('Ana Silva')).toBeVisible();
    await expect(dialog.getByText('ana@example.com')).toBeVisible();
    await expect(dialog.getByText('(11) 91234-5678')).toBeVisible();
    await expect(dialog.locator('input:not([type="password"])')).toHaveCount(0);
    await expect(page.getByLabel('Celular com DDD')).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Meus dados' })).toHaveCount(0);
    await expect(page.getByLabel('CEP', { exact: true })).toHaveCount(0);
    await expect(page.getByLabel('Senha atual')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Atualizar senha' })).toBeEnabled();
});

for (const [role, path] of [['MONITOR', '/monitor/check-in'], ['ADMINISTRADOR', '/admin/planos']]) {
    test(`${role} consulta dados no celular sem campos editáveis`, async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 650 });
        await login(page, role);
        await page.route('**/usuarios/conta', route => route.fulfill({ headers: cors, json: { id, nome: 'Ana', sobrenome: 'Silva', email: 'ana@example.com', telefone: '' } }));
        await page.goto(path);
        await page.getByRole('button', { name: 'Meus Dados' }).first().click();
        const dialog = page.getByRole('dialog', { name: 'Meu Perfil' });
        await expect(dialog.getByText('Ana Silva')).toBeVisible();
        await expect(dialog.getByText('ana@example.com')).toBeVisible();
        await expect(dialog.getByText('Não informado')).toBeVisible();
        await expect(dialog.locator('input:not([type="password"])')).toHaveCount(0);
        await expect(dialog.getByRole('button', { name: 'Sair da conta' })).toBeInViewport();
        await dialog.getByLabel('Senha atual').scrollIntoViewIfNeeded();
        await expect(dialog.getByLabel('Senha atual')).toBeInViewport();
        expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    });
    test(`${role} altera a própria senha`, async ({ page }) => {
        await login(page, role);
        let saved;
        await page.route('**/usuarios/conta', route => route.fulfill({ headers: cors, json: { id, nome: 'Ana', sobrenome: 'Silva', email: 'ana@example.com', telefone: '11912345678' } }));
        await page.route('**/usuarios/conta/senha', route => {
            if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
            saved = route.request().postDataJSON();
            return route.fulfill({ status: 204, headers: cors });
        });
        await page.goto(path);
        await page.getByRole('button', { name: 'Meus Dados' }).first().click();
        await page.getByLabel('Senha atual').fill('senhaantiga');
        await page.getByLabel('Nova senha', { exact: true }).fill('NovaSenha123');
        await page.getByLabel('Confirmar nova senha').fill('NovaSenha123');
        await page.getByRole('button', { name: 'Atualizar senha' }).click();
        await expect(page.getByText('Senha atualizada com sucesso.')).toBeVisible();
        await expect(page.getByLabel('Senha atual')).toHaveValue('');
        expect(saved).toEqual({ senhaAtual: 'senhaantiga', novaSenha: 'NovaSenha123' });
    });
}

for (const [role, paths] of [
    ['MONITOR', ['/monitor/check-in', '/monitor/atividades', `/monitor/feed?pet=${id}`]],
    ['ADMINISTRADOR', ['/admin', '/admin/calendario', '/admin/usuarios', '/admin/clientes', '/admin/planos']],
]) {
    for (const [device, width] of [['desktop', 1440], ['mobile', 390]]) {
        test(`${role} acessa segurança em todas as telas no ${device}`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await login(page, role);
            await page.route(url => url.port === '8080', route => route.fulfill({ status: 500, headers: cors, json: {} }));
            await page.route('**/usuarios/conta', route => route.fulfill({ headers: cors, json: { id, nome: 'Ana', sobrenome: 'Silva', email: 'ana@example.com', telefone: '11912345678' } }));
            for (const path of paths) {
                await page.goto(path);
                await page.getByRole('button', { name: 'Meus Dados' }).first().click();
                const dialog = page.getByRole('dialog', { name: 'Meu Perfil' });
                await expect(dialog.getByText('Ana Silva')).toBeVisible();
                await expect(dialog.getByText('ana@example.com')).toBeVisible();
                await expect(dialog.getByText('(11) 91234-5678')).toBeVisible();
                await expect(dialog.locator('input:not([type="password"])')).toHaveCount(0);
                await expect(dialog.getByLabel('Senha atual')).toBeVisible();
                await expect(dialog.getByRole('tab', { name: 'Meus dados' })).toHaveCount(0);
                await expect(dialog.getByRole('button', { name: 'Sair da conta' })).toBeVisible();
                await page.keyboard.press('Escape');
                await expect(dialog).toHaveCount(0);
            }
        });
    }
}

test('tutor altera senha pela aba Segurança', async ({ page }) => {
    await login(page, 'TUTOR');
    let saved;
    await page.route(`**/tutores/conta/${id}`, route => route.fulfill({ status: 200, headers: cors, json: tutor }));
    await page.route(`**/tutores/conta/${id}/senha`, route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        saved = route.request().postDataJSON();
        return route.fulfill({ status: 204, headers: cors });
    });
    await page.goto('/tutor/pets');
    await page.getByRole('button', { name: 'Meus Dados' }).first().click();
    await page.getByRole('tab', { name: 'Segurança' }).click();
    await page.getByLabel('Senha atual').fill('senhaantiga');
    await page.getByLabel('Nova senha', { exact: true }).fill('NovaSenha123');
    await page.getByLabel('Confirmar nova senha').fill('NovaSenha123');
    await page.getByRole('button', { name: 'Atualizar senha' }).click();
    await expect(page.getByText('Senha atualizada com sucesso.')).toBeVisible();
    await expect(page.getByLabel('Senha atual')).toHaveValue('');
    expect(saved).toEqual({ senhaAtual: 'senhaantiga', novaSenha: 'NovaSenha123' });
});

test('mantém campos roláveis e ações visíveis no celular', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await login(page, 'TUTOR');
    await page.route(`**/tutores/conta/${id}`, route => route.fulfill({ status: 200, headers: cors, json: tutor }));
    await page.goto('/tutor/pets');
    await page.getByRole('button', { name: 'Meus Dados' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Meu Perfil' });
    await expect(dialog.getByRole('button', { name: 'Salvar alterações' })).toBeInViewport();
    await expect(dialog.getByLabel('Cidade')).toBeVisible();
    expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    await dialog.getByRole('tab', { name: 'Meus dados' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(dialog.getByRole('tab', { name: 'Segurança' })).toBeFocused();
    await expect(dialog.getByLabel('Senha atual')).toBeVisible();
});
