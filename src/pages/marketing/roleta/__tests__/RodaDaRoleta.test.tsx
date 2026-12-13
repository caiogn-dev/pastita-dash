/**
 * A roda é uma figura: quem não vê ouve as fatias na ordem da roda.
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

import { RodaDaRoleta } from '../RodaDaRoleta';

it('anuncia as fatias na ordem da roda', () => {
  render(<RodaDaRoleta fatias={['5% OFF', 'Frete grátis', 'Quase!']} primaria="#740002" />);
  expect(screen.getByRole('img', { name: 'Roleta com 3 fatias: 5% OFF, Frete grátis, Quase!' })).toBeInTheDocument();
});

it('desenha uma fatia por prêmio e quebra a última palavra para a linha de baixo', () => {
  const { container } = render(<RodaDaRoleta fatias={['10% OFF', 'Frete grátis']} primaria="#125419" />);
  expect(container.querySelectorAll('[data-fatia]')).toHaveLength(2);
  const linhas = Array.from(container.querySelectorAll('[data-fatia="1"] tspan')).map((t) => t.textContent);
  expect(linhas).toEqual(['Frete', 'grátis']);
});

it('com um prêmio só, a roda inteira é dele', () => {
  const { container } = render(<RodaDaRoleta fatias={['10% OFF']} primaria="#125419" />);
  expect(screen.getByRole('img', { name: 'Roleta com 1 fatia: 10% OFF' })).toBeInTheDocument();
  expect(container.querySelector('[data-fatia="0"] circle')).not.toBeNull();
  expect(container.querySelector('[data-fatia="0"] path')).toBeNull();
});

it('sem prêmio ativo, a roda aparece vazia', () => {
  render(<RodaDaRoleta fatias={[]} />);
  expect(screen.getByRole('img', { name: 'Roleta sem prêmio ativo' })).toBeInTheDocument();
});

it('a cópia decorativa não é anunciada duas vezes', () => {
  render(<RodaDaRoleta fatias={['10% OFF']} decorativa />);
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
});
