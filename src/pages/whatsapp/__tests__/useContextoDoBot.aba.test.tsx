/**
 * A faixa do bot não bate na API com a aba escondida e, ao voltar depois de
 * mais que o intervalo, atualiza na hora (o lojista não vê contexto velho).
 */
import { renderHook, act } from '@testing-library/react';
import { useContextoDoBot } from '../useContextoDoBot';
import { conversationsService } from '../../../services/conversations';

jest.mock('../../../services/conversations', () => ({
  conversationsService: { getContextoDoBot: jest.fn().mockResolvedValue({ modo: 'human' }) },
}));

const aba = (estado: 'visible' | 'hidden') => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => estado });
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => estado === 'hidden' });
  document.dispatchEvent(new Event('visibilitychange'));
};

describe('useContextoDoBot — aba', () => {
  beforeEach(() => { jest.useFakeTimers(); aba('visible'); (conversationsService.getContextoDoBot as jest.Mock).mockClear(); });
  afterEach(() => { jest.useRealTimers(); aba('visible'); });

  it('ao voltar à aba depois de passar o intervalo, busca na hora', async () => {
    renderHook(() => useContextoDoBot('c1', true, null));
    await act(async () => { await Promise.resolve(); });
    expect(conversationsService.getContextoDoBot).toHaveBeenCalledTimes(1);

    aba('hidden');
    act(() => { jest.advanceTimersByTime(120_000); });
    expect(conversationsService.getContextoDoBot).toHaveBeenCalledTimes(1);

    aba('visible');
    expect(conversationsService.getContextoDoBot).toHaveBeenCalledTimes(2);
  });
});
