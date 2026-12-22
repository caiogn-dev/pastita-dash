import { render, screen, act } from '@testing-library/react';
import { useAgora } from '../useAgora';

let renders = 0;
const Relogio = ({ ativo = true }: { ativo?: boolean }) => {
  const agora = useAgora(1000, ativo);
  renders += 1;
  return <span data-testid="agora">{agora}</span>;
};

const aba = (estado: 'visible' | 'hidden') => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => estado });
  document.dispatchEvent(new Event('visibilitychange'));
};

describe('useAgora', () => {
  beforeEach(() => { jest.useFakeTimers(); jest.setSystemTime(1_000_000); aba('visible'); renders = 0; });
  afterEach(() => { jest.useRealTimers(); aba('visible'); });

  it('avança o instante a cada intervalo com a aba visível', () => {
    render(<Relogio />);
    expect(screen.getByTestId('agora').textContent).toBe('1000000');
    act(() => { jest.advanceTimersByTime(2000); });
    expect(screen.getByTestId('agora').textContent).toBe('1002000');
  });

  it('com a aba escondida não re-renderiza; ao voltar, atualiza na hora', () => {
    render(<Relogio />);
    aba('hidden');
    const antes = renders;
    act(() => { jest.advanceTimersByTime(60_000); });
    expect(renders).toBe(antes);
    expect(screen.getByTestId('agora').textContent).toBe('1000000');
    act(() => { aba('visible'); });
    expect(screen.getByTestId('agora').textContent).toBe('1060000');
  });

  it('desligado, não avança', () => {
    render(<Relogio ativo={false} />);
    act(() => { jest.advanceTimersByTime(5000); });
    expect(screen.getByTestId('agora').textContent).toBe('1000000');
  });
});
