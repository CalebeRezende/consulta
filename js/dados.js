// Acesso ao Firestore. As regras do servidor decidem o que é permitido.
import {
  doc, collection, setDoc, updateDoc, deleteDoc, onSnapshot, runTransaction, serverTimestamp, writeBatch,
  query, orderBy, limit,
} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js';
import { db } from './firebase.js?v=8';
import { normalizarPlaca } from './placa.js?v=8';

const nomeDe = user => user.displayName || user.email || 'Sem nome';

// `autor` = { uid, nome } com o nome do cadastro em usuarios/{uid} (as regras exigem que coincidam).

export function observarMeuUsuario(uid, cb, erro) {
  return onSnapshot(doc(db, 'usuarios', uid), s => cb(s.exists() ? s.data() : null), erro);
}

export async function solicitarAcesso(user, codigo) {
  await setDoc(doc(db, 'usuarios', user.uid), {
    nome: nomeDe(user).slice(0, 100),
    email: user.email,
    foto: /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\/\S{1,480}$/.test(user.photoURL || '') ? user.photoURL : '',
    papel: 'membro',
    status: 'pendente',
    codigoInformado: String(codigo).trim().toUpperCase(),
    criadoEm: serverTimestamp(),
  });
}

export function observarVeiculos(cb, erro) {
  return onSnapshot(collection(db, 'veiculos'), s => cb(s.docs.map(d => d.data({ serverTimestamps: 'estimate' }))), erro);
}

function camposEditaveis(d) {
  return {
    modelo: d.modelo.trim(),
    cor: d.cor.trim(),
    situacao: d.situacao,
    artigo: (d.artigo || '').trim(),
    observacoes: (d.observacoes || '').trim(),
  };
}

function carimboEdicao(autor) {
  return { atualizadoPor: autor.uid, atualizadoPorNome: autor.nome, atualizadoEm: serverTimestamp() };
}

export async function criarVeiculo(dados, autor) {
  const placa = normalizarPlaca(dados.placa);
  const ref = doc(db, 'veiculos', placa);
  await runTransaction(db, async t => {
    if ((await t.get(ref)).exists()) throw new Error('ja-existe');
    t.set(ref, {
      placa, ...camposEditaveis(dados),
      criadoPor: autor.uid, criadoPorNome: autor.nome, criadoEm: serverTimestamp(),
      ...carimboEdicao(autor),
    });
  });
}

export function atualizarVeiculo(placa, dados, autor) {
  return updateDoc(doc(db, 'veiculos', placa), { ...camposEditaveis(dados), ...carimboEdicao(autor) });
}

// Exclui o veículo (só admin): guarda uma cópia no histórico e apaga o pedido de exclusão, se houver.
// `info` = { motivo, solicitadoPorNome }; `autor` = { uid, nome }.
export function excluirVeiculo(veiculo, info, autor) {
  const lote = writeBatch(db);
  lote.set(doc(collection(db, 'excluidos')), {
    placa: veiculo.placa,
    veiculo,
    motivo: (info.motivo || '').trim().slice(0, 300),
    solicitadoPorNome: info.solicitadoPorNome || '',
    excluidoPor: autor.uid,
    excluidoPorNome: autor.nome,
    excluidoEm: serverTimestamp(),
  });
  lote.delete(doc(db, 'veiculos', veiculo.placa));
  lote.delete(doc(db, 'pedidosExclusao', veiculo.placa));
  return lote.commit();
}

export function observarExcluidos(cb, erro, maximo = 100) {
  const q = query(collection(db, 'excluidos'), orderBy('excluidoEm', 'desc'), limit(maximo));
  return onSnapshot(q, s => cb(s.docs.map(d => d.data({ serverTimestamps: 'estimate' }))), erro);
}

// ---------- Pedidos de exclusão ----------
export function observarPedidosExclusao(cb, erro) {
  return onSnapshot(collection(db, 'pedidosExclusao'),
    s => cb(s.docs.map(d => d.data({ serverTimestamps: 'estimate' }))), erro);
}

export async function pedirExclusao(placa, motivo, autor) {
  const ref = doc(db, 'pedidosExclusao', placa);
  await runTransaction(db, async t => {
    if ((await t.get(ref)).exists()) throw new Error('ja-pedido');
    t.set(ref, {
      placa, motivo: motivo.trim(), solicitadoPor: autor.uid, solicitadoPorNome: autor.nome,
      criadoEm: serverTimestamp(),
    });
  });
}

export function descartarPedidoExclusao(placa) {
  return deleteDoc(doc(db, 'pedidosExclusao', placa));
}

// ---------- Administração (as regras só permitem ao admin) ----------
export function observarUsuarios(cb, erro) {
  return onSnapshot(collection(db, 'usuarios'), s => cb(s.docs.map(d => ({ uid: d.id, ...d.data() }))), erro);
}

export function definirStatus(uid, status, admin) {
  const extra = status === 'aprovado' ? { aprovadoPor: admin.uid, aprovadoEm: serverTimestamp() } : {};
  return updateDoc(doc(db, 'usuarios', uid), { status, ...extra });
}

export function removerUsuario(uid) {
  return deleteDoc(doc(db, 'usuarios', uid));
}

export function observarCodigo(cb, erro) {
  return onSnapshot(doc(db, 'config', 'acesso'), s => cb(s.exists() ? s.data().codigo : ''), erro);
}

export function trocarCodigo(novo) {
  return setDoc(doc(db, 'config', 'acesso'), { codigo: novo });
}
