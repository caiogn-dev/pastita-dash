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
  acao: 'estender' | 'creditar' | 'cancelar' | 'confirmar_pagamento';
  motivo: string;
  autor: string;
  em: string;
  dias?: number;
  saladas?: number;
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
  forma_pagamento?: 'pix' | 'cartao' | 'vale' | 'maquininha';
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
  | { acao: 'confirmar_pagamento' };

export const planosService = {
  async assinantes(storeSlug: string, filtro: FiltroDeAssinantes = 'ativos'): Promise<ListaDeAssinantes> {
    const { data } = await api.get(`/stores/${storeSlug}/planos/assinantes/`, { params: { filtro } });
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
