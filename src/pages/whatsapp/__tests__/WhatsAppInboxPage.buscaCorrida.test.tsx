/**
 * Busca do inbox sem corrida.
 *
 * 16/12: "eu pesquiso mas parece que não funciona direito, como se tivesse race
 * condition". E tinha:
 * - a resposta de um termo ANTIGO que chegava por último sobrescrevia a lista
 *   do termo que estava no campo;
 * - a página 2 pedida antes de trocar o termo era anexada à lista do termo novo;
 * - a lista re-ordenava por última mensagem e afogava quem tem o NOME buscado
 *   no meio de quem só escreveu o termo numa mensagem ("ana" × "semana").
 */
import React from 'react';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import WhatsAppInboxPage from '../WhatsAppInboxPage';
import { useChatStore } from '../../../stores/chatStore';

jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: { success: jest.fn(), error: jest.fn() },
}));

jest.mock('../../../services', () => ({
  __esModule: true,
  getErrorMessage: (e: unknown) => String(e),
}));

jest.mock('../../../services/whatsapp', () => ({
  __esModule: true,
  sendMessage: jest.fn().mockResolvedValue({}),
}));

jest.mock('../../../services/handover', () => ({
  __esModule: true,
  handoverService: { transferToHuman: jest.fn(), transferToBot: jest.fn() },
}));

jest.mock('../../../hooks/useStore', () => ({
  __esModule: true,
  useStore: () => ({
    storeId: 'loja-1', storeSlug: 'loja-1', storeName: 'Loja Teste', store: null,
  }),
}));

jest.mock('../../../context/WhatsAppWsContext', () => ({
  __esModule: true,
  useWhatsAppWsContext: () => ({
    isConnected: true,
    connectionError: null,
    subscribeToConversation: jest.fn(),
    unsubscribeFromConversation: jest.fn(),
    sendTypingIndicator: jest.fn(),
    reconnect: jest.fn(),
  }),
}));

const getConversations = jest.fn();
jest.mock('../../../services/conversations', () => ({
  __esModule: true,
  conversationsService: {
    getConversations: (...args: unknown[]) => getConversations(...args),
    getMessages: jest.fn().mockResolvedValue({ results: [] }),
    markAsRead: jest.fn().mockResolvedValue({}),
  },
}));

jest.mock('../../../components/chat/ChatToolsPanel', () => ({
  __esModule: true,
  ChatToolsPanel: () => null,
}));

type Params = { search?: string; page?: number };

const conversa = (id: string, nome: string, minutosAtras = 0) => ({
  id,
  account: 'acc-1',
  phone_number: `55639${id.padStart(8, '0')}`,
  contact_name: nome,
  mode: 'auto',
  last_message_preview: '',
  last_message_at: new Date(Date.now() - minutosAtras * 60_000).toISOString(),
});

const pagina = (results: unknown[], next: string | null = null) => ({
  count: results.length, next, previous: null, results,
});

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/inbox']}>
      <WhatsAppInboxPage />
    </MemoryRouter>
  );

const nomesNaLista = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('.conversation-item h3')).map((h) => h.textContent);

const rolarAteOFim = (container: HTMLElement) => {
  const lista = container.querySelector('.conversations-list') as HTMLElement;
  Object.defineProperty(lista, 'scrollHeight', { value: 1000, configurable: true });
  Object.defineProperty(lista, 'clientHeight', { value: 400, configurable: true });
  Object.defineProperty(lista, 'scrollTop', { value: 550, configurable: true });
  fireEvent.scroll(lista);
};

const buscar = (termo: string) =>
  fireEvent.change(screen.getByPlaceholderText(/buscar conversa/i), { target: { value: termo } });

describe('WhatsAppInboxPage — busca sem corrida', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useChatStore.getState().reset();
  });

  it('resposta atrasada de um termo antigo não troca a lista do termo atual', async () => {
    const pendentes: Record<string, (v: unknown) => void> = {};
    getConversations.mockImplementation((params: Params) => {
      if (!params.search) return Promise.resolve(pagina([conversa('1', 'Leani')]));
      return new Promise((resolver) => { pendentes[params.search as string] = resolver; });
    });
    const { container } = renderPage();
    await screen.findByText('Leani');

    buscar('mar');
    await waitFor(() => expect(pendentes.mar).toBeDefined());
    buscar('maria');
    await waitFor(() => expect(pendentes.maria).toBeDefined());

    await act(async () => { pendentes.maria(pagina([conversa('2', 'Maria')])); });
    await screen.findByText('Maria');

    // "mar" volta DEPOIS — mais lenta. Não pode ganhar.
    await act(async () => { pendentes.mar(pagina([conversa('3', 'Marcos')])); });
    expect(nomesNaLista(container)).toEqual(['Maria']);
  });

  it('página 2 pedida antes de trocar o termo não entra na lista do termo novo', async () => {
    let resolverMais: (v: unknown) => void = () => {};
    getConversations.mockImplementation((params: Params) => {
      if (params.page === 2) return new Promise((resolver) => { resolverMais = resolver; });
      if (params.search === 'zeca') return Promise.resolve(pagina([conversa('5', 'Zeca')]));
      return Promise.resolve(pagina([conversa('1', 'Leani'), conversa('2', 'Margô')], 'http://api/next'));
    });
    const { container } = renderPage();
    await screen.findByText('Leani');

    rolarAteOFim(container);
    await waitFor(() => expect(getConversations.mock.calls.at(-1)?.[0].page).toBe(2));

    buscar('zeca');
    await screen.findByText('Zeca');

    await act(async () => { resolverMais(pagina([conversa('7', 'Velho')])); });
    expect(nomesNaLista(container)).toEqual(['Zeca']);
  });

  it('com busca, quem tem o nome vem antes de quem só escreveu o termo — sem depender de acento', async () => {
    getConversations.mockImplementation((params: Params) => {
      if (params.search === 'ana') {
        // O servidor já manda o nome primeiro; a lista não pode desfazer isso
        // re-ordenando por última mensagem.
        return Promise.resolve(pagina([
          conversa('1', 'Ana Paula', 60 * 24 * 3),
          conversa('2', 'Roberto', 1),
        ]));
      }
      if (params.search === 'joao') {
        return Promise.resolve(pagina([conversa('3', 'João Pedro', 60 * 24), conversa('4', 'Clóvis', 2)]));
      }
      return Promise.resolve(pagina([conversa('9', 'Leani')]));
    });
    const { container } = renderPage();
    await screen.findByText('Leani');

    buscar('ana');
    await screen.findByText('Ana Paula');
    expect(nomesNaLista(container)).toEqual(['Ana Paula', 'Roberto']);

    buscar('joao');
    await screen.findByText('João Pedro');
    expect(nomesNaLista(container)).toEqual(['João Pedro', 'Clóvis']);
  });

  it('avisa o tempo real qual busca está na tela e limpa ao sair', async () => {
    getConversations.mockResolvedValue(pagina([conversa('1', 'Leani')]));
    const { unmount } = renderPage();
    await screen.findByText('Leani');

    buscar('Marilene');
    await waitFor(() => expect(useChatStore.getState().buscaDaLista).toBe('Marilene'));

    unmount();
    expect(useChatStore.getState().buscaDaLista).toBe('');
  });
});
