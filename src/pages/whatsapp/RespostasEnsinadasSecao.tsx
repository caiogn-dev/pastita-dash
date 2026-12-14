/**
 * "Exemplos de resposta" (até 26/10, "Respostas ensinadas") — pergunta → resposta que o dono ensinou à IA.
 *
 * Nascem na aba Ensinar ("Ensinar a resposta" de uma mensagem que o bot não
 * entendeu, ou uma sugestão aprovada) ou aqui, do zero. A IA recebe como
 * exemplo de bom atendimento: vale para a mesma dúvida escrita de outro
 * jeito, não só para o texto exato.
 *
 * 14/12: lista no mesmo molde dos fatos, ao lado deles na aba "O que ele
 * sabe" — a pergunta numa linha, a resposta em duas, inteira com um toque.
 */
import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PlusIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

import {
  Button,
  EmptyState,
  FalhaAoCarregar,
  Modal,
  ModalBody,
  ModalFooter,
  RowActions,
  Secao,
  Switch,
  TableSkeleton,
  TextoQueAbre,
  Textarea,
} from '../../components/ui';
import { conhecimentoService, type Conhecimento } from '../../services/atendimentoBot';
import { useStore } from '../../hooks/useStore';
import { estadoDaLista } from '../../utils/estadoDaLista';

interface Edicao {
  id: string | null; // null = nova
  pergunta: string;
  resposta: string;
}

export const RespostasEnsinadasSecao: React.FC = () => {
  const { storeId, storeSlug } = useStore();
  const loja = storeSlug || storeId || '';
  const queryClient = useQueryClient();
  const [edicao, setEdicao] = useState<Edicao | null>(null);
  const [erroDoForm, setErroDoForm] = useState('');
  const [salvando, setSalvando] = useState(false);

  const chave = ['conhecimento', loja];
  const consulta = useQuery({
    queryKey: chave,
    queryFn: () => conhecimentoService.listar(loja),
    enabled: !!loja,
  });
  const itens = consulta.data ?? [];
  const estado = estadoDaLista({
    temDados: consulta.data !== undefined,
    buscando: consulta.isFetching,
    falhou: consulta.isError,
    quantidade: itens.length,
  });

  const atualizar = (lista: Conhecimento[]) => queryClient.setQueryData<Conhecimento[]>(chave, lista);

  const abrir = (c?: Conhecimento) => {
    setErroDoForm('');
    setEdicao({ id: c?.id ?? null, pergunta: c?.example_input ?? '', resposta: c?.example_response ?? '' });
  };

  const salvar = async () => {
    if (!edicao) return;
    const pergunta = edicao.pergunta.trim();
    const resposta = edicao.resposta.trim();
    if (!pergunta || !resposta) {
      setErroDoForm('Preencha a pergunta e a resposta.');
      return;
    }
    setSalvando(true);
    try {
      if (edicao.id) {
        const salvo = await conhecimentoService.editar(loja, edicao.id, { example_input: pergunta, example_response: resposta });
        atualizar(itens.map((i) => (i.id === salvo.id ? salvo : i)));
        toast.success('Resposta atualizada.');
      } else {
        const criado = await conhecimentoService.criar(loja, { example_input: pergunta, example_response: resposta });
        atualizar([criado, ...itens]);
        toast.success('Pronto: a IA aprendeu essa resposta.');
      }
      setEdicao(null);
    } catch (e) {
      const msg = (e as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setErroDoForm(msg || 'Não consegui salvar. Tente de novo.');
    } finally {
      setSalvando(false);
    }
  };

  const ligar = async (c: Conhecimento, ativo: boolean) => {
    try {
      const salvo = await conhecimentoService.editar(loja, c.id, { is_active: ativo });
      atualizar(itens.map((i) => (i.id === salvo.id ? salvo : i)));
    } catch {
      toast.error('Não consegui mudar. A resposta continua como estava.');
    }
  };

  const remover = async (c: Conhecimento) => {
    try {
      await conhecimentoService.apagar(loja, c.id);
      atualizar(itens.filter((i) => i.id !== c.id));
      toast.success('Resposta removida.');
    } catch {
      toast.error('Não consegui remover.');
    }
  };

  return (
    <>
      <Secao
        titulo="Exemplos de resposta"
        contador={consulta.data !== undefined ? itens.length : undefined}
        acoes={(
          <Button leftIcon={<PlusIcon className="h-4 w-4" />} onClick={() => abrir()}>
            Nova resposta
          </Button>
        )}
      >
        {estado === 'falhou' ? (
          <FalhaAoCarregar titulo="Não consegui carregar as respostas." onTentarDeNovo={() => void consulta.refetch()} />
        ) : estado === 'carregando' ? (
          <TableSkeleton rows={3} columns={2} />
        ) : estado === 'vazio' ? (
          <EmptyState titulo="Nenhuma resposta ensinada" />
        ) : (
          <ul className="-my-3 divide-y divide-border-token">
            {itens.map((c) => (
              <li key={c.id} className="flex items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className={c.is_active ? 'text-sm font-medium text-fg-token' : 'text-sm font-medium text-fg-muted-token line-through'}>
                    {c.example_input}
                  </p>
                  <TextoQueAbre texto={c.example_response} className="mt-0.5 text-fg-muted-token" />
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Switch ligado={c.is_active} onMudar={(v) => void ligar(c, v)} rotulo={`Usar a resposta para: ${c.example_input}`} />
                  <RowActions
                    rotulo={`Ações da resposta: ${c.example_input}`}
                    acoes={[
                      { rotulo: 'Editar', onClick: () => abrir(c) },
                      { rotulo: 'Remover', onClick: () => void remover(c), destrutiva: true },
                    ]}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Modal isOpen={edicao !== null} onClose={() => setEdicao(null)} title={edicao?.id ? 'Editar resposta' : 'Nova resposta'} size="md">
        {edicao && (
          <>
            <ModalBody className="space-y-4">
              <Textarea
                label="Quando perguntarem"
                rows={2}
                value={edicao.pergunta}
                onChange={(e) => setEdicao({ ...edicao, pergunta: e.target.value })}
               
                maxLength={300}
              />
              <Textarea
                label="A IA responde"
                rows={4}
                value={edicao.resposta}
                onChange={(e) => setEdicao({ ...edicao, resposta: e.target.value })}
                maxLength={1000}
              />
              {erroDoForm && <p role="alert" className="text-sm text-danger-token">{erroDoForm}</p>}
            </ModalBody>
            <ModalFooter>
              <Button variant="ghost" onClick={() => setEdicao(null)}>Cancelar</Button>
              <Button onClick={() => void salvar()} isLoading={salvando}>Salvar resposta</Button>
            </ModalFooter>
          </>
        )}
      </Modal>
    </>
  );
};
