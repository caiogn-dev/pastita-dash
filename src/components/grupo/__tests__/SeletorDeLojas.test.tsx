import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRootStore, selecaoValida } from '../../../stores/rootStore';
import { SeletorDeLojas } from '../SeletorDeLojas';
import type { LojaDoGrupo } from '../../../services/grupo';

const loja = (slug: string, nome: string, marcas: LojaDoGrupo['marcas'] = []): LojaDoGrupo => ({
  slug, nome, logo_url: '', cor: '#7D6225', marcas,
});

const DISPONIVEIS = [
  loja('ivoneth', 'Ivoneth'),
  loja('agriao', 'Agrião', [
    { chave: 'loja:agriao', nome: 'Agrião', logo_url: '', cor: '#0F6B1E', principal: true },
    { chave: 'marca:1', nome: 'Santa Parmê', logo_url: '', cor: '#8E1111', principal: false },
  ]),
  loja('ce', 'Cê Saladas'),
];

beforeEach(() => {
  localStorage.clear();
  act(() => useRootStore.setState({ lojasDoGrupo: [], marcasFora: [] }));
});

describe('SeletorDeLojas', () => {
  it('marca e desmarca loja grava no store', () => {
    render(<SeletorDeLojas disponiveis={DISPONIVEIS} />);
    fireEvent.click(screen.getByRole('button', { name: /Cê Saladas/ }));
    expect(useRootStore.getState().lojasDoGrupo).toEqual(['ivoneth', 'agriao']);
    fireEvent.click(screen.getByRole('button', { name: /Cê Saladas/ }));
    // todas de volta = vazio (o servidor entende vazio como todas)
    expect(useRootStore.getState().lojasDoGrupo).toEqual([]);
    expect(JSON.parse(localStorage.getItem('painel:lojas-do-grupo') || '{}').lojas).toEqual([]);
  });

  it('não desmarca a última loja', () => {
    act(() => useRootStore.setState({ lojasDoGrupo: ['ce'] }));
    render(<SeletorDeLojas disponiveis={DISPONIVEIS} />);
    fireEvent.click(screen.getByRole('button', { name: /Cê Saladas/ }));
    expect(useRootStore.getState().lojasDoGrupo).toEqual(['ce']);
  });

  it('slug desconhecido some da seleção', () => {
    expect(selecaoValida(DISPONIVEIS, ['ce', 'velha'])).toEqual(['ce']);
    expect(selecaoValida(DISPONIVEIS, ['velha'])).toEqual(['ivoneth', 'agriao', 'ce']);
    act(() => useRootStore.setState({ lojasDoGrupo: ['ce', 'velha'] }));
    render(<SeletorDeLojas disponiveis={DISPONIVEIS} />);
    expect(useRootStore.getState().lojasDoGrupo).toEqual(['ce']);
  });

  it('desmarcar marca vai para marcasFora', () => {
    render(<SeletorDeLojas disponiveis={DISPONIVEIS} />);
    fireEvent.click(screen.getByRole('button', { name: 'Trocar' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Santa Parmê/ }));
    expect(useRootStore.getState().marcasFora).toEqual(['marca:1']);
    fireEvent.click(screen.getByRole('checkbox', { name: /Santa Parmê/ }));
    expect(useRootStore.getState().marcasFora).toEqual([]);
  });

  it('"Só a loja aberta" deixa uma loja', () => {
    render(<SeletorDeLojas disponiveis={DISPONIVEIS} lojaAberta="agriao" />);
    fireEvent.click(screen.getByRole('button', { name: 'Trocar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Só a loja aberta' }));
    expect(useRootStore.getState().lojasDoGrupo).toEqual(['agriao']);
  });
});
