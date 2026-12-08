// Área de administração: código de acesso, pedidos e usuários.
import { auth } from './firebase.js?v=7';
import { observarUsuarios, definirStatus, removerUsuario, observarCodigo, trocarCodigo, excluirVeiculo, descartarPedidoExclusao } from './dados.js?v=7';
import { formatarPlaca } from './placa.js?v=7';
import { gerarCodigo } from './constantes.js?v=7';
import { ehAdmin, aoMudarAprovacao, aoMudarPedidosExclusao, contexto } from './app.js?v=7';

const painel = document.querySelector('#painel-admin');
const contador = document.querySelector('#contador-pendentes');
let pararUsuarios = null;
let pararCodigo = null;
let usuarios = [];
let codigo = '';
let pedidosExclusao = [];

const ROTULO_STATUS = { pendente: 'Pendente', aprovado: 'Aprovado', recusado: 'Recusado', bloqueado: 'Bloqueado' };

function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto != null) e.textContent = texto;
  return e;
}

function botao(texto, classe, acao) {
  const b = el('button', `botao-pequeno ${classe}`, texto);
  b.addEventListener('click', async () => {
    b.disabled = true;
    try { await acao(); } catch { alert('Não foi possível concluir a ação.'); } finally { b.disabled = false; }
  });
  return b;
}

function linhaUsuario(u) {
  const linha = el('div', 'linha-usuario');
  if (u.foto) linha.append(Object.assign(document.createElement('img'), { src: u.foto, alt: '', referrerPolicy: 'no-referrer' }));
  const quem = el('div', 'quem', u.nome || u.email);
  quem.append(el('small', null, u.email));
  const papel = u.papel === 'admin' ? 'Administrador' : 'Membro';
  quem.append(el('small', 'estado-usuario', `${papel} · ${ROTULO_STATUS[u.status] ?? u.status}`));
  linha.append(quem);
  if (u.uid === auth.currentUser?.uid) return linha; // sem ações sobre si mesmo
  const botoes = el('div', 'botoes-usuario');
  const status = s => () => definirStatus(u.uid, s, auth.currentUser);
  if (u.status === 'pendente') botoes.append(botao('Aprovar', 'ok', status('aprovado')), botao('Recusar', 'nao', status('recusado')));
  if (u.status === 'aprovado') botoes.append(botao('Bloquear', 'nao', status('bloqueado')));
  if (u.status === 'bloqueado' || u.status === 'recusado') {
    botoes.append(botao('Reativar', 'ok', status('aprovado')));
    botoes.append(botao('Remover', '', async () => {
      if (confirm(`Remover o cadastro de ${u.email}? A pessoa poderá pedir acesso de novo com o código.`)) await removerUsuario(u.uid);
    }));
  }
  linha.append(botoes);
  return linha;
}

function linhaExclusao(p) {
  const v = contexto.veiculos.find(x => x.placa === p.placa);
  const linha = el('div', 'linha-exclusao');
  const topo = el('div', 'linha');
  topo.append(el('span', 'placa', formatarPlaca(p.placa)));
  linha.append(topo);
  if (v) linha.append(el('small', null, [v.modelo, v.cor].filter(Boolean).join(' · ')));
  linha.append(el('div', 'motivo', p.motivo));
  const quandoTxt = p.criadoEm?.toDate ? p.criadoEm.toDate().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
  linha.append(el('small', null, `Pedido por ${p.solicitadoPorNome}${quandoTxt ? ' · ' + quandoTxt : ''}`));
  const botoes = el('div', 'botoes-usuario');
  botoes.style.marginTop = '8px';
  botoes.append(
    botao('Excluir veículo', 'nao', async () => {
      if (confirm(`Excluir o veículo ${formatarPlaca(p.placa)}? Esta ação não pode ser desfeita.`)) await excluirVeiculo(p.placa);
    }),
    botao('Manter', 'ok', () => descartarPedidoExclusao(p.placa)),
  );
  linha.append(botoes);
  return linha;
}

function desenhar() {
  const pendentes = usuarios.filter(u => u.status === 'pendente');
  const demais = usuarios.filter(u => u.status !== 'pendente')
    .sort((a, b) => (a.nome || a.email || '').localeCompare(b.nome || b.email || '', 'pt-BR'));
  const totalPendencias = pendentes.length + pedidosExclusao.length;
  contador.hidden = totalPendencias === 0;
  contador.textContent = totalPendencias;

  const blocoCodigo = el('div', 'bloco-admin');
  blocoCodigo.append(el('h3', null, 'Código de acesso'));
  const atual = el('div', 'codigo-atual', codigo || '—');
  atual.id = 'codigo-atual';
  blocoCodigo.append(atual, el('p', 'discreto', 'Só você vê este código. Quem entrar com ele ainda precisa da sua aprovação. Gerar um novo invalida o anterior para novos pedidos.'));
  blocoCodigo.append(botao('Gerar novo código', '', async () => {
    if (confirm('Gerar um novo código? O código atual deixará de funcionar.')) await trocarCodigo(gerarCodigo());
  }));

  const blocoPendentes = el('div', 'bloco-admin');
  blocoPendentes.append(el('h3', null, `Pedidos de acesso (${pendentes.length})`));
  if (!pendentes.length) blocoPendentes.append(el('p', 'discreto', 'Nenhum pedido aguardando.'));
  blocoPendentes.append(...pendentes.map(linhaUsuario));

  const blocoUsuarios = el('div', 'bloco-admin');
  blocoUsuarios.append(el('h3', null, `Usuários (${demais.length})`));
  blocoUsuarios.append(...demais.map(linhaUsuario));

  const blocoExclusao = el('div', 'bloco-admin');
  blocoExclusao.append(el('h3', null, `Pedidos de exclusão (${pedidosExclusao.length})`));
  if (!pedidosExclusao.length) blocoExclusao.append(el('p', 'discreto', 'Nenhum pedido de exclusão.'));
  blocoExclusao.append(...[...pedidosExclusao]
    .sort((a, b) => (a.criadoEm?.toMillis?.() ?? 0) - (b.criadoEm?.toMillis?.() ?? 0))
    .map(linhaExclusao));

  painel.replaceChildren(blocoPendentes, blocoExclusao, blocoCodigo, blocoUsuarios);
}

function iniciar() {
  if (!ehAdmin() || pararUsuarios) return;
  const falha = () => { painel.replaceChildren(el('p', 'erro', 'Sem permissão de administrador.')); };
  pararUsuarios = observarUsuarios(u => { usuarios = u; desenhar(); }, falha);
  pararCodigo = observarCodigo(c => { codigo = c; desenhar(); }, falha);
}

function parar() {
  pararUsuarios?.();
  pararCodigo?.();
  pararUsuarios = pararCodigo = null;
  usuarios = [];
  codigo = '';
  pedidosExclusao = [];
  painel.replaceChildren();
  contador.hidden = true;
}

aoMudarAprovacao(() => (ehAdmin() ? iniciar() : parar()), parar);
aoMudarPedidosExclusao(lista => {
  pedidosExclusao = lista;
  if (pararUsuarios) desenhar();
});
