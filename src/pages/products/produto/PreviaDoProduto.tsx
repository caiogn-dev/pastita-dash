/**
 * O card do produto como o cliente vê no cardápio, montado do que está na
 * tela (não do que está gravado): mexeu no nome, no preço ou na foto, o card
 * muda junto. É a "prévia real" do molde M6 — o iframe da loja não mostraria
 * o que ainda não foi salvo.
 */
import React from 'react';
import { PhotoIcon } from '@heroicons/react/24/outline';

import type { StoreProductInput } from '../../../services/storesApi';
import { formatCurrency } from '../../../utils/formatters';
import { lerSelos } from '../SelosDoProduto';

const DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];

export const PreviaDoProduto: React.FC<{ form: StoreProductInput; foto: string | null }> = ({ form, foto }) => {
  const preco = Number(form.price) || 0;
  const de = Number(form.compare_at_price) || 0;
  const riscado = de > preco ? de : null;
  const selos = lerSelos(form.attributes);
  const promo = form.promo_price != null && form.promo_weekday != null && form.promo_price < preco
    ? `${formatCurrency(form.promo_price)} na ${DIAS[form.promo_weekday] ?? ''}`
    : null;

  return (
    <figure aria-label="Prévia do card no cardápio" className="flex flex-col overflow-hidden rounded-xl bg-surface-2">
      <div className="aspect-[4/3] w-full overflow-hidden bg-surface">
        {foto ? (
          <img src={foto} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-fg-muted-token">
            <PhotoIcon className="h-8 w-8" aria-hidden />
            <span className="text-caption">Sem foto</span>
          </div>
        )}
      </div>
      <figcaption className="flex flex-col gap-1 p-3">
        <span className="line-clamp-2 break-words text-body font-semibold text-fg-token">
          {form.name || 'Nome do produto'}
        </span>
        {form.short_description && (
          <span className="line-clamp-2 text-caption text-fg-muted-token">{form.short_description}</span>
        )}
        {selos.length > 0 && (
          <span className="flex flex-wrap gap-1">
            {selos.map((s) => (
              <span key={s} className="rounded-pill bg-surface px-2 py-0.5 text-caption text-fg-muted-token">{s}</span>
            ))}
          </span>
        )}
        <span className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <span className="text-lead font-semibold tabular-nums text-fg-token">{formatCurrency(preco)}</span>
          {riscado && <s className="text-caption tabular-nums text-fg-muted-token">{formatCurrency(riscado)}</s>}
        </span>
        {promo && <span className="text-caption text-success-token">{promo}</span>}
      </figcaption>
    </figure>
  );
};
