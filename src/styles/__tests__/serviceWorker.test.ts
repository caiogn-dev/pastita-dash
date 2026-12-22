/**
 * 22/12, dono: "você deixou a logo do cardapidex com C dourado ainda".
 * A marca nova trocou o desenho de `brand/symbol-256.png` mantendo o nome, e o
 * service worker servia imagem "cache-first" para sempre: o aparelho seguia
 * com o C dourado guardado. Só o que o build carimba com hash (`/assets/`)
 * pode vir do cache sem perguntar; o resto busca a versão nova primeiro.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const sw = readFileSync(join(resolve(__dirname, '../../..'), 'public/sw.js'), 'utf8');

describe('service worker não segura marca velha', () => {
  it('o cache mudou de nome: o activate apaga o cache antigo (com o C dourado)', () => {
    expect(sw).not.toMatch(/CACHE_NAME = 'cardapidex-dash-v[123]'/);
    expect(sw).toMatch(/keys\.filter\(\(k\) => k !== CACHE_NAME\)/);
  });

  it('cache-first só para /assets/ (nome com hash); imagem, ícone e manifest buscam a rede antes', () => {
    expect(sw).toMatch(/url\.pathname\.startsWith\('\/assets\/'\)/);
    expect(sw).toMatch(/fetch\(request\)[\s\S]*?\.catch\(\(\) => caches\.match\(request\)\)/);
  });
});
