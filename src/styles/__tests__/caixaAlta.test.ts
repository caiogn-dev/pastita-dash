/**
 * Rótulo é frase, não carimbo (DESIGN.md, "Comanda"; `.overline` e `Secao`
 * desde 14/12). Mesmo assim sobravam ~50 rótulos escritos à mão com
 * `uppercase tracking-widest` — nos Relatórios, "TEMPO POR ETAPA" e
 * "CANCELAMENTOS" gritavam no meio da tela (dono, 18/12).
 *
 * Ficam, de propósito:
 *   - a marca (CARDAPIDEX na coluna e no login)
 *   - o campo do cupom (o código é em maiúsculas)
 *   - os alergênicos na receita (a ANVISA pede caixa alta no rótulo)
 *   - a opção "maiúsculas" do desenhista de etiqueta
 *   - a origem do ingrediente (TACO/TBCA, sigla)
 *   - a comanda impressa (OrderPrint), que imita a térmica
 *
 * Catraca: o total só desce. Tirou caixa-alta? Baixe o TETO.
 * `first-letter:uppercase` não conta (só a primeira letra da frase).
 */
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

import { describe, expect, it } from '@jest/globals';

const SRC = join(__dirname, '..', '..');
const TETO = 10; // medido em 18/12/2026 (era 62)
const CAIXA_ALTA = /(?<![\w:-])uppercase(?![\w-])/g;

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

describe('caixa alta', () => {
  it('o total de rótulos em caixa alta só desce', () => {
    const porArquivo: string[] = [];
    let total = 0;
    for (const arq of arquivos(SRC)) {
      const n = (readFileSync(arq, 'utf8').match(CAIXA_ALTA) || []).length;
      if (n) {
        total += n;
        porArquivo.push(`${arq.split('/src/')[1]}: ${n}`);
      }
    }
    // Falhou para cima: escreva o rótulo em frase (text-caption, fg-muted).
    // Falhou para baixo: ótimo, baixe o TETO para o número novo.
    expect({ total, porArquivo: total > TETO ? porArquivo : [] }).toEqual({ total: TETO, porArquivo: [] });
  });
});
