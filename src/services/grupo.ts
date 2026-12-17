/**
 * Lojas juntas, metas do mês e marcas do delivery (server2, 17/12).
 *
 * O servidor manda dinheiro como texto decimal ("32497.10"); aqui vira number
 * uma vez, para nenhuma tela fazer conta com string.
 */
import api from './api';

export type CampoDaMeta = 'faturamento' | 'pedidos' | 'ticket_medio' | 'objetivo';

export interface Escopo {
  loja: string | null;
  marca: string | null;
}

export interface MarcaDoGrupo {
  chave: string;
  nome: string;
  logo_url: string;
  cor: string;
  /** A própria loja (pedidos sem marca) — sempre a primeira da lista. */
  principal: boolean;
}

export interface LojaDoGrupo {
  slug: string;
  nome: string;
  logo_url: string;
  cor: string;
  marcas: MarcaDoGrupo[];
}

export interface LinhaDeNumeros {
  slug?: string;
  chave?: string;
  loja?: string;
  nome: string;
  logo_url: string;
  cor: string;
  faturamento: number;
  pedidos: number;
  ticket_medio: number | null;
}

export interface MetaDoEscopo {
  faturamento: number | null;
  pedidos: number | null;
  ticket_medio: number | null;
  objetivo: string;
  feito_faturamento: number;
  feito_pedidos: number;
  feito_ticket: number | null;
  ritmo_faturamento: number | null;
  ritmo_pedidos: number | null;
  /** false = o grupo não tem meta própria; os números são a soma das lojas. */
  propria: boolean;
  /** Campos que o dono escreveu no grupo; o resto é a soma das lojas (17/12). */
  proprios: CampoNumericoDaMeta[];
}

export const CAMPOS_NUMERICOS_DA_META = ['faturamento', 'pedidos', 'ticket_medio'] as const;
export type CampoNumericoDaMeta = (typeof CAMPOS_NUMERICOS_DA_META)[number];

export interface MetasDoMes {
  mes: string;
  grupo: MetaDoEscopo;
  lojas: Record<string, MetaDoEscopo>;
  marcas: Record<string, MetaDoEscopo>;
  lojas_disponiveis?: LojaDoGrupo[];
}

export type NumerosDoGrupo =
  | { grupo: false }
  | {
      grupo: true;
      janela: { inicio: string; fim: string; mes_corrente: boolean };
      lojas_disponiveis: LojaDoGrupo[];
      lojas: string[];
      totais: {
        faturamento: number;
        pedidos: number;
        ticket_medio: number | null;
        ritmo_faturamento: number | null;
        ritmo_pedidos: number | null;
      };
      por_loja: LinhaDeNumeros[];
      por_marca: LinhaDeNumeros[];
      metas: MetasDoMes;
    };

export interface AppDaMarca {
  app: 'ifood' | '99';
  codigo: string;
  nome_visto: string;
}

export interface MarcaDoDelivery {
  id: number;
  chave: string;
  nome: string;
  logo_url: string;
  cor: string;
  codigos: string[];
  ordem: number;
  apps: AppDaMarca[];
}

export interface MarcasDaLoja {
  loja: { slug: string; nome: string; logo_url: string; cor: string };
  marcas: MarcaDoDelivery[];
}

export interface SugestaoDeMarca {
  app: 'ifood' | '99';
  codigo: string;
  nome: string;
}

export interface ParamsDosNumeros {
  lojas: string[];
  marcasFora: string[];
  period: string;
}

export interface SalvarMetaInput extends Escopo {
  /** AAAA-MM */
  mes: string;
  campo: CampoDaMeta;
  valor: number | string | null;
}

const numero = (v: unknown): number => Number(v ?? 0) || 0;
const talvez = (v: unknown): number | null => (v === null || v === undefined || v === '' ? null : Number(v));

export function lerMeta(m: Record<string, unknown>): MetaDoEscopo {
  return {
    faturamento: talvez(m.faturamento),
    pedidos: talvez(m.pedidos),
    ticket_medio: talvez(m.ticket_medio),
    objetivo: String(m.objetivo ?? ''),
    feito_faturamento: numero(m.feito_faturamento),
    feito_pedidos: numero(m.feito_pedidos),
    feito_ticket: talvez(m.feito_ticket),
    ritmo_faturamento: talvez(m.ritmo_faturamento),
    ritmo_pedidos: talvez(m.ritmo_pedidos),
    propria: m.propria !== false,
    proprios: Array.isArray(m.proprios)
      ? CAMPOS_NUMERICOS_DA_META.filter((c) => (m.proprios as unknown[]).includes(c))
      // Servidor de antes de 17/12 não manda `proprios`: meta própria = tudo o que veio preenchido.
      : m.propria !== false ? CAMPOS_NUMERICOS_DA_META.filter((c) => talvez(m[c]) !== null) : [],
  };
}

const porChave = (r: Record<string, Record<string, unknown>> = {}) =>
  Object.fromEntries(Object.entries(r).map(([k, v]) => [k, lerMeta(v)]));

export function lerMetas(m: Record<string, unknown>): MetasDoMes {
  return {
    ...(m as unknown as MetasDoMes),
    grupo: lerMeta((m.grupo ?? {}) as Record<string, unknown>),
    lojas: porChave(m.lojas as Record<string, Record<string, unknown>>),
    marcas: porChave(m.marcas as Record<string, Record<string, unknown>>),
  };
}

const lerLinha = (l: Record<string, unknown>): LinhaDeNumeros => ({
  ...(l as unknown as LinhaDeNumeros),
  faturamento: numero(l.faturamento),
  pedidos: numero(l.pedidos),
  ticket_medio: talvez(l.ticket_medio),
});

function lerNumeros(d: Record<string, unknown>): NumerosDoGrupo {
  if (!d || d.grupo !== true) return { grupo: false };
  const t = (d.totais ?? {}) as Record<string, unknown>;
  return {
    ...(d as unknown as NumerosDoGrupo & { grupo: true }),
    totais: {
      faturamento: numero(t.faturamento),
      pedidos: numero(t.pedidos),
      ticket_medio: talvez(t.ticket_medio),
      ritmo_faturamento: talvez(t.ritmo_faturamento),
      ritmo_pedidos: talvez(t.ritmo_pedidos),
    },
    por_loja: ((d.por_loja ?? []) as Record<string, unknown>[]).map(lerLinha),
    por_marca: ((d.por_marca ?? []) as Record<string, unknown>[]).map(lerLinha),
    metas: lerMetas((d.metas ?? {}) as Record<string, unknown>),
  };
}

const status = (e: unknown) => (e as { response?: { status?: number } })?.response?.status;

export async function getNumerosDoGrupo({ lojas, marcasFora, period }: ParamsDosNumeros): Promise<NumerosDoGrupo> {
  const params: Record<string, string> = { period };
  if (lojas.length) params.lojas = lojas.join(',');
  if (marcasFora.length) params.marcas_fora = marcasFora.join(',');
  try {
    const { data } = await api.get('/stores/grupo/numeros/', { params });
    return lerNumeros(data);
  } catch (e) {
    // Servidor ainda sem o endpoint: o painel segue de loja única, calado.
    if (status(e) === 404) return { grupo: false };
    throw e;
  }
}

export async function getMetas(mes: string): Promise<MetasDoMes> {
  const { data } = await api.get('/stores/metas/', { params: { mes } });
  return lerMetas(data);
}

export async function salvarMeta(input: SalvarMetaInput): Promise<MetaDoEscopo> {
  const { data } = await api.put('/stores/metas/', input);
  return lerMeta(data);
}

// O api nasce com Content-Type JSON; sem isto o axios converte o FormData em JSON e o logo some.
const MULTIPART = { 'Content-Type': 'multipart/form-data' };

export async function listarMarcasDoDelivery(loja: string): Promise<MarcasDaLoja> {
  const { data } = await api.get<MarcasDaLoja>('/stores/marcas-do-delivery/', { params: { store: loja } });
  return data;
}

export async function sugestoesDeMarcas(loja: string): Promise<SugestaoDeMarca[]> {
  const { data } = await api.get<SugestaoDeMarca[]>('/stores/marcas-do-delivery/sugestoes/', { params: { store: loja } });
  return Array.isArray(data) ? data : [];
}

export async function criarMarca(loja: string, dados: FormData): Promise<MarcaDoDelivery> {
  const { data } = await api.post<MarcaDoDelivery>('/stores/marcas-do-delivery/', dados, {
    params: { store: loja }, headers: MULTIPART,
  });
  return data;
}

export async function editarMarca(id: number, dados: FormData): Promise<MarcaDoDelivery> {
  const { data } = await api.patch<MarcaDoDelivery>(`/stores/marcas-do-delivery/${id}/`, dados, { headers: MULTIPART });
  return data;
}

export async function apagarMarca(id: number): Promise<void> {
  await api.delete(`/stores/marcas-do-delivery/${id}/`);
}

/** Mensagem do servidor (`detail`) ou uma frase que diz o que ficou. */
export function motivoDoErro(erro: unknown, padrao = 'Não consegui salvar. Ficou como estava.'): string {
  const dados = (erro as { response?: { data?: { detail?: string; error?: string } } })?.response?.data;
  return dados?.detail || dados?.error || padrao;
}
