import { frasesDoGrupo } from '../leituraDoGrupo';
import { DEZEMBRO } from './fixtures';

describe('frasesDoGrupo', () => {
  it('com os números de 1–17/12 gera as 3 frases', () => {
    expect(frasesDoGrupo(DEZEMBRO)).toEqual([
      'Ivoneth: 5% dos pedidos, 46% do faturamento',
      'Agrião: 70% dos pedidos, 36% do faturamento',
      'Ticket do grupo sem Ivoneth: R$ 50,56',
    ]);
  });

  it('sem desequilíbrio não diz nada', () => {
    const igual = {
      ...DEZEMBRO,
      por_loja: [
        { ...DEZEMBRO.por_loja[0], faturamento: 100, pedidos: 2, ticket_medio: 50 },
        { ...DEZEMBRO.por_loja[1], faturamento: 110, pedidos: 2, ticket_medio: 55 },
      ],
      totais: { ...DEZEMBRO.totais, faturamento: 210, pedidos: 4, ticket_medio: 52.5 },
    } as typeof DEZEMBRO;
    expect(frasesDoGrupo(igual)).toEqual([]);
  });

  it('grupo false não diz nada', () => {
    expect(frasesDoGrupo({ grupo: false })).toEqual([]);
  });
});
