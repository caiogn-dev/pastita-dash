/**
 * Ficha do cliente: um ponto por pedido nos últimos 6 meses (protótipo
 * aprovado 04/12). O ritmo de quem pede toda semana e o de quem pediu duas
 * vezes no semestre se veem num relance, sem ler a tabela do histórico.
 */
import { linhaDoTempo } from '../linhaDoTempo';

const AGORA = new Date('2026-12-14T15:00:00-03:00');
const pedido = (id: string, quando: string, status = 'delivered') => ({ id, created_at: quando, status, total: 50 });

describe('linha do tempo da ficha', () => {
  it('marca o começo de cada um dos 6 meses, do mais antigo ao atual', () => {
    const { marcas } = linhaDoTempo([], AGORA);
    expect(marcas.map((m) => m.rotulo)).toEqual(['jul', 'ago', 'set', 'out', 'nov', 'dez']);
    expect(marcas[0].pct).toBe(0);
    expect(marcas[5].pct).toBeGreaterThan(90);
  });

  it('põe cada pedido na posição da data e deixa de fora o que é antigo', () => {
    const { pontos } = linhaDoTempo([
      pedido('velho', '2026-05-20T12:00:00-03:00'),
      pedido('jul', '2026-07-01T12:00:00-03:00'),
      pedido('hoje', '2026-12-14T11:00:00-03:00'),
    ], AGORA);
    expect(pontos.map((p) => p.id)).toEqual(['jul', 'hoje']);
    expect(pontos[0].pct).toBeLessThan(1);
    expect(pontos[1].pct).toBeGreaterThan(99);
  });

  it('cancelado não é ponto: não foi compra', () => {
    expect(linhaDoTempo([pedido('x', '2026-12-01T12:00:00-03:00', 'cancelled')], AGORA).pontos).toHaveLength(0);
  });
});
