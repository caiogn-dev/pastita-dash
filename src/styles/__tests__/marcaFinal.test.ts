/**
 * 22/12: o dono fechou a MARCA FINAL do Cardapidex (artifact "Cardapidex:
 * marca final"): asfalto #13233F, lima #C6F432, folha #5D8A00, wordmark
 * "cardapidex" e o Dex. O painel saía do carvão + ouro ("Comanda"): a ação
 * vira asfalto no claro e lima no escuro; o acento de texto vira folha
 * escura (a folha da marca dá 4,1:1 no branco — reprova para texto).
 */
import { describe, expect, it } from '@jest/globals';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const raiz = resolve(__dirname, '../../..');
const ler = (rel: string) => readFileSync(join(raiz, rel), 'utf8');
const tokens = ler('src/styles/tokens.css');
const bloco = (sel: string) => {
  const i = tokens.indexOf(`${sel} {`);
  return tokens.slice(i, tokens.indexOf('\n}', i));
};
const valor = (css: string, nome: string) => (css.match(new RegExp(`--${nome}:\\s*(#[0-9A-Fa-f]{6})`)) || [])[1]?.toUpperCase();

function luminancia(hex: string): number {
  const h = hex.replace('#', '');
  const canal = (i: number) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(0) + 0.7152 * canal(2) + 0.0722 * canal(4);
}
const contraste = (a: string, b: string) => {
  const [x, y] = [luminancia(a), luminancia(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

describe('marca final — tokens', () => {
  const claro = bloco(':root');
  const escuro = bloco('.dark');

  it('ação no claro é o asfalto da marca, com texto branco', () => {
    expect(valor(claro, 'brand')).toBe('#13233F');
    expect(valor(claro, 'on-brand')).toBe('#FFFFFF');
    expect(contraste(valor(claro, 'brand-hover')!, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  });

  it('acento de texto no claro é verde-folha e passa 4,5:1 nos três fundos', () => {
    const ink = valor(claro, 'brand-ink')!;
    expect(ink).toMatch(/^#[45]/); // folha escura, não ouro
    for (const fundo of ['canvas', 'surface', 'surface-2']) {
      expect(contraste(ink, valor(claro, fundo)!)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('no escuro a ação é lima com asfalto por cima', () => {
    expect(valor(escuro, 'brand')).toBe('#C6F432');
    expect(valor(escuro, 'on-brand')).toBe('#13233F');
    expect(valor(escuro, 'brand-ink')).toBe('#C6F432');
    expect(contraste(valor(escuro, 'brand')!, valor(escuro, 'on-brand')!)).toBeGreaterThanOrEqual(4.5);
  });

  it('nada de ouro nos tokens de marca', () => {
    expect(tokens).not.toMatch(/#(C9A24B|DEBE79|7D6225|E8CE92|1A1613|0B0908)/i);
  });
});

describe('marca final — wordmark, Dex e fonte', () => {
  it('a coluna lateral mostra o wordmark (claro no escuro, escuro no claro), não "CARDAPIDEX" em Cinzel', () => {
    const s = ler('src/components/layout/Sidebar.tsx');
    expect(s).toContain("brand/wordmark-escuro.svg");
    expect(s).toContain("brand/wordmark-claro.svg");
    expect(s).not.toMatch(/font-brand/);
  });

  it('recolhida, a coluna mostra o rosto do Dex, não o ícone "dex" (dono 22/12: "só o dex fica feio")', () => {
    const s = ler('src/components/layout/Sidebar.tsx');
    expect(s).toContain("dex/cabeca.webp");
    expect(s).not.toContain('brand/symbol-256.png');
    // leve: é um ícone de 32 px, não a pose inteira
    const tam = statSync(join(raiz, 'public', 'dex/cabeca.webp')).size;
    expect(tam).toBeGreaterThan(200);
    expect(tam).toBeLessThan(15000);
  });

  it('a aba do navegador mostra o rosto do Dex, não o "x" (dono 22/12: "o x não ficou legal")', () => {
    const html = ler('index.html');
    // nome novo de arquivo: o navegador guarda o ícone velho em cache
    expect(html).toContain('/brand/aba-dex-32.png');
    expect(html).toContain('/brand/aba-dex-16.png');
    expect(html).toMatch(/href="\/favicon\.ico\?v=dex"/);
    expect(html).not.toContain('/brand/favicon-32.png');
    for (const f of ['brand/aba-dex-32.png', 'brand/aba-dex-16.png', 'favicon.ico']) {
      expect(statSync(join(raiz, 'public', f)).size).toBeGreaterThan(200);
    }
  });

  it('o login tem o Dex acenando e o wordmark, sem o brilho dourado', () => {
    const s = ler('src/pages/auth/LoginPage.tsx');
    expect(s).toContain('dex/oi.webp');
    expect(s).toContain('brand/wordmark-claro.svg');
    expect(s).not.toContain('cdx-gold-shimmer');
    expect(ler('src/index.css')).not.toContain('cdx-gold-shimmer');
  });

  it('os arquivos da marca existem em public/', () => {
    for (const f of ['brand/wordmark-claro.svg', 'brand/wordmark-escuro.svg', 'dex/oi.webp']) {
      expect(statSync(join(raiz, 'public', f)).size).toBeGreaterThan(200);
    }
  });

  it('a Cinzel saiu (ninguém mais usa a letra do logotipo antigo)', () => {
    expect(ler('index.html')).not.toMatch(/Cinzel/);
    expect(ler('tailwind.config.js')).not.toMatch(/Cinzel/);
  });
});

describe('marca final — ouro escrito direto no código', () => {
  const PERMITIDOS = ['src/services/marketingService.ts']; // modelo de e-mail da LOJA, não do painel
  const arquivos: string[] = [];
  const anda = (dir: string) => {
    for (const nome of readdirSync(join(raiz, dir))) {
      const rel = `${dir}/${nome}`;
      if (nome === '__tests__' || nome === 'node_modules') continue;
      if (statSync(join(raiz, rel)).isDirectory()) anda(rel);
      else if (/\.(tsx?|css)$/.test(nome) && rel !== 'src/styles/tokens.css' && !PERMITIDOS.includes(rel)) arquivos.push(rel);
    }
  };
  anda('src');

  it('nenhum ouro da marca antiga fora dos tokens', () => {
    const achados = arquivos.filter((f) => /#(C9A24B|DEBE79|7D6225|D4AF37)\b/i.test(ler(f)));
    expect(achados).toEqual([]);
  });
});

// 22/12 noite, dono: "Dex Entregador, Dex Gestor (Mobile) e Cardapidex
// (cardápio marketplace)". O painel instalado no celular é o Dex Gestor; a
// aba do navegador no computador segue "Cardapidex".
describe('painel instalado no celular = Dex Gestor', () => {
  const manifesto = JSON.parse(ler('public/manifest.json'));
  const html = ler('index.html');

  it('nome embaixo do ícone e na troca de apps', () => {
    expect(manifesto.name).toBe('Dex Gestor');
    expect(manifesto.short_name).toBe('Dex Gestor');
    expect(html).toContain('<meta name="apple-mobile-web-app-title" content="Dex Gestor" />');
    expect(html).toContain('<meta name="application-name" content="Dex Gestor" />');
  });

  // 22/12: o ícone do app instalado é o rosto do Dex (o "dex" escrito ficava
  // feio). Nome de arquivo NOVO: com o mesmo nome, o aparelho mantinha a
  // imagem velha guardada (foi assim que o C dourado sobreviveu à marca nova).
  it('ícone = rosto do Dex, em arquivos de nome novo', () => {
    const fontes = manifesto.icons.map((i: { src: string }) => i.src);
    expect(fontes).toEqual(expect.arrayContaining([
      '/brand/app-dex-192.png', '/brand/app-dex-512.png',
      '/brand/app-dex-maskable-192.png', '/brand/app-dex-maskable-512.png',
    ]));
    expect(fontes.some((f: string) => /icon-192|icon-512|maskable-192\.png$|maskable-512\.png$/.test(f) && !f.includes('app-dex'))).toBe(false);
    expect(html).toContain('<link rel="apple-touch-icon" sizes="180x180" href="/brand/app-dex-180.png" />');
    for (const f of [...fontes, '/brand/app-dex-180.png']) {
      expect(statSync(join(raiz, 'public', f)).size).toBeGreaterThan(1000);
    }
  });

  it('abre no asfalto da marca, não no carvão + creme antigos', () => {
    expect(manifesto.theme_color.toUpperCase()).toBe('#13233F');
    expect(manifesto.background_color.toUpperCase()).toBe('#13233F');
  });
});
