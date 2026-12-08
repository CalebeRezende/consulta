// Teste de ponta a ponta: roda dentro de `firebase emulators:exec` (auth + firestore).
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { iniciarServidor, pacoteSdk, prepararContexto, semear, limparEmulador, entrar } from './apoio.mjs';

const tela = (p, nome) => p.locator(`[data-tela="${nome}"]`);
const cartoes = p => p.locator('.cartao-veiculo');

async function novoUsuario(browser, sdk, srv, uid, nome) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await prepararContexto(ctx, sdk);
  const p = await ctx.newPage();
  p.on('pageerror', e => console.error(`[${uid}] erro na página:`, e.message));
  p.on('console', m => m.type() === 'error' && console.error(`[${uid}] console:`, m.text()));
  const id = await entrar(p, srv.url, uid, nome);
  return { ctx, p, id };
}

async function cadastrar(p, { placa, modelo, cor, situacao, artigo = '', observacoes = '' }) {
  await p.getByRole('button', { name: '+ Veículo' }).click();
  await p.locator('#campo-placa').fill(placa);
  await p.locator('#campo-modelo').fill(modelo);
  await p.locator('#campo-cor').fill(cor);
  await p.locator(`input[name="situacao"][value="${situacao}"]`).check({ force: true });
  await p.locator('#campo-artigo').fill(artigo);
  await p.locator('#campo-observacoes').fill(observacoes);
  await p.getByRole('button', { name: 'Salvar' }).click();
}

export async function tarefa3({ browser, sdk, srv }) {
  { // tela inicial com o símbolo
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await prepararContexto(ctx, sdk);
    const p = await ctx.newPage();
    await p.goto(srv.url + '?emulador=1');
    await tela(p, 'entrar').waitFor();
    assert.ok(await p.locator('.simbolo-grande').evaluate(i => i.complete && i.naturalWidth === 512));
    await mkdir('test/saida', { recursive: true });
    await p.waitForTimeout(300);
    await p.screenshot({ path: 'test/saida/entrar.png' });
    await ctx.close();
  }
  const adm = await novoUsuario(browser, sdk, srv, 'admin', 'Admin Geral');
  await semear('config/acesso', { codigo: 'SEGREDO1' });
  await semear(`usuarios/${adm.id}`, { nome: 'Admin Geral', email: 'admin@x.com', papel: 'admin', status: 'aprovado' });
  await tela(adm.p, 'consulta').waitFor();

  const m = await novoUsuario(browser, sdk, srv, 'soldado', 'Soldado Silva');
  await tela(m.p, 'codigo').waitFor();
  await m.p.locator('#campo-codigo').fill('errado');
  await m.p.getByRole('button', { name: 'Enviar código' }).click();
  await m.p.getByText('Código inválido').waitFor();
  await m.p.locator('#campo-codigo').fill(' segredo1 ');
  await m.p.getByRole('button', { name: 'Enviar código' }).click();
  await tela(m.p, 'aguardando').waitFor();

  await semear(`usuarios/${m.id}`, { nome: 'Soldado Silva', email: 'soldado@x.com', papel: 'membro', status: 'aprovado', codigoInformado: 'SEGREDO1' });
  await tela(m.p, 'consulta').waitFor();

  await cadastrar(m.p, { placa: 'abc-1d23', modelo: 'Fiat Uno', cor: 'Prata', situacao: 'procurado', artigo: 'Art. 157', observacoes: 'Visto na Av. Brasil, 2 ocupantes' });
  const c1 = cartoes(m.p).filter({ hasText: 'ABC-1D23' });
  await c1.waitFor();
  assert.match(await c1.innerText(), /Procurado/);
  assert.equal((await c1.locator('.observacoes').innerText()).trim(), 'Visto na Av. Brasil, 2 ocupantes');
  assert.equal(await c1.evaluate(e => getComputedStyle(e).getPropertyValue('--cor').trim()), '#dc2626');
  await cadastrar(m.p, { placa: 'XYZ9876', modelo: 'Honda Civic', cor: 'Preto', situacao: 'roubado' });
  await cartoes(m.p).filter({ hasText: 'XYZ-9876' }).waitFor();
  assert.equal(await cartoes(m.p).filter({ hasText: 'XYZ-9876' }).locator('.observacoes').count(), 0);

  await m.p.locator('#busca').fill('1d2');
  assert.equal(await cartoes(m.p).count(), 1);
  await m.p.locator('#busca').fill('');
  await m.p.locator('.filtro[data-situacao="roubado"]').click();
  assert.equal(await cartoes(m.p).count(), 1);
  assert.match(await cartoes(m.p).first().innerText(), /XYZ-9876/);
  await m.p.locator('.filtro[data-situacao=""]').click();
  assert.equal(await cartoes(m.p).count(), 2);

  await c1.click();
  assert.ok(await m.p.locator('#campo-placa').isDisabled());
  assert.ok(!(await m.p.getByRole('button', { name: 'Excluir' }).isVisible()));
  await m.p.locator('input[name="situacao"][value="abordado"]').check({ force: true });
  await m.p.getByRole('button', { name: 'Salvar' }).click();
  await c1.filter({ hasText: 'Abordado' }).waitFor();
  await adm.p.locator('.cartao-veiculo', { hasText: 'Abordado' }).waitFor(); // tempo real no outro aparelho

  await cadastrar(m.p, { placa: 'ABC1D23', modelo: 'Gol', cor: 'Azul', situacao: 'furtado' });
  await m.p.getByText('já está cadastrada').waitFor();
  await m.p.getByRole('button', { name: 'Cancelar' }).click();

  await mkdir('test/saida', { recursive: true });
  await m.p.screenshot({ path: 'test/saida/consulta.png' });
  await c1.click();
  await m.p.screenshot({ path: 'test/saida/formulario.png' });
  await m.p.getByRole('button', { name: 'Cancelar' }).click();
  return { adm, m };
}

export async function tarefa4({ browser, sdk, srv, adm, m }) {
  const linhaUsuario = (p, email) => p.locator('.linha-usuario', { hasText: email });
  await adm.p.getByRole('button', { name: /Administração/ }).click();
  const codigoAtual = adm.p.locator('#codigo-atual');
  await codigoAtual.filter({ hasText: 'SEGREDO1' }).waitFor();

  // pedido novo aparece e é aprovado
  const cabo = await novoUsuario(browser, sdk, srv, 'cabo', 'Cabo Souza');
  await cabo.p.locator('#campo-codigo').fill('SEGREDO1');
  await cabo.p.getByRole('button', { name: 'Enviar código' }).click();
  await tela(cabo.p, 'aguardando').waitFor();
  await adm.p.locator('#contador-pendentes', { hasText: '1' }).waitFor();
  await linhaUsuario(adm.p, 'cabo@x.com').getByRole('button', { name: 'Aprovar' }).click();
  await tela(cabo.p, 'consulta').waitFor();

  // bloquear um membro com a página aberta (e com cache no aparelho ativo)
  await m.p.reload();
  await cartoes(m.p).first().waitFor();
  assert.ok(await m.p.evaluate(async () => (await indexedDB.databases()).some(d => d.name.startsWith('firestore/'))));
  await linhaUsuario(adm.p, 'soldado@x.com').getByRole('button', { name: 'Bloquear' }).click();
  await m.p.waitForFunction(async () => !(await indexedDB.databases()).some(d => d.name.startsWith('firestore/')));
  await tela(m.p, 'negado').waitFor();
  assert.equal(await cartoes(m.p).count(), 0);
  await linhaUsuario(adm.p, 'soldado@x.com').getByRole('button', { name: 'Reativar' }).click();
  await tela(m.p, 'consulta').waitFor();

  // admin não aparece com botões para si mesmo
  assert.equal(await linhaUsuario(adm.p, 'admin@x.com').getByRole('button').count(), 0);

  // troca de código invalida o antigo
  adm.p.once('dialog', d => d.accept());
  await adm.p.getByRole('button', { name: 'Gerar novo código' }).click();
  await adm.p.waitForFunction(() => {
    const t = document.querySelector('#codigo-atual')?.textContent.trim();
    return t && t !== 'SEGREDO1' && t.length === 8;
  });
  const novo = (await codigoAtual.innerText()).trim();
  const rec = await novoUsuario(browser, sdk, srv, 'recruta', 'Recruta Lima');
  await rec.p.locator('#campo-codigo').fill('SEGREDO1');
  await rec.p.getByRole('button', { name: 'Enviar código' }).click();
  await rec.p.getByText('Código inválido').waitFor();
  await rec.p.locator('#campo-codigo').fill(novo.toLowerCase());
  await rec.p.getByRole('button', { name: 'Enviar código' }).click();
  await tela(rec.p, 'aguardando').waitFor();

  // recusar e depois remover permite nova tentativa
  await linhaUsuario(adm.p, 'recruta@x.com').getByRole('button', { name: 'Recusar' }).click();
  await tela(rec.p, 'negado').waitFor();
  adm.p.once('dialog', d => d.accept());
  await linhaUsuario(adm.p, 'recruta@x.com').getByRole('button', { name: 'Remover' }).click();
  await tela(rec.p, 'codigo').waitFor();

  await adm.p.screenshot({ path: 'test/saida/admin.png', fullPage: true });

  // excluir veículo (somente admin)
  await adm.p.getByRole('button', { name: 'Veículos' }).click();
  await adm.p.locator('.cartao-veiculo', { hasText: 'ABC-1D23' }).click();
  adm.p.once('dialog', d => { assert.equal(d.type(), 'prompt'); d.accept('Teste exclusão direta'); });
  await adm.p.getByRole('button', { name: 'Excluir' }).click();
  await cabo.p.locator('.cartao-veiculo', { hasText: 'ABC-1D23' }).waitFor({ state: 'detached' });
  assert.equal(await cartoes(adm.p).count(), 1);

  // sair estando na aba Administração e entrar como membro não pode deixar a tela vazia
  await adm.p.getByRole('button', { name: /Administração/ }).click();
  const bancosLocais = p => p.evaluate(async () => (await indexedDB.databases()).map(d => d.name).filter(n => n.startsWith('firestore/')));
  await adm.p.reload();
  await tela(adm.p, 'consulta').waitFor();
  await cartoes(adm.p).first().waitFor();
  assert.ok((await bancosLocais(adm.p)).length > 0, 'cache local deveria existir enquanto logado');
  await adm.p.getByRole('button', { name: /Administração/ }).click();
  await Promise.all([adm.p.waitForEvent('load'), adm.p.getByRole('button', { name: 'Sair' }).click()]);
  await tela(adm.p, 'entrar').waitFor();
  await adm.p.waitForFunction(() => typeof window.__entrarTeste === 'function');
  assert.deepEqual(await bancosLocais(adm.p), [], 'cache local deve ser apagado ao sair');
  await adm.p.evaluate(() => window.__entrarTeste('cabo', 'cabo@x.com', 'Cabo Souza'));
  await tela(adm.p, 'consulta').waitFor();
  await adm.p.getByRole('button', { name: '+ Veículo' }).waitFor();
  assert.ok(await adm.p.locator('#painel-admin').isHidden());

  // nome exibido vem do cadastro do usuário
  await cartoes(adm.p).first().waitFor();
  return { cabo: adm };
}

export async function tarefa5({ browser, sdk, srv, cabo }) {
  const c = cabo.p;
  const xyz = p => p.locator('.cartao-veiculo', { hasText: 'XYZ-9876' });
  // membro reporta exclusão pela lixeira do cartão; motivo é obrigatório
  const lixeira = p => xyz(p).getByRole('button', { name: 'Reportar exclusão' });
  await c.screenshot({ path: 'test/saida/cartao-lixeira.png', clip: { x: 0, y: 60, width: 390, height: 260 } });
  await lixeira(c).click();
  await c.locator('#dialogo-exclusao').getByText('XYZ-9876').waitFor();
  await c.screenshot({ path: 'test/saida/reportar-exclusao.png' });
  assert.ok(await tela(c, 'consulta').isVisible());
  assert.ok(!(await c.locator('#dialogo-veiculo').isVisible())); // não abre o formulário
  await c.getByRole('button', { name: 'Enviar pedido' }).click();
  await c.getByText('Explique o motivo').waitFor();
  await c.locator('#campo-motivo').fill('Veículo recuperado pelo dono');
  await c.getByRole('button', { name: 'Enviar pedido' }).click();
  await xyz(c).locator('.selo-exclusao', { hasText: 'Exclusão solicitada' }).waitFor();
  assert.equal(await lixeira(c).count(), 0);
  await xyz(c).click();
  await c.getByText('Exclusão solicitada por Cabo Souza').waitFor();
  await c.locator('#dialogo-veiculo').getByRole('button', { name: 'Cancelar' }).click();

  // admin vê o pedido e decide manter
  const adm = await novoUsuario(browser, sdk, srv, 'admin', 'Admin Geral');
  await tela(adm.p, 'consulta').waitFor();
  assert.equal(await adm.p.getByRole('button', { name: 'Reportar exclusão' }).count(), 0); // admin exclui direto
  await adm.p.locator('#contador-pendentes', { hasText: '1' }).waitFor();
  await adm.p.getByRole('button', { name: /Administração/ }).click();
  const linha = adm.p.locator('.linha-exclusao', { hasText: 'XYZ-9876' });
  await linha.getByText('Veículo recuperado pelo dono').waitFor();
  await linha.getByText('Cabo Souza').waitFor();
  await linha.getByRole('button', { name: 'Manter' }).click();
  await xyz(c).locator('.selo-exclusao').waitFor({ state: 'detached' });
  await adm.p.locator('#contador-pendentes').waitFor({ state: 'hidden' });

  // novo pedido; admin exclui o veículo
  await lixeira(c).click();
  await c.locator('#campo-motivo').fill('Placa duplicada no sistema');
  await c.getByRole('button', { name: 'Enviar pedido' }).click();
  await xyz(c).locator('.selo-exclusao').waitFor();
  await adm.p.screenshot({ path: 'test/saida/pedidos-exclusao.png' });
  adm.p.once('dialog', d => d.accept());
  await adm.p.locator('.linha-exclusao', { hasText: 'XYZ-9876' }).getByRole('button', { name: 'Excluir veículo' }).click();
  await xyz(c).waitFor({ state: 'detached' });
  await adm.p.locator('.linha-exclusao').waitFor({ state: 'detached' });

  // histórico de excluídos (só admin)
  const excl = placa => adm.p.locator('.linha-excluido', { hasText: placa });
  await excl('XYZ-9876').getByText('Placa duplicada no sistema').waitFor();
  await excl('XYZ-9876').getByText(/Pedido por Cabo Souza/).waitFor();
  await excl('XYZ-9876').getByText(/Excluído por Admin Geral/).waitFor();
  await excl('XYZ-9876').getByText('Roubado').waitFor();
  await excl('ABC-1D23').getByText('Teste exclusão direta').waitFor();
  assert.ok((await adm.p.locator('.linha-excluido').first().innerText()).includes('XYZ-9876')); // mais recente primeiro
  await adm.p.locator('#bloco-excluidos').screenshot({ path: 'test/saida/excluidos.png' });
}

const passos = { tarefa3, tarefa4, tarefa5 };
const browser = await chromium.launch();
const srv = await iniciarServidor();
const sdk = await pacoteSdk();
let falhou = false;
try {
  await limparEmulador();
  const estado = await passos.tarefa3({ browser, sdk, srv });
  console.log('ok - tarefa 3');
  const estado4 = await passos.tarefa4({ browser, sdk, srv, ...estado });
  console.log('ok - tarefa 4');
  await passos.tarefa5({ browser, sdk, srv, ...estado4 });
  console.log('ok - tarefa 5');
} catch (e) {
  falhou = true;
  console.error('FALHOU:', e);
} finally {
  await browser.close();
  srv.fechar();
}
process.exit(falhou ? 1 : 0);
