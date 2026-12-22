/**
 * Como paga, em três grupos que dizem quando o dinheiro entra: agora (PIX,
 * a cobrança sai junto), na entrega (dinheiro com troco, maquininha, vale com
 * a bandeira) ou depois (fiado — a receber, não entra no caixa ao entregar).
 */
import React from 'react';
import { BanknotesIcon, ClockIcon, CreditCardIcon, QrCodeIcon, TicketIcon } from '@heroicons/react/24/outline';
import { CampoDeDinheiro } from '../../../components/ui';
import { cn } from '../../../utils/cn';
import { dinheiroNaFrase } from '../../../utils/formatters';
import { BANDEIRAS_DE_VALE, PAYMENT_LABELS, type PaymentMethod } from '../../../components/orders/newOrder/types';
import type { NewOrderWizard } from '../../../components/orders/newOrder/useNewOrderWizard';

const GRUPOS: { titulo: string; formas: PaymentMethod[] }[] = [
  { titulo: 'Agora', formas: ['pix'] },
  { titulo: 'Na entrega', formas: ['cash', 'card_on_delivery', 'voucher_on_delivery'] },
  { titulo: 'Depois', formas: ['fiado'] },
];

const ICONE: Record<PaymentMethod, typeof QrCodeIcon> = {
  pix: QrCodeIcon,
  cash: BanknotesIcon,
  card_on_delivery: CreditCardIcon,
  voucher_on_delivery: TicketIcon,
  fiado: ClockIcon,
};

const NOME_CURTO: Partial<Record<PaymentMethod, string>> = {
  pix: 'PIX',
  card_on_delivery: 'Maquininha',
  voucher_on_delivery: 'Vale',
};

function Opcao({ ativo, onClick, children, rotulo, icone, compacta = false }: {
  ativo: boolean; onClick: () => void; children: React.ReactNode; rotulo?: string; icone?: React.ReactNode; compacta?: boolean;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={ativo}
      aria-label={rotulo}
      onClick={onClick}
      className={cn(
        'flex items-center gap-2 rounded-lg border text-sm font-medium transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
        compacta ? 'px-3 py-1.5' : 'h-11 px-3',
        ativo ? 'border-brand bg-brand-soft text-brand-ink' : 'border-border-token bg-surface text-fg-token hover:bg-bg-hover',
      )}
    >
      {icone && <span aria-hidden className="flex shrink-0">{icone}</span>}
      <span className="truncate">{children}</span>
    </button>
  );
}

export function PagamentoDoPedido({ wiz, total }: { wiz: NewOrderWizard; total: number }) {
  const troco = wiz.trocoPara != null && wiz.trocoPara > total ? wiz.trocoPara - total : null;
  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="Forma de pagamento" className="space-y-3">
        {GRUPOS.map((g) => (
          <div key={g.titulo} className="grid gap-1.5 sm:grid-cols-[5.5rem_minmax(0,1fr)] sm:items-center sm:gap-3">
            <span className="text-xs font-medium text-fg-muted-token">{g.titulo}</span>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              {g.formas.map((f) => {
                const Icone = ICONE[f];
                return (
                  <Opcao
                    key={f}
                    ativo={wiz.paymentMethod === f}
                    rotulo={PAYMENT_LABELS[f]}
                    icone={<Icone className="h-4 w-4" />}
                    onClick={() => wiz.setPaymentMethod(f)}
                  >
                    {NOME_CURTO[f] ?? PAYMENT_LABELS[f]}
                  </Opcao>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {wiz.paymentMethod === 'cash' && (
        <div className="grid max-w-md grid-cols-[minmax(0,1fr)_auto] items-end gap-3 rounded-lg bg-surface-2 p-3">
          <CampoDeDinheiro rotulo="Troco para" valor={wiz.trocoPara} onMudar={wiz.setTrocoPara} />
          <span className="pb-2 text-sm font-medium text-fg-token tabular-nums" data-testid="troco-a-levar">
            {troco != null ? `Levar ${dinheiroNaFrase(troco)}` : 'Sem troco'}
          </span>
        </div>
      )}

      {wiz.paymentMethod === 'voucher_on_delivery' && (
        <div role="radiogroup" aria-label="Bandeira do vale" className="flex flex-wrap gap-1.5 rounded-lg bg-surface-2 p-3">
          {BANDEIRAS_DE_VALE.map((b) => (
            <Opcao compacta key={b.valor} ativo={wiz.bandeiraDoVale === b.valor} onClick={() => wiz.setBandeiraDoVale(b.valor)}>
              {b.rotulo}
            </Opcao>
          ))}
        </div>
      )}
    </div>
  );
}
