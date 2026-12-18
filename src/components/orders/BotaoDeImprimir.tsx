/**
 * Um botão de impressão no lugar de quatro (22/10).
 *
 * A barra do pedido tinha "Imprimir rápido" + Pedido | Cozinha | Preparo: quatro
 * alvos para uma decisão só, e o dono não sabia qual apertar. O clique
 * principal faz o caso de todo dia — a comanda inteira na impressora da loja.
 * A seta guarda as vias de exceção, e o navegador fica por último: é o plano B
 * de quando o agente não está ligado.
 *
 * O menu abre para CIMA: o botão mora na barra fixa do rodapé do modal.
 */
import React, { useEffect, useRef, useState } from 'react';
import { ChevronUpIcon, PrinterIcon } from '@heroicons/react/24/outline';

import { cn } from '../../utils/cn';

export type ViaDeImpressao = 'pedido' | 'cozinha' | 'preparo';
export type DestinoDeImpressao = 'impressora' | 'navegador';

const VIAS: { via: ViaDeImpressao; rotulo: string }[] = [
  { via: 'pedido', rotulo: 'Pedido completo' },
  { via: 'cozinha', rotulo: 'Cozinha (sem preços)' },
  { via: 'preparo', rotulo: 'Preparo (montagem)' },
];

export interface BotaoDeImprimirProps {
  onImprimir: (via: ViaDeImpressao, destino: DestinoDeImpressao) => void;
  ocupado?: boolean;
  /**
   * Menu das vias abre para baixo. Padrão: para cima (o botão morava na barra
   * do rodapé). No topo do pedido (redesign 14/12) ele abre para baixo.
   */
  menuAbaixo?: boolean;
  /**
   * Lado em que o menu (de baixo) se apoia. Padrão: direita. No cartão do
   * pedido (512px, 16/12) a impressora fica à ESQUERDA da 2ª linha e o menu
   * de 240px alinhado pela direita saía pela borda — o cartão cortava (18/12).
   */
  alinharMenu?: 'esquerda' | 'direita';
  /** Só a impressora, em toda largura (cabeçalho da gaveta do pedido). */
  soIcone?: boolean;
}

export const BotaoDeImprimir: React.FC<BotaoDeImprimirProps> = ({
  onImprimir, ocupado, menuAbaixo = false, alinharMenu = 'direita', soIcone = false,
}) => {
  const [aberto, setAberto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return undefined;
    const fora = (e: MouseEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAberto(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // O modal do pedido também fecha no Escape: o menu fecha sozinho.
        e.stopPropagation();
        setAberto(false);
      }
    };
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('mousedown', fora);
      document.removeEventListener('keydown', esc, true);
    };
  }, [aberto]);

  const escolher = (via: ViaDeImpressao, destino: DestinoDeImpressao) => {
    setAberto(false);
    onImprimir(via, destino);
  };

  const item = 'block w-full px-3 py-2 text-left text-sm text-fg-token hover:bg-bg-hover focus:bg-surface-2 focus:outline-none';

  return (
    <div ref={raiz} className="relative inline-flex">
      <button
        type="button"
        onClick={() => onImprimir('pedido', 'impressora')}
        disabled={ocupado}
        className={cn('inline-flex h-10 items-center gap-1.5 rounded-l border border-border-token bg-surface text-sm', soIcone ? 'px-2.5' : 'px-3', 'font-semibold text-fg-token transition hover:bg-bg-hover focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60')}
      >
        <PrinterIcon className={cn('h-4 w-4', ocupado && 'animate-pulse')} />
        {/* Celular: só a impressora — o topo do pedido cabia em duas linhas. */}
        <span className={soIcone ? 'sr-only' : 'sr-only sm:not-sr-only'}>Imprimir</span>
      </button>
      <button
        type="button"
        aria-label="Outras vias de impressão"
        aria-haspopup="menu"
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
        className="-ml-px inline-flex h-10 items-center rounded-r border border-border-token bg-surface px-2 text-fg-token transition hover:bg-bg-hover focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <ChevronUpIcon className={cn('h-4 w-4 transition-transform', !aberto && 'rotate-180')} />
      </button>

      {aberto && (
        <div
          role="menu"
          className={cn(
            'absolute z-50 superficie w-60 overflow-hidden py-1 shadow-flutuante',
            menuAbaixo
              ? cn('top-full mt-2', alinharMenu === 'esquerda' ? 'left-0' : 'right-0')
              : 'bottom-full left-0 mb-2',
          )}
        >
          <p className="px-3 pb-1 pt-2 text-caption font-medium text-fg-muted-token">Na impressora da loja</p>
          {VIAS.map(({ via, rotulo }) => (
            <button key={via} type="button" role="menuitem" className={item} onClick={() => escolher(via, 'impressora')}>
              {rotulo}
            </button>
          ))}
          <div className="my-1 border-t border-border-token" />
          <p className="px-3 pb-1 pt-1 text-caption font-medium text-fg-muted-token">Pelo navegador</p>
          {VIAS.map(({ via, rotulo }) => (
            <button key={via} type="button" role="menuitem" className={item} onClick={() => escolher(via, 'navegador')}>
              {rotulo}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default BotaoDeImprimir;
