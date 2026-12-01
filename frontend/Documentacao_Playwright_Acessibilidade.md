# Playwright e acessibilidade no EcoDog

## Objetivo e execução

O Playwright abre o frontend em um navegador e verifica fluxos, navegação e comportamento da interface. Os testes estão em `tests/e2e/` e usam a configuração de `playwright.config.js`.

Na pasta `frontend`:

```sh
npm ci
npx playwright install chromium
npm run test:e2e
```

O servidor Vite é iniciado automaticamente na porta 5173, ou reutilizado se já estiver disponível. Para executar apenas os testes de teclado:

```sh
npx playwright test tests/e2e/keyboard-navigation.spec.js tests/e2e/keyboard-forms.spec.js
```

Os testes usam respostas simuladas para APIs nos cenários em que precisam controlar dados ou erros. Eles não substituem testes de integração com o backend real. As telas que dependem de sessão usam tokens de teste gerados localmente, sem contas reais.

## Alterações realizadas nesta revisão

- **Login:** o botão Entrar passou a ser um botão de envio de formulário. Pressionar Enter em um campo envia o formulário pela mesma ação usada no clique, respeitando a validação nativa e o estado de carregamento. O tratamento ficou restrito ao login, sem atribuir ações de envio a outras telas.
- **Preenchimento automático:** os campos de login informam `autocomplete="email"` e `autocomplete="current-password"`, facilitando o uso de navegadores e gerenciadores de senhas.
- **Cadastro:** o formulário já permitia envio nativo; foram adicionados testes para comprovar a navegação pelos campos, o avanço para endereço e o envio final com Enter. O foco no título ao mudar de etapa também é verificado.
- **Cobertura de teclado:** foram criados testes para a navegação inicial das 19 rotas, no desktop e no celular. Eles verificam atalho para o conteúdo, abertura do menu com Enter, fechamento com Escape e retorno do foco, além do nome acessível dos campos visíveis e da ausência de `tabindex` positivo nesses campos.

As alterações de login estão em `src/views/screens/ScreenPage.jsx`, `src/views/components/DesignRenderer.jsx` e `src/views/components/Field.jsx`. Os novos testes estão em `tests/e2e/keyboard-forms.spec.js` e `tests/e2e/keyboard-navigation.spec.js`.

## Telas verificadas

| Perfil | Rotas |
| --- | --- |
| Público | `/`, `/sobre`, `/estrutura`, `/entrar`, `/cadastro`, `/esqueceu-senha`, `/redefinir-senha` |
| Tutor | `/tutor/pets`, `/tutor/pets/novo`, `/tutor/agendamento`, `/tutor/diario` |
| Monitor | `/monitor/check-in`, `/monitor/atividades`, `/monitor/feed` |
| Administrador | `/admin`, `/admin/calendario`, `/admin/usuarios`, `/admin/clientes`, `/admin/planos` |

Na inspeção pelo MCP do Playwright, as rotas foram abertas com sessões e respostas de erro simuladas. A verificação automatizada de teclado repete essas rotas em larguras de 1440 e 390 pixels. Campos de upload ocultos e removidos da navegação não são avaliados como campos visíveis.

## Cobertura E2E existente

- **Acesso e conta:** login, proteção de rotas, renovação de sessão, saída, cadastro, recuperação de senha e perfil (`login.spec.js`, `auth-refresh.spec.js`, `logout.spec.js`, `registration.spec.js`, `reset-password.spec.js`, `my-profile.spec.js`).
- **Acessibilidade e navegação:** máscaras, atalho para conteúdo, menu, teclado no administrador e monitor, e cabeçalho durante a rolagem (`accessibility-masks.spec.js`, `admin-keyboard.spec.js`, `monitor-accessibility.spec.js`, `sticky-navigation.spec.js`). O atalho, o foco visível e os controles do menu já existiam antes desta revisão; os testes verificam esses recursos.
- **Tutor e monitor:** edição e foto do pet, observações, presença e atividades (`pet-edit-photo.spec.js`, `monitor-observations.spec.js`, `monitor-presence-activities.spec.js`).
- **Administração:** planos, usuários, clientes, calendário, metas e pagamentos (`admin-plans.spec.js`, `user-management.spec.js`, `client-management.spec.js`, `calendar-student.spec.js`, `dashboard-integration.spec.js`, `dashboard-presentation.spec.js`).
- **Institucional:** atividades da página de estrutura (`structure-activities.spec.js`).

## Resultado e limitações

Na execução desta revisão, passaram **145 testes E2E** e **183 testes unitários**. O build também foi concluído, com avisos do Vite sobre imagens não resolvidas durante o build e tamanho de arquivos.

A verificação das 19 rotas cobre o estado inicial e respostas simuladas de erro, não todas as combinações de dados, modais e ações. Os testes automatizados não comprovam conformidade integral com WCAG: ainda são recomendados testes manuais com leitores de tela, avaliação de contraste e testes com dados e backend reais.
