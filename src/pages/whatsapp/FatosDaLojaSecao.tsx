/**
 * "Fatos da loja" — o que a IA pode afirmar. Mora na aba "O que ele sabe".
 *
 * Guardados em `store.metadata.bot_fatos`; o backend injeta no prompt com a
 * ordem "o que não está aqui, diga que vai confirmar". O PATCH substitui o
 * metadata inteiro: o resto vai junto.
 *
 * 14/12: cada fato é um parágrafo de instrução para a IA, e a tabela virava
 * parede de texto. Agora é lista: o tema é um selo no começo da linha (não
 * uma coluna), o fato aparece em duas linhas e abre inteiro ali mesmo.
 */
import React, { useEffect, useState } from 'react';
import { PlusIcon } from '@heroicons/react/24/outline';

import {
  Badge,
  Button,
  EmptyState,
  Modal,
  ModalBody,
  ModalFooter,
  RowActions,
  Secao,
  Select,
  Switch,
  TextoQueAbre,
  Textarea,
} from '../../components/ui';
import { updateStore } from '../../services/storesApi';
import { useStore } from '../../hooks/useStore';
import { useRootStore } from '../../stores/rootStore';
import {
  CHAVE_FATOS,
  LIMITE_DO_FATO,
  TEMAS_DE_FATO,
  lerFatos,
  rotuloDoTema,
  validarFato,
  type FatoDoBot,
  type TemaDeFato,
} from './fatosDoBot';

/** O começo do fato, para nome de controle: o parágrafo inteiro seria lido a cada botão. */
const comeco = (texto: string) => (texto.length > 60 ? `${texto.slice(0, 60).trimEnd()}…` : texto);

interface Edicao {
  indice: number; // -1 = novo
  tema: TemaDeFato;
  texto: string;
}

export const FatosDaLojaSecao: React.FC = () => {
  const { storeId, store } = useStore();
  const [fatos, setFatos] = useState<FatoDoBot[]>(() => lerFatos(store?.metadata));
  const [edicao, setEdicao] = useState<Edicao | null>(null);
  const [erroDoForm, setErroDoForm] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    setFatos(lerFatos(store?.metadata));
  }, [store?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const gravar = async (novos: FatoDoBot[]): Promise<boolean> => {
    if (!storeId) return false;
    setSalvando(true);
    setErro('');
    try {
      const salva = await updateStore(storeId, {
        metadata: { [CHAVE_FATOS]: novos },
      });
      const { stores, setStores } = useRootStore.getState();
      setStores(stores.map((s) => (s.id === salva.id ? { ...s, ...salva } : s)));
      setFatos(novos);
      return true;
    } catch {
      setErro('Não consegui salvar. Os fatos continuam como estavam.');
      return false;
    } finally {
      setSalvando(false);
    }
  };

  const abrir = (indice: number) => {
    const f = indice >= 0 ? fatos[indice] : { tema: 'produtos' as TemaDeFato, texto: '' };
    setErroDoForm('');
    setEdicao({ indice, tema: f.tema, texto: f.texto });
  };

  const salvarEdicao = async () => {
    if (!edicao) return;
    const fato: FatoDoBot = { tema: edicao.tema, texto: edicao.texto.trim(), ativo: edicao.indice >= 0 ? fatos[edicao.indice].ativo : true };
    const problema = validarFato(fato, fatos, edicao.indice);
    if (problema) {
      setErroDoForm(problema);
      return;
    }
    const novos = edicao.indice >= 0 ? fatos.map((f, i) => (i === edicao.indice ? fato : f)) : [...fatos, fato];
    if (await gravar(novos)) setEdicao(null);
  };

  const ligar = (indice: number, ativo: boolean) => {
    void gravar(fatos.map((f, i) => (i === indice ? { ...f, ativo } : f)));
  };

  const remover = (indice: number) => {
    void gravar(fatos.filter((_, i) => i !== indice));
  };

  const exemplo = TEMAS_DE_FATO.find((t) => t.valor === edicao?.tema)?.exemplo;

  return (
    <>
      <Secao
        titulo="Fatos da loja"
        contador={fatos.length}
        acoes={(
          <Button leftIcon={<PlusIcon className="h-4 w-4" />} onClick={() => abrir(-1)} disabled={salvando}>
            Novo fato
          </Button>
        )}
      >
        {erro && <p role="alert" className="mb-3 text-sm text-danger-token">{erro}</p>}
        {fatos.length === 0 ? (
          <EmptyState
            titulo="A IA ainda não tem fatos da loja"
            acao={<Button size="sm" onClick={() => abrir(-1)}>Escrever o primeiro fato</Button>}
          />
        ) : (
          <ul className="-my-3 divide-y divide-border-token">
            {fatos.map((f, indice) => (
              <li key={`${indice}-${f.texto}`} className="flex items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <TextoQueAbre
                    texto={f.texto}
                    antes={<Badge tone="neutral" size="sm" className="mr-2 align-middle">{rotuloDoTema(f.tema)}</Badge>}
                    className={f.ativo ? undefined : 'text-fg-muted-token line-through'}
                  />
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Switch ligado={f.ativo} onMudar={(v) => ligar(indice, v)} rotulo={`Usar o fato: ${comeco(f.texto)}`} desabilitado={salvando} />
                  <RowActions
                    rotulo={`Ações do fato: ${comeco(f.texto)}`}
                    acoes={[
                      { rotulo: 'Editar', onClick: () => abrir(indice) },
                      { rotulo: 'Remover', onClick: () => remover(indice), destrutiva: true },
                    ]}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Modal
        isOpen={edicao !== null}
        onClose={() => setEdicao(null)}
        title={edicao && edicao.indice >= 0 ? 'Editar fato' : 'Novo fato'}
        size="md"
      >
        {edicao && (
          <>
            <ModalBody className="space-y-4">
              <Select
                rotulo="Tema"
                opcoes={TEMAS_DE_FATO.map((t) => ({ valor: t.valor, rotulo: t.rotulo }))}
                valor={edicao.tema}
                onMudar={(v) => setEdicao({ ...edicao, tema: v as TemaDeFato })}
              />
              <Textarea
                label="Fato"
                rows={5}
                value={edicao.texto}
                onChange={(e) => setEdicao({ ...edicao, texto: e.target.value })}
                hint={exemplo ? `Escreva como afirmação. Exemplo: “${exemplo}”` : 'Escreva como afirmação.'}
                maxLength={LIMITE_DO_FATO}
              />
              {erroDoForm && <p role="alert" className="text-sm text-danger-token">{erroDoForm}</p>}
            </ModalBody>
            <ModalFooter>
              <Button variant="ghost" onClick={() => setEdicao(null)}>Cancelar</Button>
              <Button onClick={salvarEdicao} isLoading={salvando}>Salvar fato</Button>
            </ModalFooter>
          </>
        )}
      </Modal>
    </>
  );
};
