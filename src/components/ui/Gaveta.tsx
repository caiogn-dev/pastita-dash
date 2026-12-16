/**
 * Gaveta — painel lateral modal (ficha do cliente, edição de pedido).
 *
 * Diálogo de verdade: role="dialog" + aria-modal, nome acessível, Esc fecha,
 * Tab fica preso, foco volta a quem abriu.
 *
 * Empilhamento: quando um Modal abre POR CIMA (ex.: confirmar exclusão), a
 * gaveta de baixo se cala — Esc fecha só o modal e o Tab não disputa o foco.
 * "Por cima" = outro `[aria-modal="true"]` que vem depois no documento.
 */
import React, { useEffect, useRef } from 'react';
import { cn } from '../../utils/cn';
import { marcarGavetaAberta } from './gavetaAberta';
import { travarRolagemDoBody } from './travaDeRolagem';

export interface GavetaProps {
  onClose: () => void;
  /** Nome acessível do diálogo. */
  ariaLabel: string;
  /** Largura/ajustes do painel (ex.: `max-w-lg`). */
  className?: string;
  /**
   * Cartão solto da borda (margem, cantos, sombra) a partir do `sm`; no
   * celular continua tela cheia. Para o que É um cartão — o pedido, a
   * comanda (dono, 16/12: "não parece um cartão"). Ficha e formulário
   * continuam painel colado na borda.
   */
  flutuante?: boolean;
  children: React.ReactNode;
}

const FORMA = {
  painel: 'inset-y-0 right-0 w-full border-l border-border-token',
  cartao:
    'inset-y-0 right-0 w-full border-l border-border-token '
    + 'sm:inset-y-3 sm:right-3 sm:w-[calc(100%-1.5rem)] sm:overflow-hidden sm:rounded-2xl sm:border',
} as const;

const FOCAVEIS = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function haModalPorCima(painel: HTMLElement): boolean {
  const modais = document.querySelectorAll<HTMLElement>('[aria-modal="true"]');
  return Array.from(modais).some(
    (m) =>
      m !== painel &&
      !painel.contains(m) &&
      !!(painel.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING),
  );
}

export const Gaveta: React.FC<GavetaProps> = ({ onClose, ariaLabel, className, flutuante = false, children }) => {
  const painelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Avisa quem flutua no canto direito (bolinha do WhatsApp) para sair de cima do rodapé.
  useEffect(() => marcarGavetaAberta(), []);
  // O fundo não rola atrás da gaveta (mesma trava contada do Modal).
  useEffect(() => travarRolagemDoBody(), []);

  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    const painel = painelRef.current;
    if (painel) {
      const focaveis = Array.from(painel.querySelectorAll<HTMLElement>(FOCAVEIS));
      (focaveis[0] ?? painel).focus();
    }

    const aoTeclar = (e: KeyboardEvent) => {
      const p = painelRef.current;
      if (!p || haModalPorCima(p)) return;
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const focaveis = Array.from(p.querySelectorAll<HTMLElement>(FOCAVEIS));
      if (focaveis.length === 0) {
        e.preventDefault();
        p.focus();
        return;
      }
      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      const ativo = document.activeElement;
      if (e.shiftKey) {
        if (ativo === primeiro || !p.contains(ativo)) {
          e.preventDefault();
          ultimo.focus();
        }
      } else if (ativo === ultimo || !p.contains(ativo)) {
        e.preventDefault();
        primeiro.focus();
      }
    };

    document.addEventListener('keydown', aoTeclar);
    return () => {
      document.removeEventListener('keydown', aoTeclar);
      anterior?.focus?.();
    };
  }, []);

  return (
    <>
      <div
        data-testid="gaveta-fundo"
        className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50"
        onClick={onClose}
      />
      <div
        ref={painelRef}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        tabIndex={-1}
        data-forma={flutuante ? 'cartao' : 'painel'}
        className={cn(
          'fixed z-[60] bg-surface shadow-2xl flex flex-col animate-slide-in-right focus:outline-none',
          FORMA[flutuante ? 'cartao' : 'painel'],
          className,
        )}
      >
        {children}
      </div>
    </>
  );
};
