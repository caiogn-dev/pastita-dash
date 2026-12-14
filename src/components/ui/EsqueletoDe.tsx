/**
 * EsqueletoDe — o "carregando" de cada molde do redesign, com a forma da tela
 * que vem (regra 7 da DIRECAO: nada de spinner de página).
 *
 * Quarenta páginas trocavam a tela inteira por `<Loading/>` e a página
 * "piscava": cabeçalho some, spinner no meio do nada, tudo pula quando o dado
 * chega. O esqueleto ocupa o MESMO lugar que o conteúdo vai ocupar — abas,
 * barra, linhas de 44px, colunas — então nada salta.
 *
 *   if (estado === 'carregando') return <EsqueletoDe molde="tabela" rotulo="Carregando clientes" />;
 *
 * Moldes (PLANO §3): `tabela` M3 · `quadro` M2 (o `EsqueletoDoQuadro`) ·
 * `editor` M6 · `central` M1 · `configuracoes` M7 · `mestre-detalhe` M4 ·
 * `gaveta` (o corpo de uma `GavetaDeDetalhe`).
 */
import React from 'react';

import { cn } from '../../utils/cn';
import { EsqueletoDoQuadro } from './EsqueletoDoQuadro';
import { BarraDeEsqueleto as Barra } from './skeleton';

export type MoldeDeEsqueleto =
  | 'tabela'
  | 'quadro'
  | 'editor'
  | 'central'
  | 'configuracoes'
  | 'mestre-detalhe'
  | 'gaveta';

export interface EsqueletoDeProps {
  molde: MoldeDeEsqueleto;
  /** Nome para leitor de tela: "Carregando clientes". */
  rotulo?: string;
  /** Linhas da tabela/lista. */
  linhas?: number;
  /** Colunas da tabela ou do quadro. */
  colunas?: number;
  /** Mestre-detalhe: desenha a coluna de contexto da direita. Padrão: true. */
  comContexto?: boolean;
  /** Tabela: só cabeçalho e linhas — abas e barra de busca já estão na tela (`TabelaIndexada`). */
  apenasLinhas?: boolean;
  className?: string;
}

// Larguras que se repetem em ciclo: colunas de tamanhos diferentes leem como
// tabela; todas iguais leem como listra.
const LARGURAS = ['w-40', 'w-24', 'w-16', 'w-20', 'w-12', 'w-28'];
const largura = (i: number) => LARGURAS[i % LARGURAS.length];

const Status: React.FC<{ rotulo: string; molde: MoldeDeEsqueleto; className?: string; children: React.ReactNode }> = ({
  rotulo,
  molde,
  className,
  children,
}) => (
  <div role="status" aria-live="polite" aria-busy="true" aria-label={rotulo} data-molde={molde} className={className}>
    {children}
  </div>
);

/** Rótulo em cima, controle embaixo — o campo de formulário. */
const Campo: React.FC<{ rotulo?: string }> = ({ rotulo = 'w-28' }) => (
  <div className="flex flex-col gap-2">
    <Barra className={cn('h-3', rotulo)} />
    <Barra className="h-10 w-full" />
  </div>
);

/** Linha de lista com duas linhas de texto e um valor à direita. */
const LinhaDeLista: React.FC<{ i: number; comAvatar?: boolean }> = ({ i, comAvatar = false }) => (
  <div className="flex items-center gap-3 py-3">
    {comAvatar && <Barra className="h-8 w-8 shrink-0 rounded-pill" />}
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <Barra className={cn('h-3.5', largura(i))} />
      <Barra className={cn('h-3', largura(i + 2))} />
    </div>
    <Barra className="h-3.5 w-14 shrink-0" />
  </div>
);

const Tabela: React.FC<{ linhas: number; colunas: number; apenasLinhas: boolean }> = ({ linhas, colunas, apenasLinhas }) => (
  <div className="flex flex-col gap-4">
    {!apenasLinhas && (
      <>
        <div className="flex gap-6 border-b border-border-token pb-3">
          {[0, 1, 2, 3].map((i) => <Barra key={i} className={cn('h-4', largura(i + 1))} />)}
        </div>
        <div className="flex items-center gap-2">
          <Barra className="h-10 w-full max-w-xs" />
          <Barra className="h-8 w-24 max-sm:hidden" />
          <Barra className="h-8 w-20 max-sm:hidden" />
          <Barra className="ml-auto h-9 w-20 max-md:hidden" />
        </div>
      </>
    )}
    <div>
      <div className="flex h-10 items-center gap-6 border-b border-border-token px-4">
        {Array.from({ length: colunas }).map((_, c) => (
          <Barra key={c} className={cn('h-3', c === 0 ? 'w-24' : 'w-16', c >= 3 && 'max-md:hidden')} />
        ))}
      </div>
      {Array.from({ length: linhas }).map((_, l) => (
        <div key={l} data-testid="esqueleto-linha" className="flex h-11 items-center gap-6 border-b border-border-token px-4">
          {Array.from({ length: colunas }).map((__, c) => (
            <Barra key={c} className={cn('h-3.5', largura(l + c), c >= 3 && 'max-md:hidden')} />
          ))}
        </div>
      ))}
    </div>
  </div>
);

const Editor: React.FC = () => (
  <div className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)_21rem]">
    <div className="flex flex-col gap-1 max-lg:hidden">
      {Array.from({ length: 7 }).map((_, i) => <Barra key={i} className="h-9 w-full" />)}
    </div>
    <Barra className="h-[60vh] w-full rounded-xl" />
    <div className="flex flex-col gap-5">
      {['w-24', 'w-32', 'w-20', 'w-28', 'w-24'].map((w, i) => <Campo key={i} rotulo={w} />)}
    </div>
  </div>
);

const Central: React.FC<{ linhas: number }> = ({ linhas }) => (
  <div className="flex flex-col gap-8">
    <div className="flex flex-wrap gap-2">
      {[0, 1, 2].map((i) => <Barra key={i} className="h-10 w-40" />)}
    </div>
    <div className="grid grid-cols-4 divide-x divide-border-token max-lg:grid-cols-2 max-lg:gap-y-6">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex flex-col gap-2 px-5 first:pl-0">
          <Barra className="h-3 w-24" />
          <Barra className="h-9 w-28" />
          <Barra className="h-3 w-20" />
        </div>
      ))}
    </div>
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex flex-col divide-y divide-border-token">
        <Barra className="mb-2 h-5 w-40" />
        {Array.from({ length: linhas }).map((_, i) => <LinhaDeLista key={i} i={i} comAvatar />)}
      </div>
      <div className="flex flex-col gap-3 max-lg:hidden">
        <Barra className="h-5 w-32" />
        {[0, 1, 2, 3].map((i) => <Barra key={i} className="h-12 w-full" />)}
      </div>
    </div>
  </div>
);

const Configuracoes: React.FC = () => (
  <div className="grid gap-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
    <div className="flex flex-col gap-1 max-lg:hidden">
      {Array.from({ length: 6 }).map((_, i) => <Barra key={i} className="h-9 w-full" />)}
    </div>
    <div className="flex max-w-xl flex-col gap-6">
      <Barra className="h-6 w-48" />
      {['w-28', 'w-36', 'w-24', 'w-32', 'w-28'].map((w, i) => <Campo key={i} rotulo={w} />)}
    </div>
  </div>
);

const MestreDetalhe: React.FC<{ linhas: number; comContexto: boolean }> = ({ linhas, comContexto }) => (
  <div
    className={cn(
      'grid gap-6',
      comContexto ? 'lg:grid-cols-[20rem_minmax(0,1fr)_21rem]' : 'lg:grid-cols-[20rem_minmax(0,1fr)]',
    )}
  >
    <div className="flex flex-col">
      <Barra className="mb-2 h-10 w-full" />
      <div className="flex flex-col divide-y divide-border-token">
        {Array.from({ length: linhas }).map((_, i) => <LinhaDeLista key={i} i={i} />)}
      </div>
    </div>
    <div className="flex flex-col gap-4 max-lg:hidden">
      <Barra className="h-7 w-64" />
      <Barra className="h-3.5 w-40" />
      <Barra className="mt-4 h-40 w-full rounded-xl" />
      <Barra className="h-24 w-full rounded-xl" />
    </div>
    {comContexto && (
      <div className="flex flex-col gap-3 max-lg:hidden">
        <Barra className="h-5 w-24" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center justify-between gap-3">
            <Barra className="h-3.5 w-20" />
            <Barra className={cn('h-3.5', largura(i))} />
          </div>
        ))}
        <Barra className="mt-4 h-12 w-full" />
      </div>
    )}
  </div>
);

const CorpoDaGaveta: React.FC = () => (
  <div className="flex flex-col gap-6">
    <div className="grid grid-cols-3 gap-4">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex flex-col gap-2">
          <Barra className="h-3 w-16" />
          <Barra className="h-6 w-20" />
        </div>
      ))}
    </div>
    <div className="flex flex-col divide-y divide-border-token">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-3 py-3">
          <Barra className="h-3.5 w-24" />
          <Barra className={cn('h-3.5', largura(i))} />
        </div>
      ))}
    </div>
    <Barra className="h-24 w-full rounded-xl" />
  </div>
);

export const EsqueletoDe: React.FC<EsqueletoDeProps> = ({
  molde,
  rotulo = 'Carregando',
  linhas,
  colunas,
  comContexto = true,
  apenasLinhas = false,
  className,
}) => {
  if (molde === 'quadro') {
    return <EsqueletoDoQuadro colunas={colunas} rotulo={rotulo} className={className} />;
  }
  return (
    <Status rotulo={rotulo} molde={molde} className={cn('w-full', className)}>
      {molde === 'tabela' && <Tabela linhas={linhas ?? 8} colunas={colunas ?? 5} apenasLinhas={apenasLinhas} />}
      {molde === 'editor' && <Editor />}
      {molde === 'central' && <Central linhas={linhas ?? 6} />}
      {molde === 'configuracoes' && <Configuracoes />}
      {molde === 'mestre-detalhe' && <MestreDetalhe linhas={linhas ?? 8} comContexto={comContexto} />}
      {molde === 'gaveta' && <CorpoDaGaveta />}
    </Status>
  );
};

EsqueletoDe.displayName = 'EsqueletoDe';

export default EsqueletoDe;
