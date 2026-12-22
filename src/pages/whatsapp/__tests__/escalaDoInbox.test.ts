/**
 * A caixa de entrada do WhatsApp (e do Messenger, que usa o mesmo CSS) é CSS
 * puro, fora do Tailwind. Em 22/12 tinha 141 medidas fora da escala do painel
 * (doc 03-pixels §4): 0,625rem, 0,78rem, 0,72rem... — cada canto com o seu
 * número. Esta guarda lê o arquivo e falha em qualquer medida nova fora dela.
 *
 * Escala: espaço 0·2·4·8·12·16·20·24·32·40·48·64 (1px de fio passa);
 * fonte 12·13·14·16·18·20·24·28·40 (11 só para número de selo);
 * raio 6·8·12·16·24, círculo (50%) ou pílula (999px);
 * altura de linha 1·1,25·1,4·1,5.
 * `var()` e `calc()` ficam de fora: o valor mora no token.
 */
import { readFileSync } from 'fs';
import { join } from 'path';

import { describe, expect, it } from '@jest/globals';

const ARQUIVO = join(__dirname, '..', 'WhatsAppInbox.css');

const ESPACO = new Set([0, 1, 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64]);
const FONTE = new Set([11, 12, 13, 14, 16, 18, 20, 24, 28, 40]);
const RAIO = new Set([0, 6, 8, 12, 16, 24]);
const ALTURA_DE_LINHA = new Set([1, 1.25, 1.4, 1.5]);

const PROPRIEDADES_DE_ESPACO =
  /^(padding|margin)(-(top|right|bottom|left|inline|block))?$|^(gap|row-gap|column-gap)$/;

/** Medida em px; `null` quando não é medida (auto, %, var, palavra). */
function emPx(token: string): number | null {
  const m = /^(-?[\d.]+)(px|rem)$/.exec(token);
  if (!m) return token === '0' ? 0 : null;
  const n = Number(m[1]);
  return Math.round((m[2] === 'rem' ? n * 16 : n) * 100) / 100;
}

export function foraDaEscala(css: string): string[] {
  const achados: string[] = [];
  css.split('\n').forEach((linha, i) => {
    // Toda declaração da linha, inclusive a regra de uma linha só da media query.
    for (const d of linha.matchAll(/([a-z-]+)\s*:\s*([^;{}]+);/g)) {
      confere(d[1], d[2], i);
    }
  });
  return achados;

  function confere(prop: string, cru: string, i: number) {
    const valor = cru.replace(/var\([^)]*\)/g, '').replace(/calc\([^)]*\)/g, '');
    const tokens = valor.trim().split(/\s+/).filter(Boolean);
    const anota = (t: string) => achados.push(`${i + 1}: ${prop}: ${t}`);

    if (prop === 'line-height') {
      for (const t of tokens) {
        if (/px|rem|em/.test(t)) anota(t);
        else if (/^[\d.]+$/.test(t) && !ALTURA_DE_LINHA.has(Number(t))) anota(t);
      }
      return;
    }
    const escala = PROPRIEDADES_DE_ESPACO.test(prop)
      ? ESPACO
      : prop === 'font-size'
        ? FONTE
        : /radius$/.test(prop)
          ? RAIO
          : null;
    if (!escala) return;
    for (const t of tokens) {
      if (/^[\d.]+em$/.test(t)) { anota(t); continue; }
      const px = emPx(t.replace(/^-/, ''));
      if (px === null) continue;
      if (escala === RAIO && px >= 999) continue;
      if (!escala.has(px)) anota(t);
    }
  }
}

describe('caixa de entrada do WhatsApp na escala do painel', () => {
  it('nenhuma medida fora da escala em WhatsAppInbox.css', () => {
    expect(foraDaEscala(readFileSync(ARQUIVO, 'utf8'))).toEqual([]);
  });

  it('o detector acha rem fracionado, raio solto e altura de linha torta', () => {
    const amostra = [
      'a { padding: 0.625rem 1rem; }',
      '  gap: 0.375rem;',
      '  font-size: 0.78rem;',
      '  border-radius: 20px;',
      '  border-radius: 999px;',
      '  line-height: 1.55;',
      '  margin: 0 auto;',
      '  padding: var(--x) 0.5rem;',
    ].join('\n');
    expect(foraDaEscala(amostra)).toEqual([
      '1: padding: 0.625rem',
      '2: gap: 0.375rem',
      '3: font-size: 0.78rem',
      '4: border-radius: 20px',
      '6: line-height: 1.55',
    ]);
  });
});
