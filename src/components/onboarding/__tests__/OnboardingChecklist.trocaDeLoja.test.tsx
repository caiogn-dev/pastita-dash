import { render, screen, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import OnboardingChecklist from '../OnboardingChecklist';
import * as onboarding from '../../../services/onboarding';

jest.mock('../../../services/onboarding', () => ({ getChecklist: jest.fn() }));

let lojaAtual = { slug: 'a', id: 'a' };
jest.mock('../../../hooks/useStore', () => ({
  useStore: () => ({ store: { slug: lojaAtual.slug }, storeId: lojaAtual.id }),
}));

const mockGet = onboarding.getChecklist as jest.Mock;

const checklist = (label: string) => ({
  steps: [{ key: 'product', label, done: false }],
  completed: 0, total: 1, all_done: false,
});

function adiavel<T>() {
  let resolve!: (v: T) => void;
  const promessa = new Promise<T>((r) => { resolve = r; });
  return { promessa, resolve };
}

describe('OnboardingChecklist ao trocar de loja', () => {
  beforeEach(() => { lojaAtual = { slug: 'a', id: 'a' }; mockGet.mockReset(); });

  const tela = () => <MemoryRouter><OnboardingChecklist /></MemoryRouter>;

  it('não deixa os passos da loja anterior na tela enquanto a nova carrega', async () => {
    const b = adiavel<ReturnType<typeof checklist>>();
    mockGet.mockResolvedValueOnce(checklist('Passo da loja A')).mockReturnValueOnce(b.promessa);
    let r!: ReturnType<typeof render>;
    await act(async () => { r = render(tela()); });
    expect(screen.getByText('Passo da loja A')).toBeTruthy();

    lojaAtual = { slug: 'b', id: 'b' };
    await act(async () => { r.rerender(tela()); });
    expect(screen.queryByText('Passo da loja A')).toBeNull();

    await act(async () => { b.resolve(checklist('Passo da loja B')); });
    expect(screen.getByText('Passo da loja B')).toBeTruthy();
  });

  it('resposta atrasada da loja anterior não sobrescreve a atual', async () => {
    const a = adiavel<ReturnType<typeof checklist>>();
    mockGet.mockReturnValueOnce(a.promessa).mockResolvedValueOnce(checklist('Passo da loja B'));
    let r!: ReturnType<typeof render>;
    await act(async () => { r = render(tela()); });
    lojaAtual = { slug: 'b', id: 'b' };
    await act(async () => { r.rerender(tela()); });
    expect(screen.getByText('Passo da loja B')).toBeTruthy();

    await act(async () => { a.resolve(checklist('Passo da loja A')); });
    expect(screen.queryByText('Passo da loja A')).toBeNull();
    expect(screen.getByText('Passo da loja B')).toBeTruthy();
  });
});
