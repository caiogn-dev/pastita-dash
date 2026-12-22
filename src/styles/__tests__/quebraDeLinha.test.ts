/**
 * Pente-fino 22/12 (dono: "texto lixo com quebra de linha, fica horrível"):
 * título com uma palavra só na última linha, parágrafo que termina em órfã.
 * O CSS base equilibra título e evita a órfã no parágrafo. Longhand
 * `text-wrap-style`: o atalho `text-wrap` também liga a quebra e desfaria um
 * `whitespace-nowrap` herdado.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(join(__dirname, '..', '..', 'index.css'), 'utf8');
const regra = (inicio: string) => {
  const i = css.indexOf(inicio);
  return i < 0 ? '' : css.slice(i, css.indexOf('}', i));
};

describe('quebra de linha sem palavra órfã', () => {
  it('títulos, legendas de grupo e botões equilibram as linhas', () => {
    expect(regra('h1, h2, h3, h4, h5, h6, legend, button')).toMatch(/text-wrap-style:\s*balance/);
  });

  it('parágrafo, item de lista e definição evitam a última palavra sozinha', () => {
    expect(regra('p, li, dd, figcaption, blockquote')).toMatch(/text-wrap-style:\s*pretty/);
  });
});
