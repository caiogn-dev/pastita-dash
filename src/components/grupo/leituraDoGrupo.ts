/**
 * A leitura em uma linha do que a tabela pedidos × faturamento mostra (17/12).
 *
 * Só fala quando há desequilíbrio que muda decisão: loja que fatura muito
 * mais (ou muito menos) do que a parte dela nos pedidos — 20 pontos ou mais —
 * e o ticket do grupo sem a loja de ticket alto, que sozinha infla a média.
 */
import type { NumerosDoGrupo } from '../../services/grupo';

const LIMIAR_PP = 20;
const TICKET_DESTOANTE = 3;
const REAIS = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 });

const forma = (nome: string, ped: number, fat: number) =>
  `${nome}: ${Math.round(ped)}% dos pedidos, ${Math.round(fat)}% do faturamento`;

export function frasesDoGrupo(n: NumerosDoGrupo): string[] {
  if (n.grupo !== true || n.por_loja.length < 2) return [];
  const { faturamento, pedidos } = n.totais;
  if (!faturamento || !pedidos) return [];

  const lojas = n.por_loja.map((l) => ({
    ...l,
    pctPed: (l.pedidos / pedidos) * 100,
    pctFat: (l.faturamento / faturamento) * 100,
  }));
  const pelaDiferenca = [...lojas].sort((a, b) => (b.pctFat - b.pctPed) - (a.pctFat - a.pctPed));
  const frases: string[] = [];

  const acima = pelaDiferenca[0];
  if (acima.pctFat - acima.pctPed >= LIMIAR_PP) frases.push(forma(acima.nome, acima.pctPed, acima.pctFat));
  const abaixo = pelaDiferenca[pelaDiferenca.length - 1];
  if (abaixo.pctFat - abaixo.pctPed <= -LIMIAR_PP) frases.push(forma(abaixo.nome, abaixo.pctPed, abaixo.pctFat));

  const ticketDoGrupo = faturamento / pedidos;
  const maior = [...lojas].sort((a, b) => (b.ticket_medio ?? 0) - (a.ticket_medio ?? 0))[0];
  const restoPed = pedidos - maior.pedidos;
  if ((maior.ticket_medio ?? 0) >= TICKET_DESTOANTE * ticketDoGrupo && restoPed > 0) {
    const sem = (faturamento - maior.faturamento) / restoPed;
    frases.push(`Ticket do grupo sem ${maior.nome}: ${REAIS.format(sem).replace(/\u00A0/g, ' ')}`);
  }
  return frases;
}
