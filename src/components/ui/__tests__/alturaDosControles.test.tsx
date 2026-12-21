/**
 * Botão e campo do mesmo tamanho têm a MESMA altura.
 *
 * Medição de 21/09: cinco alturas convivendo no painel (h-8 57×, h-10 38×,
 * h-12 37×, h-9, h-11), e as primitivas nem usavam altura — cada uma chegava
 * na sua por soma de padding. O botão "md" dava 36px e o campo "md" dava 42px:
 * lado a lado numa barra de filtros, seis pixels de desalinho. É o detalhe que
 * faz a tela parecer montada por duas pessoas.
 */
import { render, screen } from '@testing-library/react';

import { Button } from '../Button';
import { Input } from '../input';
import { Select } from '../Select';
import { Textarea } from '../Textarea';

const ALTURAS = { sm: 'h-8', md: 'h-10', lg: 'h-12' } as const;

describe('altura dos controles', () => {
  (['sm', 'md', 'lg'] as const).forEach((tamanho) => {
    it(`botão e campo "${tamanho}" usam ${ALTURAS[tamanho]}`, () => {
      render(
        <>
          <Button size={tamanho}>ok</Button>
          <Input size={tamanho} aria-label="campo" />
        </>,
      );

      expect(screen.getByRole('button').className).toContain(ALTURAS[tamanho]);
      expect(screen.getByLabelText('campo').className).toContain(ALTURAS[tamanho]);
    });
  });

  it('o rótulo do botão é semibold — 400 num botão não lê como ação', () => {
    render(<Button>ok</Button>);

    expect(screen.getByRole('button').className).toContain('font-semibold');
  });

  // 21/12: botão e campo com canto 10px, lista com 12px, filtro com 12px — o
  // DESIGN manda 8 para todo controle ("controle 8 · rounded-md"). Lado a lado
  // numa barra, três cantos diferentes leem como três fornecedores.
  it('botão, campo, lista e texto longo têm o canto do controle (8px)', () => {
    render(
      <>
        <Button>ok</Button>
        <Input aria-label="campo" />
        <Select rotuloOculto="lista" valor="" onMudar={() => {}} opcoes={[{ valor: 'a', rotulo: 'A' }]} />
        <Textarea aria-label="texto" />
      </>,
    );
    expect(screen.getByRole('button').className).toMatch(/\brounded-md\b/);
    expect(screen.getByLabelText('campo').className).toMatch(/\brounded-[lr]-md\b/);
    expect(screen.getByLabelText('lista').className).toMatch(/\brounded-md\b/);
    expect(screen.getByLabelText('texto').className).toMatch(/\brounded-md\b/);
  });

  it('lista tem a altura do campo do mesmo tamanho', () => {
    render(
      <>
        <Select rotuloOculto="normal" valor="" onMudar={() => {}} opcoes={[]} />
        <Select rotuloOculto="baixa" tamanho="sm" valor="" onMudar={() => {}} opcoes={[]} />
      </>,
    );
    expect(screen.getByLabelText('normal').className).toContain('h-10');
    expect(screen.getByLabelText('baixa').className).toContain('h-8');
  });
});
