// Controle da página: telas por estado do usuário, consulta e formulário de veículo.
import { auth, entrarComGoogle, sair, observarLogin, limparCacheLocal, marcarCacheEmUso, cacheEmUso } from './firebase.js?v=8';
import {
  observarMeuUsuario, solicitarAcesso, observarVeiculos, criarVeiculo, atualizarVeiculo, excluirVeiculo,
  observarPedidosExclusao, pedirExclusao,
} from './dados.js?v=8';
import { normalizarPlaca, placaValida, formatarPlaca } from './placa.js?v=8';
import { SITUACOES, situacaoPorValor, MODELOS } from './constantes.js?v=8';
import { mensagemErroLogin } from './mensagens.js?v=8';
import { prepararBotaoGoogle, desativarSelecaoAutomatica } from './login-google.js?v=8';

const $ = sel => document.querySelector(sel);
const CORES = ['Branco', 'Preto', 'Prata', 'Cinza', 'Vermelho', 'Azul', 'Verde', 'Amarelo', 'Bege', 'Marrom', 'Vinho', 'Laranja', 'Dourado'];

const estado = {
  usuario: null,       // usuário do Firebase Auth
  perfil: null,        // documento usuarios/{uid}
  veiculos: [],
  filtro: '',
  editando: null,      // placa em edição, ou null para novo
  pararMeuUsuario: null,
  pararVeiculos: null,
  pedidosExclusao: new Map(), // placa → pedido
  pararPedidos: null,
};
export const contexto = estado; // usado pela área de administração

// ---------- Telas ----------
export function mostrarTela(nome) {
  for (const s of document.querySelectorAll('[data-tela]')) s.hidden = s.dataset.tela !== nome;
}

export function ehAdmin() {
  return estado.perfil?.status === 'aprovado' && estado.perfil?.papel === 'admin';
}

const ganchos = { aoEntrarAprovado: [], aoSairAprovado: [], aoMudarPedidos: [] };
export function aoMudarPedidosExclusao(fn) {
  ganchos.aoMudarPedidos.push(fn);
}
export function aoMudarAprovacao(entrar, sairFn) {
  ganchos.aoEntrarAprovado.push(entrar);
  ganchos.aoSairAprovado.push(sairFn);
}

observarLogin(usuario => {
  estado.pararMeuUsuario?.();
  pararConsulta();
  estado.usuario = usuario;
  estado.perfil = null;
  $('#botao-sair').hidden = !usuario;
  $('#topo-usuario').textContent = usuario ? (usuario.displayName || usuario.email) : '';
  if (!usuario) return mostrarTela('entrar');
  mostrarTela('carregando');
  estado.pararMeuUsuario = observarMeuUsuario(usuario.uid, aplicarPerfil, () => {
    $('#texto-negado').textContent = 'Não foi possível verificar seu acesso. Tente novamente.';
    mostrarTela('negado');
  });
});

async function aplicarPerfil(perfil) {
  estado.perfil = perfil;
  if (perfil?.status !== 'aprovado') {
    pararConsulta();
    if (cacheEmUso()) { // perdeu o acesso: apaga os veículos guardados no aparelho
      estado.pararMeuUsuario?.();
      await limparCacheLocal();
      return location.reload();
    }
  }
  if (!perfil) return mostrarTela('codigo');
  if (perfil.status === 'pendente') return mostrarTela('aguardando');
  if (perfil.status === 'recusado') {
    $('#texto-negado').textContent = 'Seu pedido foi recusado. Fale com o administrador do pelotão.';
    return mostrarTela('negado');
  }
  if (perfil.status === 'bloqueado') {
    $('#texto-negado').textContent = 'Seu acesso foi bloqueado. Fale com o administrador do pelotão.';
    return mostrarTela('negado');
  }
  if (perfil.status === 'aprovado') iniciarConsulta();
}

function mostrarAba(nome) {
  for (const a of document.querySelectorAll('.aba')) a.classList.toggle('ativa', a.dataset.aba === nome);
  $('#painel-veiculos').hidden = nome !== 'veiculos';
  $('#painel-admin').hidden = nome !== 'admin';
}

function iniciarConsulta() {
  marcarCacheEmUso();
  mostrarTela('consulta');
  $('#abas').hidden = !ehAdmin();
  if (!ehAdmin()) mostrarAba('veiculos');
  if (!estado.pararVeiculos) {
    estado.pararVeiculos = observarVeiculos(v => {
      estado.veiculos = v;
      $('#erro-lista').textContent = '';
      desenharLista();
    }, () => { $('#erro-lista').textContent = 'Sem permissão para ver os veículos.'; });
  }
  if (!estado.pararPedidos) {
    estado.pararPedidos = observarPedidosExclusao(lista => {
      estado.pedidosExclusao = new Map(lista.map(p => [p.placa, p]));
      desenharLista();
      ganchos.aoMudarPedidos.forEach(f => f(lista));
    }, () => {});
  }
  ganchos.aoEntrarAprovado.forEach(f => f());
}

function pararConsulta() {
  estado.pararVeiculos?.();
  estado.pararVeiculos = null;
  estado.veiculos = [];
  estado.pararPedidos?.();
  estado.pararPedidos = null;
  estado.pedidosExclusao = new Map();
  $('#lista').replaceChildren();
  $('#filtros').replaceChildren();
  $('#resumo').textContent = '';
  mostrarAba('veiculos');
  $('#dialogo-veiculo').open && $('#dialogo-veiculo').close();
  $('#dialogo-exclusao').open && $('#dialogo-exclusao').close();
  ganchos.aoSairAprovado.forEach(f => f());
}

// ---------- Entrar / código ----------
$('#botao-google').addEventListener('click', async () => {
  $('#erro-entrar').textContent = '';
  try { await entrarComGoogle(); } catch (e) {
    $('#erro-entrar').textContent = mensagemErroLogin(e.code, navigator.userAgent);
  }
});
$('#botao-sair').addEventListener('click', () => { desativarSelecaoAutomatica(); sair(); });

prepararBotaoGoogle($('#botao-google-oficial'), () => {
  $('#erro-entrar').textContent = 'Não foi possível entrar. Tente novamente.';
}).then(ok => { if (ok) $('#botao-google').hidden = true; });

$('#form-codigo').addEventListener('submit', async ev => {
  ev.preventDefault();
  const botao = ev.submitter;
  $('#erro-codigo').textContent = '';
  botao.disabled = true;
  try {
    await solicitarAcesso(auth.currentUser, $('#campo-codigo').value);
  } catch (e) {
    $('#erro-codigo').textContent = e.code === 'permission-denied'
      ? 'Código inválido. Confira com o administrador.'
      : 'Não foi possível enviar. Verifique a conexão.';
  } finally { botao.disabled = false; }
});

// ---------- Lista ----------
function desenharFiltros() {
  const contagem = {};
  for (const v of estado.veiculos) contagem[v.situacao] = (contagem[v.situacao] || 0) + 1;
  const opcoes = [{ valor: '', rotulo: 'Todos', cor: '#94a3b8' }, ...SITUACOES];
  $('#filtros').replaceChildren(...opcoes.map(s => {
    const b = document.createElement('button');
    b.className = 'filtro' + (estado.filtro === s.valor ? ' ativo' : '');
    b.dataset.situacao = s.valor;
    b.style.setProperty('--cor', s.cor);
    const n = s.valor ? (contagem[s.valor] || 0) : estado.veiculos.length;
    b.textContent = `${s.rotulo.split('/')[0]} ${n}`;
    b.addEventListener('click', () => { estado.filtro = s.valor; desenharLista(); });
    return b;
  }));
}

function quando(data) {
  if (!data?.toDate) return '';
  const d = data.toDate();
  const min = Math.round((Date.now() - d.getTime()) / 60000);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  if (min < 60 * 24) return `há ${Math.round(min / 60)} h`;
  return d.toLocaleDateString('pt-BR');
}

function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto != null) e.textContent = texto;
  return e;
}

function filtrados() {
  const termo = $('#busca').value.trim();
  const termoPlaca = normalizarPlaca(termo);
  const termoTexto = termo.toLowerCase();
  return estado.veiculos
    .filter(v => !estado.filtro || v.situacao === estado.filtro)
    .filter(v => !termo || (termoPlaca && v.placa.includes(termoPlaca)) || v.modelo.toLowerCase().includes(termoTexto))
    .sort((a, b) => (b.atualizadoEm?.toMillis?.() ?? 0) - (a.atualizadoEm?.toMillis?.() ?? 0));
}

function desenharLista() {
  desenharFiltros();
  const lista = filtrados();
  $('#resumo').textContent = estado.veiculos.length
    ? `${lista.length} de ${estado.veiculos.length} veículo(s)`
    : 'Nenhum veículo cadastrado ainda.';
  $('#lista').replaceChildren(...lista.map(v => {
    const s = situacaoPorValor(v.situacao);
    const li = el('li', 'cartao-veiculo');
    li.style.setProperty('--cor', s.cor);
    li.tabIndex = 0;
    const linha = el('div', 'linha');
    const grupoPlaca = el('span', 'grupo-placa');
    grupoPlaca.append(el('span', 'placa', formatarPlaca(v.placa)));
    if (!ehAdmin() && !estado.pedidosExclusao.has(v.placa)) grupoPlaca.append(botaoLixeira(v.placa));
    linha.append(grupoPlaca, el('span', 'selo', s.rotulo));
    const detalhe = el('div', 'detalhe', [v.modelo, v.cor].filter(Boolean).join(' · '));
    li.append(linha, detalhe);
    if (v.artigo) li.append(el('div', 'artigo', v.artigo));
    if (v.observacoes) li.append(el('div', 'observacoes', v.observacoes));
    if (estado.pedidosExclusao.has(v.placa)) li.append(el('span', 'selo-exclusao', 'Exclusão solicitada'));
    li.append(el('div', 'rodape-cartao', [v.atualizadoPorNome, quando(v.atualizadoEm)].filter(Boolean).join(' · ')));
    const abrir = () => abrirFormulario(v);
    li.addEventListener('click', abrir);
    li.addEventListener('keydown', e => { if (e.key === 'Enter') abrir(); });
    return li;
  }));
}
$('#busca').addEventListener('input', desenharLista);

// ---------- Formulário ----------
$('#lista-modelos').replaceChildren(...MODELOS.map(m => Object.assign(document.createElement('option'), { value: m })));
$('#lista-cores').replaceChildren(...CORES.map(c => Object.assign(document.createElement('option'), { value: c })));
$('#opcoes-situacao').replaceChildren(...SITUACOES.map(s => {
  const l = el('label', 'opcao-situacao');
  l.style.setProperty('--cor', s.cor);
  const r = Object.assign(document.createElement('input'), { type: 'radio', name: 'situacao', value: s.valor, required: true });
  l.append(r, el('span', null, s.rotulo));
  return l;
}));

const campo = id => $(`#campo-${id}`);

export function abrirFormulario(v = null) {
  estado.editando = v?.placa ?? null;
  $('#titulo-dialogo').textContent = v ? `Veículo ${formatarPlaca(v.placa)}` : 'Novo veículo';
  campo('placa').value = v ? formatarPlaca(v.placa) : '';
  campo('placa').disabled = !!v;
  campo('modelo').value = v?.modelo ?? '';
  campo('cor').value = v?.cor ?? '';
  campo('artigo').value = v?.artigo ?? '';
  campo('observacoes').value = v?.observacoes ?? '';
  for (const r of document.querySelectorAll('input[name="situacao"]')) r.checked = r.value === (v?.situacao ?? 'procurado');
  $('#meta-veiculo').textContent = v
    ? `Cadastrado por ${v.criadoPorNome} ${quando(v.criadoEm)}. Última edição: ${v.atualizadoPorNome} ${quando(v.atualizadoEm)}.`
    : '';
  $('#erro-veiculo').textContent = '';
  $('#botao-excluir').hidden = !(v && ehAdmin());
  const pedido = v && estado.pedidosExclusao.get(v.placa);
  $('#info-exclusao').hidden = !pedido;
  if (pedido) {
    const titulo = el('strong', null, `Exclusão solicitada por ${pedido.solicitadoPorNome}`);
    $('#info-exclusao').replaceChildren(titulo, el('div', null, `${quando(pedido.criadoEm)} · ${pedido.motivo}`));
  }
  $('#dialogo-veiculo').showModal();
  if (!v) campo('placa').focus();
}

$('#botao-novo').addEventListener('click', () => abrirFormulario());
$('#botao-cancelar').addEventListener('click', () => $('#dialogo-veiculo').close());

$('#form-veiculo').addEventListener('submit', async ev => {
  ev.preventDefault();
  const dados = {
    placa: campo('placa').value,
    modelo: campo('modelo').value,
    cor: campo('cor').value,
    situacao: document.querySelector('input[name="situacao"]:checked')?.value,
    artigo: campo('artigo').value,
    observacoes: campo('observacoes').value,
  };
  if (!estado.editando && !placaValida(dados.placa)) {
    $('#erro-veiculo').textContent = 'Placa inválida. Use o formato ABC1234 ou ABC1D23.';
    return;
  }
  if (!dados.modelo.trim() || !dados.cor.trim()) {
    $('#erro-veiculo').textContent = 'Preencha modelo e cor.';
    return;
  }
  const botao = $('#botao-salvar');
  botao.disabled = true;
  try {
    const autor = { uid: auth.currentUser.uid, nome: estado.perfil.nome };
    if (estado.editando) await atualizarVeiculo(estado.editando, dados, autor);
    else await criarVeiculo(dados, autor);
    $('#dialogo-veiculo').close();
  } catch (e) {
    $('#erro-veiculo').textContent = e.message === 'ja-existe'
      ? `A placa ${formatarPlaca(dados.placa)} já está cadastrada. Busque por ela para editar.`
      : e.code === 'permission-denied' ? 'Sem permissão para salvar.' : 'Não foi possível salvar. Verifique a conexão.';
  } finally { botao.disabled = false; }
});

// ---------- Reportar exclusão (membros, pela lixeira do cartão) ----------
const ICONE_LIXEIRA = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>';

function botaoLixeira(placa) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'botao-lixeira';
  b.title = 'Reportar exclusão';
  b.setAttribute('aria-label', 'Reportar exclusão');
  b.innerHTML = ICONE_LIXEIRA; // ícone fixo, sem dados do usuário
  b.addEventListener('click', e => { e.stopPropagation(); abrirReporteExclusao(placa); });
  b.addEventListener('keydown', e => e.stopPropagation());
  return b;
}

let placaReporte = null;
function abrirReporteExclusao(placa) {
  placaReporte = placa;
  $('#placa-exclusao').textContent = formatarPlaca(placa);
  $('#campo-motivo').value = '';
  $('#erro-exclusao').textContent = '';
  $('#dialogo-exclusao').showModal();
  $('#campo-motivo').focus();
}
$('#botao-cancelar-pedido').addEventListener('click', () => $('#dialogo-exclusao').close());
$('#form-exclusao').addEventListener('submit', async ev => {
  ev.preventDefault();
  const motivo = $('#campo-motivo').value.trim();
  if (motivo.length < 5) {
    $('#erro-exclusao').textContent = 'Explique o motivo do pedido (mínimo de 5 caracteres).';
    return;
  }
  const botao = $('#botao-enviar-pedido');
  botao.disabled = true;
  try {
    await pedirExclusao(placaReporte, motivo, { uid: auth.currentUser.uid, nome: estado.perfil.nome });
    $('#dialogo-exclusao').close();
  } catch (e) {
    $('#erro-exclusao').textContent = e.message === 'ja-pedido'
      ? 'Já existe um pedido de exclusão para este veículo.'
      : 'Não foi possível enviar o pedido. Verifique a conexão.';
  } finally { botao.disabled = false; }
});

$('#botao-excluir').addEventListener('click', async () => {
  const placa = estado.editando;
  const veiculo = estado.veiculos.find(v => v.placa === placa);
  if (!veiculo) return;
  const pedido = estado.pedidosExclusao.get(placa);
  const motivo = prompt(`Excluir o veículo ${formatarPlaca(placa)}?\nMotivo da exclusão (opcional):`, pedido?.motivo ?? '');
  if (motivo === null) return; // cancelou
  try {
    await excluirVeiculo(veiculo, { motivo, solicitadoPorNome: pedido?.solicitadoPorNome },
      { uid: auth.currentUser.uid, nome: estado.perfil.nome });
    $('#dialogo-veiculo').close();
  } catch {
    $('#erro-veiculo').textContent = 'Não foi possível excluir.';
  }
});

// ---------- Abas ----------
for (const aba of document.querySelectorAll('.aba')) {
  aba.addEventListener('click', () => mostrarAba(aba.dataset.aba));
}
