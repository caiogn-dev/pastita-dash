/**
 * As avaliações da loja, uma a uma, e os números da tela.
 *
 * O resumo do relatório `reviews` (pilares, ranking por prato) segue
 * alimentando a home. Os números da tela de Avaliações (nota, NPS,
 * promotores, neutros, detratores) vêm de `reviews/resumo/`, que não tem a
 * trava do plano Pro: com o relatório do BI, loja fora do Pro via só erro.
 */
import api, { normalizePaginatedResponse } from './api';

export interface Avaliacao {
  id: string;
  order: string | null;
  order_number: string | null;
  rating: number;
  comment: string;
  rating_comida: number | null;
  rating_entrega: number | null;
  rating_atendimento: number | null;
  customer_name: string;
  created_at: string;
  items?: { product_name?: string; product?: string; rating: number }[];
}

/** Segmentos do NPS na régua de 5 estrelas (5 promove, 4 neutro, 1–3 detrata) + "com comentário". */
export type SegmentoDeAvaliacao = 'detratores' | 'neutros' | 'promotores' | 'com_comentario';

export interface FiltroDeAvaliacoes {
  /** Estrela exata, de 1 a 5. */
  nota?: number;
  segmento?: SegmentoDeAvaliacao;
}

export interface PaginaDeAvaliacoes {
  itens: Avaliacao[];
  /** Quantas avaliações o filtro tem no total, não só nesta página. */
  total: number;
  temMais: boolean;
}

export interface NumerosDasAvaliacoes {
  total: number;
  /** `null` sem avaliação: "0,0" seria nota péssima inventada. */
  media: number | null;
  /** De −100 a 100; `null` sem avaliação. */
  nps: number | null;
  promotores: number;
  neutros: number;
  detratores: number;
  com_comentario: number;
  por_nota: Record<string, number>;
}

const paramsDoFiltro = (filtro: FiltroDeAvaliacoes, pagina: number) => {
  const params: Record<string, string | number> = { page: pagina };
  if (filtro.nota) params.rating = filtro.nota;
  if (filtro.segmento === 'com_comentario') params.com_comentario = 1;
  else if (filtro.segmento) params.segmento = filtro.segmento;
  return params;
};

export const avaliacoesService = {
  listar: async (
    storeSlug: string,
    filtro: FiltroDeAvaliacoes = {},
    pagina = 1,
  ): Promise<PaginaDeAvaliacoes> => {
    const { data } = await api.get(`/stores/${storeSlug}/reviews/`, {
      params: paramsDoFiltro(filtro, pagina),
    });
    const itens = normalizePaginatedResponse<Avaliacao>(data);
    const paginada = data && typeof data === 'object' && 'count' in data;
    return {
      itens,
      total: paginada ? Number((data as { count: number }).count) : itens.length,
      temMais: paginada ? Boolean((data as { next?: string | null }).next) : false,
    };
  },

  resumo: async (storeSlug: string): Promise<NumerosDasAvaliacoes> => {
    const { data } = await api.get(`/stores/${storeSlug}/reviews/resumo/`);
    return data as NumerosDasAvaliacoes;
  },
};

export default avaliacoesService;
