# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: user-management.spec.js >> cabeçalho administrativo permite acessar perfil e menu em 1440px
- Location: tests\e2e\user-management.spec.js:78:5

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('bruno@example.com')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText('bruno@example.com') with timeout 5000ms
  - waiting for getByText('bruno@example.com')

```

```yaml
- link "Ir para o conteúdo":
  - /url: "#main-content"
- main "Usuários":
  - button "Abrir menu"
  - text: EcoDog Park
  - button "Meus Dados": Minha conta • Administrador
  - paragraph: Área administrativa
  - heading "Gerenciamento de funcionários" [level=1]
  - text: Confira os cadastros e gerencie cada usuário com facilidade.
  - region "Monitores":
    - heading "Monitores" [level=2]
    - paragraph: Gerencie os cadastros de monitores.
    - button "+ Criar Monitor"
    - paragraph: 0 registros
    - text: Pesquisar monitores
    - searchbox "Pesquisar monitores"
    - paragraph: Nenhum monitor cadastrado.
  - region "Administradores":
    - heading "Administradores" [level=2]
    - paragraph: Gerencie os cadastros de administradores.
    - button "+ Criar Administrador"
    - paragraph: 0 registros
    - text: Pesquisar administradores
    - searchbox "Pesquisar administradores"
    - paragraph: Nenhum administrador cadastrado.
  - text: EcoDog Park Carinho em cada auventura.
- dialog "Meu Perfil":
  - button "Fechar": ×
  - region "Meu perfil":
    - heading "Meu perfil" [level=2]
    - paragraph: Cuide da segurança da sua conta.
    - heading "Alterar senha" [level=3]
    - paragraph: Para sua segurança, confirme a senha atual antes de criar uma nova.
    - text: Senha atual
    - textbox "Senha atual":
      - /placeholder: Digite sua senha atual
    - text: Nova senha
    - textbox "Nova senha":
      - /placeholder: Crie uma nova senha
    - paragraph: Use pelo menos 8 caracteres, com letras e números.
    - text: Confirmar nova senha
    - textbox "Confirmar nova senha":
      - /placeholder: Repita a nova senha
    - complementary:
      - strong: Sua senha é privada.
      - paragraph: Nunca compartilhe sua senha com outras pessoas.
    - button "Cancelar"
    - button "Atualizar senha"
    - button "Sair da conta"
```

# Test source

```ts
  1   | import { expect, test } from '@playwright/test';
  2   | 
  3   | const monitor = { id: '550e8400-e29b-41d4-a716-446655440000', nome: 'Ana', sobrenome: 'Silva', email: 'ana@example.com', telefone: '11999999999', statusUsuario: true };
  4   | const admin = { id: '550e8400-e29b-41d4-a716-446655440001', nome: 'Bruno', sobrenome: 'Souza', email: 'bruno@example.com', telefone: '11888888888', statusUsuario: false };
  5   | 
  6   | test.beforeEach(async ({ page }) => {
  7   |     const payload = Buffer.from(JSON.stringify({ sub: monitor.id, roles: 'ADMINISTRADOR', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
  8   |     await page.addInitScript(token => sessionStorage.setItem('ecodog.auth.token', token), `header.${payload}.signature`);
  9   | });
  10  | 
  11  | test('mantém as listas, buscas e ações independentes', async ({ page }) => {
  12  |     let monitorRequests = 0;
  13  |     let adminRequests = 0;
  14  |     await page.route('**/usuarios/**', async route => {
  15  |         const request = route.request();
  16  |         const isMonitor = request.url().includes('/monitores');
  17  |         if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS', 'access-control-allow-headers': '*' } });
  18  |         if (request.method() === 'GET') isMonitor ? monitorRequests++ : adminRequests++;
  19  |         return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, json: request.method() === 'POST' ? monitor : isMonitor ? [monitor] : [admin] });
  20  |     });
  21  |     await page.goto('/admin/usuarios');
  22  |     const monitors = page.getByRole('region', { name: 'Monitores' });
  23  |     const admins = page.getByRole('region', { name: 'Administradores' });
  24  |     await expect(monitors.getByText('Ana Silva')).toBeVisible();
  25  |     await expect(monitors.getByText('(11) 99999-9999')).toBeVisible();
  26  |     await expect(admins.getByText('Bruno Souza')).toBeVisible();
  27  |     await monitors.getByRole('searchbox').fill('inexistente');
  28  |     await expect(monitors.getByText('Nenhum usuário encontrado para esta busca.')).toBeVisible();
  29  |     await expect(admins.getByText('Bruno Souza')).toBeVisible();
  30  |     await monitors.getByRole('searchbox').clear();
  31  |     const adminCount = adminRequests;
  32  |     const monitorCount = monitorRequests;
  33  |     await monitors.getByRole('button', { name: 'Criar Monitor' }).click();
  34  |     const dialog = page.getByRole('dialog', { name: 'Criar Monitor' });
  35  |     for (const [label, value] of Object.entries({ Nome: 'Ana', Sobrenome: 'Silva', 'E-mail': 'ana@example.com', CPF: '52998224725', Telefone: '11999999999', Senha: 'senha123', 'Confirmação de senha': 'senha123' })) await dialog.getByLabel(label, { exact: true }).fill(value);
  36  |     await dialog.getByRole('button', { name: 'Salvar' }).click();
  37  |     await expect(monitors.getByRole('status').filter({ hasText: 'Usuário salvo com sucesso.' })).toBeVisible();
  38  |     await expect.poll(() => monitorRequests).toBeGreaterThan(monitorCount);
  39  |     expect(adminRequests).toBe(adminCount);
  40  | });
  41  | 
  42  | test('mostra erro isolado e cartões sem transbordamento no celular', async ({ page }) => {
  43  |     await page.setViewportSize({ width: 390, height: 844 });
  44  |     await page.route('**/usuarios/**', route => route.fulfill({ status: route.request().url().includes('/monitores') ? 500 : 200, headers: { 'access-control-allow-origin': '*' }, json: route.request().url().includes('/monitores') ? {} : [admin] }));
  45  |     await page.goto('/admin/usuarios');
  46  |     await expect(page.getByRole('region', { name: 'Monitores' }).getByRole('alert')).toBeVisible();
  47  |     await expect(page.getByRole('region', { name: 'Administradores' }).getByText('Bruno Souza')).toBeVisible();
  48  |     expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  49  | });
  50  | 
  51  | test('formulário de usuário mantém máscaras e navegação por teclado', async ({ page }) => {
  52  |     await page.route('**/usuarios/**', route => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: [] }));
  53  |     await page.goto('/admin/usuarios');
  54  |     const trigger = page.getByRole('button', { name: 'Criar Monitor' });
  55  |     await expect(trigger).toBeEnabled();
  56  |     await trigger.focus();
  57  |     await page.keyboard.press('Enter');
  58  |     const dialog = page.getByRole('dialog', { name: 'Criar Monitor' });
  59  |     await expect(dialog.getByRole('button', { name: 'Fechar' })).toBeFocused();
  60  |     await page.keyboard.press('Tab');
  61  |     await expect(dialog.getByLabel('Nome', { exact: true })).toBeFocused();
  62  |     const cpf = dialog.getByLabel('CPF');
  63  |     await cpf.pressSequentially('52998224725');
  64  |     await expect(cpf).toHaveValue('529.982.247-25');
  65  |     await cpf.evaluate(input => input.setSelectionRange(4, 4));
  66  |     await cpf.press('Backspace');
  67  |     await expect(cpf).toHaveValue('529.822.472-5');
  68  |     const phone = dialog.getByLabel('Telefone');
  69  |     await phone.fill('11912345678');
  70  |     await expect(phone).toHaveValue('(11) 91234-5678');
  71  |     await phone.fill('11912');
  72  |     expect(await phone.evaluate(input => input.validity.patternMismatch)).toBe(true);
  73  |     await page.keyboard.press('Escape');
  74  |     await expect(trigger).toBeFocused();
  75  | });
  76  | 
  77  | for (const width of [390, 1440]) {
  78  |     test(`cabeçalho administrativo permite acessar perfil e menu em ${width}px`, async ({ page }) => {
  79  |         await page.setViewportSize({ width, height: 844 });
  80  |         await page.route('**/usuarios/**', route => {
  81  |             const isProfile = route.request().url().endsWith(`/administradores/${monitor.id}`);
  82  |             return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: isProfile ? { ...admin, id: monitor.id } : [] });
  83  |         });
  84  |         await page.goto('/admin/usuarios');
  85  |         const header = page.locator('.user-management > .design-header');
  86  |         const brand = header.locator('.header-brand');
  87  |         await expect(brand).toBeVisible();
  88  |         const headerBox = await header.boundingBox();
  89  |         const brandBox = await brand.boundingBox();
  90  |         expect(brandBox.y).toBeGreaterThanOrEqual(headerBox.y);
  91  |         expect(brandBox.y + brandBox.height).toBeLessThanOrEqual(headerBox.y + headerBox.height);
  92  |         await page.getByRole('button', { name: 'Meus Dados' }).click();
> 93  |         await expect(page.getByText('bruno@example.com')).toBeVisible();
      |                                                           ^ Error: expect(locator).toBeVisible() failed
  94  |         await page.getByRole('button', { name: 'Fechar' }).first().click();
  95  |         const menuButton = page.getByRole('button', { name: 'Abrir menu' });
  96  |         await menuButton.click();
  97  |         await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
  98  |         const menu = page.getByRole('navigation', { name: 'Navegação principal' });
  99  |         await expect(menu.getByRole('button', { name: 'Usuários' })).toHaveAttribute('aria-current', 'page');
  100 |         await menu.getByRole('button', { name: 'Clientes' }).click();
  101 |         await expect(page).toHaveURL(/\/admin\/clientes$/);
  102 |     });
  103 | }
  104 | 
```