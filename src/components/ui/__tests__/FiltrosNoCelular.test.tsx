/**
 * FiltrosNoCelular — no celular os selects moram atrás de um botão.
 *
 * Dono, 18/12, vendo o Histórico em 390px: "está apenas um desktop
 * espremido". Três selects de largura cheia empurravam a lista uma tela para
 * baixo antes do primeiro pedido. No desktop os filtros seguem à vista, na
 * mesma linha da busca.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

import { FiltrosNoCelular } from '../FiltrosNoCelular';

function renderFiltros(ativos = 0) {
  return render(
    <FiltrosNoCelular id="cupons-filtros" ativos={ativos}>
      <select aria-label="Status"><option>Todos os status</option></select>
      <select aria-label="Tipo"><option>Todos os tipos</option></select>
    </FiltrosNoCelular>,
  );
}

test('no celular os filtros começam guardados atrás do botão; no desktop seguem à vista', () => {
  renderFiltros();
  const botao = screen.getByRole('button', { name: 'Filtros' });
  expect(botao).toHaveClass('md:hidden');
  expect(botao).toHaveAttribute('aria-expanded', 'false');
  expect(botao).toHaveAttribute('aria-controls', 'cupons-filtros');

  const caixa = document.getElementById('cupons-filtros') as HTMLElement;
  expect(caixa).toContainElement(screen.getByLabelText('Status'));
  // Só o celular esconde: no desktop (md+) a caixa não leva hidden nenhum.
  expect(caixa).toHaveClass('max-md:hidden');
  expect(caixa.className).not.toMatch(/(^|\s)hidden(\s|$)/);
});

test('o botão abre e fecha os filtros', () => {
  renderFiltros();
  const botao = screen.getByRole('button', { name: 'Filtros' });
  fireEvent.click(botao);
  expect(botao).toHaveAttribute('aria-expanded', 'true');
  expect(document.getElementById('cupons-filtros')).not.toHaveClass('max-md:hidden');
  fireEvent.click(botao);
  expect(document.getElementById('cupons-filtros')).toHaveClass('max-md:hidden');
});

test('com filtro escolhido o botão diz quantos — guardado não quer dizer esquecido', () => {
  renderFiltros(2);
  expect(screen.getByRole('button', { name: 'Filtros 2' })).toBeInTheDocument();
});
