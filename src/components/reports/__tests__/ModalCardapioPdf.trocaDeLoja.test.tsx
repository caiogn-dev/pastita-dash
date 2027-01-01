import { render, screen, act, waitFor } from '@testing-library/react';
import ModalCardapioPdf from '../ModalCardapioPdf';
import * as storesApi from '../../../services/storesApi';

jest.mock('../../../services/storesApi', () => ({ getCategories: jest.fn() }));
jest.mock('../../../services/reports', () => ({ reportsService: { abrirCardapioPdf: jest.fn() } }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { error: jest.fn() } }));

const mockGet = storesApi.getCategories as jest.Mock;
const cat = (slug: string, name: string) => ({ id: slug, slug, name });

function adiavel<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}

describe('ModalCardapioPdf — troca de loja', () => {
  beforeEach(() => { localStorage.clear(); mockGet.mockReset(); });

  it('resposta atrasada da loja anterior não sobrescreve as categorias da atual', async () => {
    const lojaA = adiavel<unknown>();
    mockGet.mockImplementation((id: string) =>
      id === 'A' ? lojaA.promise : Promise.resolve([cat('b1', 'Categoria B')]));

    const { rerender } = render(<ModalCardapioPdf aberto onFechar={() => {}} storeId="A" />);
    rerender(<ModalCardapioPdf aberto onFechar={() => {}} storeId="B" />);
    await waitFor(() => expect(screen.getByText('Categoria B')).toBeInTheDocument());

    await act(async () => { lojaA.resolve([cat('a1', 'Categoria A')]); });

    expect(screen.queryByText('Categoria A')).not.toBeInTheDocument();
    expect(screen.getByText('Categoria B')).toBeInTheDocument();
  });
});
