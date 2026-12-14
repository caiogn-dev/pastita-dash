/**
 * O quadro de pedidos com a identidade única (docs/DESIGN_SYSTEM.md).
 *
 * Teste de string, de propósito: a página tem DnD + WebSocket + cinco hooks, e
 * o que se trava aqui é só a apresentação — zero cor crua, nenhum selo local,
 * nada em caixa alta. A lógica de dados tem os próprios testes ao lado.
 */
import { readFileSync } from 'fs';
import { join } from 'path';

import { describe, expect, it } from '@jest/globals';

import { COR_CRUA } from '../../../styles/__tests__/coresCruas.test';

// O cartão saiu para quadro/ em 04/12 e a coluna, a agenda, a barra e os
// entregues em 14/12: a identidade vale para a página e todas as peças.
const pagina = [
  'OrdersPage.tsx',
  'quadro/CartaoDoPedido.tsx',
  'quadro/PecasDoQuadro.tsx',
  'quadro/ColunaDoQuadro.tsx',
  'quadro/AgendaDoQuadro.tsx',
  'quadro/BarraDoQuadro.tsx',
  'quadro/EntreguesDeHoje.tsx',
]
  .map((f) => readFileSync(join(__dirname, '..', f), 'utf8')).join('\n');
const colunas = readFileSync(join(__dirname, '..', 'orderColumns.ts'), 'utf8');

describe('OrdersPage — identidade única', () => {
  it('zero cor crua do Tailwind na página', () => {
    expect(pagina.match(COR_CRUA) ?? []).toEqual([]);
  });

  it('as colunas do quadro não carregam paleta própria', () => {
    expect(colunas.match(COR_CRUA) ?? []).toEqual([]);
    expect(colunas).not.toMatch(/headerBg|colBg|dotColor|borderTop/);
  });

  it('o selo de pagamento é o do kit, com o mapa único', () => {
    expect(pagina).not.toMatch(/PAYMENT_CONFIGS|const PaymentBadge/);
    expect(pagina).toContain('SeloDeEstado');
    expect(pagina).toContain('estadoDePagamento');
  });

  it('o tom da coluna e do prazo vêm de estados.ts', () => {
    expect(pagina).toContain('estadoDePedido');
    expect(pagina).toContain('tomDoPrazo');
  });

  // 20/10: o card atrasado pulsava inteiro (animate-pulse = opacidade 50–100%
  // em laço). Com cinco pedidos velhos o quadro todo piscava e o texto de
  // TODOS os cards ficava ilegível metade do tempo. A borda e o selo de prazo
  // já dizem "atrasado"; o card fica parado.
  it('card atrasado não pisca', () => {
    expect(pagina).not.toMatch(/'animate-pulse'/);
  });

  it('nada em caixa alta, sem branco fixo, sem gradiente', () => {
    expect(pagina).not.toMatch(/\buppercase\b/);
    expect(pagina).not.toMatch(/ATRASADO/);
    expect(pagina).not.toMatch(/\btext-white\b|\bbg-white\b/);
    expect(pagina).not.toMatch(/bg-gradient|\bfrom-|\bvia-/);
  });

  it('não usa a cor do botão que a máquina de estados ainda devolve', () => {
    expect(pagina).not.toMatch(/acao\.cor|action\.color/);
  });

  // A coluna e o cartão têm superfície própria do quadro em index.css
  // (coluna rebaixada, cartão levantado com borda forte — 04/12). O que se
  // trava é que ninguém remonte a superfície à mão.
  it('as colunas e os cartões usam as superfícies do quadro', () => {
    expect(pagina).toContain('coluna-do-quadro');
    expect(pagina).toContain('cartao-do-quadro');
    expect(pagina).not.toMatch(/rounded-(lg|xl|2xl)\s+border\s+border-border-token\s+bg-surface/);
  });
});

describe('cifrão do card (26/10)', () => {
  // Marcava PAGO num clique, sem forma nem valor — o detalhe do pedido já
  // pedia os dois. O mesmo gesto agora abre o mesmo modal.
  it('não marca pago direto: abre o Registrar pagamento', () => {
    expect(pagina).not.toContain('markOrderPaid(');
    expect(pagina).toContain('<RegistrarPagamentoModal');
  });
});
