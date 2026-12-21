/**
 * Regras da tela Entregas que não dependem do React.
 *
 * O servidor sugere as rotas; o lojista mexe num RASCUNHO (arrasta parada,
 * troca entregador, põe pedido novo) e só então envia. Tudo aqui devolve um
 * rascunho novo, nunca altera o de antes: é estado do React.
 */
import type {
  PedidoDaEntrega, PreviaDaRota, Recomendacao, RotaDaCasa,
} from '../../services/entregas';

export interface ParadaRascunho {
  /** Pedidos entregues no mesmo endereço (sacola da casa, mesmo prédio). */
  pedidos: string[];
  eta: string | null;
  km: number | null;
  estimativa: string | null;
  atrasa: boolean;
}

export interface RotaRascunho {
  chave: string;
  entregadorId: string | null;
  paradas: ParadaRascunho[];
  polyline: string;
  distancia_m: number | null;
  duracao_s: number | null;
  aproximado: boolean;
  /** Ordem mudou desde o último cálculo do servidor: horários e traçado estão velhos. */
  mexida: boolean;
}

export interface Lugar {
  rota: string;
  indice: number;
}

export function rascunhoDaRecomendacao(rec: Recomendacao): RotaRascunho[] {
  return rec.rotas.map((r, i) => ({
    chave: `r${i + 1}`,
    entregadorId: r.entregador?.id ?? null,
    paradas: r.paradas.map((p) => ({
      pedidos: [...p.pedidos], eta: p.eta, km: p.km, estimativa: p.estimativa, atrasa: Boolean(p.atrasa),
    })),
    polyline: r.polyline,
    distancia_m: r.distancia_m,
    duracao_s: r.duracao_s,
    aproximado: r.aproximado,
    mexida: false,
  }));
}

export function ondeEsta(rascunho: RotaRascunho[], pedidoId: string): { rota: number; parada: number; chave: string } | null {
  for (let r = 0; r < rascunho.length; r++) {
    const p = rascunho[r].paradas.findIndex((x) => x.pedidos.includes(pedidoId));
    if (p >= 0) return { rota: r + 1, parada: p + 1, chave: rascunho[r].chave };
  }
  return null;
}

/** Horários só valem para a ordem que o servidor calculou. */
const mexer = (rota: RotaRascunho, paradas: ParadaRascunho[]): RotaRascunho => ({
  ...rota, paradas: paradas.map((p) => ({ ...p, eta: null, atrasa: false })), mexida: true,
});

export function moverParada(rascunho: RotaRascunho[], de: Lugar, para: Lugar): RotaRascunho[] {
  const origem = rascunho.find((r) => r.chave === de.rota);
  const parada = origem?.paradas[de.indice];
  if (!origem || !parada || !rascunho.some((r) => r.chave === para.rota)) return rascunho;

  const semElaNaOrigem = origem.paradas.filter((_, i) => i !== de.indice);
  return rascunho.map((r) => {
    if (r.chave !== de.rota && r.chave !== para.rota) return r;
    const base = r.chave === de.rota ? semElaNaOrigem : r.paradas;
    if (r.chave !== para.rota) return mexer(r, base);
    const lista = [...base];
    lista.splice(Math.max(0, Math.min(para.indice, lista.length)), 0, parada);
    return mexer(r, lista);
  });
}

export function tirarParada(rascunho: RotaRascunho[], chave: string, indice: number): RotaRascunho[] {
  return rascunho.map((r) => (r.chave === chave ? mexer(r, r.paradas.filter((_, i) => i !== indice)) : r));
}

/** Pedido num lugar só: se já estava noutra parada, sai de lá. */
export function porNaRota(rascunho: RotaRascunho[], chave: string, pedidoId: string): RotaRascunho[] {
  const sem = rascunho.map((r) => {
    if (!r.paradas.some((p) => p.pedidos.includes(pedidoId))) return r;
    const paradas = r.paradas
      .map((p) => ({ ...p, pedidos: p.pedidos.filter((id) => id !== pedidoId) }))
      .filter((p) => p.pedidos.length > 0);
    return mexer(r, paradas);
  });
  return sem.map((r) => (r.chave === chave
    ? mexer(r, [...r.paradas, { pedidos: [pedidoId], eta: null, km: null, estimativa: null, atrasa: false }])
    : r));
}

export function novaRota(rascunho: RotaRascunho[], entregadorId: string | null = null): RotaRascunho[] {
  const maior = rascunho.reduce((m, r) => Math.max(m, Number(r.chave.slice(1)) || 0), 0);
  return [...rascunho, {
    chave: `r${maior + 1}`, entregadorId, paradas: [], polyline: '', distancia_m: null, duracao_s: null,
    aproximado: false, mexida: false,
  }];
}

export function trocarEntregador(rascunho: RotaRascunho[], chave: string, entregadorId: string | null): RotaRascunho[] {
  return rascunho.map((r) => (r.chave === chave ? { ...r, entregadorId } : r));
}

/** Tira do rascunho o que não está mais na fila (cancelado, saiu noutra rota, foi entregue). */
export function conciliar(rascunho: RotaRascunho[], naFila: Set<string>): RotaRascunho[] {
  return rascunho.map((r) => {
    const paradas = r.paradas
      .map((p) => ({ ...p, pedidos: p.pedidos.filter((id) => naFila.has(id)) }))
      .filter((p) => p.pedidos.length > 0);
    const mudou = paradas.length !== r.paradas.length
      || paradas.some((p, i) => p.pedidos.length !== r.paradas[i].pedidos.length);
    return mudou ? mexer(r, paradas) : r;
  });
}

/**
 * A sugestão chegou de novo (a fila mudou, alguém entrou no turno). Se o
 * lojista não mexeu em nada, vale a sugestão nova; se mexeu, o trabalho dele
 * fica e só sai o que deixou a fila.
 */
export function proximoRascunho(
  atual: RotaRascunho[], rec: Recomendacao, fila: PedidoDaEntrega[], tocado: boolean,
): RotaRascunho[] {
  const naFila = new Set(fila.map((p) => p.id));
  if (tocado) return conciliar(atual, naFila);
  // A sugestão fica em cache uns segundos no servidor: logo depois de um
  // envio ela ainda traz os pedidos que já saíram. Rota que esvaziou, cai.
  const sugerido = rascunhoDaRecomendacao(rec);
  return conciliar(sugerido, naFila).filter((r, i) => r.paradas.length > 0 || sugerido[i].paradas.length === 0);
}

// ── Rascunho guardado na aba ─────────────────────────────────────────────
// O rascunho vive no navegador até o Enviar. Sem guardar, atualizar a página
// trazia de volta só a sugestão do servidor — e pedido sem pino (lançado à mão,
// sem localização) nunca está nela: "saía da rota sozinho" (11/12).

const chaveDoRascunho = (loja: string, dia: string) => `entregas:rascunho:${loja}:${dia}`;

export function guardarRascunho(loja: string, dia: string, rotas: RotaRascunho[]): void {
  try {
    window.sessionStorage.setItem(chaveDoRascunho(loja, dia), JSON.stringify({ dia, rotas }));
  } catch {
    // Aba anônima/cota cheia: segue sem guardar, como era antes.
  }
}

export function esquecerRascunho(loja: string, dia: string): void {
  try {
    window.sessionStorage.removeItem(chaveDoRascunho(loja, dia));
  } catch {
    // idem
  }
}

const ehRota = (r: unknown): r is RotaRascunho => {
  const x = r as RotaRascunho;
  return Boolean(x) && typeof x.chave === 'string' && Array.isArray(x.paradas)
    && x.paradas.every((p) => Array.isArray(p?.pedidos) && p.pedidos.every((id) => typeof id === 'string'));
};

/** O rascunho guardado deste dia, ou null (nada guardado, outro dia ou lixo). */
export function lerRascunho(loja: string, dia: string): RotaRascunho[] | null {
  try {
    const bruto = window.sessionStorage.getItem(chaveDoRascunho(loja, dia));
    if (!bruto) return null;
    const salvo = JSON.parse(bruto) as { dia?: unknown; rotas?: unknown };
    if (salvo.dia !== dia || !Array.isArray(salvo.rotas) || !salvo.rotas.every(ehRota)) return null;
    return salvo.rotas;
  } catch {
    return null;
  }
}

export function semRota(fila: PedidoDaEntrega[], rascunho: RotaRascunho[]): PedidoDaEntrega[] {
  const nalguma = new Set(rascunho.flatMap((r) => r.paradas.flatMap((p) => p.pedidos)));
  return fila.filter((p) => !nalguma.has(p.id));
}

export function totalAoEntregador(rota: { paradas: { estimativa: string | null }[] }): number | null {
  const valores = rota.paradas.map((p) => p.estimativa).filter((v): v is string => v !== null);
  if (!valores.length) return null;
  return Math.round(valores.reduce((s, v) => s + Number(v), 0) * 100) / 100;
}

export function paraEnviar(rota: RotaRascunho): { entregador: string; paradas: string[][] } | { motivo: string } {
  if (!rota.entregadorId) return { motivo: 'Escolha o entregador' };
  if (!rota.paradas.length) return { motivo: 'Sem paradas' };
  return { entregador: rota.entregadorId, paradas: rota.paradas.map((p) => [...p.pedidos]) };
}

export function aplicarPrevia(rota: RotaRascunho, previa: PreviaDaRota): RotaRascunho {
  return {
    ...rota,
    polyline: previa.polyline,
    distancia_m: previa.distancia_m,
    duracao_s: previa.duracao_s,
    aproximado: previa.aproximado,
    paradas: rota.paradas.map((p, i) => {
      const calculada = previa.paradas[i];
      return calculada ? { ...p, eta: calculada.eta, km: calculada.km, estimativa: calculada.estimativa } : p;
    }),
    mexida: false,
  };
}

// ── Fila ──────────────────────────────────────────────────────────────────

export type Tom = 'neutro' | 'info' | 'preparo' | 'aviso' | 'ok' | 'erro';

export function notaDoPedido(p: PedidoDaEntrega): { texto: string; tom: Tom } {
  // Primeiro: sem pino o pedido não aparece no mapa nem entra na sugestão.
  if (p.sem_localizacao) return { texto: 'sem localização no mapa', tom: 'aviso' };
  // Em tinta, como o "Preparando" do quadro (estados.ts: preparing → brand).
  if (p.em_preparo) return { texto: 'em preparo', tom: 'preparo' };
  if (p.cobranca.cobrar) {
    const linhas = p.cobranca.linhas.map((l, i) => (i === 0 ? l.replace(/^COBRAR/, 'Cobrar') : l));
    return { texto: linhas.join(' · '), tom: 'aviso' };
  }
  return { texto: (p.cobranca.linhas[0] || 'Pago').replace(/ — não cobrar$/, ''), tom: 'neutro' };
}

const simples = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function filtrarFila(fila: PedidoDaEntrega[], busca: string, marca: string): PedidoDaEntrega[] {
  const termo = simples(busca.trim());
  return fila.filter((p) => {
    if (marca && p.marca.nome !== marca) return false;
    if (!termo) return true;
    return [p.numero, p.marca.numero_no_canal, p.cliente, p.bairro, p.endereco]
      .some((campo) => simples(campo || '').includes(termo));
  });
}

export function marcasDaFila(fila: PedidoDaEntrega[]): { nome: string; sigla: string; cor: string; n: number }[] {
  const contagem = new Map<string, { nome: string; sigla: string; cor: string; n: number }>();
  for (const p of fila) {
    const atual = contagem.get(p.marca.nome);
    if (atual) atual.n += 1;
    else contagem.set(p.marca.nome, { nome: p.marca.nome, sigla: p.marca.sigla, cor: p.marca.cor, n: 1 });
  }
  return [...contagem.values()];
}

// ── Na rua ────────────────────────────────────────────────────────────────

// ── Rota que já saiu da montagem (enviada ou na rua) ─────────────────────
// O servidor recebe a lista exata das paradas PENDENTES na ordem nova; as
// resolvidas ficam na frente, como foram.

const pendentesDe = (rota: RotaDaCasa) => [...rota.paradas]
  .sort((a, b) => a.ordem - b.ordem)
  .filter((p) => p.status === 'pendente')
  .map((p) => p.id);

/** "Fazer agora": a parada vai para a frente das outras pendentes. */
export function pendentesComPrimeiro(rota: RotaDaCasa, paradaId: string): string[] {
  return [paradaId, ...pendentesDe(rota).filter((id) => id !== paradaId)];
}

/** Subir (-1) ou descer (+1) entre as pendentes; null quando já está na ponta. */
export function pendentesTrocadas(rota: RotaDaCasa, paradaId: string, passo: -1 | 1): string[] | null {
  const ids = pendentesDe(rota);
  const i = ids.indexOf(paradaId);
  const j = i + passo;
  if (i < 0 || j < 0 || j >= ids.length) return null;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  return ids;
}

/** Os pedidos da rota em grupos por parada, na ordem — o formato do PATCH. */
export function gruposDaRota(rota: RotaDaCasa): string[][] {
  return [...rota.paradas].sort((a, b) => a.ordem - b.ordem).map((p) => p.pedidos.map((x) => x.id));
}

export function progressoDaRota(rota: RotaDaCasa): { feitas: number; total: number } {
  return { feitas: rota.paradas.filter((p) => p.status !== 'pendente').length, total: rota.paradas.length };
}

export function sinalDaRota(rota: RotaDaCasa, agora: Date): { texto: string; tom: Tom } {
  if (rota.status === 'enviada') return { texto: 'ainda não saiu', tom: 'neutro' };
  const em = rota.posicao?.em ? new Date(rota.posicao.em) : null;
  if (!em) return { texto: 'sem GPS — acompanhe pelo WhatsApp', tom: 'neutro' };
  const segundos = Math.max(0, Math.round((agora.getTime() - em.getTime()) / 1000));
  const ha = segundos < 60 ? `${segundos} s` : `${Math.floor(segundos / 60)} min`;
  return rota.sem_sinal ? { texto: `sem sinal há ${ha}`, tom: 'aviso' } : { texto: `posição há ${ha}`, tom: 'ok' };
}

// ── Formatação ────────────────────────────────────────────────────────────

/** Cores das rotas: claras no fundo escuro e distintas também em luminosidade. */
export const CORES_DAS_ROTAS = ['#60a5fa', '#fb923c', '#c084fc', '#34d399', '#f472b6', '#facc15'];
export const corDaRota = (n: number) => CORES_DAS_ROTAS[(Math.max(1, n) - 1) % CORES_DAS_ROTAS.length];

export function hora(iso: string | null | undefined): string {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
}

export function km(valor: number | string | null | undefined): string {
  if (valor === null || valor === undefined || valor === '') return '';
  return `${Number(valor).toFixed(1).replace('.', ',')} km`;
}

export function duracao(segundos: number | null): string {
  if (!segundos) return '';
  const min = Math.round(segundos / 60);
  return min < 60 ? `~${min} min` : `~${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;
}

// ── Peças de texto ────────────────────────────────────────────────────────

export const COR_DO_TOM: Record<Tom, string> = {
  neutro: 'text-fg-muted-token',
  info: 'text-info-token',
  preparo: 'text-fg-token',
  aviso: 'text-warning-token',
  ok: 'text-success-token',
  erro: 'text-danger-token',
};

/** Número que o entregador vê na sacola: o do iFood/99 quando houver. */
export const numeroDaSacola = (p: PedidoDaEntrega) =>
  p.marca.canal === 'proprio' ? p.numero : `${p.marca.numero_no_canal}`;

export const MOTIVOS_DE_NAO_ENTREGA = ['Cliente não atendeu', 'Endereço não encontrado', 'Cliente recusou'];
