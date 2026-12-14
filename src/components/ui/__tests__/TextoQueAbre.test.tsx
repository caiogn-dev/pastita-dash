/**
 * TextoQueAbre: o fato de um parágrafo aparece em duas linhas e abre inteiro
 * ali mesmo; texto curto não ganha botão à toa.
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { TextoQueAbre } from '../TextoQueAbre';

const LONGO =
  'Quando o cliente perguntar sobre a validade, diga que a salada dura até 2 dias na geladeira, fechada, '
  + 'e que o molho vai separado para não murchar as folhas. Se ele quiser para o dia seguinte, ofereça a '
  + 'entrega programada.';

describe('TextoQueAbre', () => {
  it('texto longo começa cortado e abre inteiro com "Mostrar tudo"', () => {
    render(<TextoQueAbre texto={LONGO} />);
    const texto = screen.getByText(LONGO);
    expect(texto).toHaveClass('line-clamp-2');

    const botao = screen.getByRole('button', { name: 'Mostrar tudo' });
    expect(botao).toHaveAttribute('aria-expanded', 'false');
    expect(botao).toHaveAttribute('aria-controls', texto.id);

    fireEvent.click(botao);
    expect(texto).not.toHaveClass('line-clamp-2');
    expect(screen.getByRole('button', { name: 'Mostrar menos' })).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Mostrar menos' }));
    expect(texto).toHaveClass('line-clamp-2');
  });

  it('texto curto não ganha "Mostrar tudo"', () => {
    render(<TextoQueAbre texto="Dura 2 dias." />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('abrir o texto não aciona a linha clicável em volta', () => {
    const abrirLinha = jest.fn();
    render(
      <div onClick={abrirLinha}>
        <TextoQueAbre texto={LONGO} />
      </div>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar tudo' }));
    expect(abrirLinha).not.toHaveBeenCalled();
  });

  it('com layout, decide pela medida e não pelo tamanho do texto', () => {
    const alturas = jest.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(40);
    const conteudo = jest.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(40);
    try {
      render(<TextoQueAbre texto={LONGO} />);
      // Cabe nas duas linhas (tela larga): nada para abrir.
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    } finally {
      alturas.mockRestore();
      conteudo.mockRestore();
    }
  });

  it('sem layout, mais linhas do que cabe conta como cortado, mesmo curto', () => {
    render(<TextoQueAbre texto={'Segunda\nTerça\nQuarta'} />);
    expect(screen.getByRole('button', { name: 'Mostrar tudo' })).toBeInTheDocument();
  });

  it('uma linha só corta com menos texto que duas', () => {
    const texto = 'x'.repeat(90);
    const { unmount } = render(<TextoQueAbre texto={texto} linhas={2} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    unmount();
    render(<TextoQueAbre texto={texto} linhas={1} />);
    expect(screen.getByText(texto)).toHaveClass('line-clamp-1');
    expect(screen.getByRole('button', { name: 'Mostrar tudo' })).toBeInTheDocument();
  });
});
