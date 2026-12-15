/**
 * GavetaDeDetalhe — a ficha que abre ao lado da tabela (molde M3), sobre a
 * `Gaveta` do kit (diálogo, Esc, Tab preso, foco devolvido, modal por cima).
 *
 * O que ela soma, uma vez só (estava escrito à mão em Clientes):
 *   - **URL própria** `?abrir=<id>` (`useDetalheNaUrl`): link direto abre a
 *     ficha, F5 mantém, Voltar fecha;
 *   - **J/K** (e os botões ↑ ↓ do cabeçalho) andam pela lista na ordem da tela,
 *     sem fechar — e calam quando um "Excluir?" abre por cima ou o cursor está
 *     num campo;
 *   - **largura de trabalho** 480–560px (cresce com a tela), cabeçalho com
 *     título, ações e fechar; corpo que rola; rodapé opcional;
 *   - **carregando / falhou** no corpo, sem a gaveta piscar.
 *
 * Fica fechada (não renderiza nada) enquanto a URL não tiver o parâmetro.
 *
 *   const detalhe = useDetalheNaUrl();
 *   const cliente = clientes.find((c) => c.id === detalhe.id);
 *   <TabelaIndexada … onAbrir={(c) => detalhe.abrir(c.id)} idAberto={detalhe.id} />
 *   <GavetaDeDetalhe ids={visiveis.map((c) => c.id)} titulo={cliente?.nome ?? 'Cliente'} carregando={!cliente}>
 *     {cliente && <FichaDoCliente cliente={cliente} />}
 *   </GavetaDeDetalhe>
 */
import React, { useEffect, useRef } from 'react';
import { ChevronDownIcon, ChevronUpIcon, XMarkIcon } from '@heroicons/react/24/outline';

import { cn } from '../../utils/cn';
import { Gaveta } from './Gaveta';
import { EsqueletoDe } from './EsqueletoDe';
import { FalhaAoCarregar } from './FalhaAoCarregar';
import { useAtalho } from '../../hooks/useAtalho';
import { useDetalheNaUrl } from '../../hooks/useDetalheNaUrl';

export interface GavetaDeDetalheProps {
  /** Os ids na ORDEM DA TELA (aba, busca e ordenação aplicadas): J/K anda por eles. */
  ids: string[];
  /** Parâmetro da URL. Padrão: `abrir`. Duas gavetas na mesma tela = dois parâmetros. */
  parametro?: string;
  /** Título do cabeçalho e nome do diálogo: o nome do cliente, "Pedido #1234". */
  titulo: string;
  /** Linha de baixo do título: "Cliente desde mar/2025". */
  subtitulo?: React.ReactNode;
  /** Antes do título: avatar, foto. */
  inicio?: React.ReactNode;
  /** Ações do cabeçalho, antes de ↑ ↓ ✕ (um `RowActions`, um botão). */
  acoes?: React.ReactNode;
  /** Barra de baixo, fixa: o botão principal da ficha. */
  rodape?: React.ReactNode;
  /** O registro ainda não chegou: esqueleto no corpo. */
  carregando?: boolean;
  /** A busca do registro falhou: erro com "Tentar de novo" no corpo. */
  falhou?: boolean;
  onTentarDeNovo?: () => void;
  /** O corpo. Como função, recebe o id aberto. */
  children: React.ReactNode | ((id: string) => React.ReactNode);
  /** Avisado ao fechar (a URL já é limpa pela gaveta). */
  onFechar?: () => void;
  className?: string;
}

const BotaoDoCabecalho: React.FC<{
  rotulo: string;
  atalho?: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ rotulo, atalho, disabled, onClick, children }) => (
  <button
    type="button"
    aria-label={rotulo}
    aria-keyshortcuts={atalho}
    title={atalho ? `${rotulo} (${atalho})` : rotulo}
    disabled={disabled}
    onClick={onClick}
    className={cn(
      'flex h-10 w-10 items-center justify-center rounded-md text-fg-muted-token transition-colors',
      'hover:bg-surface-2 hover:text-fg-token',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
      'disabled:pointer-events-none disabled:opacity-40',
    )}
  >
    {children}
  </button>
);

export const GavetaDeDetalhe: React.FC<GavetaDeDetalheProps> = ({
  ids,
  parametro = 'abrir',
  titulo,
  subtitulo,
  inicio,
  acoes,
  rodape,
  carregando = false,
  falhou = false,
  onTentarDeNovo,
  children,
  onFechar,
  className,
}) => {
  const detalhe = useDetalheNaUrl(parametro);
  const { id } = detalhe;
  const corpoRef = useRef<HTMLDivElement>(null);

  const indice = id ? ids.indexOf(id) : -1;
  const anterior = indice > 0 ? ids[indice - 1] : null;
  const proximo = indice >= 0 && indice < ids.length - 1 ? ids[indice + 1] : null;

  const fechar = () => {
    if (detalhe.fechar()) onFechar?.();
  };

  // J/K pertencem à gaveta: valem com ela por cima de tudo, calam com um
  // modal por cima dela (via `camada`).
  useAtalho('j', () => { if (proximo) detalhe.trocar(proximo); }, {
    descricao: 'Próximo da lista', grupo: 'Ficha aberta', camada: corpoRef, ativo: Boolean(id),
  });
  useAtalho('k', () => { if (anterior) detalhe.trocar(anterior); }, {
    descricao: 'Anterior da lista', grupo: 'Ficha aberta', camada: corpoRef, ativo: Boolean(id),
  });
  // A `Gaveta` já fecha com Esc; este registro põe o Esc no `?` (o fechar
  // ignora a segunda chamada do mesmo Esc).
  useAtalho('Escape', fechar, {
    descricao: 'Fechar', grupo: 'Ficha aberta', camada: corpoRef, ativo: Boolean(id), aoDigitar: true,
  });

  // Outro item: o corpo volta ao topo (senão J abre a ficha seguinte no meio).
  useEffect(() => {
    if (corpoRef.current) corpoRef.current.scrollTop = 0;
  }, [id]);

  if (!id) return null;

  const corpo = carregando ? (
    <EsqueletoDe molde="gaveta" rotulo={`Carregando ${titulo}`} />
  ) : falhou ? (
    <FalhaAoCarregar titulo="Não foi possível abrir" onTentarDeNovo={onTentarDeNovo} />
  ) : typeof children === 'function' ? (
    children(id)
  ) : (
    children
  );

  return (
    <Gaveta ariaLabel={titulo} onClose={fechar} className={cn('max-w-[clamp(30rem,36vw,35rem)]', className)}>
      <header className="flex items-start gap-3 border-b border-border-token py-3 pl-5 pr-3">
        {inicio && <div className="shrink-0 pt-1">{inicio}</div>}
        <div className="min-w-0 flex-1 py-1.5">
          <h2 className="truncate text-lead font-semibold text-fg-token">{titulo}</h2>
          {subtitulo && <div className="truncate text-caption text-fg-muted-token">{subtitulo}</div>}
        </div>
        <div className="flex shrink-0 items-center">
          {acoes}
          {ids.length > 1 && indice >= 0 && (
            <>
              <BotaoDoCabecalho rotulo="Anterior da lista" atalho="K" disabled={!anterior} onClick={() => anterior && detalhe.trocar(anterior)}>
                <ChevronUpIcon className="h-5 w-5" />
              </BotaoDoCabecalho>
              <BotaoDoCabecalho rotulo="Próximo da lista" atalho="J" disabled={!proximo} onClick={() => proximo && detalhe.trocar(proximo)}>
                <ChevronDownIcon className="h-5 w-5" />
              </BotaoDoCabecalho>
            </>
          )}
          <BotaoDoCabecalho rotulo="Fechar" atalho="Esc" onClick={fechar}>
            <XMarkIcon className="h-5 w-5" />
          </BotaoDoCabecalho>
        </div>
      </header>
      {/* Quem usa leitor de tela ouve o nome do item novo a cada J/K. */}
      <p className="sr-only" aria-live="polite">{titulo}</p>
      <div ref={corpoRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
        {corpo}
      </div>
      {rodape && !carregando && !falhou && (
        <footer className="flex items-center justify-end gap-2 border-t border-border-token px-5 py-3">{rodape}</footer>
      )}
    </Gaveta>
  );
};

GavetaDeDetalhe.displayName = 'GavetaDeDetalhe';

export default GavetaDeDetalhe;
