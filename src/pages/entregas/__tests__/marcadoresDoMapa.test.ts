import { iconeDaMoto, iconeDoPino, iconeDaSede } from '../marcadoresDoMapa';

// Dono 22/12: "o mapa no painel está muito cru, não tem ícone de motinha do
// entregador, tipo 99 ou iFood". Era um círculo com a inicial, bolinhas
// numeradas e uma CASA para a sede (casa é o cliente; a sede é a loja).

class Ponto { constructor(public x: number, public y: number) {} }
beforeAll(() => {
  (globalThis as unknown as { google: unknown }).google = { maps: { Point: Ponto } };
});

const svgDe = (i: google.maps.Icon) => decodeURIComponent(i.url.split(',')[1]);

describe('marcadores do mapa do painel', () => {
  it('entregador: moto com piloto e baú, na cor da rota, com a inicial num selo', () => {
    const svg = svgDe(iconeDaMoto({ lat: 0, lng: 0, inicial: 'J', cor: '#7dd3fc', semSinal: false, dica: '' }));
    expect(svg).toContain('data-parte="piloto"');
    expect(svg).toContain('data-parte="bau"');
    expect(svg).toContain('fill="#7dd3fc"');
    expect(svg).toContain('>J</text>');
  });

  it('sem sinal: anel âmbar; com sinal: folha (cores do DESIGN.md)', () => {
    const base = { lat: 0, lng: 0, inicial: 'J', cor: '#7dd3fc', dica: '' };
    expect(svgDe(iconeDaMoto({ ...base, semSinal: true }))).toContain('#a14e0b');
    expect(svgDe(iconeDaMoto({ ...base, semSinal: false }))).toContain('#1b7045');
  });

  it('traço sempre em tinta: branco some no azul e no rosa das rotas', () => {
    const base = { lat: 0, lng: 0, inicial: 'J', semSinal: false, dica: '' };
    expect(svgDe(iconeDaMoto({ ...base, cor: '#60a5fa' }))).toContain('stroke="#1c1917"');
    expect(svgDe(iconeDaMoto({ ...base, cor: '#60a5fa' }))).not.toContain('stroke="#ffffff" stroke-width="2" stroke-linecap');
  });

  it('parada: pino numerado preso pela ponta; oco quando ainda não saiu', () => {
    const p = { lat: 0, lng: 0, rotulo: '3', cor: '#7dd3fc', dica: '' };
    const cheio = iconeDoPino(p);
    expect(svgDe(cheio)).toContain('>3</text>');
    expect(cheio.anchor).toEqual(new Ponto(15, 35));
    // oco = papel com contorno na cor (tema claro é o padrão do painel)
    expect(svgDe(iconeDoPino({ ...p, oco: true }))).toMatch(/<path[^>]*fill="#ffffff"[^>]*stroke="#7dd3fc"/);
  });

  it('o número da parada é escapado (rótulo vem do pedido)', () => {
    expect(svgDe(iconeDoPino({ lat: 0, lng: 0, rotulo: '<b>', cor: '#7dd3fc', dica: '' }))).toContain('&lt;b&gt;');
  });

  it('sede: fachada com toldo em tinta (ouro nunca é fundo), não casinha', () => {
    const svg = svgDe(iconeDaSede());
    expect(svg).toContain('data-parte="loja"');
    expect(svg).toContain('fill="#1c1917"');
    expect(svg).not.toContain('#debe79');
    expect(svg).not.toContain('M9 17l8-6 8 6');
  });
});
