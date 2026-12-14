/**
 * As peças dos moldes saem do barrel do kit: as telas do redesign importam
 * de `components/ui` e de mais nenhum lugar. Uma peça que some do barrel
 * quebra ~45 telas de uma vez — melhor quebrar aqui.
 */
import * as kit from '../index';

describe('barrel do kit: moldes e peças (Onda 0)', () => {
  it.each([
    'TabelaIndexada',
    'GavetaDeDetalhe',
    'ColunaDeContexto',
    'BotaoQueDizOQueFalta',
    'Trilha',
    'BarraDeSalvar',
    'ProtecaoDeSaida',
    'BarraDeAlteracoes',
    'EsqueletoDe',
    'BarraDeEsqueleto',
    'ModalDeAtalhos',
    'CentralDeAtalhos',
    'Propriedade',
    'Tabela',
    'useAtalho',
    'useAtalhosRegistrados',
    'useOQueFalta',
    'oQueFaltaEm',
    'focarCampo',
    'useDetalheNaUrl',
  ])('%s', (nome) => {
    expect((kit as Record<string, unknown>)[nome]).toBeDefined();
  });

  it('BarraDeAlteracoes é a BarraDeSalvar', () => {
    expect(kit.BarraDeAlteracoes).toBe(kit.BarraDeSalvar);
  });
});
