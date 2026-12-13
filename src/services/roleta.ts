/**
 * Roleta de descontos (painel) — transporte da API do server2.
 *
 * Contrato: server2 apps/stores/api/views/roleta_views.py
 *   GET/PUT  /stores/{loja}/roleta/                 configuração + prêmios (com pesos)
 *   POST     /stores/{loja}/roleta/sugestoes/       grava as 6 sugestões (só sem prêmio)
 *   GET      /stores/{loja}/roleta/resultados/?dias=7|30|90
 *
 * O PUT é parcial: campo que não vai fica como está no servidor. Erro de
 * validação volta em `error.details`, por campo (e por prêmio, em lista).
 * Desenho: docs/superpowers/specs/2026-12-11-roleta-de-descontos-design.md.
 */
import api from './api';

export type TipoDePremio = 'percentual' | 'valor' | 'frete' | 'nada';
export type PublicoDaRoleta = 'todos' | 'sem_conta' | 'sem_pedido';

export interface PremioDaRoleta {
  id: string;
  tipo: TipoDePremio;
  /** % no percentual, reais no valor; 0 em frete e "sem prêmio". */
  valor: number;
  /** Até 16 letras; a última palavra vai para a linha de baixo da fatia. */
  texto_fatia: string;
  pedido_minimo: number | null;
  /** Só no percentual. */
  desconto_maximo: number | null;
  /** Peso no sorteio (inteiro > 0). A chance é o peso sobre a soma dos ativos. */
  peso: number;
  ativo: boolean;
}

/** Prêmio como vai no PUT: sem `id` o servidor cria um. */
export type PremioParaEnviar = Omit<PremioDaRoleta, 'id'> & { id?: string };

export interface ConfigDaRoleta {
  ativo: boolean;
  /** 0 = assim que o cardápio abre. */
  abrir_depois_min: number;
  /** 1 = até o fim do dia seguinte ao giro. */
  cupom_dias: number;
  /** 0 = uma vez só, 1 = todo dia, N = a cada N dias (7, 15, 30, 60, 90). */
  girar_de_novo_dias: number;
  publico: PublicoDaRoleta;
  titulo: string;
  texto: string;
  premios: PremioDaRoleta[];
}

export type AlteracaoDaRoleta = Partial<Omit<ConfigDaRoleta, 'premios'>> & {
  premios?: PremioParaEnviar[];
};

export type DiasDosResultados = 7 | 30 | 90;

export interface ResultadosDaRoleta {
  apareceu: number;
  giros: number;
  sem_premio: number;
  cupons_ganhos: number;
  cupons_usados: number;
  /** Faturamento dos pedidos com cupom da roleta (pago, sem frete). */
  vendas: number;
  /** % de cupons ganhos que viraram pedido. */
  conversao: number;
  /** % de quem viu a roleta e girou. */
  taxa_de_giro: number;
}

const base = (loja: string) => `/stores/${encodeURIComponent(loja)}/roleta/`;

export const roletaService = {
  async ler(loja: string): Promise<ConfigDaRoleta> {
    const { data } = await api.get<ConfigDaRoleta>(base(loja));
    return data;
  },

  async salvar(loja: string, alteracao: AlteracaoDaRoleta): Promise<ConfigDaRoleta> {
    const { data } = await api.put<ConfigDaRoleta>(base(loja), alteracao);
    return data;
  },

  async usarSugestoes(loja: string): Promise<ConfigDaRoleta> {
    const { data } = await api.post<ConfigDaRoleta>(`${base(loja)}sugestoes/`);
    return data;
  },

  async resultados(loja: string, dias: DiasDosResultados): Promise<ResultadosDaRoleta> {
    const { data } = await api.get<ResultadosDaRoleta>(`${base(loja)}resultados/`, { params: { dias } });
    return data;
  },
};
