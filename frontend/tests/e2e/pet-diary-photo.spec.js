import { expect, test } from '@playwright/test';

const tutorId = '550e8400-e29b-41d4-a716-446655440000';
const petId = '550e8400-e29b-41d4-a716-446655440001';
const photo = `/uploads/pets/${petId}/foto.png`;
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');

async function mockDiary(page, fotoUrl, broken = false) {
    const payload = Buffer.from(JSON.stringify({ sub: tutorId, roles: 'TUTOR', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    await page.addInitScript(token => sessionStorage.setItem('ecodog.auth.token', token), `header.${payload}.signature`);
    await page.route('**/tutores/*/pets', route => route.fulfill({ headers: cors, json: [{ idPet: petId, nome: 'Mel', raca: 'SRD', fotoUrl }] }));
    await page.route(url => url.pathname === '/diario', route => {
        const date = new URL(route.request().url()).searchParams.get('data');
        return route.fulfill({ headers: cors, json: { idPet: petId, data: date, resumo: {}, atividades: [], medicacoes: [], observacoes: '' } });
    });
    await page.route(`**${photo}`, route => broken ? route.fulfill({ status: 404 }) : route.fulfill({ status: 200, contentType: 'image/png', body: png }));
}

for (const [device, width] of [['desktop', 1600], ['mobile', 390]]) {
    test(`diário mostra a foto recebida do pet em ${device}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await mockDiary(page, photo);
        await page.goto(`/tutor/diario?pet=${petId}`);
        const image = page.getByRole('img', { name: 'Foto de Mel', exact: true });
        await expect(image).toBeVisible();
        await expect(image).toHaveAttribute('src', new RegExp(`${photo.replaceAll('/', '\\/')}$`));
        await expect.poll(() => image.evaluate(element => element.complete && element.naturalWidth > 0)).toBe(true);
        await expect(page.locator('[data-design-name="Foto do pet"] [class*="image-import-39"]')).toHaveCount(0);
    });
}

for (const [label, fotoUrl, broken] of [['ausente', null, false], ['inacessível', photo, true]]) {
    test(`diário exibe substituto quando a foto está ${label}`, async ({ page }) => {
        await mockDiary(page, fotoUrl, broken);
        await page.goto(`/tutor/diario?pet=${petId}`);
        await expect(page.getByRole('img', { name: 'Foto do pet não disponível' })).toBeVisible();
        await expect(page.getByText('Sem foto', { exact: true })).toBeVisible();
        await expect(page.getByRole('img', { name: 'Foto de Mel', exact: true })).toHaveCount(0);
    });
}

test('mantém a foto do pet quando os registros do diário não podem ser carregados', async ({ page }) => {
    await mockDiary(page, photo);
    await page.route(url => url.pathname === '/diario', route => route.fulfill({ status: 500, headers: cors, json: {} }));
    await page.goto(`/tutor/diario?pet=${petId}`);
    await expect(page.getByRole('alert')).toContainText('Não foi possível carregar o diário do seu pet.');
    await expect(page.getByRole('img', { name: 'Foto de Mel', exact: true })).toBeVisible();
});

test('mostra a foto correspondente ao pet selecionado', async ({ page }) => {
    const otherId = '550e8400-e29b-41d4-a716-446655440002';
    const otherPhoto = `/uploads/pets/${otherId}/foto.png`;
    await mockDiary(page, photo);
    await page.route('**/tutores/*/pets', route => route.fulfill({ headers: cors, json: [
        { idPet: petId, nome: 'Mel', raca: 'SRD', fotoUrl: photo },
        { idPet: otherId, nome: 'Thor', raca: 'SRD', fotoUrl: otherPhoto },
    ] }));
    await page.route(url => url.pathname === '/diario', route => {
        const url = new URL(route.request().url());
        return route.fulfill({ headers: cors, json: { idPet: url.searchParams.get('idPet'), data: url.searchParams.get('data'), resumo: {}, atividades: [], medicacoes: [], observacoes: '' } });
    });
    await page.route(`**${otherPhoto}`, route => route.fulfill({ status: 200, contentType: 'image/png', body: png }));
    await page.goto(`/tutor/diario?pet=${otherId}`);
    const image = page.getByRole('img', { name: 'Foto de Thor', exact: true });
    await expect(image).toBeVisible();
    await expect(image).toHaveAttribute('src', new RegExp(`${otherPhoto.replaceAll('/', '\\/')}$`));
    await expect(page.getByRole('img', { name: 'Foto de Mel', exact: true })).toHaveCount(0);
});
