/**
 * Uma linha de propriedade. Dois usos, a mesma peça:
 *
 * - **Painel de propriedades** (editor, com `children`): rótulo curto em cima
 *   (com o valor atual à direita, quando ajuda) e o controle embaixo.
 * - **Linha de leitura** (coluna de contexto, sem `children`): rótulo à
 *   esquerda, valor à direita. Com `onClick` a linha inteira vira botão e leva
 *   aonde o valor se decide ("Entrega · Rua X" → passo Entrega) — o padrão do
 *   pedido no Novo pedido.
 *
 * O ponto marca o que mudou e ainda não foi salvo.
 */
import React from 'react';

import { cn } from '../../utils/cn';

export interface PropriedadeProps {
  rotulo: string;
  /** Valor atual por extenso, à direita do rótulo. */
  valor?: React.ReactNode;
  mudou?: boolean;
  /** O controle, embaixo do rótulo. Ausente = linha de leitura (rótulo · valor). */
  children?: React.ReactNode;
  /** Linha clicável: leva aonde o valor se decide. */
  onClick?: () => void;
  /** Ícone antes do rótulo, na linha de leitura. */
  icone?: React.ReactNode;
  /** Ainda sem valor ("Sem cliente"): o valor sai em tinta 2. */
  vazio?: boolean;
  /** Dica do clique: "Ir para Entrega". */
  dica?: string;
  className?: string;
}

const Alterado: React.FC = () => (
  <span
    className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-brand"
    aria-label="Alterado, ainda não salvo"
    title="Alterado, ainda não salvo"
  />
);

export const Propriedade: React.FC<PropriedadeProps> = ({
  rotulo,
  valor,
  mudou = false,
  children,
  onClick,
  icone,
  vazio = false,
  dica,
  className,
}) => {
  // ── Painel de propriedades: rótulo em cima, controle embaixo ──
  if (children !== undefined && !onClick) {
    return (
      <div className={cn('flex flex-col gap-2', className)}>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-caption font-semibold text-fg-muted-token">
            {rotulo}
            {mudou && <Alterado />}
          </span>
          {valor !== undefined && <span className="text-caption text-fg-token">{valor}</span>}
        </div>
        {children}
      </div>
    );
  }

  // ── Linha de leitura: rótulo · valor ──
  const conteudo = (
    <>
      {icone && (
        <span aria-hidden className="flex h-4 w-4 shrink-0 items-center justify-center text-fg-muted-token">
          {icone}
        </span>
      )}
      <span className="flex shrink-0 items-center gap-1.5 text-body text-fg-muted-token">
        {rotulo}
        {mudou && <Alterado />}
      </span>
      <span
        className={cn(
          'min-w-0 flex-1 truncate text-right text-body',
          vazio ? 'text-fg-muted-token' : 'font-medium text-fg-token',
        )}
      >
        {valor}
      </span>
    </>
  );

  const linha = onClick ? (
    <button
      type="button"
      onClick={onClick}
      title={dica}
      className={cn(
        'flex min-h-10 w-full min-w-0 items-center gap-2 py-2 text-left transition-colors hover:bg-surface-2',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand',
        children === undefined && className,
      )}
    >
      {conteudo}
    </button>
  ) : (
    <div className={cn('flex min-h-10 min-w-0 items-center gap-2 py-2', className)}>{conteudo}</div>
  );

  if (children === undefined) return linha;
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {linha}
      {children}
    </div>
  );
};

Propriedade.displayName = 'Propriedade';

export default Propriedade;
