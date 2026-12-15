/**
 * AbasDeVisao — as abas de uma tabela indexada (molde M3), com a contagem de
 * cada grupo.
 *
 * Diferente de `PageTabs` (seções de uma página, aba na URL, um painel por
 * aba): aqui as abas são RECORTES da mesma lista, e a página decide onde a
 * escolha mora. Diferente de `PeriodChips` (janela de tempo): a contagem é a
 * promessa da aba — "Parando 4" diz o que vai aparecer antes do clique —, então
 * zero aparece e número desconhecido não aparece ("0" enquanto carrega leria
 * como "ninguém").
 *
 * `tom` pinta a contagem quando ela pede ação (acima de zero): o olho acha
 * "Parando 4" no meio da linha sem ler as outras abas.
 *
 * Teclado do padrão tablist: só a aba ativa entra no Tab; setas, Home e End
 * trocam de aba e levam o foco junto.
 */
import React, { useEffect, useRef } from 'react';

import { cn } from '../../utils/cn';

export interface AbaDeVisao<T extends string = string> {
  id: T;
  rotulo: string;
  /** Ausente = ainda não se sabe; a aba fica sem número. */
  contagem?: number;
  /** Cor da contagem quando ela é maior que zero. */
  tom?: 'neutro' | 'atencao' | 'perigo';
  /** Aba sem número que pede olho ("Pagamento" com saldo aberto): ponto + o motivo para leitor de tela. */
  ponto?: { tom: 'atencao' | 'perigo'; motivo: string };
  /** `id` do painel desta aba, quando cada aba tem o seu. Padrão: `idDoPainel`. */
  controla?: string;
}

export interface AbasDeVisaoProps<T extends string = string> {
  abas: AbaDeVisao<T>[];
  ativa: T;
  onMudar: (id: T) => void;
  ariaLabel: string;
  /** `id` do conteúdo que as abas recortam (aria-controls). */
  idDoPainel?: string;
  /** Na mesma linha, à direita: a busca da lista. */
  fim?: React.ReactNode;
  className?: string;
}

const TOM_DA_CONTAGEM = {
  neutro: 'bg-surface-2 text-fg-muted-token',
  atencao: 'bg-warning-soft text-warning-token',
  perigo: 'bg-danger-soft text-danger-token',
} as const;

export function AbasDeVisao<T extends string = string>({
  abas,
  ativa,
  onMudar,
  ariaLabel,
  idDoPainel,
  fim,
  className,
}: AbasDeVisaoProps<T>) {
  const refs = useRef<Partial<Record<string, HTMLButtonElement | null>>>({});
  // Só a navegação por teclado leva o foco junto. O clique já deixa o foco
  // onde a pessoa clicou, e a troca vinda de fora (link, voltar) não deve
  // roubar o foco de quem está digitando na busca.
  const focarNaProxima = useRef(false);

  useEffect(() => {
    if (!focarNaProxima.current) return;
    focarNaProxima.current = false;
    refs.current[ativa]?.focus();
  }, [ativa]);

  const ir = (indice: number) => {
    const alvo = abas[(indice + abas.length) % abas.length];
    if (!alvo) return;
    focarNaProxima.current = true;
    onMudar(alvo.id);
  };

  const aoTeclar = (e: React.KeyboardEvent) => {
    const i = abas.findIndex((a) => a.id === ativa);
    const destino = {
      ArrowRight: i + 1,
      ArrowLeft: i - 1,
      Home: 0,
      End: abas.length - 1,
    }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    ir(destino);
  };

  if (!abas.length) return null;

  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-border-token', className)}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        onKeyDown={aoTeclar}
        className="-mb-px flex min-w-0 gap-1 overflow-x-auto"
      >
        {abas.map((aba) => {
          const selecionada = aba.id === ativa;
          const pedeAcao = aba.tom && aba.tom !== 'neutro' && (aba.contagem ?? 0) > 0;
          return (
            <button
              key={aba.id}
              ref={(el) => { refs.current[aba.id] = el; }}
              type="button"
              role="tab"
              aria-selected={selecionada}
              aria-controls={aba.controla ?? idDoPainel}
              tabIndex={selecionada ? 0 : -1}
              onClick={() => onMudar(aba.id)}
              className={cn(
                'flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5',
                'text-body font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand',
                selecionada
                  ? 'border-brand text-brand-ink'
                  : 'border-transparent text-fg-muted-token hover:text-fg-token',
              )}
            >
              {aba.rotulo}
              {aba.ponto && (
                <>
                  <span aria-hidden className={cn('h-2 w-2 rounded-pill', aba.ponto.tom === 'perigo' ? 'bg-[var(--danger)]' : 'bg-[var(--warning)]')} />
                  <span className="sr-only">({aba.ponto.motivo})</span>
                </>
              )}
              {typeof aba.contagem === 'number' && (
                <span
                  className={cn(
                    'min-w-[1.5rem] rounded-pill px-1.5 py-0.5 text-center text-xs font-bold tabular-nums',
                    pedeAcao ? TOM_DA_CONTAGEM[aba.tom!] : selecionada ? 'bg-brand-soft text-brand-ink' : TOM_DA_CONTAGEM.neutro,
                  )}
                >
                  {aba.contagem}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {fim && <div className="flex items-center gap-2 pb-2 max-sm:w-full">{fim}</div>}
    </div>
  );
}

AbasDeVisao.displayName = 'AbasDeVisao';

export default AbasDeVisao;
