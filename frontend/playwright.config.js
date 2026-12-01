import { defineConfig } from '@playwright/test';
export default defineConfig({
    testDir: './tests/e2e',
    use: { baseURL: 'http://localhost:5173', headless: true },
    webServer: { command: 'npm run dev', url: 'http://localhost:5173', reuseExistingServer: true },
    reporter: [['list'], ['html', { open: 'never' }]],
    timeout: 30000,
    workers: 2,
});
