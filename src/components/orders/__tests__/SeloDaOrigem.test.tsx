import { render, screen } from '@testing-library/react';
import React from 'react';
import { SeloDaOrigem } from '../SeloDaOrigem';

describe('SeloDaOrigem', () => {
  it('mostra de onde veio a venda, com a campanha no título', () => {
    render(<SeloDaOrigem pedido={{ metadata: { utm: { utm_source: 'tiktok', utm_medium: 'paid', utm_campaign: 'assinatura_pd' } } }} />);
    const selo = screen.getByTestId('selo-origem');
    expect(selo).toHaveTextContent('Anúncio TikTok');
    expect(selo).toHaveAttribute('title', 'Campanha: assinatura_pd');
  });

  it('pedido sem origem não desenha nada', () => {
    const { container } = render(<SeloDaOrigem pedido={{ metadata: {} }} />);
    expect(container).toBeEmptyDOMElement();
  });
});
