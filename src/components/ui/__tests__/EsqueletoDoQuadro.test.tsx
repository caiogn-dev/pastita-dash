import { render, screen } from '@testing-library/react';

import { EsqueletoDoQuadro } from '../EsqueletoDoQuadro';
import { COR_CRUA } from '../../../styles/__tests__/coresCruas.test';
import { readFileSync } from 'fs';
import { join } from 'path';

describe('EsqueletoDoQuadro', () => {
  it('anuncia o carregando e tem a forma do quadro (colunas com cartões)', () => {
    render(<EsqueletoDoQuadro rotulo="Carregando pedidos" colunas={3} cartoes={[2, 1]} />);

    const status = screen.getByRole('status', { name: 'Carregando pedidos' });
    expect(status).toHaveAttribute('aria-busy', 'true');
    const colunas = screen.getAllByTestId('esqueleto-coluna');
    expect(colunas).toHaveLength(3);
    expect(colunas[0].querySelectorAll('.cartao-do-quadro')).toHaveLength(2);
    expect(colunas[2].querySelectorAll('.cartao-do-quadro')).toHaveLength(1);
  });

  it('usa as superfícies do quadro e nenhuma cor crua', () => {
    const fonte = readFileSync(join(__dirname, '..', 'EsqueletoDoQuadro.tsx'), 'utf8');
    expect(fonte.match(COR_CRUA) ?? []).toEqual([]);
    expect(fonte).toContain('coluna-do-quadro');
    expect(fonte).toContain('cartao-do-quadro');
  });
});
