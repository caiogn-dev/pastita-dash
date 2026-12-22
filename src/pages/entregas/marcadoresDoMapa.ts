/**
 * Kit de marcadores do mapa de entregas: o entregador de moto, a parada
 * numerada e a sede. É o MESMO desenho do cardápio
 * (cardapidex-web/src/components/mapa/marcadoresDoMapa.js): o lojista e o
 * cliente veem a mesma moto. Mudou lá, muda aqui.
 *
 * Cores do DESIGN.md: tinta no traço (branco some no azul e no rosa das
 * rotas), folha/âmbar para o sinal do GPS, sede em tinta (ouro nunca é fundo).
 */

export const TINTA = '#1c1917';
export const PAPEL = '#ffffff';
export const FOLHA = '#1b7045';
export const AMBAR = '#a14e0b';

type Peca = [string, Record<string, string | number | boolean>];

// Entregador de moto, de lado, virado para a direita: baú, capacete, corpo,
// braço no guidão, assoalho e escudo, garfo e rodas (24×24, traço 2).
export const GLIFO_DA_MOTO: Peca[] = [
  ['rect', { 'data-parte': 'bau', x: 1.5, y: 6.5, width: 6.5, height: 6, rx: 1.4, cheio: true }],
  ['circle', { 'data-parte': 'piloto', cx: 12.3, cy: 4, r: 2.4, cheio: true, semTraco: true }],
  ['path', { d: 'M11.6 7.2 10.4 12h3.4' }],
  ['path', { d: 'M11.8 8.2h4.4' }],
  ['path', { d: 'M3.5 14.8h10.5L16.5 8' }],
  ['path', { d: 'M16.5 8l2 9.6' }],
  ['circle', { cx: 5.6, cy: 17.8, r: 2.7 }],
  ['circle', { cx: 18.4, cy: 17.8, r: 2.7 }],
];

// lucide `store` (ISC).
const LOJA = [
  '<path d="M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5"/>',
  '<path d="M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244"/>',
  '<path d="M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05"/>',
].join('');

const escapar = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

/** '#abc' / '#AABBCC' → '#rrggbb'; o resto cai na reserva. */
export function paraHex(valor: string, reserva = TINTA): string {
  const v = String(valor || '').trim().toLowerCase();
  const curto = v.match(/^#([0-9a-f]{3})$/);
  if (curto) return `#${curto[1].split('').map((c) => c + c).join('')}`;
  return /^#[0-9a-f]{6}$/.test(v) ? v : reserva;
}

function escurecer(hex: string, t: number): string {
  const c = paraHex(hex);
  return `#${[1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - t)).toString(16).padStart(2, '0')).join('')}`;
}

// Sombra tingida com a própria cor, nunca preta.
const sombra = (cor: string) =>
  `<filter id="s" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="1.5" stdDeviation="1.5" flood-color="${escurecer(cor, 0.55)}" flood-opacity=".4"/></filter>`;

const traco = (tinta: string, largura = 2) =>
  `fill="none" stroke="${tinta}" stroke-width="${largura}" stroke-linecap="round" stroke-linejoin="round"`;

const glifoEmSvg = (tinta: string) => GLIFO_DA_MOTO.map(([tag, { cheio, semTraco, ...attrs }]) => {
  const extra = `${cheio ? ` fill="${tinta}"` : ''}${semTraco ? ' stroke="none"' : ''}`;
  return `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}${extra}/>`;
}).join('');

const abrir = (l: number, a: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${l}" height="${a}" viewBox="0 0 ${l} ${a}">`;

export function svgDaMoto({ cor, semSinal, inicial }: { cor: string; semSinal: boolean; inicial: string }): string {
  const c = paraHex(cor);
  const halo = semSinal ? AMBAR : FOLHA;
  return `${abrir(48, 48)}<defs>${sombra(c)}</defs>`
    + `<circle cx="24" cy="24" r="23" fill="${halo}" opacity="${semSinal ? 0.55 : 0.35}"/>`
    + `<circle cx="24" cy="24" r="18" fill="${c}" stroke="${PAPEL}" stroke-width="2.5" filter="url(#s)"/>`
    + `<g transform="translate(11.4 11.2) scale(1.05)" ${traco(TINTA)}>${glifoEmSvg(TINTA)}</g>`
    + (inicial
      ? `<circle cx="39" cy="9" r="8" fill="${TINTA}" stroke="${PAPEL}" stroke-width="1.5"/>`
        + `<text x="39" y="12.6" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="10" font-weight="800" fill="${PAPEL}">${escapar(inicial)}</text>`
      : '')
    + '</svg>';
}

/** Parada numerada: pino na cor da rota; oco (papel + contorno) se ainda não saiu. */
export function svgDoPino({ cor, rotulo, oco }: { cor: string; rotulo: string; oco?: boolean }): string {
  const c = paraHex(cor);
  return `${abrir(30, 38)}<defs>${sombra(c)}</defs>`
    + `<path d="M15 35C15 35 27 25 27 15A12 12 0 0 0 3 15C3 25 15 35 15 35Z" fill="${oco ? PAPEL : c}" stroke="${oco ? c : PAPEL}" stroke-width="${oco ? 3 : 2}" filter="url(#s)"/>`
    + `<text x="15" y="19" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="11" font-weight="800" fill="${TINTA}">${escapar(rotulo)}</text>`
    + '</svg>';
}

/** A sede: fachada com toldo, em tinta. */
export function svgDaSede(): string {
  return `${abrir(38, 38)}<defs>${sombra(TINTA)}</defs>`
    + `<rect x="4" y="3" width="30" height="30" rx="9" fill="${TINTA}" stroke="${PAPEL}" stroke-width="2.5" filter="url(#s)"/>`
    + `<g data-parte="loja" transform="translate(9 8) scale(.833)" ${traco(PAPEL, 2.2)}>${LOJA}</g>`
    + '</svg>';
}

export const urlDoSvg = (svg: string) => `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;

// Ícones prontos para o google.maps.Marker. Moto e sede no centro; o pino
// preso pela ponta (a ponta é o endereço).
export function iconeDoPino(p: { cor: string; rotulo: string; oco?: boolean }): google.maps.Icon {
  return { url: urlDoSvg(svgDoPino(p)), anchor: new google.maps.Point(15, 35) };
}

export function iconeDaMoto(m: { cor: string; semSinal: boolean; inicial: string }): google.maps.Icon {
  return { url: urlDoSvg(svgDaMoto(m)), anchor: new google.maps.Point(24, 24) };
}

export function iconeDaSede(): google.maps.Icon {
  return { url: urlDoSvg(svgDaSede()), anchor: new google.maps.Point(19, 18) };
}
