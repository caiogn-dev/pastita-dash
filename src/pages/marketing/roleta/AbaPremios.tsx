/**
 * Aba Prêmios: cada prêmio é uma fatia da roda. A lista mostra a chance de
 * cada um (o peso sobre a soma dos pesos dos ativos) e a cor da fatia na
 * prévia, para o lojista ligar a linha à fatia sem contar.
 *
 * Sem prêmio nenhum, a aba mostra as 6 sugestões prontas e grava todas num
 * clique — quem grava é o servidor.
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { PencilIcon, PlusIcon, TrashIcon } from '@heroicons/react/24/outline';

import {
  Aviso, Button, RowActions, Secao, Switch, Tabela, type ColunaDaTabela,
} from '../../../components/ui';
import type { PremioDaRoleta } from '../../../services/roleta';
import { cn } from '../../../utils/cn';
import { paletaDaRoda } from './coresDaRoda';
import { EditorDePremio } from './EditorDePremio';
import {
  MAXIMO_DE_PREMIOS, SUGESTOES_DA_ROLETA, chancesDosPremios, descreverPremio, formatarChance,
} from './regrasDaRoleta';
import type { EstadoDaRoleta } from './useRoleta';

export interface AbaPremiosProps {
  premios: EstadoDaRoleta['premios'];
  /** A roleta está ligada (gravado): sem prêmio ativo ela some do cardápio. */
  ligada: boolean;
  fatiasDaPrevia: string[];
  primaria?: string | null;
  secundaria?: string | null;
}

interface Linha { premio: PremioDaRoleta; indice: number }

const CHANCES_DAS_SUGESTOES = chancesDosPremios(SUGESTOES_DA_ROLETA.map((s) => ({ ...s, ativo: true })));

export const AbaPremios: React.FC<AbaPremiosProps> = ({ premios: p, ligada, fatiasDaPrevia, primaria, secundaria }) => {
  const { lista, chances, editor } = p;

  // Editor fechou (salvou ou cancelou): o foco volta para "Adicionar prêmio",
  // e não para o fim da página, onde o formulário sumiu.
  const botaoAdicionar = useRef<HTMLButtonElement>(null);
  const editorEstavaAberto = useRef(Boolean(editor));
  useEffect(() => {
    if (editorEstavaAberto.current && !editor) botaoAdicionar.current?.focus({ preventScroll: true });
    editorEstavaAberto.current = Boolean(editor);
  }, [editor]);

  // Cor de cada linha = cor da fatia na roda (só os ativos têm fatia).
  const coresDasLinhas = useMemo(() => {
    const ativos = lista.filter((x) => x.ativo).length;
    const { fatias } = paletaDaRoda(ativos, primaria, secundaria);
    let fatia = 0;
    return lista.map((x) => (x.ativo ? fatias[fatia++]?.fundo : undefined));
  }, [lista, primaria, secundaria]);

  const editorAberto = editor && (
    <EditorDePremio
      key={editor.indice ?? 'novo'}
      novo={editor.indice === null}
      rascunho={editor.rascunho}
      erros={editor.erros}
      chance={p.chanceDoEditor}
      salvando={p.salvando}
      onMudar={p.mudarEditor}
      onSalvar={() => void p.salvarEditor()}
      onCancelar={p.cancelarEditor}
      fatiasDaPrevia={fatiasDaPrevia}
      primaria={primaria}
      secundaria={secundaria}
    />
  );

  if (lista.length === 0) {
    return editorAberto || (
      <Secao
        titulo="Nenhum prêmio na roleta"
        acoes={(
          <Button ref={botaoAdicionar} variant="outline" size="sm" leftIcon={<PlusIcon className="h-4 w-4" />} onClick={p.novo}>
            Adicionar prêmio
          </Button>
        )}
      >
        <ul aria-label="Sugestões de prêmios" className="divide-y divide-border-token">
          {SUGESTOES_DA_ROLETA.map((s, i) => (
            <li key={s.texto_fatia} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-fg-token">{s.texto_fatia}</p>
                <p className="text-caption text-fg-muted-token">{descreverPremio(s)}</p>
              </div>
              <span className="shrink-0 text-sm tabular-nums text-fg-muted-token">
                {formatarChance(CHANCES_DAS_SUGESTOES[i])}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-end">
          <Button onClick={() => void p.usarSugestoes()} isLoading={p.usandoSugestoes}>
            Usar estas sugestões
          </Button>
        </div>
      </Secao>
    );
  }

  const noLimite = lista.length >= MAXIMO_DE_PREMIOS;
  const semAtivo = !lista.some((x) => x.ativo);

  const colunas: ColunaDaTabela<Linha>[] = [
    {
      chave: 'fatia',
      cabecalho: 'Fatia',
      render: ({ premio, indice }) => (
        <span className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden
            className={cn('h-3.5 w-3.5 shrink-0 rounded-full', !coresDasLinhas[indice] && 'border border-dashed border-border-input')}
            style={coresDasLinhas[indice] ? { backgroundColor: coresDasLinhas[indice] } : undefined}
          />
          <span className="truncate font-semibold">{premio.texto_fatia}</span>
        </span>
      ),
    },
    {
      chave: 'premio',
      cabecalho: 'Prêmio',
      render: ({ premio }) => <span className="text-fg-muted-token">{descreverPremio(premio)}</span>,
    },
    {
      chave: 'chance',
      cabecalho: 'Chance',
      alinhamento: 'direita',
      classe: 'tabular-nums',
      render: ({ indice }) => formatarChance(chances[indice]),
    },
    {
      chave: 'ativo',
      cabecalho: 'Ativo',
      render: ({ premio, indice }) => (
        <Switch
          rotulo={`Prêmio ${premio.texto_fatia} ativo`}
          ligado={premio.ativo}
          desabilitado={p.salvando}
          onMudar={(ativo) => void p.alternar(indice, ativo)}
        />
      ),
    },
    {
      chave: 'acoes',
      cabecalho: 'Ações',
      alinhamento: 'direita',
      render: ({ premio, indice }) => (
        <RowActions
          rotulo={`Ações do prêmio ${premio.texto_fatia}`}
          acoes={[
            { rotulo: 'Editar', icone: <PencilIcon className="h-4 w-4" />, onClick: () => p.editar(indice) },
            {
              rotulo: 'Excluir',
              icone: <TrashIcon className="h-4 w-4" />,
              destrutiva: true,
              desabilitada: p.salvando,
              onClick: () => void p.excluir(indice),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <>
      {ligada && semAtivo && <Aviso tom="atencao" titulo="Sem prêmio ativo, a roleta não aparece no cardápio" />}
      {editorAberto}
      <Secao
        titulo="Prêmios"
        contador={lista.length}
        acoes={(
          <Button
            ref={botaoAdicionar}
            size="sm"
            leftIcon={<PlusIcon className="h-4 w-4" />}
            onClick={p.novo}
            disabled={noLimite || Boolean(editor)}
            title={noLimite ? `Até ${MAXIMO_DE_PREMIOS} prêmios` : undefined}
          >
            Adicionar prêmio
          </Button>
        )}
      >
        <Tabela<Linha>
          itens={lista.map((premio, indice) => ({ premio, indice }))}
          chave={({ premio, indice }) => premio.id || String(indice)}
          rotuloDaLinha={({ premio }) => premio.texto_fatia}
          classeDaLinha={({ indice }) => (editor?.indice === indice ? 'bg-brand-soft' : '')}
          colunas={colunas}
        />
      </Secao>
    </>
  );
};

AbaPremios.displayName = 'AbaPremios';

export default AbaPremios;
