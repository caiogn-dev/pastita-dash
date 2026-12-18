/**
 * Estado é ponto + palavra, não pílula colorida (DESIGN.md, "Comanda", 15/12).
 *
 * Fundo suave colorido (`bg-success-soft`, `bg-warning-soft`, `bg-danger-soft`,
 * `bg-info-soft`) em cada selo fazia a tela inteira gritar ao mesmo tempo: o
 * pedido pago e o pedido atrasado tinham o mesmo peso. O `Badge` e o
 * `SeloDeEstado` já desenham ponto + palavra; o fundo suave fica para o
 * `Aviso` (faixa de alerta) e para quem ainda não foi refeito.
 *
 * Catraca: o total só desce. Refez uma tela e tirou pílulas? Baixe o TETO.
 */
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

import { describe, expect, it } from '@jest/globals';

const SRC = join(__dirname, '..', '..');
const TETO = 85; // medido em 17/12/2026 (era 88: remoção de código morto)
const PILULA = /bg-(success|warning|danger|info)-soft/g;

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

describe('pílula colorida', () => {
  it('o total de fundos coloridos de estado só desce', () => {
    const porArquivo: string[] = [];
    let total = 0;
    for (const arq of arquivos(SRC)) {
      const n = (readFileSync(arq, 'utf8').match(PILULA) || []).length;
      if (n) {
        total += n;
        porArquivo.push(`${arq.split('/src/')[1]}: ${n}`);
      }
    }
    // Falhou para cima: use <SeloDeEstado> ou <Badge> (ponto + palavra).
    // Falhou para baixo: ótimo, baixe o TETO para o número novo.
    expect({ total, porArquivo: total > TETO ? porArquivo : [] }).toEqual({ total: TETO, porArquivo: [] });
  });
});
