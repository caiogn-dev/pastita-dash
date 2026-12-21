/**
 * TabelaIndexada — o molde M3 inteiro numa peça: abas de visão com contagem →
 * UMA barra (busca + filtros + densidade) → tabela densa → barra de ações em
 * massa → linha que abre a gaveta.
 *
 * Montada sobre `AbasDeVisao` e `Tabela` (que segue sendo a tabela do painel:
 * cartões no celular, vazio, falha e paginação). O que ela soma:
 *   - **seleção**: caixa por linha, "selecionar todas" (com estado parcial),
 *     Shift+clique para intervalo; com ≥1 marcada aparece a barra de ações em
 *     massa, colada no rodapé da tela; Esc limpa. Só age sobre o que está na
 *     tela — trocar de aba ou buscar tira da seleção o que sumiu;
 *   - **densidade** confortável (linha de 44px) / compacta (36px), lembrada
 *     no aparelho com `chaveDaDensidade`;
 *   - **busca** com `/` de qualquer lugar da tela; busca sem resultado diz
 *     "Nada encontrado" com "Limpar busca" (e não o vazio de "nenhum cadastro");
 *   - **tabela numa folha** (papel sobre balcão, Comanda), cabeçalho em frase, números
 *     tabulares (`numero` na coluna).
 *
 * Quem filtra é a página (no servidor ou na memória): a tabela só mostra
 * `itens` e avisa `onBuscar`/`onMudarAba`.
 *
 *   <TabelaIndexada
 *     rotulo="Clientes"
 *     abas={[{ id: 'todos', rotulo: 'Todos', contagem: 120 }, { id: 'parando', rotulo: 'Parando', contagem: 4, tom: 'atencao' }]}
 *     abaAtiva={aba} onMudarAba={setAba}
 *     busca={busca} onBuscar={setBusca}
 *     filtros={<FiltroRapido … />}
 *     itens={visiveis} chave={(c) => c.id} rotuloDaLinha={(c) => `Abrir ${c.nome}`}
 *     colunas={[{ chave: 'nome', cabecalho: 'Nome', render: (c) => c.nome },
 *               { chave: 'gasto', cabecalho: 'Gasto', numero: true, render: (c) => formatCurrency(c.gasto) }]}
 *     onAbrir={(c) => detalhe.abrir(c.id)} idAberto={detalhe.id}
 *     acoesEmMassa={(marcados, limpar) => <Button size="sm" onClick={() => mandarCupom(marcados).then(limpar)}>Mandar cupom</Button>}
 *     carregando={estado === 'carregando'} falhou={estado === 'falhou'} onTentarDeNovo={refetch}
 *     vazio={{ titulo: 'Nenhum cliente ainda', acao: <Button onClick={novo}>Cadastrar cliente</Button> }}
 *     chaveDaDensidade="clientes"
 *   />
 */
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Bars3Icon, Bars4Icon } from '@heroicons/react/24/outline';

import { cn } from '../../utils/cn';
import { AbasDeVisao, type AbaDeVisao } from './AbasDeVisao';
import { Button } from './Button';
import { EsqueletoDe } from './EsqueletoDe';
import { SearchInput } from './input';
import { Segmentado } from './Segmentado';
import { Tabela, type DensidadeDaTabela, type TabelaProps } from './Tabela';
import { useAtalho } from '../../hooks/useAtalho';

export interface TabelaIndexadaProps<T, A extends string = string>
  extends Omit<TabelaProps<T>, 'selecao' | 'densidade' | 'moldura' | 'className'> {
  /** Nome da lista para leitor de tela e para os rótulos: "Clientes". */
  rotulo: string;

  /** Visões salvas (recortes da mesma lista) com a contagem de cada uma. */
  abas?: AbaDeVisao<A>[];
  abaAtiva?: A;
  onMudarAba?: (id: A) => void;

  /** Texto da busca. Presente com `onBuscar` = campo na barra, com `/` para focar. */
  busca?: string;
  onBuscar?: (texto: string) => void;
  /** Padrão: "Buscar". */
  placeholderDaBusca?: string;
  /** Filtros da barra, depois da busca: `FiltroRapido`, `Select`, chips. */
  filtros?: React.ReactNode;
  /** Na ponta direita da barra (Exportar). O botão principal da tela mora no `PageShell`. */
  acoesDaBarra?: React.ReactNode;

  /**
   * Presente = linhas com caixa de seleção. Recebe os itens marcados (só os
   * que estão na tela) e o `limpar`; devolve os botões da barra em massa.
   */
  acoesEmMassa?: (selecionados: T[], limpar: () => void) => React.ReactNode;
  /** Seleção controlada pela página (opcional — sem isto a tabela guarda sozinha). */
  selecionados?: ReadonlySet<string>;
  onSelecionar?: (ids: Set<string>) => void;

  /** Densidade controlada (opcional). */
  densidade?: DensidadeDaTabela;
  onMudarDensidade?: (densidade: DensidadeDaTabela) => void;
  /** Lembra a densidade escolhida neste aparelho, por tabela. */
  chaveDaDensidade?: string;
  className?: string;
}

const OPCOES_DE_DENSIDADE = [
  { valor: 'confortavel' as const, rotulo: 'Confortável', icone: <Bars3Icon className="h-4 w-4" /> },
  { valor: 'compacta' as const, rotulo: 'Compacta', icone: <Bars4Icon className="h-4 w-4" /> },
];

const chaveGuardada = (chave: string) => `painel:tabela:${chave}:densidade`;

function densidadeGuardada(chave?: string): DensidadeDaTabela | null {
  if (!chave) return null;
  try {
    const v = window.localStorage.getItem(chaveGuardada(chave));
    return v === 'compacta' || v === 'confortavel' ? v : null;
  } catch {
    return null; // navegação privada sem storage
  }
}

export function TabelaIndexada<T, A extends string = string>({
  rotulo,
  abas,
  abaAtiva,
  onMudarAba,
  busca,
  onBuscar,
  placeholderDaBusca = 'Buscar',
  filtros,
  acoesDaBarra,
  acoesEmMassa,
  selecionados,
  onSelecionar,
  densidade,
  onMudarDensidade,
  chaveDaDensidade,
  className,
  // Da Tabela
  itens,
  chave,
  carregando = false,
  vazio,
  ...daTabela
}: TabelaIndexadaProps<T, A>) {
  const idDoPainel = useId();
  const buscaRef = useRef<HTMLInputElement>(null);

  // ── Seleção (controlada ou própria) ──
  const [selecaoPropria, setSelecaoPropria] = useState<Set<string>>(() => new Set());
  const selecao = selecionados ?? selecaoPropria;
  const mudarSelecao = (proxima: Set<string>) => {
    if (!selecionados) setSelecaoPropria(proxima);
    onSelecionar?.(proxima);
  };
  const limpar = () => mudarSelecao(new Set());
  const marcados = useMemo(() => itens.filter((i) => selecao.has(chave(i))), [itens, selecao, chave]);

  // Ação em massa age só sobre o que está na tela: trocar de aba ou buscar
  // tira da seleção o que sumiu (senão "Excluir 3" apagaria gente invisível).
  const idsNaTela = itens.map(chave).join('\u0000');
  useEffect(() => {
    if (selecao.size === 0) return;
    const naTela = new Set(idsNaTela ? idsNaTela.split('\u0000') : []);
    const podada = new Set(Array.from(selecao).filter((id) => naTela.has(id)));
    if (podada.size !== selecao.size) mudarSelecao(podada);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsNaTela]);

  // ── Densidade (controlada, guardada ou confortável) ──
  const [densidadePropria, setDensidadePropria] = useState<DensidadeDaTabela>(
    () => densidadeGuardada(chaveDaDensidade) ?? 'confortavel',
  );
  const densidadeAtual = densidade ?? densidadePropria;
  const mudarDensidade = (d: DensidadeDaTabela) => {
    if (!densidade) setDensidadePropria(d);
    if (chaveDaDensidade) {
      try {
        window.localStorage.setItem(chaveGuardada(chaveDaDensidade), d);
      } catch {
        /* sem storage: vale só nesta visita */
      }
    }
    onMudarDensidade?.(d);
  };

  // ── Atalhos ──
  const comBusca = Boolean(onBuscar);
  useAtalho('/', () => buscaRef.current?.focus(), { descricao: `Buscar em ${rotulo}`, ativo: comBusca });
  useAtalho('Escape', limpar, { descricao: 'Limpar seleção', ativo: marcados.length > 0 });

  // Busca sem resultado não é "nenhum cadastro": diz o que buscou e desfaz.
  const textoBuscado = busca?.trim() ?? '';
  const vazioAgora =
    textoBuscado && onBuscar
      ? {
          titulo: `Nada encontrado para "${textoBuscado}"`,
          acao: (
            <Button variant="outline" size="sm" onClick={() => onBuscar('')}>
              Limpar busca
            </Button>
          ),
        }
      : vazio;

  const n = marcados.length;
  const abaAtual = abas?.find((a) => a.id === abaAtiva);

  return (
    <section aria-label={rotulo} className={cn('flex min-w-0 flex-col gap-3', className)}>
      {abas && abas.length > 0 && abaAtiva !== undefined && onMudarAba && (
        <AbasDeVisao abas={abas} ativa={abaAtiva} onMudar={onMudarAba} ariaLabel={`Visões de ${rotulo}`} idDoPainel={idDoPainel} />
      )}

      {(comBusca || filtros || acoesDaBarra) && (
        <div className="flex flex-wrap items-center gap-2">
          {comBusca && (
            <div className="w-full sm:w-72">
              <SearchInput
                ref={buscaRef}
                size="sm"
                value={busca ?? ''}
                onChange={(e) => onBuscar?.(e.target.value)}
                placeholder={`${placeholderDaBusca} ( / )`}
                aria-label={`Buscar em ${rotulo}`}
                aria-keyshortcuts="/"
              />
            </div>
          )}
          {filtros}
          <div className="ml-auto flex items-center gap-2">
            {acoesDaBarra}
            <Segmentado
              rotulo="Densidade da tabela"
              tamanho="sm"
              soIcone
              opcoes={OPCOES_DE_DENSIDADE}
              valor={densidadeAtual}
              onChange={mudarDensidade}
              className="w-auto max-md:hidden"
            />
          </div>
        </div>
      )}

      <div
        id={idDoPainel}
        role={abas && abas.length > 0 ? 'tabpanel' : undefined}
        aria-label={abaAtual ? abaAtual.rotulo : undefined}
        aria-busy={carregando || undefined}
      >
        {carregando && itens.length === 0 ? (
          <EsqueletoDe
            molde="tabela"
            apenasLinhas
            colunas={daTabela.colunas.length}
            rotulo={`Carregando ${rotulo.toLowerCase()}`}
          />
        ) : (
          <Tabela<T>
            {...daTabela}
            itens={itens}
            chave={chave}
            carregando={carregando}
            vazio={vazioAgora}
            // Comanda (15/12): papel sobre balcão — a lista fica numa folha,
            // como a de Clientes. A tabela plana era da direção "Passe".
            densidade={densidadeAtual}
            selecao={acoesEmMassa ? { selecionados: selecao, onMudar: mudarSelecao } : undefined}
          />
        )}
      </div>

      {/* Anúncio da seleção: a região existe antes de a barra aparecer, senão o leitor não fala. */}
      <p className="sr-only" aria-live="polite">
        {n > 0 ? `${n} ${n === 1 ? 'selecionado' : 'selecionados'}` : ''}
      </p>

      {acoesEmMassa && n > 0 && (
        <div
          role="region"
          aria-label="Ações em massa"
          className="superficie sticky bottom-4 z-20 flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 shadow-flutuante"
        >
          <span className="flex items-center gap-2 text-body font-semibold tabular-nums text-fg-token">
            <span aria-hidden className="h-2 w-2 rounded-pill bg-brand" />
            {n} {n === 1 ? 'selecionado' : 'selecionados'}
          </span>
          <div className="flex flex-wrap items-center gap-2">{acoesEmMassa(marcados, limpar)}</div>
          <Button variant="ghost" size="sm" className="ml-auto" onClick={limpar} title="Esc">
            Limpar seleção
          </Button>
        </div>
      )}
    </section>
  );
}

TabelaIndexada.displayName = 'TabelaIndexada';

export default TabelaIndexada;
