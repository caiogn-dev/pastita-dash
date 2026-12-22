/**
 * As primitivas andam na grade de 4/8 (DESIGN.md, `spacing`: 4 · 8 · 16 · 24 · 32 · 48).
 *
 * Meio passo do Tailwind (`-1.5` = 6px, `-2.5` = 10px, `-3.5` = 14px) é o espaço
 * que ninguém escolheu: sai de olho, um componente com 6 ao lado de outro com 8.
 * Botão, etiqueta, campo, cartão, seção e chassi são copiados por todas as telas,
 * então o meio passo aqui vira meio passo no painel inteiro.
 *
 * Só espaçamento (padding, margem, gap, space-*). O `py-0.5` (2px) da etiqueta fica:
 * é o que a deixa caber na linha de 44px. Altura e largura (`h-3.5`,
 * `w-1.5`) desenham ícone e ponto, não distância, e ficam de fora.
 */
import { readFileSync } from 'fs';
import { join } from 'path';

import { describe, expect, it } from '@jest/globals';

const RAIZ = join(__dirname, '..', '..');

const PRIMITIVAS = [
  'components/ui/Button.tsx',
  'components/ui/Badge.tsx',
  'components/ui/input.tsx',
  'components/ui/Card.tsx',
  'components/ui/Campo.tsx',
  'components/ui/PageShell.tsx',
  'components/ui/Secao.tsx',
  'components/ui/SeloDeEstado.tsx',
  'components/common/Skeleton.tsx',
  // Casca (P3, 22/12): aparece em toda tela.
  'components/layout/Navbar.tsx',
  'components/layout/Sidebar.tsx',
  'components/grupo/SeletorDeLojas.tsx',
  'components/layout/BolinhaDoWhatsApp.tsx',
  // Entregas (P4, 22/12): tela do dia inteiro na expedição.
  'pages/entregas/RotasParaEnviar.tsx',
  'pages/entregas/FilaDePedidos.tsx',
  'pages/entregas/NaRua.tsx',
  // Produto, combo e horários (P5, 22/12).
  'pages/products/ProductFormModal.tsx',
  'components/Combos/editor/GrupoDeEscolha.tsx',
  'pages/stores/HorariosDaSemana.tsx',
  // Etiquetas (P6, 22/12): tela da impressão; a etiqueta impressa não muda.
  'pages/pdv/EtiquetasPage.tsx',
  'pages/pdv/DesignerDeEtiqueta.tsx',
  // Nutrição e zonas de entrega (P7, 22/12).
  'pages/nutrition/RecipeBuilder.tsx',
  'pages/nutrition/PainelDoIngrediente.tsx',
  'pages/delivery/DeliveryZonesPage.tsx',
];

/**
 * O `Button` já põe 8px entre ícone e texto (`gap-2`). Ícone com margem de lado
 * dentro dele soma: o `mr-1.5` da impressora dava 14px (P6, 22/12).
 */
const ICONE_COM_MARGEM = /<\w+Icon\b[^>]*className="[^"]*\bm[lr]-[\d.]+/g;

/** Ícone com margem de lado que está DENTRO de um `<Button>` aberto. */
function iconesComMargemNoBotao(texto: string): string[] {
  return [...texto.matchAll(ICONE_COM_MARGEM)]
    .filter((m) => {
      const antes = texto.slice(0, m.index);
      return antes.lastIndexOf('<Button') > antes.lastIndexOf('</Button>');
    })
    .map((m) => m[0]);
}

const MEIO_PASSO =
  /(?:^|[\s"'`:])-?(?:p|px|py|pt|pr|pb|pl|m|mx|my|mt|mr|mb|ml|gap|gap-x|gap-y|space-x|space-y)-(?:1\.5|2\.5|3\.5)(?![\d.])/g;

function meiosPassos(relativo: string): string[] {
  const texto = readFileSync(join(RAIZ, relativo), 'utf8');
  return (texto.match(MEIO_PASSO) ?? []).map((m) => m.trim());
}

describe('grade das primitivas', () => {
  it.each(PRIMITIVAS)('%s não usa meio passo de espaçamento', (arquivo) => {
    expect(meiosPassos(arquivo)).toEqual([]);
  });

  it.each(PRIMITIVAS)('%s: ícone não soma margem ao gap do botão', (arquivo) => {
    expect(iconesComMargemNoBotao(readFileSync(join(RAIZ, arquivo), 'utf8'))).toEqual([]);
  });

  it('o detector de margem só pega ícone dentro de Button', () => {
    const dentro = '<Button size="lg"><PrinterIcon className="w-5 h-5 mr-1.5" />Imprimir</Button>';
    const fora = '<header><ChatIcon className="ml-1 h-5 w-5" /></header>';
    expect(iconesComMargemNoBotao(dentro)).toHaveLength(1);
    expect(iconesComMargemNoBotao(fora)).toEqual([]);
  });

  it('o detector acha o meio passo, inclusive atrás de variante', () => {
    const amostra = "a 'px-1.5 py-0.5' before:mr-1.5 gap-2 h-3.5 space-y-1.5";
    const achados = (amostra.match(MEIO_PASSO) ?? []).map((m) => m.trim());
    expect(achados).toEqual(["'px-1.5", ':mr-1.5', 'space-y-1.5']);
  });
});
