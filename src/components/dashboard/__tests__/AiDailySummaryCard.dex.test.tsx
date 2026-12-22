/**
 * O Dex no Início: perguntas prontas e o recorde (dono, 22/12).
 * As respostas em si estão testadas em dex/__tests__/perguntasDoDex.test.ts;
 * aqui é o que a tela faz com elas.
 */
import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AiDailySummaryCard } from '../AiDailySummaryCard';

let mockResumo: Record<string, unknown>;
const mockClientes = jest.fn();

jest.mock('../../../services/ai', () => ({ __esModule: true, aiService: { getDailySummary: jest.fn() } }));
jest.mock('../../../hooks/queries/useAiDailySummary', () => ({
  __esModule: true,
  aiDailySummaryQueryKey: (s: string) => ['ai', s],
  useAiDailySummary: () => ({ isLoading: false, isError: false, data: mockResumo }),
}));
jest.mock('../../../hooks/queries/useCustomers', () => ({
  __esModule: true,
  useCustomers: (...args: unknown[]) => mockClientes(...args),
}));

function serie(receitas: number[]) {
  return receitas.map((revenue, i) => {
    const d = new Date(Date.UTC(2026, 10, 24 + i, 12));
    return { date: d.toISOString().slice(0, 10), orders: revenue ? 3 : 0, revenue, weekday: (d.getUTCDay() + 6) % 7 };
  });
}

function base(receitas: number[]) {
  return {
    stats: { date: '2026-12-21', orders: 23, revenue: 1184.5, avg_ticket: 51.5, orders_prev_day: 0, revenue_prev_day: 0,
      top_products: [{ name: 'Salada Caesar', qty: 7, total: 245 }], peak_hour: 12, cancelled: 0 },
    forecast: {
      daily: serie(receitas), window_days: 28, daily_avg_revenue: 500, recent_avg_revenue: 520, trend_pct: 4,
      trend_reliable: true, days_with_sale: 28, month_realized: 9000, month_projection: 14000, days_left_in_month: 10,
      best_weekday: 'sexta', worst_weekday: 'segunda', weekday_avg: { sexta: 700, segunda: 300 }, days_without_sale: 0,
    },
    blocos: [{ tipo: 'resultado', titulo: 'Como foi ontem', texto: 'Foi bem.' }],
    summary: '', source: 'template', cached: false,
  };
}

const Onde = () => <span data-testid="onde">{useLocation().pathname + useLocation().search}</span>;

function montar() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="*" element={<><AiDailySummaryCard store="ce-saladas" /><Onde /></>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mockResumo = base(Array(28).fill(500));
  mockClientes.mockReset();
  mockClientes.mockReturnValue({
    data: { count: 4, results: [
      { user_name: 'Ana Paula', dias_sem_comprar: 38 },
      { user_name: '', nome_fantasia: 'Padaria Sol', dias_sem_comprar: 31 },
    ] },
    isLoading: false, isFetching: false, isError: false,
  });
});

describe('perguntas prontas', () => {
  it('cinco botões, nenhum escolhido, nenhuma resposta na abertura', () => {
    montar();
    const grupo = screen.getByRole('group', { name: /pergunte ao dex/i });
    const botoes = within(grupo).getAllByRole('button');
    expect(botoes).toHaveLength(5);
    for (const b of botoes) expect(b.getAttribute('aria-pressed')).toBe('false');
    expect(document.querySelector('[data-resposta]')?.textContent ?? '').toBe('');
  });

  it('clicar responde com os números do resumo, e clicar de novo fecha', () => {
    montar();
    const botao = screen.getByRole('button', { name: 'Como fecha o mês?' });
    fireEvent.click(botao);
    expect(botao.getAttribute('aria-pressed')).toBe('true');
    const resposta = document.querySelector('[data-resposta]') as HTMLElement;
    expect(resposta.getAttribute('aria-live')).toBe('polite');
    // linhas rótulo → valor, não frase (dono 22/12: "menos texto")
    const linhas = [...resposta.querySelectorAll('dt')].map((dt) => [dt.textContent, dt.nextElementSibling?.textContent]);
    expect(linhas).toEqual([
      ['Dezembro até ontem', 'R$\u00a09.000,00'],
      ['Previsão do mês', 'R$\u00a014.000,00'],
    ]);
    fireEvent.click(botao);
    expect(botao.getAttribute('aria-pressed')).toBe('false');
    expect(resposta.textContent).toBe('');
  });

  it('trocar de pergunta troca a resposta', () => {
    montar();
    fireEvent.click(screen.getByRole('button', { name: 'Como fecha o mês?' }));
    fireEvent.click(screen.getByRole('button', { name: 'Estou crescendo?' }));
    expect(screen.getByRole('button', { name: 'Como fecha o mês?' }).getAttribute('aria-pressed')).toBe('false');
    const resposta = document.querySelector('[data-resposta]') as HTMLElement;
    expect(resposta.querySelector('dt')?.textContent).toBe('Últimas 2 semanas');
    expect(resposta.querySelector('dd')?.textContent).toBe('+4%');
  });

  it('"Quem sumiu?" busca os clientes em risco da loja (o mesmo cache do Chame hoje) e leva à lista', () => {
    montar();
    expect(mockClientes).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Quem sumiu?' }));
    expect(mockClientes).toHaveBeenCalledWith('ce-saladas', '', 1, 5, 'em_risco');
    const resposta = document.querySelector('[data-resposta]') as HTMLElement;
    const linhas = [...resposta.querySelectorAll('dt')].map((dt) => [dt.textContent, dt.nextElementSibling?.textContent]);
    expect(linhas).toEqual([['Ana Paula', '38 dias'], ['Padaria Sol', '31 dias']]);
    expect(resposta.textContent).toContain('+ 2');
    fireEvent.click(within(resposta).getByRole('button', { name: 'Ver todos' }));
    expect(screen.getByTestId('onde').textContent).toBe('/stores/ce-saladas/customers?segmento=em_risco');
  });

  it('"Quem sumiu?" com a busca falhando não diz que ninguém sumiu', () => {
    mockClientes.mockReturnValue({ data: undefined, isLoading: false, isFetching: false, isError: true });
    montar();
    fireEvent.click(screen.getByRole('button', { name: 'Quem sumiu?' }));
    const texto = document.querySelector('[data-resposta]')?.textContent ?? '';
    expect(texto).not.toMatch(/Ninguém/);
    expect(texto).toMatch(/não consegui/i);
  });
});

describe('recorde', () => {
  it('ontem foi o melhor dia das 4 semanas: o Dex comemora', () => {
    const receitas = Array(28).fill(500);
    receitas[9] = 1540;
    receitas[27] = 1920;
    mockResumo = base(receitas);
    const { container } = montar();
    const recorde = container.querySelector('[data-recorde]') as HTMLElement;
    expect(recorde).not.toBeNull();
    expect(within(recorde).getByRole('heading').textContent).toBe('Recorde!');
    expect(recorde.querySelector('[data-valor]')?.textContent).toBe('R$\u00a01.920,00');
    expect(recorde.textContent).toContain('melhor dia em 4 semanas');
    expect(recorde.textContent).toContain('antes R$\u00a01.540,00');
    expect(recorde.querySelector('img[src$="dex/comemora.webp"]')).not.toBeNull();
  });

  it('dia comum: sem festa', () => {
    const { container } = montar();
    expect(container.querySelector('[data-recorde]')).toBeNull();
  });
});

describe('números de ontem', () => {
  it('"Média das últimas 4 …" ocupa duas colunas (numa só quebrava em 3 linhas)', () => {
    mockResumo = { ...base(Array(28).fill(500)), referencia: { receita: 1180, janela: 'últimas 4 segundas', dias: [], variacao_pct: 10 } };
    montar();
    const rotulo = screen.getByText('Média das últimas 4 segundas');
    expect(rotulo.parentElement?.className).toMatch(/\bcol-span-2\b/);
  });
});
