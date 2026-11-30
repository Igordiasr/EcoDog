import { test, expect } from '@playwright/test';

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`atividades da estrutura em ${viewport.width}px`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto('/estrutura');
        const card = page.locator('.structure-activity-card');
        const previous = page.getByRole('button', { name: 'Atividade anterior' });
        const next = page.getByRole('button', { name: 'Próxima atividade' });
        await expect(card.getByRole('heading', { name: 'Brincadeira com bexiga' })).toBeVisible();
        await expect(card.getByRole('img', { name: 'Brincadeira com bexiga' })).toBeVisible();
        await expect(previous).toBeDisabled();
        await next.click();
        await expect(card.getByRole('heading', { name: 'Brincadeira com bolinha' })).toBeVisible();
        await next.click();
        await expect(card.getByRole('heading', { name: 'Brincadeira de boliche' })).toBeVisible();
        await expect(next).toBeDisabled();
        await previous.click();
        await expect(card.getByRole('heading', { name: 'Brincadeira com bolinha' })).toBeVisible();
        const dimensions = await card.evaluate(element => ({ width: element.scrollWidth, client: element.clientWidth }));
        expect(dimensions.width).toBeLessThanOrEqual(dimensions.client);
    });
}
