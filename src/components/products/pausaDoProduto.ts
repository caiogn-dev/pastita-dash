/**
 * Pausa rápida de produto (item esgotado): o que vale agora e até quando.
 *
 * `is_paused` vem do servidor calculado na hora da busca. Com a tela aberta,
 * a pausa de 2 h vence e a lista continuaria dizendo "pausado" — então quem
 * manda é `paused_until`, comparado com o relógio de agora.
 */
export interface EstadoDaPausa {
  is_paused: boolean;
  paused_until: string | null;
}

export function estaPausado(
  produto: { is_paused?: boolean; paused_until?: string | null },
  agora: Date = new Date(),
): boolean {
  if (produto.paused_until) {
    const ate = Date.parse(produto.paused_until);
    if (Number.isNaN(ate)) return false;
    return ate > agora.getTime();
  }
  return !!produto.is_paused;
}

const doisDigitos = (n: number) => String(n).padStart(2, '0');
const mesmoDia = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** "até 13:30", "até amanhã", "até amanhã 02:00", "até 18/12 09:05". */
export function rotuloDaPausa(pausadoAte: string | null | undefined, agora: Date = new Date()): string {
  if (!pausadoAte) return '';
  const ate = new Date(pausadoAte);
  if (Number.isNaN(ate.getTime())) return '';
  const hora = `${doisDigitos(ate.getHours())}:${doisDigitos(ate.getMinutes())}`;
  if (mesmoDia(ate, agora)) return `até ${hora}`;
  const amanha = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1);
  if (mesmoDia(ate, amanha)) {
    // A opção "Até amanhã" grava a meia-noite seguinte: "até amanhã 00:00"
    // diria a mesma coisa com mais ruído.
    return ate.getHours() === 0 && ate.getMinutes() === 0 ? 'até amanhã' : `até amanhã ${hora}`;
  }
  return `até ${doisDigitos(ate.getDate())}/${doisDigitos(ate.getMonth() + 1)} ${hora}`;
}
