/**
 * Regra da busca do inbox no lado do painel — a mesma do servidor
 * (`_buscar_conversas` em server2/apps/conversations/api/views.py):
 * cada palavra casa o nome (sem acento) ou o telefone; quem casa pelo nome vem
 * antes de quem só escreveu o termo numa mensagem.
 */

interface ConversaDaBusca {
  contact_name?: string | null;
  phone_number?: string | null;
  wa_id?: string | null;
}

export const semAcento = (texto: string): string =>
  texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Todas as palavras do termo aparecem no nome ou no telefone? */
export function casaPeloNome(conversa: ConversaDaBusca, termo: string): boolean {
  const nome = semAcento(conversa.contact_name || '');
  const telefones = `${conversa.phone_number || ''} ${conversa.wa_id || ''}`;
  const palavras = termo.trim().split(/\s+/).filter(Boolean);
  if (palavras.length === 0) return false;
  return palavras.every((p) => nome.includes(semAcento(p)) || telefones.includes(p));
}

/** Quem casa pelo nome primeiro; dentro de cada grupo, a ordem que já veio. */
export function ordenarPelaBusca<T extends ConversaDaBusca>(conversas: T[], termo: string): T[] {
  if (!termo.trim()) return conversas;
  const peloNome: T[] = [];
  const peloTexto: T[] = [];
  for (const c of conversas) (casaPeloNome(c, termo) ? peloNome : peloTexto).push(c);
  return [...peloNome, ...peloTexto];
}
