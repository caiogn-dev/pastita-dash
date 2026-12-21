import React, { useRef } from 'react';

import { cn } from '../../utils/cn';
import { EmptyState } from './EmptyState';
import { FalhaAoCarregar } from './FalhaAoCarregar';
import { Paginacao, PaginacaoProps } from './Paginacao';
import { linhaClicavel } from './RowActions';
import { TableSkeleton } from './skeleton';

export interface ColunaDaTabela<T> {
  chave: string;
  cabecalho: string;
  render: (item: T) => React.ReactNode;
  /** Alinhamento do conteúdo. Números pedem `direita` (padrão quando `numero`). */
  alinhamento?: 'esquerda' | 'direita' | 'centro';
  /**
   * Coluna de número (valor, quantidade, data): dígitos tabulares — 1.111 e
   * 8.888 ocupam a mesma largura e a coluna se lê de cima a baixo — e
   * alinhada à direita, a não ser que `alinhamento` diga outra coisa.
   */
  numero?: boolean;
  /** Não entra no cartão do celular — coluna de contexto, não de decisão. */
  soNoDesktop?: boolean;
  /**
   * Classes aplicadas ao `th` E ao `td` da coluna. É onde mora a largura e o
   * corte por faixa intermediária (`max-lg:hidden`): o cartão resolve o
   * celular, mas entre o celular e o monitor ainda há tablet.
   */
  classe?: string;
}

export interface TabelaProps<T> {
  itens: T[];
  colunas: ColunaDaTabela<T>[];
  chave: (item: T) => string;
  /** O que o leitor de tela anuncia na linha. Também é o nome da linha. */
  rotuloDaLinha: (item: T) => string;
  /** Presente = a linha inteira abre o item. Ausente = a linha é só leitura. */
  onAbrir?: (item: T) => void;
  /**
   * Classe por LINHA — o cancelado esmaecido, o atrasado marcado. Sem isso a
   * página precisa manter a própria `<tr>` só por causa de uma tonalidade.
   */
  classeDaLinha?: (item: T) => string;
  carregando?: boolean;
  /**
   * A linha do CELULAR, quando a tela tem uma leitura própria (nome + valor,
   * depois nº + estado). Ausente = ficha rótulo/valor montada das colunas —
   * serve para lista curta; para lista de trabalho ela é o desktop espremido
   * (8 colunas viram 4 linhas de formulário por item).
   */
  cartao?: (item: T) => React.ReactNode;
  vazio?: { titulo: string; descricao?: string; icone?: React.ReactNode; acao?: React.ReactNode };
  /**
   * A última busca falhou. Com a lista vazia, a tabela mostra um erro acionável
   * no lugar do `vazio` — senão o "nenhum resultado" vira o VAZIO ENGANOSO: diz
   * ao lojista que a loja não tem o dado quando foi a conexão que caiu. Com
   * itens em cache, a falha de um refetch não apaga o que ele já está lendo.
   */
  falhou?: boolean;
  /** Texto do erro mostrado quando `falhou` e a lista está vazia. */
  falha?: { titulo: string; descricao?: string };
  /** Presente = botão "Tentar novamente" no estado de falha. */
  onTentarDeNovo?: () => void;
  paginacao?: Omit<PaginacaoProps, 'className'>;
  /** `compacta` encolhe a linha de 44px para 36px (listas longas, monitor pequeno). */
  densidade?: DensidadeDaTabela;
  /**
   * Linhas com caixa de seleção (ações em massa). A tabela cuida do clique,
   * do Shift+clique (intervalo) e do "selecionar todas"; a página guarda o
   * conjunto. Ver `TabelaIndexada`, que monta a barra de ações.
   */
  selecao?: SelecaoDaTabela<T>;
  /** Id da linha aberta na gaveta ao lado: fica marcada. */
  idAberto?: string | null;
  /**
   * `false` = tabela plana, direto na página (fio entre linhas, sem caixa em
   * volta) — o padrão do redesign ("Passe"). Padrão: `true`, a caixa de antes.
   */
  moldura?: boolean;
  className?: string;
}

export type DensidadeDaTabela = 'confortavel' | 'compacta';

export interface SelecaoDaTabela<T = unknown> {
  /** Ids selecionados (pela `chave`). */
  selecionados: ReadonlySet<string>;
  onMudar: (selecionados: Set<string>) => void;
  /** Nome da caixa da linha. Padrão: "Selecionar: <rótulo da linha>". */
  rotulo?: (item: T) => string;
}

/** Altura da linha e respiro da célula por densidade (DIRECAO: linha de 44px). */
const DENSIDADE: Record<DensidadeDaTabela, { linha: string; celula: string }> = {
  confortavel: { linha: 'h-11', celula: 'py-2' },
  compacta: { linha: 'h-9', celula: 'py-1' },
};

/** Caixa de seleção do kit: alvo de 40px na célula, foco de ouro. */
const CaixaDeSelecao: React.FC<{
  marcada: boolean;
  parcial?: boolean;
  rotulo: string;
  onAlternar: (e: React.MouseEvent<HTMLInputElement>) => void;
}> = ({ marcada, parcial = false, rotulo, onAlternar }) => (
  <input
    type="checkbox"
    aria-label={rotulo}
    checked={marcada}
    ref={(el) => { if (el) el.indeterminate = parcial; }}
    onChange={() => {}}
    onClick={(e) => {
      // A linha é clicável: marcar não pode abrir o item.
      e.stopPropagation();
      onAlternar(e);
    }}
    onKeyDown={(e) => e.stopPropagation()}
    className="h-4 w-4 cursor-pointer rounded-sm border-border-input accent-[var(--brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
  />
);

const ALINHA = {
  esquerda: 'text-left',
  direita: 'text-right',
  centro: 'text-center',
} as const;

/**
 * A tabela do painel.
 *
 * No desktop é uma `<table>`; no celular são cartões montados da MESMA
 * definição de coluna. Era essa a falta que levava cada página a escrever a
 * lista duas vezes — e as duas versões sempre acabavam divergindo.
 */
export function Tabela<T>({
  itens,
  colunas,
  chave,
  rotuloDaLinha,
  onAbrir,
  classeDaLinha,
  carregando = false,
  vazio,
  cartao,
  falhou = false,
  falha,
  onTentarDeNovo,
  paginacao,
  densidade = 'confortavel',
  selecao,
  idAberto,
  moldura = true,
  className,
}: TabelaProps<T>) {
  // Âncora do Shift+clique: a última linha marcada/desmarcada à mão.
  const ancora = useRef<string | null>(null);

  if (carregando && itens.length === 0) {
    return <TableSkeleton rows={5} columns={colunas.length} />;
  }

  // Falhou e sem nada em cache: erro acionável, nunca o "vazio" confiante.
  // Vem antes do vazio e depois do carregando — a mesma ordem de `estadoDaLista`:
  // o retry põe a busca de volta em voo, e aí é esqueleto, não o erro que saiu.
  if (falhou && itens.length === 0) {
    return (
      <FalhaAoCarregar
        titulo={falha?.titulo ?? 'Não foi possível carregar a lista'}
        descricao={falha?.descricao}
        onTentarDeNovo={onTentarDeNovo}
      />
    );
  }

  // Vazio só quando a resposta já chegou: piscar "nenhum resultado" durante o
  // carregamento faz o operador acreditar que a loja não tem o dado.
  if (itens.length === 0) {
    return vazio ? (
      <EmptyState
        titulo={vazio.titulo}
        descricao={vazio.descricao}
        icone={vazio.icone}
        acao={vazio.acao}
      />
    ) : null;
  }

  const noCartao = colunas.filter((c) => !c.soNoDesktop);
  const dens = DENSIDADE[densidade];
  const alinhar = (c: ColunaDaTabela<T>) => ALINHA[c.alinhamento ?? (c.numero ? 'direita' : 'esquerda')];

  // ── Seleção ──
  const ids = itens.map(chave);
  const marcadas = selecao ? ids.filter((id) => selecao.selecionados.has(id)).length : 0;
  const todas = marcadas > 0 && marcadas === ids.length;
  const rotuloDaCaixa = (item: T) => selecao?.rotulo?.(item) ?? `Selecionar: ${rotuloDaLinha(item)}`;

  const alternarTodas = () => {
    if (!selecao) return;
    const proxima = new Set(selecao.selecionados);
    ids.forEach((id) => (todas ? proxima.delete(id) : proxima.add(id)));
    ancora.current = null;
    selecao.onMudar(proxima);
  };

  const alternar = (id: string, intervalo: boolean) => {
    if (!selecao) return;
    const proxima = new Set(selecao.selecionados);
    const marcar = !proxima.has(id);
    const de = ancora.current ? ids.indexOf(ancora.current) : -1;
    if (intervalo && de >= 0) {
      // Shift+clique: do último marcado até aqui, no mesmo sentido do clique.
      const ate = ids.indexOf(id);
      ids.slice(Math.min(de, ate), Math.max(de, ate) + 1).forEach((i) => (marcar ? proxima.add(i) : proxima.delete(i)));
    } else if (marcar) {
      proxima.add(id);
    } else {
      proxima.delete(id);
    }
    ancora.current = id;
    selecao.onMudar(proxima);
  };

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {/* ── Celular: cartões ── */}
      <div data-testid="tabela-cartoes" className="flex flex-col gap-3 md:hidden">
        {itens.map((item) => {
          const id = chave(item);
          const abrir = onAbrir ? linhaClicavel(() => onAbrir(item), rotuloDaLinha(item)) : {};
          const marcada = selecao?.selecionados.has(id) ?? false;
          return (
            <div
              key={id}
              {...abrir}
              aria-current={idAberto === id ? 'true' : undefined}
              className={cn(
                'superficie',
                cartao ? 'px-4 py-3' : 'p-4',
                onAbrir && (abrir as { className?: string }).className,
                marcada && 'bg-brand-soft',
                idAberto === id && 'ring-1 ring-brand',
                classeDaLinha?.(item),
              )}
            >
              <div className="flex items-start gap-3">
                {selecao && (
                  <span className="flex h-6 items-center">
                    <CaixaDeSelecao marcada={marcada} rotulo={rotuloDaCaixa(item)} onAlternar={(e) => alternar(id, e.shiftKey)} />
                  </span>
                )}
                {cartao ? (
                  <div className="min-w-0 flex-1">{cartao(item)}</div>
                ) : (
                <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-3 gap-y-2">
                  {noCartao.map((coluna) => (
                    <div key={coluna.chave} className="min-w-0">
                      <dt className="text-caption text-fg-muted-token">{coluna.cabecalho}</dt>
                      <dd className={cn('mt-0.5 truncate text-body text-fg-token', coluna.numero && 'tabular-nums')}>
                        {coluna.render(item)}
                      </dd>
                    </div>
                  ))}
                </dl>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Desktop: tabela ── */}
      <div className={cn('max-md:hidden overflow-x-auto', moldura && 'rounded-xl border border-border-token')}>
        <table className="w-full">
          <thead className={cn('border-b border-border-token', moldura && 'bg-surface-2')}>
            <tr>
              {selecao && (
                <th scope="col" className="w-10 py-2 pl-4 pr-0 text-left">
                  <CaixaDeSelecao
                    marcada={todas}
                    parcial={marcadas > 0 && !todas}
                    rotulo={todas ? 'Desmarcar todas' : 'Selecionar todas'}
                    onAlternar={alternarTodas}
                  />
                </th>
              )}
              {colunas.map((coluna) => (
                <th
                  key={coluna.chave}
                  scope="col"
                  // Rótulo é frase (DIRECAO 14/12): sem caixa alta, sem tracking.
                  className={cn(
                    'whitespace-nowrap px-4 py-2.5 text-caption font-medium text-fg-muted-token',
                    alinhar(coluna),
                    coluna.classe,
                  )}
                >
                  {coluna.cabecalho}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={cn('divide-y divide-border-token', moldura && 'bg-surface')}>
            {itens.map((item) => {
              const id = chave(item);
              const marcada = selecao?.selecionados.has(id) ?? false;
              const aberto = idAberto === id;
              return (
                <tr
                  key={id}
                  {...(onAbrir
                    ? linhaClicavel(() => onAbrir(item), rotuloDaLinha(item))
                    : { 'aria-label': rotuloDaLinha(item) })}
                  aria-current={aberto ? 'true' : undefined}
                  className={cn(
                    dens.linha,
                    onAbrir && linhaClicavel(() => {}, '').className,
                    marcada && 'bg-brand-soft hover:bg-brand-soft',
                    // A linha da ficha aberta ao lado: fio de ouro na borda.
                    aberto && 'bg-surface-2 shadow-[inset_3px_0_0_var(--brand)]',
                    classeDaLinha?.(item),
                  )}
                >
                  {selecao && (
                    <td className={cn('w-10 pl-4 pr-0', dens.celula)}>
                      <CaixaDeSelecao marcada={marcada} rotulo={rotuloDaCaixa(item)} onAlternar={(e) => alternar(id, e.shiftKey)} />
                    </td>
                  )}
                  {colunas.map((coluna) => (
                    <td
                      key={coluna.chave}
                      className={cn(
                        'px-4 text-body text-fg-token',
                        dens.celula,
                        alinhar(coluna),
                        coluna.numero && 'tabular-nums',
                        coluna.classe,
                      )}
                    >
                      {coluna.render(item)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {paginacao && <Paginacao {...paginacao} />}
    </div>
  );
}

Tabela.displayName = 'Tabela';
