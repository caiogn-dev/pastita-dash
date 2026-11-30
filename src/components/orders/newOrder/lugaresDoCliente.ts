import type { UserAddress } from '../../../types/crm';

/**
 * Endereços salvos → LUGARES do cliente.
 *
 * Cada pedido pelo cardápio pode gravar mais uma cópia do mesmo endereço: a
 * Clara (Cê, 30/11) tinha a mesma rua 5x, todas com o rótulo "Plano
 * Diretor Sul". Cinco cartões iguais e nenhum dizia qual usar.
 *
 * Duas cópias são o mesmo lugar se batem o pino (arredondado a 4 casas, ~11 m)
 * OU a rua + número + bairro. O lugar aparece na posição do uso mais recente e
 * é representado pela cópia COM pino, se houver — é o pino que cota o frete.
 */
export interface LugarDoCliente {
  /** A cópia que representa o lugar (com pino, se alguma tiver). */
  endereco: UserAddress;
  /** Todas as cópias — para marcar o cartão escolhido por qualquer uma. */
  ids: string[];
  vezes: number;
}

export const temPino = (e: Pick<UserAddress, 'lat' | 'lng'>): boolean =>
  e.lat != null && e.lng != null && Number.isFinite(Number(e.lat)) && Number.isFinite(Number(e.lng))
  && !(Number(e.lat) === 0 && Number(e.lng) === 0);

const normalizar = (t: string | null | undefined) =>
  (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const chaveDoPino = (e: UserAddress) =>
  temPino(e) ? `p:${Number(e.lat).toFixed(4)},${Number(e.lng).toFixed(4)}` : null;

const chaveDoTexto = (e: UserAddress) => {
  const rua = normalizar(e.street);
  return rua ? `t:${rua}|${normalizar(e.number)}|${normalizar(e.neighborhood)}` : null;
};

const quando = (e: UserAddress) => {
  const t = Date.parse(e.updated_at || e.created_at || '');
  return Number.isNaN(t) ? null : t;
};

export function lugaresDoCliente(enderecos: UserAddress[] | null | undefined): LugarDoCliente[] {
  if (!enderecos?.length) return [];
  // Mais recente primeiro; sem data, fica depois e na ordem do servidor.
  const ordenados = enderecos
    .map((e, i) => ({ e, i, t: quando(e) }))
    .sort((a, b) => {
      if (a.t != null && b.t != null) return b.t - a.t || a.i - b.i;
      if (a.t != null) return -1;
      if (b.t != null) return 1;
      return a.i - b.i;
    })
    .map((x) => x.e);

  const lugares: LugarDoCliente[] = [];
  const porChave = new Map<string, LugarDoCliente>();
  for (const e of ordenados) {
    const chaves = [chaveDoPino(e), chaveDoTexto(e)].filter((k): k is string => Boolean(k));
    const existente = chaves.map((k) => porChave.get(k)).find(Boolean);
    if (existente) {
      existente.ids.push(e.id);
      existente.vezes += 1;
      if (!temPino(existente.endereco) && temPino(e)) existente.endereco = e;
      chaves.forEach((k) => porChave.set(k, existente));
      continue;
    }
    const lugar: LugarDoCliente = { endereco: e, ids: [e.id], vezes: 1 };
    lugares.push(lugar);
    chaves.forEach((k) => porChave.set(k, lugar));
  }
  return lugares;
}

/**
 * O texto (do rascunho da conversa) fala deste lugar? Rua presente no texto e,
 * se o lugar tem número, o número também. Serve para trocar o texto pelo pino
 * só quando é o MESMO lugar — o cliente pode estar pedindo para outro endereço.
 */
export function textoFalaDoLugar(texto: string, e: UserAddress): boolean {
  const t = ` ${normalizar(texto)} `;
  const rua = normalizar(e.street);
  if (!rua || !t.includes(` ${rua} `)) return false;
  const numero = normalizar(e.number);
  return !numero || t.includes(` ${numero} `);
}
