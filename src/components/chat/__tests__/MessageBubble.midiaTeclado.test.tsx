import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MessageBubble, MessageBubbleProps } from '../MessageBubble';

const base: MessageBubbleProps = {
  id: 'm1',
  direction: 'inbound',
  messageType: 'image',
  status: 'delivered',
  mediaUrl: 'https://cdn.example.com/foto.jpg',
  createdAt: '2026-07-04T12:00:00Z',
};

describe('MessageBubble — mídia abre pelo teclado', () => {
  it.each([
    ['image', /abrir imagem/i],
    ['video', /abrir vídeo/i],
    ['document', /abrir documento/i],
  ])('%s é um botão focável que abre com Enter e Espaço', async (tipo, nome) => {
    const onMediaClick = jest.fn();
    render(
      <MessageBubble
        {...base}
        messageType={tipo}
        fileName="contrato.pdf"
        onMediaClick={onMediaClick}
      />
    );
    const botao = screen.getByRole('button', { name: nome });
    botao.focus();
    expect(botao).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onMediaClick).toHaveBeenCalledTimes(1);
    await userEvent.keyboard(' ');
    expect(onMediaClick).toHaveBeenCalledTimes(2);
    fireEvent.click(botao);
    expect(onMediaClick).toHaveBeenCalledTimes(3);
  });
});
