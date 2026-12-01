/** De onde veio a venda: a marca do link (UTM) que o site guardou na visita e o
 * servidor gravou em `metadata.utm`. Anúncio = mídia paga ou clique com id da
 * rede (fbclid/ttclid/gclid); link da bio, por exemplo, é orgânico. */
export type Origem = { rede: string; rotulo: string; campanha: string };

type Utm = Partial<Record<
  'utm_source' | 'utm_medium' | 'utm_campaign' | 'fbclid' | 'ttclid' | 'gclid', string
>>;

const REDES: { rede: string; nome: string; fontes: string[]; clique: keyof Utm }[] = [
  { rede: 'meta', nome: 'Meta', fontes: ['meta', 'facebook', 'fb'], clique: 'fbclid' },
  { rede: 'tiktok', nome: 'TikTok', fontes: ['tiktok'], clique: 'ttclid' },
  { rede: 'google', nome: 'Google', fontes: ['google'], clique: 'gclid' },
];
const INSTAGRAM = ['ig', 'instagram'];
const MIDIA_PAGA = ['paid', 'cpc', 'ppc', 'paid_social', 'ads', 'ad'];

export function origemDoPedido(pedido: { metadata?: Record<string, unknown> | null }): Origem | null {
  const bruto = pedido.metadata?.utm;
  if (!bruto || typeof bruto !== 'object') return null;
  const utm = bruto as Utm;
  const fonte = (utm.utm_source ?? '').toLowerCase();
  const pago = MIDIA_PAGA.includes((utm.utm_medium ?? '').toLowerCase());
  const campanha = utm.utm_campaign ?? '';

  const rede = REDES.find((r) => r.fontes.includes(fonte) || utm[r.clique]);
  if (rede) {
    const anuncio = pago || Boolean(utm[rede.clique]);
    return { rede: rede.rede, rotulo: anuncio ? `Anúncio ${rede.nome}` : rede.nome, campanha };
  }
  if (INSTAGRAM.includes(fonte)) {
    return { rede: 'instagram', rotulo: pago ? 'Anúncio Instagram' : 'Instagram', campanha };
  }
  if (!fonte) return null;
  return { rede: fonte, rotulo: utm.utm_source as string, campanha };
}
