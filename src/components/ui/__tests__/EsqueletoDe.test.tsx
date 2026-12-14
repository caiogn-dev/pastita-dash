/**
 * O carregando de cada molde: anuncia "carregando", tem a forma da tela que
 * vem e não usa cor crua (a barra é do tema, nos dois temas).
 */
import React from 'react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { render, screen } from '@testing-library/react';

import { EsqueletoDe, type MoldeDeEsqueleto } from '../EsqueletoDe';
import { COR_CRUA } from '../../../styles/__tests__/coresCruas.test';

const MOLDES: MoldeDeEsqueleto[] = ['tabela', 'quadro', 'editor', 'central', 'configuracoes', 'mestre-detalhe', 'gaveta'];

describe('EsqueletoDe', () => {
  it.each(MOLDES)('%s anuncia o carregando com o nome dado', (molde) => {
    render(<EsqueletoDe molde={molde} rotulo={`Carregando ${molde}`} />);
    const status = screen.getByRole('status', { name: `Carregando ${molde}` });
    expect(status).toHaveAttribute('aria-busy', 'true');
    // Nada dentro é lido: as barras são só forma.
    expect(status.textContent).toBe('');
  });

  it('tabela: linhas de 44px na quantidade pedida', () => {
    render(<EsqueletoDe molde="tabela" linhas={3} colunas={4} />);
    const linhas = screen.getAllByTestId('esqueleto-linha');
    expect(linhas).toHaveLength(3);
    expect(linhas[0]).toHaveClass('h-11');
    expect(linhas[0].children).toHaveLength(4);
  });

  it('quadro é o EsqueletoDoQuadro (colunas com cartões)', () => {
    render(<EsqueletoDe molde="quadro" colunas={3} />);
    expect(screen.getAllByTestId('esqueleto-coluna')).toHaveLength(3);
  });

  it('mestre-detalhe sem coluna de contexto desenha duas colunas', () => {
    render(<EsqueletoDe molde="mestre-detalhe" comContexto={false} />);
    const grade = screen.getByRole('status').firstElementChild as HTMLElement;
    expect(grade.className).toContain('lg:grid-cols-[20rem_minmax(0,1fr)]');
    expect(grade.children).toHaveLength(2);
  });

  it('nenhuma cor crua: a barra usa o token do tema', () => {
    const fonte = readFileSync(join(__dirname, '..', 'EsqueletoDe.tsx'), 'utf8');
    expect(fonte.match(COR_CRUA) ?? []).toEqual([]);
    const { container } = render(<EsqueletoDe molde="central" />);
    const barra = container.querySelector('[aria-hidden]') as HTMLElement;
    expect(barra.className).toContain('bg-border-token');
    expect(barra.className).toContain('motion-reduce:animate-none');
  });
});
