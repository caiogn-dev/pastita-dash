/** De onde veio a venda: a marca do link (UTM) que o site guardou na visita e o
 * servidor gravou em `metadata.utm`.
 *
 * "Anúncio" só com a marca da campanha (utm_source=meta|tiktok, que só os
 * links dos anúncios levam) ou mídia paga (utm_medium=paid/cpc…). O fbclid
 * SOZINHO não prova anúncio: o app do Instagram/Facebook cola em qualquer link
 * aberto nele, inclusive o da bio (pedido de 01/12 12:40). gclid é só de anúncio. */
export type Origem = { rede: string; rotulo: string; campanha: string };

type Utm = Partial<Record<
  'utm_source' | 'utm_medium' | 'utm_campaign' | 'fbclid' | 'ttclid' | 'gclid', string
>>;

type Rede = {
  rede: string; nome: string; organico: string;
  fontes: string[]; fontesDeAnuncio: string[]; clique: keyof Utm; cliqueEhAnuncio: boolean;
};

const REDES: Rede[] = [
  { rede: 'meta', nome: 'Meta', organico: 'Instagram/Facebook', fontes: ['meta', 'facebook', 'fb'],
    fontesDeAnuncio: ['meta'], clique: 'fbclid', cliqueEhAnuncio: false },
  { rede: 'tiktok', nome: 'TikTok', organico: 'TikTok', fontes: ['tiktok'],
    fontesDeAnuncio: ['tiktok'], clique: 'ttclid', cliqueEhAnuncio: false },
  { rede: 'google', nome: 'Google', organico: 'Google', fontes: ['google'],
    fontesDeAnuncio: [], clique: 'gclid', cliqueEhAnuncio: true },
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

  if (INSTAGRAM.includes(fonte)) {
    return { rede: 'instagram', rotulo: pago ? 'Anúncio Instagram' : 'Instagram', campanha };
  }
  const rede = REDES.find((r) => r.fontes.includes(fonte) || utm[r.clique]);
  if (rede) {
    const anuncio = pago || rede.fontesDeAnuncio.includes(fonte) || (rede.cliqueEhAnuncio && Boolean(utm[rede.clique]));
    return { rede: rede.rede, rotulo: anuncio ? `Anúncio ${rede.nome}` : rede.organico, campanha };
  }
  if (!fonte) return null;
  return { rede: fonte, rotulo: utm.utm_source as string, campanha };
}
