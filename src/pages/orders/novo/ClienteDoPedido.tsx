/** Quem: busca por nome, telefone ou documento; cliente novo pede só o telefone. */
import React from 'react';
import { CustomerSearchInput } from '../../../components/crm/CustomerSearchInput';
import { ArrowPathIcon, IdentificationIcon, PhoneIcon } from '@heroicons/react/24/outline';
import { Button, CampoDeTelefone } from '../../../components/ui';
import { lugaresDoCliente, temPino } from '../../../components/orders/newOrder/lugaresDoCliente';
import { formatCurrency } from '../../../utils/formatters';
import { formatarDocumento } from '../../../utils/documento';
import type { NewOrderWizard } from '../../../components/orders/newOrder/useNewOrderWizard';

function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? '') + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase() || '?';
}

/** `onEscolhido`: cliente já cadastrado escolhido — o assistente segue sozinho. */
export function ClienteDoPedido({ wiz, onEscolhido }: { wiz: NewOrderWizard; onEscolhido?: () => void }) {
  const c = wiz.customer;

  if (!c) {
    return (
      <CustomerSearchInput
        emLista
        storeSlug={wiz.storeSlug}
        onSelect={(escolhido) => { wiz.setCustomer(escolhido); if (escolhido?.id) onEscolhido?.(); }}
        onClear={() => wiz.setCustomer(null)}
      />
    );
  }

  const novo = c.id === '';
  const documento = c.cadastro?.documento;
  const lugares = lugaresDoCliente(c.addresses);
  const comPino = lugares.filter((l) => temPino(l.endereco)).length;
  const numeros: { rotulo: string; valor: string; dica?: string }[] = novo ? [] : [
    { rotulo: 'Pedidos', valor: String(c.total_orders ?? 0) },
    { rotulo: 'Gasto', valor: formatCurrency(c.total_spent ?? 0) },
    { rotulo: 'Endereços', valor: lugares.length ? `${comPino}/${lugares.length}` : '0', dica: 'Com pino / total' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 rounded-lg border border-border-token p-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span
            aria-hidden
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-2 text-sm font-bold text-fg-muted-token"
          >
            {iniciais(c.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 truncate text-base font-semibold text-fg-token">
              <span className="truncate">{c.name || 'Cliente novo'}</span>
              {novo && (
                <span className="shrink-0 rounded-full bg-info-soft px-2 py-0.5 text-overline font-semibold text-info-token">Novo</span>
              )}
            </p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-fg-muted-token">
              {c.phone_number && (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <PhoneIcon aria-hidden className="h-3.5 w-3.5" />
                  {c.phone_number}
                </span>
              )}
              {documento && (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <IdentificationIcon aria-hidden className="h-3.5 w-3.5" />
                  {`${c.cadastro?.tipo_pessoa === 'pj' ? 'CNPJ' : 'CPF'} ${formatarDocumento(documento)}`}
                </span>
              )}
            </p>
          </div>
        </div>

        {numeros.length > 0 && (
          <dl className="grid grid-cols-3 gap-x-6 gap-y-0.5 border-t border-border-token pt-3 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
            {numeros.map((n) => (
              <div key={n.rotulo} className="min-w-0" title={n.dica}>
                <dt className="text-xs text-fg-muted-token">{n.rotulo}</dt>
                <dd className="text-sm font-semibold tabular-nums text-fg-token">{n.valor}</dd>
              </div>
            ))}
          </dl>
        )}

        <Button
          variant="outline"
          size="sm"
          leftIcon={<ArrowPathIcon className="h-4 w-4" />}
          onClick={() => wiz.setCustomer(null)}
          title="Escolher outro cliente"
          className="self-start sm:self-center"
        >
          Trocar
        </Button>
      </div>

      {novo && (
        <div className="max-w-sm">
          <CampoDeTelefone
            rotulo="Telefone do cliente novo"
            obrigatorio
            valor={(c.phone_number_edited || '').replace(/[^\d+]/g, '')}
            onMudar={(tel) => wiz.setCustomer({ ...c, phone_number_edited: tel })}
          />
        </div>
      )}
    </div>
  );
}
