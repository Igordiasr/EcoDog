import { expect, test } from '@playwright/test';

const monitor = { id: '550e8400-e29b-41d4-a716-446655440000', nome: 'Ana', sobrenome: 'Silva', email: 'ana@example.com', telefone: '11999999999', statusUsuario: true };
const admin = { id: '550e8400-e29b-41d4-a716-446655440001', nome: 'Bruno', sobrenome: 'Souza', email: 'bruno@example.com', telefone: '11888888888', statusUsuario: false };

test.beforeEach(async ({ page }) => {
    const payload = Buffer.from(JSON.stringify({ sub: monitor.id, roles: 'ADMINISTRADOR', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    await page.addInitScript(token => sessionStorage.setItem('ecodog.auth.token', token), `header.${payload}.signature`);
});

test('mantém as listas, buscas e ações independentes', async ({ page }) => {
    let monitorRequests = 0;
    let adminRequests = 0;
    await page.route('**/usuarios/**', async route => {
        const request = route.request();
        const isMonitor = request.url().includes('/monitores');
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS', 'access-control-allow-headers': '*' } });
        if (request.method() === 'GET') isMonitor ? monitorRequests++ : adminRequests++;
        return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, json: request.method() === 'POST' ? monitor : isMonitor ? [monitor] : [admin] });
    });
    await page.goto('/admin/usuarios');
    const monitors = page.getByRole('region', { name: 'Monitores' });
    const admins = page.getByRole('region', { name: 'Administradores' });
    await expect(monitors.getByText('Ana Silva')).toBeVisible();
    await expect(monitors.getByText('(11) 99999-9999')).toBeVisible();
    await expect(admins.getByText('Bruno Souza')).toBeVisible();
    await monitors.getByRole('searchbox').fill('inexistente');
    await expect(monitors.getByText('Nenhum usuário encontrado para esta busca.')).toBeVisible();
    await expect(admins.getByText('Bruno Souza')).toBeVisible();
    await monitors.getByRole('searchbox').clear();
    const adminCount = adminRequests;
    const monitorCount = monitorRequests;
    await monitors.getByRole('button', { name: 'Criar Monitor' }).click();
    const dialog = page.getByRole('dialog', { name: 'Criar Monitor' });
    for (const [label, value] of Object.entries({ Nome: 'Ana', Sobrenome: 'Silva', 'E-mail': 'ana@example.com', CPF: '52998224725', Telefone: '11999999999', Senha: 'senha123', 'Confirmação de senha': 'senha123' })) await dialog.getByLabel(label, { exact: true }).fill(value);
    await dialog.getByRole('button', { name: 'Salvar' }).click();
    await expect(monitors.getByRole('status').filter({ hasText: 'Usuário salvo com sucesso.' })).toBeVisible();
    await expect.poll(() => monitorRequests).toBeGreaterThan(monitorCount);
    expect(adminRequests).toBe(adminCount);
});

test('mostra erro isolado e cartões sem transbordamento no celular', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/usuarios/**', route => route.fulfill({ status: route.request().url().includes('/monitores') ? 500 : 200, headers: { 'access-control-allow-origin': '*' }, json: route.request().url().includes('/monitores') ? {} : [admin] }));
    await page.goto('/admin/usuarios');
    await expect(page.getByRole('region', { name: 'Monitores' }).getByRole('alert')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Administradores' }).getByText('Bruno Souza')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('formulário de usuário mantém máscaras e navegação por teclado', async ({ page }) => {
    await page.route('**/usuarios/**', route => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: [] }));
    await page.goto('/admin/usuarios');
    const trigger = page.getByRole('button', { name: 'Criar Monitor' });
    await expect(trigger).toBeEnabled();
    await trigger.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Criar Monitor' });
    await expect(dialog.getByRole('button', { name: 'Fechar' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(dialog.getByLabel('Nome', { exact: true })).toBeFocused();
    const cpf = dialog.getByLabel('CPF');
    await cpf.pressSequentially('52998224725');
    await expect(cpf).toHaveValue('529.982.247-25');
    await cpf.evaluate(input => input.setSelectionRange(4, 4));
    await cpf.press('Backspace');
    await expect(cpf).toHaveValue('529.822.472-5');
    const phone = dialog.getByLabel('Telefone');
    await phone.fill('11912345678');
    await expect(phone).toHaveValue('(11) 91234-5678');
    await phone.fill('11912');
    expect(await phone.evaluate(input => input.validity.patternMismatch)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
});

for (const width of [390, 1440]) {
    test(`cabeçalho administrativo permite acessar perfil e menu em ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 });
        await page.route('**/usuarios/**', route => {
            const isProfile = route.request().url().endsWith(`/administradores/${monitor.id}`);
            return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: isProfile ? { ...admin, id: monitor.id } : [] });
        });
        await page.goto('/admin/usuarios');
        const header = page.locator('.user-management > .design-header');
        const brand = header.locator('.header-brand');
        await expect(brand).toBeVisible();
        const headerBox = await header.boundingBox();
        const brandBox = await brand.boundingBox();
        expect(brandBox.y).toBeGreaterThanOrEqual(headerBox.y);
        expect(brandBox.y + brandBox.height).toBeLessThanOrEqual(headerBox.y + headerBox.height);
        await page.getByRole('button', { name: 'Meus Dados' }).click();
        await expect(page.getByText('bruno@example.com')).toBeVisible();
        await page.getByRole('button', { name: 'Fechar' }).first().click();
        const menuButton = page.getByRole('button', { name: 'Abrir menu' });
        await menuButton.click();
        await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
        const menu = page.getByRole('navigation', { name: 'Navegação principal' });
        await expect(menu.getByRole('button', { name: 'Usuários' })).toHaveAttribute('aria-current', 'page');
        await menu.getByRole('button', { name: 'Clientes' }).click();
        await expect(page).toHaveURL(/\/admin\/clientes$/);
    });
}
