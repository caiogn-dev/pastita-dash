/**
 * Celular de verdade, não desktop espremido (dono, 18/12).
 *
 * O shell do celular embrulha toda página sem versão própria em
 * `.mobile-desktop-page`, e ali TODA grade cai para uma coluna com
 * `!important` — é o que impede a página desktop de vazar de lado. Mas
 * também esmagava a tela que TEM desenho de celular: a grade de números do
 * Histórico, de 2 colunas, virava 8 cartões de tela inteira.
 *
 * A grade que declara `data-celular` sabe o que faz no 390px e fica de fora.
 */
import { readFileSync } from 'fs';
import { join } from 'path';

import { describe, expect, it } from '@jest/globals';

const css = readFileSync(join(__dirname, '..', '..', 'index.css'), 'utf8');

describe('shell do celular', () => {
  it('a grade com desenho de celular (data-celular) não cai para uma coluna', () => {
    expect(css).toMatch(/\.mobile-desktop-page \.grid:not\(\[data-celular\]\)\s*\{\s*grid-template-columns: 1fr !important;/);
    expect(css).not.toMatch(/\.mobile-desktop-page \.grid\s*\{/);
  });
});
