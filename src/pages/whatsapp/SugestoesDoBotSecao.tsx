/**
 * "Sugestões" — o que o atendimento aprendeu sozinho, esperando o dono.
 *
 * Saem só de conversas que viraram pedido pelo WhatsApp sem atendente, e só
 * da resposta do bot. Nada entra na IA antes de aprovado: até 06/10 o
 * extraído sozinho ia direto para o prompt e ensinava promoção velha,
 * resposta de erro e conversa pessoal.
 *
 * 14/12: aprovar é um toque — a resposta sugerida entra como está. Mexer no
 * texto antes continua possível pelo lápis. Aprovada, ela vai para "Exemplos
 * de resposta", onde dá para desligar, editar ou remover.
 */
import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PencilIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

import {
  Button,
  FalhaAoCarregar,
  Modal,
  ModalBody,
  ModalFooter,
  Secao,
  TableSkeleton,
  TextoQueAbre,
  Textarea,
} from '../../components/ui';
import { conhecimentoService, type Conhecimento } from '../../services/atendimentoBot';
import { useStore } from '../../hooks/useStore';
import { estadoDaLista } from '../../utils/estadoDaLista';

export const SugestoesDoBotSecao: React.FC = () => {
  const { storeId, storeSlug } = useStore();
  const loja = storeSlug || storeId || '';
  const queryClient = useQueryClient();
  const [editando, setEditando] = useState<{ item: Conhecimento; resposta: string } | null>(null);
  const [aprovando, setAprovando] = useState<string | null>(null);

  const chave = ['conhecimento-sugestoes', loja];
  const consulta = useQuery({
    queryKey: chave,
    queryFn: () => conhecimentoService.listarSugestoes(loja),
    enabled: !!loja,
  });
  const itens = consulta.data ?? [];
  const estado = estadoDaLista({
    temDados: consulta.data !== undefined,
    buscando: consulta.isFetching,
    falhou: consulta.isError,
    quantidade: itens.length,
  });

  const tirar = (id: string) =>
    queryClient.setQueryData<Conhecimento[]>(chave, (atual) => (atual ?? []).filter((i) => i.id !== id));

  /** `true` quando entrou na IA — o modal de edição só fecha assim. */
  const aprovar = async (item: Conhecimento, resposta: string): Promise<boolean> => {
    setAprovando(item.id);
    try {
      await conhecimentoService.aprovar(loja, item.id, resposta.trim());
      tirar(item.id);
      // "Exemplos de resposta" ganhou um item.
      void queryClient.invalidateQueries({ queryKey: ['conhecimento', loja] });
      toast.success('Aprovada: a IA passa a responder assim.');
      return true;
    } catch {
      toast.error('Não consegui aprovar. Tente de novo.');
      return false;
    } finally {
      setAprovando(null);
    }
  };

  const aprovarEditada = async () => {
    if (!editando) return;
    if (await aprovar(editando.item, editando.resposta)) setEditando(null);
  };

  const descartar = async (c: Conhecimento) => {
    try {
      await conhecimentoService.apagar(loja, c.id);
      tirar(c.id);
    } catch {
      toast.error('Não consegui descartar.');
    }
  };

  return (
    <>
      <Secao titulo="Sugestões" contador={consulta.data !== undefined ? itens.length : undefined}>
        {estado === 'falhou' ? (
          <FalhaAoCarregar titulo="Não consegui carregar as sugestões." onTentarDeNovo={() => void consulta.refetch()} />
        ) : estado === 'carregando' ? (
          <TableSkeleton rows={2} columns={2} />
        ) : estado === 'vazio' ? (
          // Compacto: a aba continua com "Não entendeu" logo embaixo, e um
          // vazio de meia tela empurraria o trabalho de verdade para fora.
          <p className="text-sm text-fg-muted-token">Nenhuma sugestão por enquanto.</p>
        ) : (
          <ul className="-my-3 divide-y divide-border-token">
            {itens.map((c) => (
              <li key={c.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-fg-token">{c.example_input}</p>
                  <TextoQueAbre texto={c.example_response} className="mt-0.5 text-fg-muted-token" />
                </div>
                <div className="flex shrink-0 items-center gap-1 sm:pt-0.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Editar antes de aprovar: ${c.example_input}`}
                    title="Editar antes de aprovar"
                    disabled={aprovando === c.id}
                    onClick={() => setEditando({ item: c, resposta: c.example_response })}
                  >
                    <PencilIcon className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" disabled={aprovando === c.id} onClick={() => void descartar(c)}>
                    Descartar
                  </Button>
                  <Button size="sm" isLoading={aprovando === c.id} onClick={() => void aprovar(c, c.example_response)}>
                    Aprovar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Modal isOpen={editando !== null} onClose={() => setEditando(null)} title="Aprovar resposta" size="md">
        {editando && (
          <>
            <ModalBody className="space-y-4">
              <p className="text-sm font-medium text-fg-token">{editando.item.example_input}</p>
              <Textarea
                label="A IA responde"
                rows={5}
                value={editando.resposta}
                onChange={(e) => setEditando({ ...editando, resposta: e.target.value })}
                maxLength={1000}
              />
            </ModalBody>
            <ModalFooter>
              <Button variant="ghost" onClick={() => setEditando(null)}>Cancelar</Button>
              <Button
                onClick={() => void aprovarEditada()}
                isLoading={aprovando === editando.item.id}
                disabled={!editando.resposta.trim()}
              >
                Aprovar
              </Button>
            </ModalFooter>
          </>
        )}
      </Modal>
    </>
  );
};

export default SugestoesDoBotSecao;
