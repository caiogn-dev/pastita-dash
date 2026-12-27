import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, Link } from 'react-router-dom';
import CashPage from '../CashPage';
import * as cashService from '../../../services/cash';

jest.mock('../../../services/cash', () => ({
  getCurrentCashSession: jest.fn(),
  openCashSession: jest.fn(),
  addCashMovement: jest.fn(),
  closeCashSession: jest.fn(),
}));

const mocked = cashService as jest.Mocked<typeof cashService>;

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/stores/loja-x/cash']}>
      <Routes>
        <Route path="/stores/:storeId/cash" element={<CashPage />} />
      </Routes>
    </MemoryRouter>,
  );

describe('CashPage', () => {
  beforeEach(() => jest.clearAllMocks());

  it('sem caixa aberto mostra formulário de abertura e abre com fundo de troco', async () => {
    mocked.getCurrentCashSession.mockRejectedValue({ response: { status: 404 } });
    mocked.openCashSession.mockResolvedValue({
      data: { id: 's1', status: 'open', opening_amount: '100.00', movements: [], expected_cash: '100.00' },
    } as never);

    renderPage();
    await waitFor(() => expect(screen.getByRole('heading', { name: /abrir caixa/i })).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText(/fundo de troco/i), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: /abrir caixa/i }));

    await waitFor(() => expect(mocked.openCashSession).toHaveBeenCalledWith('loja-x', '100'));
  });

  it('com caixa aberto mostra esperado em caixa e registra sangria', async () => {
    mocked.getCurrentCashSession.mockResolvedValue({
      data: {
        id: 's1', status: 'open', opening_amount: '100.00',
        opened_at: '2026-06-12T10:00:00Z', movements: [], expected_cash: '100.00',
      },
    } as never);
    mocked.addCashMovement.mockResolvedValue({ data: { id: 'm1' } } as never);

    renderPage();
    await waitFor(() => expect(screen.getByText(/esperado em caixa/i)).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText(/valor do movimento/i), { target: { value: '40' } });
    fireEvent.click(screen.getByRole('button', { name: /sangria/i }));

    await waitFor(() =>
      expect(mocked.addCashMovement).toHaveBeenCalledWith('loja-x', expect.objectContaining({
        kind: 'sangria', amount: '40',
      })),
    );
  });

  it('fechamento envia valor contado', async () => {
    mocked.getCurrentCashSession.mockResolvedValue({
      data: {
        id: 's1', status: 'open', opening_amount: '100.00',
        opened_at: '2026-06-12T10:00:00Z', movements: [], expected_cash: '100.00',
      },
    } as never);
    mocked.closeCashSession.mockResolvedValue({
      data: { status: 'closed', difference: '-5.00', expected_amount: '100.00', counted_amount: '95.00' },
    } as never);

    renderPage();
    await waitFor(() => expect(screen.getByText(/esperado em caixa/i)).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText(/valor contado/i), { target: { value: '95' } });
    fireEvent.click(screen.getByRole('button', { name: /fechar caixa/i }));

    // Fechar não tem volta: antes de gravar, mostra a quebra que vai ficar
    // registrada (26/10 — um clique fechava o caixa do dia).
    expect(mocked.closeCashSession).not.toHaveBeenCalled();
    expect(await screen.findByText(/faltam R\$\s?5,00/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fechar o caixa' }));

    await waitFor(() => expect(mocked.closeCashSession).toHaveBeenCalledWith('loja-x', '95', ''));
  });

  it('leva aos fechamentos anteriores', async () => {
    mocked.getCurrentCashSession.mockRejectedValue({ response: { status: 404 } });
    renderPage();
    const link = await screen.findByRole('link', { name: /fechamentos anteriores/i });
    expect(link).toHaveAttribute('href', '/analytics/operacao');
  });

  describe('caixa esquecido aberto', () => {
    beforeAll(() => {
      jest.useFakeTimers({ doNotFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'nextTick', 'setImmediate', 'queueMicrotask'] });
      jest.setSystemTime(new Date('2026-09-24T15:00:00Z'));
    });
    afterAll(() => jest.useRealTimers());

    const sessaoAbertaEm = (opened_at: string) =>
      mocked.getCurrentCashSession.mockResolvedValue({
        data: { id: 's1', status: 'open', opening_amount: '0.00', opened_at, movements: [], expected_cash: '0.00' },
      } as never);

    it('aberto há mais de 24 h: aviso no topo com a data e o caminho para fechar', async () => {
      sessaoAbertaEm('2026-07-26T12:00:00Z');
      renderPage();

      const aviso = await screen.findByRole('alert');
      expect(aviso).toHaveTextContent('Caixa aberto desde 26/07 — feche o dia');

      fireEvent.click(screen.getByRole('button', { name: /fechar o dia/i }));
      expect(screen.getByLabelText(/valor contado/i)).toHaveFocus();
    });

    it('aberto hoje cedo: sem aviso', async () => {
      sessaoAbertaEm('2026-09-24T11:00:00Z');
      renderPage();
      await waitFor(() => expect(screen.getByText(/esperado em caixa/i)).toBeInTheDocument());
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });
});

describe('CashPage — falha e troca de loja', () => {
  beforeEach(() => jest.clearAllMocks());

  it('falha de rede NÃO oferece abrir caixa: diz que não carregou e tenta de novo', async () => {
    mocked.getCurrentCashSession.mockRejectedValueOnce(new Error('Network Error'));
    renderPage();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/não consegui carregar o caixa/i));
    expect(screen.queryByRole('heading', { name: /abrir caixa/i })).not.toBeInTheDocument();

    mocked.getCurrentCashSession.mockRejectedValueOnce({ response: { status: 404 } });
    fireEvent.click(screen.getByRole('button', { name: /tentar de novo/i }));
    await waitFor(() => expect(screen.getByRole('heading', { name: /abrir caixa/i })).toBeInTheDocument());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('resposta atrasada da loja anterior não sobrescreve a loja atual', async () => {
    let soltaA: (v: unknown) => void = () => {};
    mocked.getCurrentCashSession.mockImplementation(((id: string) =>
      id === 'loja-a'
        ? new Promise((res) => { soltaA = res; })
        : Promise.resolve({ data: { id: 'sB', status: 'open', opening_amount: '50.00', movements: [], expected_cash: '777.00', opened_at: new Date().toISOString() } })) as never);

    render(
      <MemoryRouter initialEntries={['/stores/loja-a/cash']}>
        <Link to="/stores/loja-b/cash">trocar</Link>
        <Routes>
          <Route path="/stores/:storeId/cash" element={<CashPage />} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByText('trocar'));
    await waitFor(() => expect(screen.getByText(/777/)).toBeInTheDocument());

    soltaA({ data: { id: 'sA', status: 'open', opening_amount: '10.00', movements: [], expected_cash: '111.00', opened_at: new Date().toISOString() } });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByText(/777/)).toBeInTheDocument();
    expect(screen.queryByText(/111/)).not.toBeInTheDocument();
  });
});
