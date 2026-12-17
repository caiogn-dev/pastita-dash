/** Números reais de 1–17/12/2026 (spec), no formato que o serviço entrega. */
import type { MetaDoEscopo, NumerosDoGrupo } from '../../../services/grupo';

export const metaVazia = (extra: Partial<MetaDoEscopo> = {}): MetaDoEscopo => ({
  faturamento: null, pedidos: null, ticket_medio: null, objetivo: '',
  feito_faturamento: 0, feito_pedidos: 0, feito_ticket: null,
  ritmo_faturamento: null, ritmo_pedidos: null, propria: true, proprios: [], ...extra,
});

const loja = (slug: string, nome: string, faturamento: number, pedidos: number, cor: string) => ({
  slug, nome, logo_url: '', cor, faturamento, pedidos,
  ticket_medio: pedidos ? Math.round((faturamento / pedidos) * 100) / 100 : null,
});

export const DEZEMBRO: NumerosDoGrupo = {
  grupo: true,
  janela: { inicio: '2026-12-01', fim: '2026-12-17', mes_corrente: true },
  lojas_disponiveis: [
    { slug: 'ivoneth', nome: 'Ivoneth', logo_url: '', cor: '#7D6225', marcas: [] },
    {
      slug: 'agriao', nome: 'Agrião', logo_url: '', cor: '#0F6B1E', marcas: [
        { chave: 'loja:agriao', nome: 'Agrião', logo_url: '', cor: '#0F6B1E', principal: true },
        { chave: 'marca:1', nome: 'Santa Parmê', logo_url: '', cor: '#8E1111', principal: false },
      ],
    },
    { slug: 'ce', nome: 'Cê Saladas', logo_url: '', cor: '#1B7045', marcas: [] },
  ],
  lojas: ['ivoneth', 'agriao', 'ce'],
  totais: { faturamento: 32496, pedidos: 369, ticket_medio: 88.07, ritmo_faturamento: 59258, ritmo_pedidos: 673 },
  por_loja: [
    loja('ivoneth', 'Ivoneth', 14852, 20, '#7D6225'),
    loja('agriao', 'Agrião', 11590, 257, '#0F6B1E'),
    loja('ce', 'Cê Saladas', 6054, 92, '#1B7045'),
  ],
  por_marca: [
    { ...loja('ivoneth', 'Ivoneth', 14852, 20, '#7D6225'), chave: 'loja:ivoneth', loja: 'ivoneth' },
    { ...loja('ce', 'Cê Saladas', 6054, 92, '#1B7045'), chave: 'loja:ce', loja: 'ce' },
    { ...loja('agriao', 'Santa Parmê', 6700, 146, '#8E1111'), chave: 'marca:1', loja: 'agriao' },
    { ...loja('agriao', 'Agrião', 4890, 111, '#0F6B1E'), chave: 'loja:agriao', loja: 'agriao' },
    { ...loja('agriao', 'GoPoke', 0, 0, '#FF5C6A'), chave: 'marca:2', loja: 'agriao' },
  ],
  metas: {
    mes: '2026-12-01',
    grupo: metaVazia({ faturamento: 60000, feito_faturamento: 32496, feito_pedidos: 369, ritmo_faturamento: 59258, propria: true, proprios: ['faturamento'] }),
    lojas: {
      ivoneth: metaVazia({ feito_faturamento: 14852, feito_pedidos: 20 }),
      agriao: metaVazia({ faturamento: 25000, feito_faturamento: 11590, feito_pedidos: 257 }),
      ce: metaVazia({ feito_faturamento: 6054, feito_pedidos: 92 }),
    },
    marcas: {},
  },
};
