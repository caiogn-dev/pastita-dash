/**
 * Tempo real × busca ativa.
 *
 * 16/12: com a busca aberta, toda mensagem nova de QUALQUER cliente punha a
 * conversa dele no topo do resultado — gente que não tem nada a ver com o
 * termo. Com a fila do WhatsApp escoando, a lista "pulava" sem parar.
 */
import { useChatStore } from '../chatStore';
import type { Conversation } from '../../types';

const conv = (id: string, nome: string): Conversation =>
  ({
    id,
    account: 'acc-1',
    phone_number: `+55639999${id}`,
    contact_name: nome,
    status: 'active',
    mode: 'auto',
    unread_count: 0,
    last_message_at: '2026-12-16T10:00:00Z',
  } as unknown as Conversation);

describe('chatStore — conversa nova do tempo real com busca ativa', () => {
  beforeEach(() => {
    useChatStore.getState().reset();
    useChatStore.getState().setConversations([conv('a', 'Ana Paula')]);
  });

  it('sem busca, conversa nova entra na lista', () => {
    useChatStore.getState().upsertConversation(conv('b', 'Roberto'));
    expect(useChatStore.getState().conversations.map((c) => c.id).sort()).toEqual(['a', 'b']);
  });

  it('com busca, conversa que não está no resultado NÃO entra', () => {
    useChatStore.getState().setBuscaDaLista('ana');
    useChatStore.getState().upsertConversation(conv('b', 'Roberto'));
    expect(useChatStore.getState().conversations.map((c) => c.id)).toEqual(['a']);
  });

  it('com busca, conversa que já está no resultado continua sendo atualizada', () => {
    useChatStore.getState().setBuscaDaLista('ana');
    useChatStore.getState().upsertConversation({ ...conv('a', 'Ana Paula'), unread_count: 3 });
    expect(useChatStore.getState().conversations[0].unread_count).toBe(3);
  });

  it('reset limpa a busca', () => {
    useChatStore.getState().setBuscaDaLista('ana');
    useChatStore.getState().reset();
    expect(useChatStore.getState().buscaDaLista).toBe('');
  });
});
