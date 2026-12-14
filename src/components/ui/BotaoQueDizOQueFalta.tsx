/**
 * BotaoQueDizOQueFalta — o botão principal que nunca fica cinza sem motivo.
 *
 * Nada falta → mostra o rótulo normal e faz o que diz ("Concluir · R$ 54,00").
 * Falta algo → diz o primeiro ("Falta: escolha o cliente") e o clique LEVA
 * até lá (troca de passo, foca o campo) em vez de enviar. É o "cérebro" do
 * Novo pedido (`faltaNoPasso`), agora para qualquer tela com botão principal.
 *
 * Enquanto falta, o botão sai do ouro (contorno + ponto âmbar): o ouro marca
 * onde se clica para concluir, e ali ainda não conclui. Continua clicável e
 * focável — desabilitado esconderia a resposta de quem navega por teclado.
 *
 *   <BotaoQueDizOQueFalta
 *     regras={[{ falta: !cliente, rotulo: 'Escolha o cliente', focar: () => irPara('cliente') }]}
 *     onClick={concluir}
 *     atalho="mod+Enter"
 *     isLoading={enviando}
 *   >
 *     Concluir pedido
 *   </BotaoQueDizOQueFalta>
 */
import React, { forwardRef } from 'react';

import { Button, type ButtonProps, type ButtonVariant } from './Button';
import { cn } from '../../utils/cn';
import { useAtalho } from '../../hooks/useAtalho';
import { useOQueFalta, type RegraDoQueFalta } from '../../hooks/useOQueFalta';

export interface BotaoQueDizOQueFaltaProps extends Omit<ButtonProps, 'onClick' | 'children'> {
  /** Regras na ordem em que a pessoa as resolve. A primeira pendente é a dita. */
  regras: RegraDoQueFalta[];
  /** O que o botão faz quando nada falta. */
  onClick: () => void;
  /** Rótulo normal: "Concluir pedido", "Salvar cupom". */
  children: React.ReactNode;
  /** Atalho que aciona o botão (mesma regra do clique). Ex.: `mod+Enter`. Entra no `?`. */
  atalho?: string;
  /** Nome do atalho no `?`. Padrão: o rótulo, quando é texto. */
  descricaoDoAtalho?: string;
  /** Variante enquanto falta algo. Padrão: `outline` (o ouro volta quando dá para concluir). */
  varianteQuandoFalta?: ButtonVariant;
  /** "Falta" por padrão; "Antes" lê melhor em alguns fluxos. */
  prefixo?: string;
}

export const BotaoQueDizOQueFalta = forwardRef<HTMLButtonElement, BotaoQueDizOQueFaltaProps>(
  (
    {
      regras,
      onClick,
      children,
      atalho,
      descricaoDoAtalho,
      variant = 'primary',
      varianteQuandoFalta = 'outline',
      prefixo = 'Falta',
      className,
      isLoading,
      disabled,
      ...resto
    },
    ref,
  ) => {
    const falta = useOQueFalta(regras, prefixo);

    const acionar = () => {
      if (isLoading || disabled) return;
      if (falta.irAteOQueFalta()) return;
      onClick();
    };

    useAtalho(atalho ?? '', acionar, {
      descricao: descricaoDoAtalho ?? (typeof children === 'string' ? children : 'Ação principal'),
      aoDigitar: true,
      ativo: !disabled,
    });

    return (
      <Button
        ref={ref}
        {...resto}
        variant={falta.pronto ? variant : varianteQuandoFalta}
        isLoading={isLoading}
        disabled={disabled}
        onClick={acionar}
        data-falta={falta.pronto ? undefined : 'true'}
        title={resto.title ?? (falta.pronto ? undefined : falta.frase ?? undefined)}
        className={cn('min-w-0', className)}
      >
        {falta.pronto ? (
          children
        ) : (
          <>
            <span aria-hidden className="h-2 w-2 shrink-0 rounded-pill bg-warning-token" />
            <span className="truncate">{falta.frase}</span>
          </>
        )}
      </Button>
    );
  },
);

BotaoQueDizOQueFalta.displayName = 'BotaoQueDizOQueFalta';

export default BotaoQueDizOQueFalta;
