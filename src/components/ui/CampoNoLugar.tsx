/**
 * CampoNoLugar — o campo que aparece no lugar do texto que se edita (17/12).
 *
 * A meta do mês e o objetivo se editam tocando no próprio número ou frase,
 * sem formulário (pedido do dono, 17/12). O campo herda fonte, tamanho e cor
 * do texto que substitui e ganha só um traço embaixo, para não virar caixa.
 *
 * Quem usa decide quando abre, o que Enter/Esc fazem e a largura.
 */
import React, { forwardRef } from 'react';
import { cn } from '../../utils/cn';

export type CampoNoLugarProps = React.InputHTMLAttributes<HTMLInputElement>;

export const CampoNoLugar = forwardRef<HTMLInputElement, CampoNoLugarProps>(({ className, type = 'text', ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    {...props}
    className={cn('m-0 border-0 border-b-2 border-fg-token bg-transparent p-0 text-inherit outline-none [font:inherit]', className)}
  />
));
CampoNoLugar.displayName = 'CampoNoLugar';
