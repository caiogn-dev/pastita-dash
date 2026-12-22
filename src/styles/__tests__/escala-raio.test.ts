/**
 * Raio de borda vem da escala, não do call site.
 *
 * Em 08/ago o painel usava DEZ raios diferentes em 2.128 lugares: `rounded`
 * (4px) 1.244x, `rounded-lg` 359x, `rounded-full` 225x, `rounded-md` 103x,
 * `rounded-xl` 158x, `rounded-2xl` 33x, `rounded-3xl`, `rounded-[…]`. Um card
 * de 4px encostado num de 16px é o que faz a tela parecer montada por duas
 * pessoas — e o 4px sozinho é o que a deixava quadradona.
 *
 * A escala mora em tokens.css e os nomes do Tailwind apontam para ela, então
 * os usos existentes herdaram o sistema sem edição em massa. Este teste impede
 * a volta: raio em pixel cru no componente espalha a decisão de novo.
 */
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

import { describe, expect, it } from '@jest/globals';

const RAIZ = join(__dirname, '..', '..');

function arquivosDeCodigo(dir: string, acc: string[] = []): string[] {
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) {
      if (nome === '__tests__' || nome === 'node_modules') continue;
      arquivosDeCodigo(caminho, acc);
    } else if (/\.(tsx|ts)$/.test(nome)) {
      acc.push(caminho);
    }
  }
  return acc;
}

describe('escala de raio', () => {
  it('nenhum componente define raio em pixel cru', () => {
    const infratores: string[] = [];
    for (const arq of arquivosDeCodigo(RAIZ)) {
      readFileSync(arq, 'utf8').split('\n').forEach((linha, i) => {
        // `rounded-[12px]` e `borderRadius: '12px'` voltam a espalhar a
        // decisão: o próximo ajuste de personalidade vira outra caçada.
        if (/rounded-\[\d+px\]|borderRadius:\s*['"`]\d+px/.test(linha)) {
          infratores.push(`${arq.replace(RAIZ, 'src')}:${i + 1}`);
        }
      });
    }
    expect(infratores).toEqual([]);
  });

  // Escala de 22/12 (dono: "12 nos comuns e 16 nos destaques"), a mesma do
  // DESIGN.md: chip 6 · controle 8 · papel 12 · destaque/gaveta/modal 16 ·
  // pílula. O `rounded` sem sufixo era 10 (238 usos), um degrau que não é
  // papel de nada; agora é o controle. O 20 (`rounded-2xl/3xl`) vira gaveta.
  const tokens = () => readFileSync(join(RAIZ, 'styles', 'tokens.css'), 'utf8');
  const px = (nome: string) =>
    Number(new RegExp(`--${nome}:\\s*(\\d+)px`).exec(tokens())?.[1]);

  it('a escala existe e cobre os papéis', () => {
    for (const papel of ['xs', 'sm', 'lg', 'xl', 'pill']) {
      expect(tokens()).toContain(`--radius-${papel}:`);
    }
    expect([px('radius-xs'), px('radius-sm'), px('radius-lg'), px('radius-xl')]).toEqual([6, 8, 12, 16]);
  });

  it('o rounded sem sufixo é o controle (8), não um degrau a mais', () => {
    // 4px lê como canto reto; 10 não era papel de nada (nem controle, nem papel).
    expect(px('radius')).toBe(px('radius-sm'));
  });

  // O tailwind.config.js é ESM: o Jest lê como texto.
  const tailwind = () => readFileSync(join(RAIZ, '..', 'tailwind.config.js'), 'utf8');

  it('não sobra degrau de 20: rounded-2xl e 3xl são o destaque (16)', () => {
    expect(tailwind()).toMatch(/'2xl':\s*'var\(--radius-xl\)'/);
    expect(tailwind()).toMatch(/'3xl':\s*'var\(--radius-xl\)'/);
    expect(tokens()).not.toMatch(/--radius-2xl:/);
  });

  it('título grande segue a escala de fonte (28, não 30)', () => {
    expect(tailwind()).toMatch(/'3xl':\s*\['1\.75rem'/);
  });
});
