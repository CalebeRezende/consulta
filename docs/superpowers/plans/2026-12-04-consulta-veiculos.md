# Consulta de Veículos do Pelotão — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Página única (GitHub Pages) + Firebase para cadastrar e consultar veículos, com login Google, código de acesso e aprovação do admin.

**Architecture:** HTML/CSS/JS estático com módulos ES, sem build. Firebase JS SDK modular via CDN (gstatic). Toda permissão é imposta em `firestore.rules`; a interface só reflete. Com `?emulador=1` a página conecta aos emuladores locais (usado nos testes).

**Tech Stack:** Firebase JS SDK 12.x (CDN), Firestore + Auth (Google), `firebase-tools` (emulador), `@firebase/rules-unit-testing`, `node:test`, Playwright (já instalado no ambiente).

**Spec:** `docs/superpowers/specs/2026-12-04-consulta-veiculos-design.md`

## Global Constraints
- Interface em português do Brasil; mobile-first; tema escuro.
- Situações (valor → rótulo → cor): `procurado` Procurado `#dc2626`; `roubado` Roubado `#ea580c`; `furtado` Furtado `#d97706`; `abordado` Abordado `#2563eb`; `localizado` Localizado/Recuperado `#16a34a`.
- Placa: maiúsculas, sem hífen/espaço; válida se `^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$`. ID do doc = placa.
- Nenhum segredo no repositório; o código de acesso só existe em `config/acesso`.
- Rodapé: "Idealizado por Bruce". Símbolo em `assets/simbolo.png`.
- Nada de exclusão de veículo por não-admin, em nenhuma camada.

## Review Focus
1. Placa digitada com hífen/minúscula/espaços ("abc-1d23 ") → normaliza e encontra/salva o mesmo registro. (Task 1)
2. Cadastro de placa que já existe → avisa e abre a existente em vez de sobrescrever silenciosamente. (Task 3: `create` via `setDoc` só se não existir; regras: `create` ≠ `update`.)
3. Usuário pendente tenta se autoaprovar editando o próprio doc → negado. (Task 2)
4. Admin bloqueia um membro que está com a página aberta → próximas leituras/escritas falham e a tela muda para "acesso negado" (listener do próprio doc). (Task 3)
5. Código de acesso com espaços/minúsculas → comparação exata após `trim()` no cliente; código gerado só com maiúsculas/dígitos sem ambíguos. (Tasks 2 e 4)

---

### Task 1: Base do projeto e utilitários de placa

**Files:**
- Create: `package.json`, `.gitignore`, `js/placa.js`, `js/constantes.js`, `test/placa.test.js`

**Interfaces:**
- Produces: `normalizarPlaca(s: string): string`, `placaValida(s: string): boolean`, `formatarPlaca(s): string` (ex. `ABC1D23` → `ABC-1D23`); `SITUACOES: {valor, rotulo, cor}[]`, `situacaoPorValor(v)`, `MODELOS: string[]` (~60 modelos comuns), `gerarCodigo(tamanho=8): string` (alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`).

- [ ] Step 1: testes `node:test`: `normalizarPlaca(" abc-1d23 ") === "ABC1D23"`; `placaValida("ABC1234")`, `placaValida("ABC1D23")` true; `placaValida("AB12345")`, `placaValida("ABCD123")`, `placaValida("")` false; `formatarPlaca("ABC1D23") === "ABC-1D23"`; `gerarCodigo()` tem 8 chars do alfabeto.
- [ ] Step 2: `npm test` → FAIL (módulo não existe).
- [ ] Step 3: implementar `js/placa.js` e `js/constantes.js`.
- [ ] Step 4: `npm test` → PASS.
- [ ] Step 5: commit.

### Task 2: Regras do Firestore + testes no emulador

**Files:**
- Create: `firestore.rules`, `firebase.json` (emulators auth:9099, firestore:8080, hosting desativado), `.firebaserc` (projeto `demo-consulta`), `test/regras.test.js`

**Interfaces:**
- Produces: esquema de dados do spec; funções de regra `logado()`, `meuUsuario()`, `aprovado()`, `admin()`.

- [ ] Step 1: testes (com `initializeTestEnvironment`, dados semeados via `withSecurityRulesDisabled`: `config/acesso {codigo:"SEGREDO1"}`, admin `uidAdmin`):
  - anônimo não lê `veiculos`;
  - `u1` cria `usuarios/u1` com código certo, status `pendente`, papel `membro` → OK; com código errado → negado; com `status:"aprovado"` → negado; criando `usuarios/u2` → negado;
  - `u1` pendente não lê `config/acesso` nem `veiculos`; não atualiza o próprio `status`;
  - membro aprovado lê/cria/atualiza `veiculos/ABC1D23` válido → OK; placa inválida, situação fora da lista, `atualizadoPor` de outro uid, ID ≠ placa → negado; exclui → negado;
  - admin exclui veículo, lê/atualiza `config/acesso`, aprova `usuarios/u1` → OK;
  - membro bloqueado não lê `veiculos`.
- [ ] Step 2: `npm run test:regras` (`firebase emulators:exec --only firestore "node --test test/regras.test.js"`) → FAIL.
- [ ] Step 3: escrever `firestore.rules` (validações de tipo/tamanho: modelo ≤ 60, cor ≤ 30, artigo ≤ 60, observacoes ≤ 500).
- [ ] Step 4: → PASS.
- [ ] Step 5: commit.

### Task 3: Página — login, código, espera e consulta

**Files:**
- Create: `index.html`, `css/estilo.css`, `js/firebase-config.js`, `js/firebase.js`, `js/dados.js`, `js/app.js`, `assets/simbolo.png` (placeholder), `test/e2e.mjs`

**Interfaces:**
- Consumes: Task 1.
- Produces (`js/dados.js`): `observarMeuUsuario(uid, cb)`, `solicitarAcesso(user, codigo)`, `observarVeiculos(cb)`, `criarVeiculo(dados, user)` (falha com `"ja-existe"` se a placa existir, via transação), `atualizarVeiculo(placa, dados, user)`, `excluirVeiculo(placa)`. `js/firebase.js` exporta `auth`, `db`, `entrarComGoogle()`, `sair()`; com `?emulador=1` conecta aos emuladores e expõe `window.__entrarTeste(uid,email,nome)` (só nesse modo).
- `app.js` alterna `<section data-tela="entrar|codigo|aguardando|negado|consulta|admin">`.

- [ ] Step 1: `test/e2e.mjs` (Playwright + emuladores auth+firestore, sementes via REST do emulador com `Authorization: Bearer owner`): membro novo entra → tela `codigo`; código errado → mensagem de erro; código certo → `aguardando`; admin aprova (semente) → `consulta`; cadastra `abc-1d23` → cartão `ABC-1D23` com cor de Procurado; busca "1d2" filtra; filtro por chip; editar muda situação; botão excluir não aparece; cadastrar a mesma placa → aviso "já cadastrada". Screenshot em 390×844.
- [ ] Step 2: `npm run test:e2e` → FAIL.
- [ ] Step 3: implementar.
- [ ] Step 4: → PASS; olhar o screenshot.
- [ ] Step 5: commit.

### Task 4: Administração

**Files:**
- Modify: `index.html`, `js/app.js`, `js/dados.js`, `css/estilo.css`, `test/e2e.mjs`

**Interfaces:**
- Produces (`dados.js`): `observarUsuarios(cb)`, `definirStatus(uid, status, admin)`, `removerUsuario(uid)`, `lerCodigo()`, `trocarCodigo(novo)`.

- [ ] Step 1: e2e: admin vê aba "Administração"; vê pedido pendente com e-mail e aprova → usuário passa a `consulta`; bloqueia → usuário vai para `negado`; gera novo código → código antigo deixa de funcionar para novo usuário; exclui veículo (com confirmação).
- [ ] Step 2: → FAIL.
- [ ] Step 3: implementar.
- [ ] Step 4: → PASS.
- [ ] Step 5: commit.

### Task 5: README e publicação

**Files:**
- Create: `README.md`

- [ ] Step 1: passo a passo em português: criar projeto Firebase, ativar Google, domínio autorizado `<usuario>.github.io`, criar Firestore, colar `firestore.rules`, preencher `js/firebase-config.js`, criar `config/acesso` e o primeiro admin (doc `usuarios/<uid>` com `papel:"admin", status:"aprovado"`), ativar GitHub Pages, trocar `assets/simbolo.png`.
- [ ] Step 2: `npm test && npm run test:regras && npm run test:e2e` → tudo PASS.
- [ ] Step 3: commit e push.
