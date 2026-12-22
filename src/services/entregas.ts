/**
 * Entregas da casa (rotas): transporte da API `apps/entregas` do server2.
 *
 * A página é sempre a casa inteira, aberta a partir de qualquer marca: o
 * servidor resolve a loja-base. A conta (fila, recomendação pelas ruas,
 * estimativa ao entregador, texto do WhatsApp) mora toda no servidor.
 */
import api from './api';

export type CanalDaMarca = 'ifood' | '99food' | 'proprio';

export interface MarcaDoPedido {
  nome: string;
  sigla: string;
  cor: string;
  canal: CanalDaMarca;
  numero_no_canal: string;
}

export interface PedidoDaEntrega {
  id: string;
  numero: string;
  marca: MarcaDoPedido;
  cliente: string;
  telefone: string;
  bairro: string;
  endereco: string;
  lat: number | null;
  lng: number | null;
  km: number | null;
  cobranca: { cobrar: boolean; linhas: string[] };
  status: string;
  em_preparo: boolean;
  janela: { inicio: string; fim: string } | null;
  criado_em: string | null;
  voltou: boolean;
  sem_localizacao: boolean;
  /** Pedidos da mesma "sacola da casa" têm o mesmo id. */
  casa: string;
}

export type StatusDaRota = 'enviada' | 'em_andamento' | 'concluida' | 'cancelada';
export type StatusDaParada = 'pendente' | 'entregue' | 'nao_entregue';

export interface ParadaDaRota {
  id: string;
  ordem: number;
  status: StatusDaParada;
  motivo: string;
  lat: number | null;
  lng: number | null;
  endereco: string;
  eta: string | null;
  resolvida_em: string | null;
  km: string | null;
  estimativa: string | null;
  pedidos: PedidoDaEntrega[];
}

export interface RotaDaCasa {
  id: string;
  numero: number;
  dia: string;
  status: StatusDaRota;
  entregador: { id: string; nome: string; telefone: string };
  polyline: string;
  distancia_m: number | null;
  duracao_s: number | null;
  aproximado: boolean;
  /** O WhatsApp não foi: o painel oferece copiar o texto. */
  aviso_erro: string;
  texto: string;
  enviada_em: string | null;
  iniciada_em: string | null;
  concluida_em: string | null;
  posicao: { lat: number | null; lng: number | null; precisao_m: number | null; em: string | null; recebida_em: string | null } | null;
  sem_sinal: boolean;
  estimativa_total: string | null;
  paradas: ParadaDaRota[];
}

export interface EntregadorDaCasa {
  id: string;
  nome: string;
  telefone: string;
  no_turno: boolean;
  /** Já tem rota enviada ou na rua. */
  ocupado: boolean;
  app_ultimo_acesso: string | null;
}

export interface ParadaRecomendada {
  pedidos: string[];
  lat: number | null;
  lng: number | null;
  eta: string | null;
  km: number | null;
  estimativa: string | null;
  atrasa?: boolean;
}

export interface Tracado {
  polyline: string;
  distancia_m: number | null;
  duracao_s: number | null;
  aproximado: boolean;
}

export interface RotaRecomendada extends Tracado {
  entregador: { id: string; nome: string } | null;
  paradas: ParadaRecomendada[];
}

export interface Recomendacao {
  rotas: RotaRecomendada[];
  sem_localizacao: string[];
  aviso: string;
  calculada_em: string;
  desatualizada: boolean;
}

export interface EntregasDoDia {
  dia: string;
  pode_enviar: boolean;
  loja_base: { slug: string; nome: string; lat: number | null; lng: number | null };
  fila: PedidoDaEntrega[];
  levados_pelo_app: number;
  entregadores: EntregadorDaCasa[];
  rotas: RotaDaCasa[];
  recomendacao: Recomendacao;
}

export interface PreviaDaRota extends Tracado {
  paradas: { pedidos: string[]; eta: string | null; km: number | null; estimativa: string | null }[];
}

export type DiaDasEntregas = 'hoje' | 'amanha';

const base = (slug: string) => `/stores/${slug}/entregas`;

/** Regra do repasse ao entregador da casa (`null` = loja sem entregador próprio). */
export interface RepasseDaCasa {
  base: string;
  por_km: string;
  km_incluidos: string;
}

export const entregasService = {
  repasse: async (slug: string): Promise<RepasseDaCasa | null> =>
    (await api.get(`${base(slug)}/repasse/`)).data?.repasse ?? null,
  doDia: async (slug: string, dia: DiaDasEntregas): Promise<EntregasDoDia> =>
    (await api.get(`${base(slug)}/`, { params: dia === 'amanha' ? { dia } : {} })).data,
  /** Refaz a sugestão agora, mesmo que a fila não tenha mudado. */
  recomendar: async (slug: string, dia: DiaDasEntregas): Promise<Recomendacao> =>
    (await api.post(`${base(slug)}/recomendar/`, { dia })).data,
  /** O traçado pela rua de uma rota que o lojista mexeu. Não grava nada. */
  previa: async (slug: string, paradas: string[][]): Promise<PreviaDaRota> =>
    (await api.post(`${base(slug)}/previa/`, { paradas })).data,
  enviar: async (slug: string, entregador: string, paradas: string[][]): Promise<RotaDaCasa> =>
    (await api.post(`${base(slug)}/rotas/`, { entregador, paradas })).data,
  cancelar: async (slug: string, rota: string): Promise<RotaDaCasa> =>
    (await api.post(`${base(slug)}/rotas/${rota}/cancelar/`)).data,
  iniciar: async (slug: string, rota: string): Promise<{ rota: RotaDaCasa; em_preparo: string[] }> =>
    (await api.post(`${base(slug)}/rotas/${rota}/iniciar/`)).data,
  /** Nova ordem do que falta (ids das paradas pendentes). Vale para enviada e na rua. */
  reordenar: async (slug: string, rota: string, paradas: string[]): Promise<RotaDaCasa> =>
    (await api.post(`${base(slug)}/rotas/${rota}/ordem/`, { paradas })).data,
  /** Rota enviada que ainda não saiu: troca entregador e/ou as paradas (pedidos por parada). */
  editar: async (slug: string, rota: string, dados: { entregador?: string; paradas?: string[][] }): Promise<RotaDaCasa> =>
    (await api.patch(`${base(slug)}/rotas/${rota}/`, dados)).data,
  /** Tira a parada. Na rua, o pedido volta para a fila como "voltou". */
  tirarParada: async (slug: string, parada: string): Promise<void> => {
    await api.delete(`${base(slug)}/paradas/${parada}/`);
  },
  entregue: async (slug: string, parada: string): Promise<RotaDaCasa> =>
    (await api.post(`${base(slug)}/paradas/${parada}/entregue/`)).data,
  naoEntregue: async (slug: string, parada: string, motivo: string): Promise<RotaDaCasa> =>
    (await api.post(`${base(slug)}/paradas/${parada}/nao-entregue/`, { motivo })).data,
  turno: async (slug: string, entregador: string, noTurno: boolean): Promise<{ id: string; nome: string; no_turno: boolean }> =>
    (await api.post(`/stores/${slug}/entregadores/${entregador}/turno/`, { no_turno: noTurno })).data,
  /** Código de 6 dígitos para entrar no app (vale 30 min, uma vez). */
  codigoDoApp: async (slug: string, entregador: string): Promise<{ codigo: string; expira_em: string }> =>
    (await api.post(`/stores/${slug}/entregadores/${entregador}/codigo-app/`)).data,
};
