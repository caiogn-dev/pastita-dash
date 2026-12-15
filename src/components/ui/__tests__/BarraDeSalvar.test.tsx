/**
 * Um salvar para a página inteira: aparece só com alteração, Ctrl+S salva,
 * e sair com alteração pergunta antes — no modal do kit, nunca window.confirm.
 */
import React from 'react';
import { Link, MemoryRouter, Route, RouterProvider, Routes, createMemoryRouter, useLocation } from 'react-router-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';

import { BarraDeSalvar } from '../BarraDeSalvar';
import { BarraDeAlteracoes } from '../BarraDeAlteracoes';

const Onde: React.FC = () => <output data-testid="onde">{useLocation().pathname + useLocation().search}</output>;

const Editor: React.FC<{ quantidade: number; onSalvar?: () => void }> = ({ quantidade, onSalvar = () => {} }) => (
  <>
    <input aria-label="Nome da loja" />
    <Link to="/pedidos">Pedidos</Link>
    <Link to="/aparencia?parte=topo">Topo</Link>
    <BarraDeSalvar quantidade={quantidade} onSalvar={onSalvar} onDescartar={() => {}} />
    <Onde />
  </>
);

const comBrowserRouter = (quantidade: number) =>
  render(
    <MemoryRouter initialEntries={['/aparencia']}>
      <Routes>
        <Route path="/aparencia" element={<Editor quantidade={quantidade} />} />
        <Route path="/pedidos" element={<Onde />} />
      </Routes>
    </MemoryRouter>,
  );

describe('BarraDeSalvar', () => {
  it('some sem alteração; aparece contando; `sujo` sem contagem', () => {
    const { rerender } = render(<BarraDeSalvar quantidade={0} onSalvar={() => {}} onDescartar={() => {}} />);
    expect(screen.queryByRole('region', { name: /alterações/i })).not.toBeInTheDocument();
    rerender(<BarraDeSalvar quantidade={2} onSalvar={() => {}} onDescartar={() => {}} />);
    expect(screen.getByRole('region', { name: /alterações/i })).toHaveTextContent('2 alterações');
    rerender(<BarraDeSalvar sujo onSalvar={() => {}} onDescartar={() => {}} />);
    expect(screen.getByRole('region', { name: /alterações/i })).toHaveTextContent('Alterações não salvas');
  });

  it('Ctrl/⌘+S salva, inclusive com o cursor no campo', () => {
    const onSalvar = jest.fn();
    render(
      <>
        <input aria-label="Nome" />
        <BarraDeSalvar quantidade={1} onSalvar={onSalvar} onDescartar={() => {}} />
      </>,
    );
    fireEvent.keyDown(screen.getByLabelText('Nome'), { key: 's', ctrlKey: true });
    fireEvent.keyDown(document.body, { key: 's', metaKey: true });
    expect(onSalvar).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button', { name: 'Salvar' })).toHaveAttribute('title', 'Ctrl+S');
  });

  it('sem alteração (ou salvando), Ctrl+S não salva — mas não abre o "salvar página"', () => {
    const onSalvar = jest.fn();
    const { rerender } = render(<BarraDeSalvar quantidade={0} onSalvar={onSalvar} onDescartar={() => {}} />);
    const evento = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true });
    act(() => { document.body.dispatchEvent(evento); });
    expect(evento.defaultPrevented).toBe(true);
    rerender(<BarraDeSalvar quantidade={1} salvando onSalvar={onSalvar} onDescartar={() => {}} />);
    fireEvent.keyDown(document.body, { key: 's', ctrlKey: true });
    expect(onSalvar).not.toHaveBeenCalled();
  });

  it('fechar/recarregar a aba com alteração: aviso do navegador', () => {
    const { rerender } = render(<BarraDeSalvar quantidade={1} onSalvar={() => {}} onDescartar={() => {}} />);
    const sair = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(sair);
    expect(sair.defaultPrevented).toBe(true);
    rerender(<BarraDeSalvar quantidade={0} onSalvar={() => {}} onDescartar={() => {}} />);
    const sairLimpo = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(sairLimpo);
    expect(sairLimpo.defaultPrevented).toBe(false);
  });

  describe('BrowserRouter (o do painel): segura o clique em link interno', () => {
    it('link para outra página pergunta no modal do kit; "Continuar editando" fica', () => {
      comBrowserRouter(3);
      fireEvent.click(screen.getByRole('link', { name: 'Pedidos' }));
      const modal = screen.getByRole('dialog', { name: 'Sair sem salvar?' });
      expect(modal).toHaveTextContent('3 alterações vão se perder.');
      // O seguro recebe o foco.
      expect(screen.getByRole('button', { name: 'Continuar editando' })).toHaveFocus();
      fireEvent.click(screen.getByRole('button', { name: 'Continuar editando' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByTestId('onde')).toHaveTextContent('/aparencia');
    });

    it('"Sair sem salvar" segue para onde o link levava', () => {
      comBrowserRouter(1);
      fireEvent.click(screen.getByRole('link', { name: 'Pedidos' }));
      fireEvent.click(screen.getByRole('button', { name: 'Sair sem salvar' }));
      expect(screen.getByTestId('onde')).toHaveTextContent('/pedidos');
    });

    it('mudar só o ? (mesma página) não pergunta; sem alteração, nada pergunta', () => {
      comBrowserRouter(1);
      fireEvent.click(screen.getByRole('link', { name: 'Topo' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByTestId('onde')).toHaveTextContent('/aparencia?parte=topo');
    });

    it('sem alteração, o link navega direto', () => {
      comBrowserRouter(0);
      fireEvent.click(screen.getByRole('link', { name: 'Pedidos' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByTestId('onde')).toHaveTextContent('/pedidos');
    });
  });

  it('roteador de dados: useBlocker segura a saída e o "Sair sem salvar" continua', async () => {
    // O roteador de dados monta um `Request` (Fetch) a cada navegação; o jsdom
    // não tem. Só a URL e o sinal são lidos numa rota sem loader.
    const original = globalThis.Request;
    if (typeof original === 'undefined') {
      globalThis.Request = class {
        url: string;
        signal: AbortSignal;
        method: string;
        constructor(url: string | URL, init: { signal?: AbortSignal; method?: string } = {}) {
          this.url = String(url);
          this.signal = init.signal ?? new AbortController().signal;
          this.method = init.method ?? 'GET';
        }
      } as unknown as typeof Request;
    }
    const roteador = createMemoryRouter(
      [
        { path: '/aparencia', element: <Editor quantidade={2} /> },
        { path: '/pedidos', element: <Onde /> },
      ],
      { initialEntries: ['/aparencia'] },
    );
    render(<RouterProvider router={roteador} />);
    fireEvent.click(screen.getByRole('link', { name: 'Pedidos' }));
    expect(await screen.findByRole('dialog', { name: 'Sair sem salvar?' })).toBeInTheDocument();
    expect(roteador.state.location.pathname).toBe('/aparencia');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Sair sem salvar' })); });
    expect(roteador.state.location.pathname).toBe('/pedidos');
    globalThis.Request = original;
  });

  it('BarraDeAlteracoes continua funcionando: é a mesma peça', () => {
    expect(BarraDeAlteracoes).toBe(BarraDeSalvar);
  });
});
