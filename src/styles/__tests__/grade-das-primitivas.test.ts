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
];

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

  it('o detector acha o meio passo, inclusive atrás de variante', () => {
    const amostra = "a 'px-1.5 py-0.5' before:mr-1.5 gap-2 h-3.5 space-y-1.5";
    const achados = (amostra.match(MEIO_PASSO) ?? []).map((m) => m.trim());
    expect(achados).toEqual(["'px-1.5", ':mr-1.5', 'space-y-1.5']);
  });
});
