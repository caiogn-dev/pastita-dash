import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { PeriodChips } from '../PeriodChips';

const OPCOES = [
  { value: 'hoje', label: 'Hoje' },
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
];

// 18/12: o período era pílula cinza com a escolhida PRETA — um segundo preto
// na tela (DESIGN.md: um só) e outra cara para a mesma escolha que o
// FiltroRapido faz em Pedidos e Entregas. Agora é a régua segmentada dele.
describe('PeriodChips', () => {
  it('escolhe com um clique e marca a escolhida como o FiltroRapido (traço de tinta, sem fundo preto)', () => {
    const onChange = jest.fn();
    render(<PeriodChips options={OPCOES} value="30d" onChange={onChange} ariaLabel="Período" />);
    const escolhida = screen.getByRole('tab', { name: '30 dias' });
    expect(escolhida).toHaveAttribute('aria-selected', 'true');
    expect(escolhida.className).toContain('shadow-[inset_0_-2px_0_var(--brand)]');
    expect(escolhida.className).not.toMatch(/(^|\s)bg-brand(\s|$)/);
    expect(escolhida.className).not.toContain('rounded-full');
    fireEvent.click(screen.getByRole('tab', { name: '7 dias' }));
    expect(onChange).toHaveBeenCalledWith('7d');
  });

  it('as opções ficam numa régua só, com fio entre elas', () => {
    render(<PeriodChips options={OPCOES} value="hoje" onChange={() => {}} ariaLabel="Período" />);
    const grupo = screen.getByRole('tablist', { name: 'Período' });
    expect(grupo.className).toContain('divide-x');
    expect(grupo.className).toContain('border-border-strong-token');
  });
});
