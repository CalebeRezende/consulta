// Utilitários de placa (formato antigo AAA9999 e Mercosul AAA9A99).
const PADRAO = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/;

export function normalizarPlaca(s) {
  return String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function placaValida(s) {
  return PADRAO.test(normalizarPlaca(s));
}

export function formatarPlaca(s) {
  const p = normalizarPlaca(s);
  return p.length === 7 ? `${p.slice(0, 3)}-${p.slice(3)}` : p;
}
