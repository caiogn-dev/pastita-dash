/**
 * CaixaDeMarcar — linha inteira que marca e desmarca (17/12).
 *
 * O conteúdo (logo, nome, valor) é o rótulo: tocar em qualquer parte da linha
 * alterna, e o leitor de tela lê o nome junto da caixa.
 */
import React from 'react';
import { cn } from '../../utils/cn';

export interface CaixaDeMarcarProps {
  marcada: boolean;
  onAlternar: () => void;
  desabilitada?: boolean;
  /** `sm` para a linha de dentro (marca dentro da loja). */
  tamanho?: 'md' | 'sm';
  className?: string;
  children: React.ReactNode;
}

export const CaixaDeMarcar: React.FC<CaixaDeMarcarProps> = ({
  marcada, onAlternar, desabilitada = false, tamanho = 'md', className, children,
}) => (
  <label className={cn('flex items-center', desabilitada ? 'cursor-default' : 'cursor-pointer', className)}>
    <input
      type="checkbox"
      checked={marcada}
      disabled={desabilitada}
      onChange={onAlternar}
      className={cn('shrink-0 accent-[var(--fg)]', tamanho === 'sm' ? 'h-4 w-4' : 'h-5 w-5')}
    />
    {children}
  </label>
);
