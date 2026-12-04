// Listas configuráveis do app. Ao mudar SITUACOES, atualize também firestore.rules.
export const SITUACOES = [
  { valor: 'procurado', rotulo: 'Procurado', cor: '#dc2626' },
  { valor: 'roubado', rotulo: 'Roubado', cor: '#ea580c' },
  { valor: 'furtado', rotulo: 'Furtado', cor: '#d97706' },
  { valor: 'abordado', rotulo: 'Abordado', cor: '#2563eb' },
  { valor: 'localizado', rotulo: 'Localizado/Recuperado', cor: '#16a34a' },
];

export function situacaoPorValor(v) {
  return SITUACOES.find(s => s.valor === v) ?? { valor: v, rotulo: v, cor: '#6b7280' };
}

export const MODELOS = [
  'Chevrolet Onix', 'Chevrolet Prisma', 'Chevrolet Celta', 'Chevrolet Corsa', 'Chevrolet Cruze',
  'Chevrolet S10', 'Chevrolet Spin', 'Chevrolet Tracker', 'Chevrolet Montana', 'Chevrolet Cobalt',
  'Fiat Uno', 'Fiat Palio', 'Fiat Strada', 'Fiat Toro', 'Fiat Mobi', 'Fiat Argo', 'Fiat Cronos',
  'Fiat Siena', 'Fiat Pulse', 'Fiat Fiorino',
  'Volkswagen Gol', 'Volkswagen Voyage', 'Volkswagen Fox', 'Volkswagen Polo', 'Volkswagen Virtus',
  'Volkswagen T-Cross', 'Volkswagen Saveiro', 'Volkswagen Amarok', 'Volkswagen Nivus', 'Volkswagen Up',
  'Ford Ka', 'Ford Fiesta', 'Ford EcoSport', 'Ford Ranger', 'Ford Focus',
  'Hyundai HB20', 'Hyundai Creta', 'Hyundai Tucson',
  'Renault Sandero', 'Renault Logan', 'Renault Kwid', 'Renault Duster', 'Renault Oroch',
  'Toyota Corolla', 'Toyota Hilux', 'Toyota Etios', 'Toyota Yaris', 'Toyota SW4',
  'Honda Civic', 'Honda City', 'Honda Fit', 'Honda HR-V',
  'Nissan Kicks', 'Nissan Versa', 'Nissan Frontier',
  'Jeep Renegade', 'Jeep Compass',
  'Mitsubishi L200', 'Peugeot 208', 'Citroën C3',
  'Honda CG 160', 'Honda Biz', 'Honda Bros', 'Honda CB 300', 'Yamaha Fazer 250', 'Yamaha Factor 150',
];

export const ALFABETO_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function gerarCodigo(tamanho = 8) {
  const bytes = new Uint32Array(tamanho);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => ALFABETO_CODIGO[b % ALFABETO_CODIGO.length]).join('');
}
