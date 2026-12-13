/**
 * Cores da roda: as da loja, com fatia vizinha sempre distinguível e texto
 * legível em cima de cada uma.
 *
 * As lojas reais é que ditam o caso difícil: a Pastita tem primária #740002 e
 * secundária #7a0002 (a mesma cor), a Cê #125419/#1d731c. Alternar primária e
 * secundária nessas lojas daria uma roda de uma cor só.
 */
import { contraste, paletaDaRoda } from '../coresDaRoda';

const LOJAS: Array<[string, string | undefined, string | undefined]> = [
  ['pastita', '#740002', '#7a0002'],
  ['ce', '#125419', '#1d731c'],
  ['contraste de verdade', '#2D6A4F', '#f97316'],
  ['amarela', '#f5d000', '#f5d000'],
  ['branca', '#ffffff', '#ffffff'],
  ['sem cor cadastrada', undefined, undefined],
  ['cor inválida', 'verde', '#12'],
];

describe.each(LOJAS)('loja %s', (_nome, primaria, secundaria) => {
  it.each([1, 2, 3, 5, 6, 7, 12])('%i fatias: vizinhas distintas e texto legível', (n) => {
    const { fatias } = paletaDaRoda(n, primaria, secundaria);
    expect(fatias).toHaveLength(n);
    fatias.forEach((f, i) => {
      // Texto da fatia é curto e em negrito: o mínimo de texto grande (3:1).
      expect(contraste(f.fundo, f.texto)).toBeGreaterThanOrEqual(3);
      if (n > 1) {
        const vizinha = fatias[(i + 1) % n];
        expect(contraste(f.fundo, vizinha.fundo)).toBeGreaterThanOrEqual(1.3);
      }
    });
  });

  it('o botão de girar tem texto legível', () => {
    const { botao } = paletaDaRoda(6, primaria, secundaria);
    expect(contraste(botao.fundo, botao.texto)).toBeGreaterThanOrEqual(4.5);
  });
});

it('a primeira fatia é a cor principal da loja', () => {
  expect(paletaDaRoda(6, '#740002', '#7a0002').fatias[0].fundo).toBe('#740002');
});

it('secundária bem diferente da primária entra na roda', () => {
  const { fatias } = paletaDaRoda(4, '#2D6A4F', '#f97316');
  expect(fatias.map((f) => f.fundo)).toEqual(['#2d6a4f', '#f97316', '#2d6a4f', '#f97316']);
});
