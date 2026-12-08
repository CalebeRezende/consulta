import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs, collection, serverTimestamp } from 'firebase/firestore';

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-consulta',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'config/acesso'), { codigo: 'SEGREDO1' });
    await setDoc(doc(db, 'usuarios/admin'), { papel: 'admin', status: 'aprovado', email: 'a@x.com', nome: 'Admin' });
    await setDoc(doc(db, 'usuarios/membro'), { papel: 'membro', status: 'aprovado', email: 'm@x.com', nome: 'Membro' });
    await setDoc(doc(db, 'usuarios/bloq'), { papel: 'membro', status: 'bloqueado', email: 'b@x.com', nome: 'Bloq' });
    await setDoc(doc(db, 'usuarios/pend'), { papel: 'membro', status: 'pendente', email: 'p@x.com', nome: 'Pend', codigoInformado: 'SEGREDO1' });
    await setDoc(doc(db, 'veiculos/XYZ9876'), veiculo('XYZ9876', 'admin'));
  });
});

const db = (uid, email = `${uid}@x.com`) => env.authenticatedContext(uid, { email, name: uid }).firestore();
const NOMES = { admin: 'Admin', membro: 'Membro' };
function veiculo(placa, uid, extra = {}) {
  const nome = NOMES[uid] ?? uid;
  return { placa, modelo: 'Fiat Uno', cor: 'Prata', situacao: 'procurado', artigo: '', observacoes: '',
    criadoPor: uid, criadoPorNome: nome, criadoEm: serverTimestamp(),
    atualizadoPor: uid, atualizadoPorNome: nome, atualizadoEm: serverTimestamp(), ...extra };
}
function pedido(uid, codigo, extra = {}) {
  return { nome: uid, email: `${uid}@x.com`, foto: '', papel: 'membro', status: 'pendente',
    codigoInformado: codigo, criadoEm: serverTimestamp(), ...extra };
}

test('anônimo não lê veículos', async () => {
  await assertFails(getDocs(collection(env.unauthenticatedContext().firestore(), 'veiculos')));
});
test('pedido com código certo é aceito', async () => {
  await assertSucceeds(setDoc(doc(db('u1'), 'usuarios/u1'), pedido('u1', 'SEGREDO1')));
});
test('pedido com código errado é negado', async () => {
  await assertFails(setDoc(doc(db('u1'), 'usuarios/u1'), pedido('u1', 'ERRADO')));
});
test('pedido já aprovado ou admin é negado', async () => {
  await assertFails(setDoc(doc(db('u1'), 'usuarios/u1'), pedido('u1', 'SEGREDO1', { status: 'aprovado' })));
  await assertFails(setDoc(doc(db('u1'), 'usuarios/u1'), pedido('u1', 'SEGREDO1', { papel: 'admin' })));
});
test('não cria cadastro de outra pessoa', async () => {
  await assertFails(setDoc(doc(db('u1'), 'usuarios/u2'), pedido('u2', 'SEGREDO1')));
});
test('pendente não lê código, veículos, nem se autoaprova', async () => {
  const d = db('pend');
  await assertSucceeds(getDoc(doc(d, 'usuarios/pend')));
  await assertFails(getDoc(doc(d, 'config/acesso')));
  await assertFails(getDocs(collection(d, 'veiculos')));
  await assertFails(updateDoc(doc(d, 'usuarios/pend'), { status: 'aprovado' }));
});
test('pendente não recria cadastro por cima', async () => {
  await assertFails(setDoc(doc(db('pend'), 'usuarios/pend'), pedido('pend', 'SEGREDO1')));
});
test('membro não lê outros usuários nem o código', async () => {
  await assertFails(getDoc(doc(db('membro'), 'usuarios/admin')));
  await assertFails(getDoc(doc(db('membro'), 'config/acesso')));
});
test('membro lê, cria e edita veículo válido', async () => {
  const d = db('membro');
  await assertSucceeds(getDocs(collection(d, 'veiculos')));
  await assertSucceeds(setDoc(doc(d, 'veiculos/ABC1D23'), veiculo('ABC1D23', 'membro')));
  await assertSucceeds(updateDoc(doc(d, 'veiculos/XYZ9876'), { situacao: 'abordado', atualizadoPor: 'membro', atualizadoPorNome: 'Membro', atualizadoEm: serverTimestamp() }));
});
test('veículo inválido é negado', async () => {
  const d = db('membro');
  await assertFails(setDoc(doc(d, 'veiculos/AB12345'), veiculo('AB12345', 'membro')));
  await assertFails(setDoc(doc(d, 'veiculos/ABC1D23'), veiculo('ABC1D23', 'membro', { situacao: 'sumido' })));
  await assertFails(setDoc(doc(d, 'veiculos/ABC1D23'), veiculo('ABC1D23', 'membro', { atualizadoPor: 'admin' })));
  await assertFails(setDoc(doc(d, 'veiculos/ABC1D23'), veiculo('DEF1D23', 'membro')));
  await assertFails(setDoc(doc(d, 'veiculos/ABC1D23'), veiculo('ABC1D23', 'membro', { modelo: 'x'.repeat(61) })));
  await assertFails(updateDoc(doc(d, 'veiculos/XYZ9876'), { criadoPor: 'membro', atualizadoPor: 'membro', atualizadoEm: serverTimestamp() }));
});
test('membro não sobrescreve placa existente via create', async () => {
  // setDoc em doc existente é update; deve exigir criadoPor inalterado
  await assertFails(setDoc(doc(db('membro'), 'veiculos/XYZ9876'), veiculo('XYZ9876', 'membro')));
});
test('membro não exclui veículo', async () => {
  await assertFails(deleteDoc(doc(db('membro'), 'veiculos/XYZ9876')));
});
test('bloqueado não lê veículos', async () => {
  await assertFails(getDocs(collection(db('bloq'), 'veiculos')));
});
test('admin exclui veículo, gerencia código e usuários', async () => {
  const d = db('admin');
  await assertSucceeds(deleteDoc(doc(d, 'veiculos/XYZ9876')));
  await assertSucceeds(getDoc(doc(d, 'config/acesso')));
  await assertSucceeds(setDoc(doc(d, 'config/acesso'), { codigo: 'NOVO2345' }));
  await assertSucceeds(getDocs(collection(d, 'usuarios')));
  await assertSucceeds(updateDoc(doc(d, 'usuarios/pend'), { status: 'aprovado', aprovadoPor: 'admin', aprovadoEm: serverTimestamp() }));
  await assertSucceeds(deleteDoc(doc(d, 'usuarios/bloq')));
});
test('admin não rebaixa a si mesmo', async () => {
  await assertFails(updateDoc(doc(db('admin'), 'usuarios/admin'), { status: 'bloqueado' }));
});

test('nome de autor/editor precisa ser o do cadastro', async () => {
  const d = db('membro');
  await assertFails(setDoc(doc(d, 'veiculos/ABC1D23'), veiculo('ABC1D23', 'membro', { criadoPorNome: 'Sgt. Fulano' })));
  await assertFails(setDoc(doc(d, 'veiculos/ABC1D23'), veiculo('ABC1D23', 'membro', { atualizadoPorNome: 'Sgt. Fulano' })));
  await assertFails(updateDoc(doc(d, 'veiculos/XYZ9876'), { situacao: 'abordado', atualizadoPor: 'membro', atualizadoPorNome: 'Admin', atualizadoEm: serverTimestamp() }));
});
test('foto do pedido só do Google ou vazia', async () => {
  await assertFails(setDoc(doc(db('u1'), 'usuarios/u1'), pedido('u1', 'SEGREDO1', { foto: 'https://rastreador.exemplo/p.png' })));
  await assertSucceeds(setDoc(doc(db('u2'), 'usuarios/u2'), pedido('u2', 'SEGREDO1', { foto: 'https://lh3.googleusercontent.com/a/abc=s96-c' })));
});

// ---------- pedidos de exclusão ----------
function pedidoExclusao(placa, uid, extra = {}) {
  return { placa, motivo: 'Veículo recuperado pelo dono', solicitadoPor: uid,
    solicitadoPorNome: NOMES[uid] ?? uid, criadoEm: serverTimestamp(), ...extra };
}
test('membro pede exclusão com motivo', async () => {
  await assertSucceeds(setDoc(doc(db('membro'), 'pedidosExclusao/XYZ9876'), pedidoExclusao('XYZ9876', 'membro')));
});
test('pedido de exclusão inválido é negado', async () => {
  const d = db('membro');
  await assertFails(setDoc(doc(d, 'pedidosExclusao/XYZ9876'), pedidoExclusao('XYZ9876', 'membro', { motivo: 'ok' })));
  await assertFails(setDoc(doc(d, 'pedidosExclusao/XYZ9876'), pedidoExclusao('XYZ9876', 'membro', { motivo: 'x'.repeat(301) })));
  await assertFails(setDoc(doc(d, 'pedidosExclusao/XYZ9876'), pedidoExclusao('XYZ9876', 'membro', { solicitadoPorNome: 'Admin' })));
  await assertFails(setDoc(doc(d, 'pedidosExclusao/XYZ9876'), pedidoExclusao('XYZ9876', 'membro', { solicitadoPor: 'admin' })));
  await assertFails(setDoc(doc(d, 'pedidosExclusao/ABC1D23'), pedidoExclusao('ABC1D23', 'membro'))); // veículo não existe
  await assertFails(setDoc(doc(d, 'pedidosExclusao/XYZ9876'), pedidoExclusao('DEF1234', 'membro')));
  await assertFails(setDoc(doc(db('pend'), 'pedidosExclusao/XYZ9876'), pedidoExclusao('XYZ9876', 'pend')));
});
test('só um pedido por veículo e só o admin resolve', async () => {
  const d = db('membro');
  await assertSucceeds(setDoc(doc(d, 'pedidosExclusao/XYZ9876'), pedidoExclusao('XYZ9876', 'membro')));
  await assertFails(setDoc(doc(d, 'pedidosExclusao/XYZ9876'), pedidoExclusao('XYZ9876', 'membro', { motivo: 'Outro motivo qualquer' })));
  await assertSucceeds(getDocs(collection(d, 'pedidosExclusao')));
  await assertFails(getDocs(collection(db('pend'), 'pedidosExclusao')));
  await assertFails(deleteDoc(doc(d, 'pedidosExclusao/XYZ9876')));
  await assertSucceeds(deleteDoc(doc(db('admin'), 'pedidosExclusao/XYZ9876')));
});

// ---------- histórico de veículos excluídos ----------
function registroExclusao(uid, extra = {}) {
  return { placa: 'XYZ9876', veiculo: { placa: 'XYZ9876', modelo: 'Fiat Uno', cor: 'Prata', situacao: 'procurado' },
    motivo: 'Recuperado', solicitadoPorNome: '', excluidoPor: uid, excluidoPorNome: NOMES[uid] ?? uid,
    excluidoEm: serverTimestamp(), ...extra };
}
test('admin registra veículo excluído; membro não', async () => {
  await assertSucceeds(setDoc(doc(db('admin'), 'excluidos/r1'), registroExclusao('admin')));
  await assertFails(setDoc(doc(db('membro'), 'excluidos/r2'), registroExclusao('membro')));
  await assertFails(setDoc(doc(db('admin'), 'excluidos/r3'), registroExclusao('admin', { excluidoPor: 'membro' })));
  await assertFails(setDoc(doc(db('admin'), 'excluidos/r4'), registroExclusao('admin', { excluidoPorNome: 'Outro' })));
});
test('histórico só o admin lê e ninguém altera ou apaga', async () => {
  await env.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(), 'excluidos/r1'), { placa: 'XYZ9876' }));
  await assertSucceeds(getDocs(collection(db('admin'), 'excluidos')));
  await assertFails(getDocs(collection(db('membro'), 'excluidos')));
  await assertFails(updateDoc(doc(db('admin'), 'excluidos/r1'), { placa: 'ABC1234' }));
  await assertFails(deleteDoc(doc(db('admin'), 'excluidos/r1')));
});
