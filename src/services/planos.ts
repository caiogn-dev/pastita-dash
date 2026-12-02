import api from './api';

export type FiltroDeAssinantes = 'ativos' | 'vencendo' | 'vencidos' | 'pendentes' | 'cancelados';

export interface UsoDoPlano {
  pedido: string | null;
  pedido_id: string | null;
  quantidade: number;
  devolvido: boolean;
  em: string;
}

export interface AjusteDoPlano {
  acao: 'estender' | 'creditar' | 'cancelar' | 'confirmar_pagamento' | 'baixar_saladas' | 'baixar_entregas' | 'lancar';
  motivo: string;
  autor: string;
  em: string;
  dias?: number;
  saladas?: number;
  entregas?: number;
}

export interface Assinante {
  id: string;
  nome: string;
  phone: string;
  plano: string;
  saladas: number;
  restantes: number;
  entregas: number;
  entregas_restantes: number;
  valor: string;
  status: 'ativo' | 'vencido' | 'pendente' | 'cancelado';
  pago_em: string | null;
  vence_em: string | null;
  usos: UsoDoPlano[];
  ajustes: AjusteDoPlano[];
  forma_pagamento?: string;
  /** 'cartao' ou o nome do vale (Alelo, LeCard…). */
  bandeira?: string;
}

export interface ResumoDeAssinantes {
  ativos: number;
  saladas_a_entregar: number;
  vencendo: number;
  vendido_no_mes: string;
}

export interface ListaDeAssinantes {
  resumo: ResumoDeAssinantes;
  assinantes: Assinante[];
}

export type AcaoDoPlano =
  | { acao: 'estender'; dias: number; motivo: string }
  | { acao: 'creditar'; saladas: number; motivo: string }
  | { acao: 'cancelar'; motivo?: string }
  | { acao: 'baixar_saladas'; saladas: number; motivo: string }
  | { acao: 'baixar_entregas'; entregas: number; motivo: string }
  | { acao: 'confirmar_pagamento' };

/** Como o cliente pagou o plano vendido fora do site. */
export type PagamentoNoBalcao = 'cash' | 'pix' | 'card_on_delivery' | 'voucher_on_delivery' | 'bank_transfer';

export interface PlanoLancado {
  phone: string;
  nome: string;
  tamanho: string;
  faixa: string;
  sabores: string[];
  pagamento: PagamentoNoBalcao;
  valor?: string;
  ja_usadas?: number;
  entregas_usadas?: number;
}

export interface VitrineDePlanos {
  ativo: boolean;
  tamanhos: {
    id: string; nome: string; saladas: number; entregas: number; dias: number;
    preco_fixo?: string; bonus?: number; destaque?: boolean;
  }[];
  faixas: {
    id: string;
    nome: string;
    precos: Record<string, string>;
    /** Escada (02/12): preço da salada por tamanho; vazio = tabela antiga (`precos`). */
    precos_por_tamanho?: Record<string, string>;
    todos?: boolean;
    max_sabores?: number;
    /** Mistura paga a média dos acréscimos (02/12); senão, o sabor mais caro. */
    preco_pela_media?: boolean;
    produtos: { id: string; nome: string; premium: boolean; acrescimo?: string }[];
  }[];
}

export const planosService = {
  async assinantes(storeSlug: string, filtro: FiltroDeAssinantes = 'ativos', busca = ''): Promise<ListaDeAssinantes> {
    const params = busca.trim() ? { filtro, busca: busca.trim() } : { filtro };
    const { data } = await api.get(`/stores/${storeSlug}/planos/assinantes/`, { params });
    return data;
  },
  /** Plano vendido no balcão/WhatsApp: entra pago e ativo. */
  async lancar(storeSlug: string, plano: PlanoLancado): Promise<Assinante> {
    const { data } = await api.post(`/stores/${storeSlug}/planos/assinantes/`, plano);
    return data;
  },
  /** Tamanhos e faixas da loja (inclui os da prévia). */
  async vitrine(storeSlug: string): Promise<VitrineDePlanos> {
    const { data } = await api.get(`/stores/${storeSlug}/planos/`, { params: { previa: 1 } });
    return data;
  },
  async ajustar(storeSlug: string, id: string, acao: AcaoDoPlano): Promise<Assinante> {
    const { data } = await api.post(`/stores/${storeSlug}/planos/assinantes/${id}/`, acao);
    return data;
  },
  /** Só plano que nunca foi pago (pendente ou cancelado antes de pagar). */
  async excluir(storeSlug: string, id: string): Promise<void> {
    await api.delete(`/stores/${storeSlug}/planos/assinantes/${id}/`);
  },
};
