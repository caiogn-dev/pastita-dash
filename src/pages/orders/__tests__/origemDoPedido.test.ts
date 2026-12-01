import { origemDoPedido } from '../origemDoPedido';

const com = (utm: unknown) => ({ metadata: { utm } });

describe('origem do pedido (UTM gravado pelo site)', () => {
  it('sem utm não há selo', () => {
    expect(origemDoPedido({ metadata: {} })).toBeNull();
    expect(origemDoPedido({})).toBeNull();
    expect(origemDoPedido(com('lixo'))).toBeNull();
    expect(origemDoPedido(com({}))).toBeNull();
  });

  it('anúncio da Meta', () => {
    expect(origemDoPedido(com({ utm_source: 'meta', utm_medium: 'paid', utm_campaign: 'assinatura_pd' })))
      .toEqual({ rede: 'meta', rotulo: 'Anúncio Meta', campanha: 'assinatura_pd' });
    expect(origemDoPedido(com({ utm_source: 'meta', fbclid: 'x' }))?.rotulo).toBe('Anúncio Meta');
    expect(origemDoPedido(com({ utm_source: 'facebook', utm_medium: 'cpc' }))?.rotulo).toBe('Anúncio Meta');
  });

  it('anúncio do TikTok', () => {
    expect(origemDoPedido(com({ utm_source: 'tiktok', utm_medium: 'paid' }))?.rotulo).toBe('Anúncio TikTok');
    expect(origemDoPedido(com({ utm_source: 'tiktok', ttclid: 'T1' }))?.rotulo).toBe('Anúncio TikTok');
  });

  it('link da bio do Instagram é orgânico', () => {
    expect(origemDoPedido(com({ utm_source: 'ig', utm_medium: 'social', utm_content: 'link_in_bio' })))
      .toEqual({ rede: 'instagram', rotulo: 'Instagram', campanha: '' });
  });

  it('só o fbclid (o app do Instagram/Facebook põe em QUALQUER link aberto nele) NÃO é anúncio', () => {
    // Pedido real 01/12 12:40: link orgânico aberto no Instagram chegou só com fbclid.
    expect(origemDoPedido(com({ fbclid: 'PAZXh0bgNhZW' })))
      .toEqual({ rede: 'meta', rotulo: 'Instagram/Facebook', campanha: '' });
    expect(origemDoPedido(com({ fbclid: 'x', utm_source: 'ig', utm_medium: 'social' }))?.rotulo).toBe('Instagram');
    expect(origemDoPedido(com({ ttclid: 'T1' }))?.rotulo).toBe('TikTok');
  });

  it('Google pago e fonte desconhecida', () => {
    expect(origemDoPedido(com({ gclid: 'g' }))?.rotulo).toBe('Anúncio Google');
    expect(origemDoPedido(com({ utm_source: 'panfleto' }))?.rotulo).toBe('panfleto');
  });
});
