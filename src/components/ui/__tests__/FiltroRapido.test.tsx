import { fireEvent, render, screen } from '@testing-library/react';

import { FiltroRapido } from '../FiltroRapido';

const OPCOES = [
  { valor: 'atrasados', rotulo: 'Atrasados', contagem: 2, tom: 'danger' as const },
  { valor: 'hoje', rotulo: 'Hoje', contagem: 8 },
  { valor: 'amanha', rotulo: 'Amanhã', contagem: 0 },
];

describe('FiltroRapido', () => {
  it('é um grupo de escolha única com o nome do grupo e a contagem no nome de cada opção', () => {
    render(<FiltroRapido rotulo="Período" opcoes={OPCOES} valor="hoje" onChange={() => {}} />);

    expect(screen.getByRole('radiogroup', { name: 'Período' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Hoje 8' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Atrasados 2' })).toHaveAttribute('aria-checked', 'false');
  });

  it('clicar escolhe', () => {
    const onChange = jest.fn();
    render(<FiltroRapido rotulo="Período" opcoes={OPCOES} valor="hoje" onChange={onChange} />);

    fireEvent.click(screen.getByRole('radio', { name: /Amanhã/ }));
    expect(onChange).toHaveBeenCalledWith('amanha');
  });

  it('setas andam entre as opções e só a escolhida fica no Tab', () => {
    const onChange = jest.fn();
    render(<FiltroRapido rotulo="Período" opcoes={OPCOES} valor="hoje" onChange={onChange} />);

    expect(screen.getByRole('radio', { name: /Hoje/ })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('radio', { name: /Amanhã/ })).toHaveAttribute('tabindex', '-1');
    fireEvent.keyDown(screen.getByRole('radiogroup'), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith('amanha');
    fireEvent.keyDown(screen.getByRole('radiogroup'), { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith('atrasados');
  });

  it('número com tom só pinta quando há o que olhar', () => {
    const { rerender } = render(<FiltroRapido rotulo="Período" opcoes={OPCOES} valor="hoje" onChange={() => {}} />);
    expect(screen.getByText('2').className).toContain('text-danger-token');

    rerender(<FiltroRapido rotulo="Período" opcoes={[{ ...OPCOES[0], contagem: 0 }]} valor="hoje" onChange={() => {}} />);
    expect(screen.getByText('0').className).not.toContain('text-danger-token');
  });

  // Dono, 16/12: "as bordas dos blocos para separação" — cinza sobre o
  // balcão cinza sumia. Papel com borda, fio entre as opções.
  it('opções separadas: grupo com borda e fio entre cada opção', () => {
    render(<FiltroRapido rotulo="Período" opcoes={OPCOES} valor="hoje" onChange={() => {}} />);
    const grupo = screen.getByRole('radiogroup', { name: 'Período' });
    expect(grupo.className).toContain('border');
    expect(grupo.className).toContain('divide-x');
    expect(grupo.className).not.toContain('bg-surface-2');
  });

  it('sem contagem, só o rótulo', () => {
    render(<FiltroRapido rotulo="Modo" opcoes={[{ valor: 'a', rotulo: 'Quadro' }, { valor: 'b', rotulo: 'Expedição' }]} valor="a" onChange={() => {}} />);
    expect(screen.getByRole('radio', { name: 'Quadro' })).toBeInTheDocument();
  });
});
