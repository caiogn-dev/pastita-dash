/**
 * Clientes tinha 32 cores cruas — quase todas num mapa local de status de
 * pedido com seis paletas (amarelo, azul, laranja, índigo, esmeralda,
 * vermelho) —, um <textarea> e um checkbox crus, e títulos em caixa alta na
 * ficha. Regra de `docs/DESIGN_SYSTEM.md`: só tokens do tema, estado vem de
 * `estados.ts`, controles do kit.
 *
 * Fora da regra de preto e branco: o avatar tem fundo dinâmico (paleta de
 * ouro da marca, `utils/avatar`) e o texto branco sobre ele é proposital.
 */
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

import { describe, expect, it } from '@jest/globals';

// A tela virou quatro arquivos em 14/12 (página, ficha, formulário e peças);
// a regra vale para a pasta inteira, não só para o arquivo que sobrou.
const PASTA = join(__dirname, '..');
const ARQUIVOS = readdirSync(PASTA).filter((nome) => nome.endsWith('.tsx'));
const fontes = ARQUIVOS.map((nome) => ({
  arquivo: `pages/customers/${nome}`,
  texto: readFileSync(join(PASTA, nome), 'utf8'),
}));
const fonte = fontes.map((f) => f.texto).join('\n');

const PALETA =
  'red|green|blue|yellow|amber|orange|gray|slate|zinc|neutral|stone|emerald|rose|indigo|purple|violet|teal|cyan|sky|lime|pink|fuchsia';

const infratores = (regra: RegExp) =>
  fontes.flatMap(({ arquivo, texto }) =>
    texto
      .split('\n')
      .map((linha, i) => ({ linha, i }))
      .filter(({ linha }) => regra.test(linha))
      .map(({ i, linha }) => `${arquivo}:${i + 1}  ${linha.trim()}`),
  );

it('a varredura enxerga a página, a ficha e o formulário', () => {
  expect(ARQUIVOS).toEqual(expect.arrayContaining(['CustomersPage.tsx', 'FichaDoCliente.tsx', 'FormularioDoCliente.tsx']));
});

describe('Clientes — identidade única', () => {
  it('zero cor crua do Tailwind', () => {
    expect(
      infratores(
        new RegExp(
          `\\b(bg|text|border|ring|from|to|via|fill|stroke|divide|placeholder|accent|outline)-(${PALETA})-\\d{2,3}\\b`,
        ),
      ),
    ).toEqual([]);
  });

  it('nenhum hex escrito numa classe', () => {
    expect(infratores(/\[[^\]]*#[0-9a-fA-F]{3,8}[^\]]*\]/)).toEqual([]);
  });

  it('nenhuma variante dark: à mão — o token já vira sozinho', () => {
    expect(infratores(/\bdark:/)).toEqual([]);
  });

  it('nada em caixa alta (uppercase, .overline)', () => {
    expect(infratores(/\buppercase\b|["'\s]overline\b/)).toEqual([]);
  });

  it('nenhum controle cru (select, input, textarea)', () => {
    expect(infratores(/<(select|input|textarea)\b/)).toEqual([]);
  });

  it('estado de pedido e de cliente vêm de estados.ts; o do ritmo, de ritmoDaBase', () => {
    expect(fonte).not.toMatch(/const STATUS_COLOR|const STATUS_LABEL|const SEGMENTO_NA_FICHA/);
    expect(fonte).toMatch(/estadoDePedido/);
    expect(fonte).toMatch(/estadoDeCliente/);
    // Até 14/12 a ficha mostrava o segmento RFM (estadoDeSegmento); agora o
    // selo é o grupo de ritmo, com a cor da MESMA régua das abas.
    expect(fonte).toMatch(/TOM_DO_GRUPO/);
    expect(fonte).not.toMatch(/const TOM_DO_GRUPO/);
    expect(fonte).toMatch(/<SeloDeEstado\b/);
  });
});
