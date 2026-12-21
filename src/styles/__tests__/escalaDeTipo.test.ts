/**
 * A escala de letra do DESIGN.md: 12 rótulo · 13 meta · 14 corpo · 16 destaque ·
 * 20 título da página. "Nada abaixo de 12px em texto corrido (11px só em
 * contador dentro de etiqueta)".
 *
 * Medição de 21/12 (16 telas na prévia): 11px aparecia em 40 arquivos — hora da
 * mensagem, legenda de gráfico, nome na conta, selo de estado — e título de
 * seção em 18px (`text-lg`) convivia com o de 16px do kit (`Secao`, gaveta,
 * coluna de contexto). Na mesma tela, três tamanhos para "título de bloco".
 *
 * Ficam em 11px, de propósito: contador (bolinha de não lidas, número no
 * menu), inicial dentro do avatar, número dentro do marcador da rota e tecla
 * (`kbd`). Ficam em 18px: as telas do celular (`src/mobile`), que seguem a
 * escala do app.
 *
 * Catraca: o total só desce. Tirou um? Baixe o TETO.
 */
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

import { describe, expect, it } from '@jest/globals';

const SRC = join(__dirname, '..', '..');
const TETO_ONZE = 29; // medido em 21/12/2026 (era 67)
const TETO_TITULO_DEZOITO = 4; // medido em 21/12/2026 (era 55)

function arquivos(dir: string, acc: string[] = []): string[] {
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) {
      if (nome === '__tests__' || nome === 'node_modules') continue;
      arquivos(caminho, acc);
    } else if (/\.tsx$/.test(nome)) acc.push(caminho);
  }
  return acc;
}

const TODOS = arquivos(SRC);

describe('escala de letra', () => {
  it('11px (text-badge) só desce', () => {
    const total = TODOS.reduce(
      (n, a) => n + (readFileSync(a, 'utf8').match(/(?<![\w-])text-badge(?![\w-])/g) ?? []).length,
      0,
    );
    expect(total).toBeLessThanOrEqual(TETO_ONZE);
  });

  it('título de bloco em 18px só desce (o do kit é 16)', () => {
    const linhas: string[] = [];
    for (const a of TODOS) {
      readFileSync(a, 'utf8').split('\n').forEach((l, i) => {
        if (/<h[2-4][^>]*\btext-lg\b/.test(l) && !l.includes('font-display')) {
          linhas.push(`${a.replace(SRC, 'src')}:${i + 1}`);
        }
      });
    }
    expect(linhas.length).toBeLessThanOrEqual(TETO_TITULO_DEZOITO);
  });
});
