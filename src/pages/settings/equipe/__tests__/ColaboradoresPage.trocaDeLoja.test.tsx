/**
 * Trocar de loja com a Equipe aberta: o colaborador da loja anterior não pode
 * ficar na tela (a lixeira dele agiria na loja nova) e a resposta atrasada da
 * loja anterior não pode sobrescrever a atual.
 */
import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

jest.mock('../EntregadoresSection', () => ({ EntregadoresSection: () => null }));
jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }),
}));

const getTeam = jest.fn();
jest.mock('../../../../services/crmApi', () => ({
  crmApi: {
    getTeam: (...a: unknown[]) => getTeam(...a),
    addTeamMember: jest.fn(),
    updateTeamMember: jest.fn(),
    removeTeamMember: jest.fn(),
  },
}));
jest.mock('../../../../services', () => ({ getErrorMessage: (e: unknown) => String(e) }));

let slug = 'loja-a';
jest.mock('../../../../hooks/useStore', () => ({
  useStore: () => ({ storeId: slug, storeSlug: slug, store: { id: slug, slug } }),
}));

import { ColaboradoresPage } from '../ColaboradoresPage';

const equipe = (nome: string) => ({
  data: [{ id: nome, role: 'operator', user: { id: nome, first_name: nome, last_name: '', email: '', phone: '' } }],
});

function adiavel<T>() {
  let resolve!: (v: T) => void;
  const promessa = new Promise<T>((r) => { resolve = r; });
  return { promessa, resolve };
}

const tela = () => <MemoryRouter><ColaboradoresPage /></MemoryRouter>;

describe('Equipe ao trocar de loja', () => {
  beforeEach(() => { slug = 'loja-a'; getTeam.mockReset(); });

  it('tira o colaborador da loja anterior da tela enquanto a nova carrega', async () => {
    const b = adiavel<ReturnType<typeof equipe>>();
    getTeam.mockResolvedValueOnce(equipe('Ana')).mockReturnValueOnce(b.promessa);
    let r!: ReturnType<typeof render>;
    await act(async () => { r = render(tela()); });
    expect(screen.getByRole('button', { name: /remover ana/i })).toBeTruthy();

    slug = 'loja-b';
    await act(async () => { r.rerender(tela()); });
    expect(screen.queryByRole('button', { name: /remover ana/i })).toBeNull();

    await act(async () => { b.resolve(equipe('Beto')); });
    expect(screen.getByRole('button', { name: /remover beto/i })).toBeTruthy();
  });

  it('resposta atrasada da loja anterior não sobrescreve a atual', async () => {
    const a = adiavel<ReturnType<typeof equipe>>();
    getTeam.mockReturnValueOnce(a.promessa).mockResolvedValueOnce(equipe('Beto'));
    let r!: ReturnType<typeof render>;
    await act(async () => { r = render(tela()); });
    slug = 'loja-b';
    await act(async () => { r.rerender(tela()); });

    await act(async () => { a.resolve(equipe('Ana')); });
    expect(screen.queryByRole('button', { name: /remover ana/i })).toBeNull();
    expect(screen.getByRole('button', { name: /remover beto/i })).toBeTruthy();
  });
});
