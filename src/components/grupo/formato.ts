/** Formatos das telas do grupo (17/12). */
const REAIS = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

/** "R$ 14.852" — painel de grupo fala em reais inteiros; centavo é ruído a essa altura. */
export const reais = (valor: number | null | undefined): string =>
  REAIS.format(Math.round(Number(valor) || 0)).replace(/\u00A0/g, ' ');

export const pedidosTexto = (n: number): string => `${n} ${n === 1 ? 'pedido' : 'pedidos'}`;
