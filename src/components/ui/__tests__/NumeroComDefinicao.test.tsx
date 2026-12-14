import { render, screen } from '@testing-library/react';
import React from 'react';

import { NumeroComDefinicao } from '../NumeroComDefinicao';

describe('NumeroComDefinicao', () => {
  it('imprime rótulo, número e a definição embaixo', () => {
    render(<dl><NumeroComDefinicao rotulo="Recebido" valor="R$ 84,00" definicao="pagos hoje" /></dl>);
    expect(screen.getByText('Recebido').tagName).toBe('DT');
    expect(screen.getByText('R$ 84,00').tagName).toBe('DD');
    expect(screen.getByText('pagos hoje')).toBeInTheDocument();
  });

  it('linhas extras entram depois da definição', () => {
    render(
      <dl>
        <NumeroComDefinicao rotulo="Recebido" valor="R$ 84,00" definicao="pagos hoje">
          <dd>+12% que ontem</dd>
        </NumeroComDefinicao>
      </dl>,
    );
    const linhas = screen.getAllByRole('definition').map((d) => d.textContent);
    expect(linhas).toEqual(['R$ 84,00', 'pagos hoje', '+12% que ontem']);
  });
});
