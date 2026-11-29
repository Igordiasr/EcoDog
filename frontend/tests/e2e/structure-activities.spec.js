import { expect, test } from '@playwright/test';

if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) test.use({ launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } });

for (const [device, width] of [['desktop', 1440], ['mobile', 390], ['mobile estreito', 320]]) {
    test(`exibe e navega pela rotina no ${device}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/estrutura');
        const section = page.getByRole('region', { name: 'Rotina dos nossos aulunos' });
        await expect(section).toBeVisible();
        await expect(section.getByText('Brincadeiras', { exact: true })).toBeVisible();
        if (width === 1440) await expect(section.getByText('Brincar, correr e se divertir')).toBeVisible();
        const previous = section.getByRole('button', { name: 'Atividade anterior' });
        const next = section.getByRole('button', { name: 'Próxima atividade' });
        await expect(previous).toBeDisabled();
        for (const category of ['Socialização', 'Descanso', 'Exploração', 'Cuidados']) {
            await next.click();
            await expect(section.getByText(category, { exact: true })).toBeVisible();
        }
        await expect(next).toBeDisabled();
        await previous.click();
        await expect(section.getByText('Exploração', { exact: true })).toBeVisible();
        expect(await section.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    });
}
