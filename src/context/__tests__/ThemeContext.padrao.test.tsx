import React from 'react';
import { render, screen } from '@testing-library/react';
import { ThemeProvider, useTheme } from '../ThemeContext';

// jsdom nao implementa matchMedia; o provider consulta para resolver 'system'.
beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
      onchange: null,
    }),
  });
});

// 15/12 "Comanda" (DESIGN.md): o dono escolheu o tema CLARO para o painel.
// Quem nunca escolheu abre no claro; a escolha salva continua mandando.

const Espiao = () => {
  const { theme } = useTheme();
  return <span data-testid="tema">{theme}</span>;
};

const renderizar = () => render(<ThemeProvider><Espiao /></ThemeProvider>);

describe('tema padrão do painel', () => {
  beforeEach(() => localStorage.clear());

  it('abre no claro para quem nunca escolheu — escolha do dono em 15/12', () => {
    renderizar();
    expect(screen.getByTestId('tema')).toHaveTextContent('light');
  });

  it('respeita a escolha já salva pelo lojista', () => {
    localStorage.setItem('cardapidex-theme', 'dark');
    renderizar();
    expect(screen.getByTestId('tema')).toHaveTextContent('dark');
  });

  it('respeita a escolha por "system"', () => {
    localStorage.setItem('cardapidex-theme', 'system');
    renderizar();
    expect(screen.getByTestId('tema')).toHaveTextContent('system');
  });

  it('ignora valor inválido no armazenamento e cai no padrão', () => {
    localStorage.setItem('cardapidex-theme', 'roxo');
    renderizar();
    expect(screen.getByTestId('tema')).toHaveTextContent('light');
  });
});
