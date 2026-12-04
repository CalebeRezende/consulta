import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizarPlaca, placaValida, formatarPlaca } from '../js/placa.js';
import { SITUACOES, situacaoPorValor, MODELOS, gerarCodigo, ALFABETO_CODIGO } from '../js/constantes.js';

test('normaliza placa', () => {
  assert.equal(normalizarPlaca(' abc-1d23 '), 'ABC1D23');
  assert.equal(normalizarPlaca('abc 1234'), 'ABC1234');
  assert.equal(normalizarPlaca(undefined), '');
});
test('valida formatos', () => {
  assert.ok(placaValida('ABC1234'));
  assert.ok(placaValida('ABC1D23'));
  assert.ok(placaValida('abc-1d23'));
  assert.ok(!placaValida('AB12345'));
  assert.ok(!placaValida('ABCD123'));
  assert.ok(!placaValida(''));
});
test('formata placa', () => {
  assert.equal(formatarPlaca('ABC1D23'), 'ABC-1D23');
  assert.equal(formatarPlaca('abc1234'), 'ABC-1234');
});
test('situações', () => {
  assert.deepEqual(SITUACOES.map(s => s.valor), ['procurado', 'roubado', 'furtado', 'abordado', 'localizado']);
  assert.equal(situacaoPorValor('procurado').cor, '#dc2626');
  assert.equal(situacaoPorValor('localizado').rotulo, 'Localizado/Recuperado');
  assert.ok(MODELOS.length >= 40);
});
test('gera código', () => {
  const c = gerarCodigo();
  assert.equal(c.length, 8);
  for (const ch of c) assert.ok(ALFABETO_CODIGO.includes(ch));
  assert.equal(gerarCodigo(5).length, 5);
});

import { mensagemErroLogin } from '../js/mensagens.js';
test('mensagens de erro de login', () => {
  const ig = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Instagram 300.0';
  const chrome = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36';
  assert.equal(mensagemErroLogin('auth/popup-closed-by-user', chrome), '');
  assert.equal(mensagemErroLogin('auth/cancelled-popup-request', chrome), '');
  assert.match(mensagemErroLogin('auth/popup-blocked', chrome), /bloqueou a janela/);
  assert.match(mensagemErroLogin('auth/network-request-failed', chrome), /conexão/);
  for (const ua of [ig, 'Mozilla/5.0 (iPhone) Mobile/15E148 Telegram-iOS', 'Mozilla/5.0 (Linux; Android 14; wv) Chrome/120 Mobile WhatsApp', 'Mozilla/5.0 (iPhone) FBAN/FBIOS']) {
    assert.match(mensagemErroLogin('auth/internal-error', ua), /Chrome ou Safari/);
  }
  assert.match(mensagemErroLogin('auth/internal-error', chrome), /Não foi possível entrar/);
});
