/** Peças de texto que o formulário, a ficha e a lista de clientes dividem. */
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

// ─── Helpers ─────────────────────────────────────────────────────────────────

export const formatDate = (v?: string | null) => {
  if (!v) return '—';
  const d = new Date(v);
  if (isNaN(d.getTime())) return '—';
  return format(d, 'dd/MM/yyyy', { locale: ptBR });
};

/**
 * Título de bloco dentro das gavetas (ficha e formulário). Em frase, 14px/600:
 * era `text-xs font-bold` em caixa alta e espaçado, o rótulo vetado na
 * direção de 25/09. A gaveta já é a superfície — `Secao` aqui
 * empilharia um cartão dentro do outro.
 */
export const TITULO_DE_BLOCO = 'text-sm font-semibold text-fg-token';
