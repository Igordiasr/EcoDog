import { expect, test } from '@playwright/test';

const tutorId = '550e8400-e29b-41d4-a716-446655440000';
const petId = '550e8400-e29b-41d4-a716-446655440001';
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

test('preenche resumo, protege a saúde e envia foto na edição', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    const payload = Buffer.from(JSON.stringify({ sub: tutorId, roles: 'TUTOR', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    await page.addInitScript(token => sessionStorage.setItem('ecodog.auth.token', token), `header.${payload}.signature`);
    let uploaded = 0, puts = 0;
    await page.route(`**/tutores/${tutorId}/pets`, route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        return route.fulfill({ headers: cors, json: [{ idPet: petId, nome: 'Mel', raca: 'SRD', sexo: 'F', castrado: true, dataNascimento: '2020-01-02' }] });
    });
    await page.route('**/tutores/{vacinas,alergias,medicacoes}', route => route.fulfill({ headers: cors, json: [] }));
    await page.route(`**/tutores/${tutorId}/pets/${petId}`, route => { puts++; return route.fulfill({ status: 200, headers: cors, json: {} }); });
    await page.route(`**/pets/${petId}/foto`, route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        uploaded++;
        expect(route.request().headers()['content-type']).toContain('multipart/form-data');
        return route.fulfill({ status: 200, headers: cors, contentType: 'text/plain', body: `/uploads/pets/${petId}/foto.png` });
    });
    await page.goto(`/tutor/pets/novo?editar=${petId}`);
    await expect(page.getByText(/Edição indisponível: a consulta não retorna os dados completos/)).toBeVisible();
    await expect(page.getByLabel('Nome', { exact: true })).toHaveValue('Mel');
    await expect(page.getByLabel('Raça', { exact: true })).toHaveValue('SRD');
    await page.locator('input[type=file]').setInputFiles({ name: 'mel.png', mimeType: 'image/png', buffer: Buffer.from('imagem') });
    await page.getByRole('button', { name: 'Enviar foto selecionada' }).click();
    await expect(page.getByText(/Foto enviada, mas o sistema ainda não a vincula/)).toBeVisible();
    expect(uploaded).toBe(1);
    expect(puts).toBe(0);
});
