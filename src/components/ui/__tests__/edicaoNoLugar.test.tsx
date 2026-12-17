import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CaixaDeMarcar, CampoNoLugar } from '..';

describe('CampoNoLugar', () => {
  it('é um campo de texto sem moldura que herda a fonte do texto', () => {
    render(<CampoNoLugar aria-label="Meta" defaultValue="25.000" className="w-20" />);
    const campo = screen.getByRole('textbox', { name: 'Meta' });
    expect(campo).toHaveValue('25.000');
    expect(campo.className).toContain('[font:inherit]');
    expect(campo.className).toContain('bg-transparent');
    expect(campo.className).toContain('w-20');
  });

  it('repassa a ref, para a tela focar e selecionar ao abrir', () => {
    const ref = createRef<HTMLInputElement>();
    render(<CampoNoLugar ref={ref} aria-label="Objetivo" />);
    expect(ref.current).toBe(screen.getByRole('textbox', { name: 'Objetivo' }));
  });
});

describe('CaixaDeMarcar', () => {
  it('o conteúdo é o nome da caixa e tocar alterna', async () => {
    const onAlternar = jest.fn();
    render(<CaixaDeMarcar marcada onAlternar={onAlternar}><span>Agrião</span></CaixaDeMarcar>);
    const caixa = screen.getByRole('checkbox', { name: 'Agrião' });
    expect(caixa).toBeChecked();
    await userEvent.click(screen.getByText('Agrião'));
    expect(onAlternar).toHaveBeenCalledTimes(1);
  });

  it('desabilitada não alterna', async () => {
    const onAlternar = jest.fn();
    render(<CaixaDeMarcar marcada={false} desabilitada onAlternar={onAlternar}>Santa Parmê</CaixaDeMarcar>);
    const caixa = screen.getByRole('checkbox', { name: 'Santa Parmê' });
    expect(caixa).toBeDisabled();
    await userEvent.click(caixa);
    expect(onAlternar).not.toHaveBeenCalled();
  });
});
