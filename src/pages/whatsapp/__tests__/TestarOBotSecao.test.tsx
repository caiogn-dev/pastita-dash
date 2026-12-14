import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const post = jest.fn();
jest.mock('../../../services/api', () => ({ __esModule: true, default: { post: (...a: unknown[]) => post(...a) } }));
jest.mock('../../../hooks/useStore', () => ({
  __esModule: true,
  useStore: () => ({ storeId: 'uuid-1', storeSlug: 'loja-1', store: { id: 'uuid-1', slug: 'loja-1' } }),
}));

import { TestarOBotSecao } from '../TestarOBotSecao';

const responde = (content: string, buttons: Array<{ id: string; title: string }> = [], extra = {}) => ({
  data: { content, source: 'handler', buttons, enviados: [], ...extra },
});

const escrever = (texto: string) => {
  fireEvent.change(screen.getByRole('textbox', { name: /mensagem/i }), { target: { value: texto } });
  fireEvent.click(screen.getByRole('button', { name: /enviar/i }));
};

describe('TestarOBotSecao', () => {
  beforeEach(() => post.mockReset());

  it('mostra a fala do cliente, a resposta do robô e os botões dele', async () => {
    post.mockResolvedValueOnce(responde('Oii! Qual seria o pedido hoje? ☺️', [{ id: 'view_menu', title: '📋 Cardápio' }]));
    render(<TestarOBotSecao />);
    escrever('oi');
    expect(await screen.findByText(/Qual seria o pedido hoje/)).toBeInTheDocument();
    expect(screen.getByText('oi')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '📋 Cardápio' })).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/automation/unified/process/', {
      store_id: 'uuid-1', message: 'oi', historico: [],
    });
  });

  it('tocar no botão manda o toque com o que já foi dito', async () => {
    post
      .mockResolvedValueOnce(responde('Oii!', [{ id: 'view_menu', title: '📋 Cardápio' }]))
      .mockResolvedValueOnce(responde('Aqui está nosso cardápio 😋'));
    render(<TestarOBotSecao />);
    escrever('oi');
    fireEvent.click(await screen.findByRole('button', { name: '📋 Cardápio' }));
    expect(await screen.findByText(/Aqui está nosso cardápio/)).toBeInTheDocument();
    expect(post).toHaveBeenLastCalledWith('/automation/unified/process/', {
      store_id: 'uuid-1',
      message: '📋 Cardápio',
      botao: { id: 'view_menu', title: '📋 Cardápio' },
      historico: [{ texto: 'oi' }],
    });
  });

  it('recomeçar limpa a conversa', async () => {
    post.mockResolvedValueOnce(responde('Oii!'));
    render(<TestarOBotSecao />);
    escrever('oi');
    await screen.findByText('Oii!');
    fireEvent.click(screen.getByRole('button', { name: /recomeçar/i }));
    expect(screen.queryByText('Oii!')).not.toBeInTheDocument();
  });

  it('falha de conexão aparece, sem fingir que o robô respondeu', async () => {
    post.mockRejectedValueOnce(new Error('rede'));
    render(<TestarOBotSecao />);
    escrever('oi');
    expect(await screen.findByRole('alert')).toHaveTextContent(/não consegui falar com o robô/i);
  });

  it('botão do catálogo aparece mas não é tocável', async () => {
    post.mockResolvedValueOnce(responde('Aqui está nosso cardápio 😋', [], { acao: 'Ver catálogo' }));
    render(<TestarOBotSecao />);
    escrever('cardápio');
    expect(await screen.findByText('Ver catálogo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ver catálogo' })).not.toBeInTheDocument();
  });

  it('atalhos começam a conversa', async () => {
    post.mockResolvedValueOnce(responde('Oii!'));
    render(<TestarOBotSecao />);
    fireEvent.click(screen.getByRole('button', { name: 'Oi' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/automation/unified/process/', {
      store_id: 'uuid-1', message: 'Oi', historico: [],
    }));
  });
});
