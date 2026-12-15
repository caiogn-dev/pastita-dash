/**
 * O que foi pedido e a conta — a parte do detalhe que a cozinha e o caixa
 * leem. Na MESMA grade da ficha (Ficha.tsx): "Itens" no trilho dos rótulos,
 * quantidade + nome no trilho dos valores, preço na borda direita. A conta
 * (Subtotal, Entrega, Total) começa na borda dos itens, não no meio da coluna.
 *
 * A receita da salada sai um grupo por linha, com o papel numa coluna fixa
 * para os ingredientes alinharem — quem monta lê de cima a baixo.
 */
import React from 'react';

import type { Order, OrderComboItem } from '../../../types';
import { LinhasDeDesconto } from '../../../components/orders/LinhasDeDesconto';
import { linhasDasEscolhas } from '../../../utils/escolhasDoCombo';
import { formatCurrency } from '../../../utils/formatters';
import { cn } from '../../../utils/cn';
import { composicaoDaSalada } from '../composicaoDaSalada';
import { Reais } from './Reais';
import { GRADE_DA_FICHA } from './Ficha';

// Linhas de seleção de combo: um sabor por linha, repetidos somados
// ("2x Assadinho"). Regra única em utils/escolhasDoCombo.
const linhasDoCombo = (combo: OrderComboItem | undefined): string[] => linhasDasEscolhas(combo);

export interface ItensDoPedidoProps {
  order: Order;
  /** Saldo de cashback gasto (vem do metadata; o `discount` já o soma). */
  cashbackUsado: number;
  /** Acréscimo manual do operador. */
  acrescimo: number;
  /** Motivo do ajuste manual, quando houver. */
  motivoDoAjuste: string | null;
  /** À esquerda da conta, no desktop: o que acompanha a conta (nota fiscal). */
  juntoDaConta?: React.ReactNode;
}

/** Linha da conta: rótulo no trilho dos valores, número na borda direita. */
const Linha: React.FC<{ rotulo: React.ReactNode; children: React.ReactNode }> = ({ rotulo, children }) => (
  <div className="flex justify-between gap-3">
    <dt className="text-fg-muted-token">{rotulo}</dt>
    <dd className="tabular-nums text-fg-token">{children}</dd>
  </div>
);

/** Recuo da conta: começa onde começam os valores da ficha (7,5rem + 1rem de vão). */
const RECUO_DA_CONTA = 'sm:pl-[8.5rem]';

export const ItensDoPedido: React.FC<ItensDoPedidoProps> = ({ order, cashbackUsado, acrescimo, motivoDoAjuste, juntoDaConta }) => {
  const itens = order.items ?? [];

  return (
    <section aria-label="Itens" className="flex flex-col">
      {itens.length === 0 ? (
        <div className={cn(GRADE_DA_FICHA, 'py-3')}>
          <p className="col-span-2 text-caption font-medium text-fg-muted-token sm:col-span-1 sm:pt-0.5">Itens</p>
          <p className="text-body text-fg-muted-token">Pedido só com o valor</p>
        </div>
      ) : (
        <ul className="divide-y divide-border-token">
          {itens.map((item, index) => {
            const combo = order.combo_items?.find((c) => c.order_item === item.id);
            const escolhas = linhasDoCombo(combo);
            const salada = composicaoDaSalada(item.options);
            // `notes` da salada é a MESMA composição, achatada numa linha
            // pelo storefront. Mostrar as duas repetiria a receita inteira.
            const observacao = salada.length ? '' : (item.notes || '');
            return (
              <li key={item.id || index} className={cn(GRADE_DA_FICHA, 'items-start py-3')}>
                {index === 0 ? (
                  <p className="col-span-2 text-caption font-medium text-fg-muted-token sm:col-span-1 sm:pt-0.5">Itens</p>
                ) : (
                  <span aria-hidden className="hidden sm:block" />
                )}
                <div className="flex min-w-0 gap-2">
                  <span className="w-7 shrink-0 text-body font-semibold tabular-nums text-fg-token">{item.quantity}×</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-body font-medium leading-snug text-fg-token">
                      {item.product_name}
                      {item.variant_name ? ` — ${item.variant_name}` : ''}
                    </p>

                    {salada.length > 0 && (
                      <dl className="mt-1.5 space-y-1" data-testid="composicao-salada">
                        {salada.map((grupo) => (
                          <div key={grupo.papel} className="flex gap-2 text-caption leading-snug">
                            <dt className="w-24 shrink-0 text-fg-muted-token">{grupo.papel}</dt>
                            <dd className="min-w-0 flex-1 text-fg-token">{grupo.itens.join(' · ')}</dd>
                          </div>
                        ))}
                      </dl>
                    )}

                    {escolhas.length > 0 && (
                      <ul className="mt-1 space-y-0.5" data-testid="combo-selections">
                        {escolhas.map((linha, i) => (
                          <li key={i} className="text-caption leading-snug text-fg-muted-token">{linha}</li>
                        ))}
                      </ul>
                    )}
                    {observacao && (
                      <p className="mt-1 text-caption italic leading-snug text-fg-muted-token">{observacao}</p>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <Reais valor={item.subtotal} className="block text-body font-semibold text-fg-token" />
                  {item.quantity > 1 && (
                    <span className="block text-caption text-fg-muted-token">
                      <Reais valor={item.unit_price} /> cada
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <dl className={cn('flex flex-col gap-1.5 border-t border-border-token pt-3 text-body', RECUO_DA_CONTA)}>
        <Linha rotulo="Subtotal"><Reais valor={order.subtotal} /></Linha>
        {/* Retirada / link sem frete: "Entrega R$ 0,00" era linha sem nada a dizer. */}
        {(order.delivery_method === 'delivery' || Number(order.delivery_fee || order.shipping_cost || 0) > 0) && (
          <Linha rotulo="Entrega"><Reais valor={order.delivery_fee || order.shipping_cost} /></Linha>
        )}
        {/* De ONDE veio o abatimento: uma linha por origem (cupom com código,
            resgate com o item grátis, cashback). Dono, 19/10: o resgate
            aparecia só como "Desconto". Pedido sem a lista (backend antigo)
            cai nas linhas de antes. */}
        {order.descontos && order.descontos.length > 0 ? (
          <LinhasDeDesconto descontos={order.descontos} formatar={formatCurrency} />
        ) : (
          <>
            {cashbackUsado > 0 && (
              <Linha rotulo="Cashback usado">
                <Reais valor={cashbackUsado} sinal="-" className="text-[var(--success)]" />
              </Linha>
            )}
            {order.coupon_code?.trim() && (
              <Linha rotulo="Cupom"><span className="font-mono text-caption">{order.coupon_code.trim()}</span></Linha>
            )}
            {Number(order.discount) > 0 && (
              <Linha rotulo={cashbackUsado > 0 ? 'Desconto total' : 'Desconto'}>
                <Reais valor={order.discount} sinal="-" className="text-[var(--success)]" />
              </Linha>
            )}
          </>
        )}
        {acrescimo > 0 && <Linha rotulo="Acréscimo"><Reais valor={acrescimo} /></Linha>}
        {/* Separado do acréscimo manual: este é automático, cobrado porque o
            cliente pagou com vale. Somar os dois numa linha só faria o
            operador achar que alguém mexeu no pedido. */}
        {Number(order.voucher_fee ?? 0) > 0 && (
          <Linha rotulo="Acréscimo do vale"><Reais valor={Number(order.voucher_fee)} /></Linha>
        )}
        {motivoDoAjuste && <p className="text-caption italic text-fg-muted-token">{motivoDoAjuste}</p>}
        <div className="mt-1 flex items-baseline justify-between gap-3 border-t border-border-token pt-2.5">
          <dt className="text-body font-semibold text-fg-token">Total</dt>
          <dd><Reais valor={order.total} className="text-lead font-semibold text-fg-token" /></dd>
        </div>
      </dl>
      {juntoDaConta && <div className={cn('pt-3', RECUO_DA_CONTA)}>{juntoDaConta}</div>}
    </section>
  );
};

ItensDoPedido.displayName = 'ItensDoPedido';

export default ItensDoPedido;
