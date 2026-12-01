import { expect, test } from '@playwright/test';

const tutorId = '550e8400-e29b-41d4-a716-446655440000';
const petId = '550e8400-e29b-41d4-a716-446655440001';
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const details = { idPet: petId, idTutor: tutorId, nome: 'Mel', raca: 'SRD', sexo: 'F', castrado: true, dataNascimento: '2020-01-02', observacao: 'Saudável', relacaoComOutros: 'Sociável', veterinario: 'Ana', telefoneVeterinario: '11912345678', convenio: false, fotoUrl: null, vacinasDoPet: [{ idVacina: 1, nome: 'V10', dataAplicacao: '2025-01-02', dataValidade: '2099-01-02' }], medicacoesDoPet: [{ idMedicacao: 2, nome: 'Dipirona', dosagem: '1 comprimido', frequencia: '12 horas', emUso: false }], alergiasDoPet: [{ idAlergia: 3, nome: 'Frango' }] };

test('preenche a ficha completa, preserva saúde e envia alterações e foto na edição', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    const payload = Buffer.from(JSON.stringify({ sub: tutorId, roles: 'TUTOR', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    await page.addInitScript(token => sessionStorage.setItem('ecodog.auth.token', token), `header.${payload}.signature`);
    let uploaded = 0, body;
    await page.route(`**/tutores/${tutorId}/pets`, route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        return route.fulfill({ headers: cors, json: [{ idPet: petId, nome: 'Mel', raca: 'SRD', sexo: 'F', castrado: true, dataNascimento: '2020-01-02' }] });
    });
    await page.route('**/tutores/{vacinas,alergias,medicacoes}', route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        const url = route.request().url();
        const json = url.endsWith('/vacinas') ? [{ idVacina: 1, nome: 'V10', tipo: 'Polivalente' }] : url.endsWith('/medicacoes') ? [{ idMedicacao: 2, nome: 'Dipirona', tipo: 'Analgésico' }] : [{ idAlergia: 3, nome: 'Frango' }];
        return route.fulfill({ headers: cors, json });
    });
    await page.route(`**/tutores/${tutorId}/pets/${petId}`, route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        if (route.request().method() === 'PUT') { body = route.request().postDataJSON(); return route.fulfill({ status: 200, headers: cors, json: { idPet: petId } }); }
        return route.fulfill({ headers: cors, json: details });
    });
    await page.route(`**/pets/${petId}/foto`, route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        uploaded++;
        expect(route.request().headers()['content-type']).toContain('multipart/form-data');
        return route.fulfill({ status: 200, headers: cors, contentType: 'text/plain', body: `/uploads/pets/${petId}/foto.png` });
    });
    await page.goto(`/tutor/pets/novo?editar=${petId}`);
    await expect(page.getByLabel('Nome', { exact: true })).toHaveValue('Mel');
    await expect(page.getByLabel('Raça', { exact: true })).toHaveValue('SRD');
    await expect(page.getByRole('button', { name: 'Remover V10' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Remover Frango' })).toBeDisabled();
    await expect(page.getByLabel('Em uso')).toHaveValue('Não');
    await page.getByLabel('Nome', { exact: true }).fill('Melina');
    await page.locator('input[type=file]').setInputFiles({ name: 'mel.png', mimeType: 'image/png', buffer: Buffer.from('imagem') });
    await page.getByRole('button', { name: 'Enviar foto selecionada' }).click();
    await expect(page.getByText(/Foto enviada, mas o sistema ainda não a vincula/)).toBeVisible();
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page).toHaveURL(/\/tutor\/pets$/);
    expect(uploaded).toBe(1);
    expect(body.nome).toBe('Melina');
    expect(body.vacinasDoPet).toEqual([{ idVacina: 1, dataAplicacao: '2025-01-02', dataValidade: '2099-01-02' }]);
    expect(body.medicacoesDoPet).toEqual([{ idMedicacao: 2, frequencia: '12 horas', dosagem: '1 comprimido', emUso: false }]);
    expect(body.alergiasDoPet).toEqual([{ idAlergia: 3 }]);
});

test('bloqueia edição se a ficha não carregar e permite tentar novamente', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    const payload = Buffer.from(JSON.stringify({ sub: tutorId, roles: 'TUTOR', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    await page.addInitScript(token => sessionStorage.setItem('ecodog.auth.token', token), `header.${payload}.signature`);
    let failing = true, puts = 0;
    await page.route('**/tutores/{vacinas,alergias,medicacoes}', route => route.fulfill({ headers: cors, json: [] }));
    await page.route(`**/tutores/${tutorId}/pets/${petId}`, route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        if (route.request().method() === 'PUT') { puts++; return route.fulfill({ headers: cors, json: { idPet: petId } }); }
        return failing ? route.fulfill({ status: 503, headers: cors, json: {} }) : route.fulfill({ headers: cors, json: details });
    });
    await page.goto(`/tutor/pets/novo?editar=${petId}`);
    await expect(page.getByText('Não foi possível consultar a ficha completa do pet. Tente novamente antes de editar.')).toBeVisible();
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    expect(puts).toBe(0);
    failing = false;
    await page.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(page.getByLabel('Nome', { exact: true })).toHaveValue('Mel');
    await expect(page.getByRole('button', { name: 'Remover V10' })).toBeDisabled();
});

test('preenche dados e saúde nas etapas móveis de edição', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const payload = Buffer.from(JSON.stringify({ sub: tutorId, roles: 'TUTOR', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    await page.addInitScript(token => sessionStorage.setItem('ecodog.auth.token', token), `header.${payload}.signature`);
    await page.route('**/tutores/{vacinas,alergias,medicacoes}', route => route.fulfill({ headers: cors, json: [] }));
    await page.route(`**/tutores/${tutorId}/pets/${petId}`, route => route.request().method() === 'OPTIONS' ? route.fulfill({ status: 204, headers: cors }) : route.fulfill({ headers: cors, json: details }));
    await page.goto(`/tutor/pets/novo?editar=${petId}`);
    await expect(page.getByLabel('Nome', { exact: true })).toHaveValue('Mel');
    await page.getByRole('button', { name: 'Avançar' }).click();
    await expect(page.getByLabel('Veterinário', { exact: true })).toHaveValue('Ana');
    await page.getByRole('button', { name: 'Avançar' }).click();
    await expect(page.getByRole('button', { name: 'Remover V10' })).toBeDisabled();
    await page.getByRole('button', { name: 'Avançar' }).click();
    await expect(page.getByRole('button', { name: 'Remover Frango' })).toBeDisabled();
    await page.getByRole('button', { name: 'Avançar' }).click();
    await expect(page.getByRole('button', { name: 'Remover Dipirona' })).toBeDisabled();
    await expect(page.getByLabel('Em uso')).toHaveValue('Não');
});
