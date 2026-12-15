/**
 * ColunaDeContexto — a coluna da direita que mostra o objeto como ele está e
 * o botão que segue (moldes M4 e M5). Extraída do aside do Novo pedido.
 *
 * Desktop (lg+): coluna grudada no topo da área que rola (`sticky top-4` — a
 * barra do painel fica FORA dessa área, então top-4 já é "embaixo da barra"),
 * com teto de altura: cabeçalho e linhas ficam, o corpo rola por dentro, e o
 * botão principal nunca sai da tela.
 *
 * Celular (< lg): vira uma barra fixa no rodapé com um resumo ("Total
 * R$ 54,00") e o botão. Tocar no resumo abre o resto (linhas e corpo) por
 * cima da barra. Um espaçador atrás da barra impede que ela cubra o fim da
 * página. Dentro de um modal, `noCelular="grudada"`: `fixed` dentro de painel
 * com transform se ancora no painel, não na tela — aí a barra gruda no fim
 * da área que rola (sticky) e o espaçador sai.
 *
 * Grade sugerida da página: `grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]`.
 *
 *   <ColunaDeContexto
 *     titulo="Pedido"
 *     selo={<SeloDeEstado tone="neutral">3 itens</SeloDeEstado>}
 *     linhas={[
 *       { rotulo: 'Cliente', valor: cliente?.nome ?? 'Sem cliente', vazio: !cliente, onClick: () => irPara('cliente') },
 *       { rotulo: 'Entrega', valor: endereco || 'Sem endereço', vazio: !endereco, onClick: () => irPara('entrega') },
 *     ]}
 *     resumo={<>Total <strong>{formatCurrency(total)}</strong></>}
 *     acao={<BotaoQueDizOQueFalta regras={regras} onClick={concluir}>Concluir</BotaoQueDizOQueFalta>}
 *   >
 *     <ResumoDoPedido … />
 *   </ColunaDeContexto>
 */
import React, { useId, useState } from 'react';
import { ChevronUpIcon } from '@heroicons/react/24/outline';

import { Propriedade, type PropriedadeProps } from './Propriedade';
import { cn } from '../../utils/cn';

/** Uma linha da coluna: rótulo · valor, clicável quando leva aonde se decide. */
export interface LinhaDeContexto extends Omit<PropriedadeProps, 'children' | 'className'> {
  /** Chave da linha. Padrão: o rótulo. */
  id?: string;
}

export interface ColunaDeContextoProps {
  /** O objeto: "Pedido", "Cupom", "Campanha". Também nomeia a região. */
  titulo: string;
  icone?: React.ReactNode;
  /** O estado do objeto, colado no título: "Rascunho", "3 itens". */
  selo?: React.ReactNode;
  linhas?: LinhaDeContexto[];
  /** Corpo livre embaixo das linhas (itens do pedido, prévia). Rola por dentro. */
  children?: React.ReactNode;
  /** O botão principal — de preferência `BotaoQueDizOQueFalta`. Ocupa a largura. */
  acao?: React.ReactNode;
  /** Celular: o que a barra mostra ao lado do botão. Padrão: o título. */
  resumo?: React.ReactNode;
  /** Celular: `fixa` no rodapé da tela (página) ou `grudada` no fim da área que rola (modal). */
  noCelular?: 'fixa' | 'grudada';
  className?: string;
}

export const ColunaDeContexto: React.FC<ColunaDeContextoProps> = ({
  titulo,
  icone,
  selo,
  linhas,
  children,
  acao,
  resumo,
  noCelular = 'fixa',
  className,
}) => {
  const [abertaNoCelular, setAbertaNoCelular] = useState(false);
  const idDoCorpo = useId();

  return (
    <>
      <aside
        aria-label={titulo}
        className={cn(
          'superficie flex min-w-0 flex-col',
          'lg:sticky lg:top-4 lg:max-h-[calc(100dvh-7rem)] lg:self-start',
          noCelular === 'fixa'
            ? 'max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-30 max-lg:rounded-none max-lg:border-x-0 max-lg:border-b-0 max-lg:shadow-flutuante'
            : 'max-lg:sticky max-lg:bottom-0 max-lg:z-20 max-lg:rounded-b-none max-lg:border-b-0 max-lg:shadow-flutuante',
          className,
        )}
      >
        <div
          id={idDoCorpo}
          data-testid="coluna-de-contexto-corpo"
          className={cn(
            'flex min-h-0 flex-1 flex-col divide-y divide-border-token',
            'max-lg:max-h-[60dvh] max-lg:overflow-y-auto',
            !abertaNoCelular && 'max-lg:hidden',
          )}
        >
          <header className="flex items-center justify-between gap-3 px-4 py-3">
            <h2 className="flex min-w-0 items-center gap-2 text-lead font-semibold text-fg-token">
              {icone && <span aria-hidden className="flex shrink-0 text-fg-muted-token">{icone}</span>}
              <span className="truncate">{titulo}</span>
            </h2>
            {selo && <div className="shrink-0">{selo}</div>}
          </header>

          {linhas && linhas.length > 0 && (
            <ul aria-label={`Dados: ${titulo}`} className="divide-y divide-border-token">
              {linhas.map(({ id, ...linha }) => (
                <li key={id ?? linha.rotulo}>
                  <Propriedade {...linha} className="px-4" />
                </li>
              ))}
            </ul>
          )}

          {children !== undefined && children !== null && (
            <div className="min-h-0 flex-1 px-4 py-3 lg:overflow-y-auto">{children}</div>
          )}
        </div>

        <div
          className={cn(
            'flex items-center gap-3 border-t border-border-token px-4 pt-3',
            'pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:pb-3',
            // Recolhida, a barra É a coluna: o fio de cima já é o da superfície.
            !abertaNoCelular && 'max-lg:border-t-0',
            !acao && 'lg:hidden',
          )}
        >
          <button
            type="button"
            aria-expanded={abertaNoCelular}
            aria-controls={idDoCorpo}
            onClick={() => setAbertaNoCelular((v) => !v)}
            className={cn(
              'flex min-h-10 min-w-0 shrink items-center gap-1.5 rounded-md px-1 text-left text-body text-fg-token lg:hidden',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
            )}
          >
            <span className="sr-only">{abertaNoCelular ? 'Esconder' : 'Ver'} {titulo}: </span>
            <span className="min-w-0 truncate">{resumo ?? titulo}</span>
            <ChevronUpIcon
              aria-hidden
              className={cn('h-4 w-4 shrink-0 text-fg-muted-token transition-transform', abertaNoCelular && 'rotate-180')}
            />
          </button>
          {acao && <div className="flex min-w-0 flex-1 [&>*]:w-full">{acao}</div>}
        </div>
      </aside>
      {/* Lugar da barra fixa do celular: sem ele, ela cobre o fim da página. */}
      {noCelular === 'fixa' && <div aria-hidden className="h-24 lg:hidden" />}
    </>
  );
};

ColunaDeContexto.displayName = 'ColunaDeContexto';

export default ColunaDeContexto;
