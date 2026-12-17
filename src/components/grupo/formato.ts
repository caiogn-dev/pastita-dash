/** Formatos das telas do grupo (17/12). */
const REAIS = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

/** "R$ 14.852" — painel de grupo fala em reais inteiros; centavo é ruído a essa altura. */
export const reais = (valor: number | null | undefined): string =>
  REAIS.format(Math.round(Number(valor) || 0)).replace(/\u00A0/g, ' ');

export const pedidosTexto = (n: number): string => `${n} ${n === 1 ? 'pedido' : 'pedidos'}`;

/** "R$ 27,9 mil" — para o ritmo e os rótulos curtos. Abaixo de mil, o valor inteiro. */
export const reaisCurto = (valor: number | null | undefined): string => {
  const v = Number(valor) || 0;
  if (Math.abs(v) < 1000) return reais(v);
  const mil = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: Math.abs(v) < 100000 ? 1 : 0 }).format(v / 1000);
  return `R$ ${mil} mil`;
};

/** "dezembro" a partir de "2026-12-01". */
export const nomeDoMes = (mes: string): string => {
  const [ano, m] = mes.split('-').map(Number);
  return new Date(ano, (m || 1) - 1, 1).toLocaleDateString('pt-BR', { month: 'long' });
};

/** Fração do mês já vivida (0–1) se `mes` é o mês corrente; senão null. */
export const fracaoDoMes = (mes: string, hoje = new Date()): number | null => {
  const [ano, m] = mes.split('-').map(Number);
  if (ano !== hoje.getFullYear() || m !== hoje.getMonth() + 1) return null;
  const dias = new Date(ano, m, 0).getDate();
  return hoje.getDate() / dias;
};

/** Cor da situação: no ritmo de bater, quase (≥ 90%), ou longe. */
export const corDaSituacao = (base: number, meta: number): string => {
  const r = meta > 0 ? base / meta : 0;
  if (r >= 1) return 'var(--success)';
  if (r >= 0.9) return 'var(--warning)';
  return 'var(--danger)';
};

const NUMERO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const DINHEIRO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

export const textoDaMeta = (valor: number, formato: 'dinheiro' | 'inteiro') =>
  formato === 'dinheiro' ? DINHEIRO.format(valor) : NUMERO.format(Math.round(valor));
