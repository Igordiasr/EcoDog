# React + Vite

## Testes

Na pasta `frontend`, instale as dependências com `npm ci` e execute:

- `npm test`: testes unitários e de componentes com Vitest.
- `npm run test:e2e`: testes de navegação e fluxos com Playwright. Na primeira execução, instale o navegador com `npx playwright install chromium`.

Após os testes E2E, abra `playwright-report/index.html` ou execute `npx playwright show-report` para consultar o relatório HTML gerado pelo Playwright. Cada execução substitui o relatório anterior.

O Playwright inicia o servidor Vite automaticamente. Os testes de login simulam as respostas da API e não precisam do backend.

Para executar um arquivo específico, use `npx vitest run tests/components.test.jsx` ou `npx playwright test tests/e2e/login.spec.js`.

Veja a [documentação de Playwright e acessibilidade](Documentacao_Playwright_Acessibilidade.md) para conhecer as telas, verificações e limitações dos testes.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
