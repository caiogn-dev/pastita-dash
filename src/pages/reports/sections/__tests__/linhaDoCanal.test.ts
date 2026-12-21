import { linhaDoCanal } from '../linhaDoCanal';

describe('linhaDoCanal', () => {
  it('99Food mostra a venda de cardápio e o que caiu na conta', () => {
    const linha = linhaDoCanal({
      channel: '99food', orders: 6, revenue: 258.76, avg_ticket: 43.13,
      recebido: 158.42, comissao_taxas: 100.34, desconto_plataforma: 120, conciliados: 6,
    });
    expect(linha.label).toBe('99Food');
    expect(linha.value).toBe(258.76);
    expect(linha.sub).toMatch(/6 pedidos/);
    expect(linha.sub).toMatch(/recebido R\$\s?158,42/);
  });

  it('99Food sem extrato importado não inventa recebido', () => {
    const linha = linhaDoCanal({ channel: '99food', orders: 2, revenue: 80, avg_ticket: 40, recebido: 0, conciliados: 0 });
    expect(linha.sub).not.toMatch(/recebido/);
  });

  it('extrato parcial avisa quantos pedidos o recebido cobre', () => {
    const linha = linhaDoCanal({ channel: '99food', orders: 6, revenue: 258.76, avg_ticket: 43.13, recebido: 17.62, conciliados: 1 });
    expect(linha.sub).toMatch(/recebido R\$\s?17,62 \(1 de 6\)/);
  });

  it('canal da casa continua igual', () => {
    const linha = linhaDoCanal({ channel: 'bot', orders: 3, revenue: 90, avg_ticket: 30 });
    expect(linha.label).toBe('Bot WhatsApp');
    expect(linha.sub).not.toMatch(/recebido/);
  });

  it('app de entrega mostra o total do app (com frete) ao lado da venda', () => {
    // 18/12: relatório do iFood R$ 13.129,89 × painel R$ 10.899,19 — a diferença
    // era o frete. A venda segue sem frete; o número do app vem junto.
    const linha = linhaDoCanal({ channel: 'ifood', orders: 120, revenue: 10899.19, avg_ticket: 90.83, total_no_app: 13129.89 });
    expect(linha.value).toBe(10899.19);
    expect(linha.sub).toMatch(/no app R\$\s?13\.129,89 com frete/);
  });

  it('99Food com extrato bloqueado pela 99 diz isso em vez de calar', () => {
    const linha = linhaDoCanal({ channel: '99food', orders: 20, revenue: 1024, avg_ticket: 51.2, repasse_bloqueado: true });
    expect(linha.sub).toMatch(/recebido: a 99 não liberou o extrato/);
  });
});
