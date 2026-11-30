/**
 * Onde e quando: entrega ou retirada, endereço com o frete, e horário (agora
 * ou agendado). Uma coluna, seções com o mesmo título e o mesmo respiro — a
 * versão em duas colunas desalinhava e deixava buracos (dono, 28/10).
 *
 * Endereços salvos aparecem como LUGARES (um cartão por lugar, o mais recente
 * primeiro, com pino ou só texto). Com pino salvo e nada escolhido, o lugar
 * com pino já vem marcado e cotado pela coordenada — "era pra ser o pino e não
 * o texto" (dono, 30/11, pedido da Clara).
 */
import React, { useEffect, useMemo, useRef } from 'react';
import {
  BuildingStorefrontIcon, CalculatorIcon, CheckCircleIcon, ChatBubbleLeftEllipsisIcon,
  DocumentTextIcon, MapPinIcon, TruckIcon,
} from '@heroicons/react/24/outline';
import { MapPinIcon as MapPinSolido } from '@heroicons/react/24/solid';
import { Button, Input, Segmentado } from '../../../components/ui';
import { SeletorDeFaixa } from '../../../components/orders/agendamento/SeletorDeFaixa';
import { cn } from '../../../utils/cn';
import { formatCurrency, formatRelativeTime } from '../../../utils/formatters';
import { rotuloDoEndereco } from '../../../components/orders/newOrder/enderecoDoPedido';
import { lugaresDoCliente, temPino, textoFalaDoLugar } from '../../../components/orders/newOrder/lugaresDoCliente';
import type { NewOrderWizard } from '../../../components/orders/newOrder/useNewOrderWizard';
import type { UserAddress } from '../../../types/crm';

function Bloco({ titulo, acoes, children }: { titulo: string; acoes?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-label={titulo} className="space-y-3">
      <header className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-fg-token">{titulo}</h3>
        {acoes}
      </header>
      {children}
    </section>
  );
}

/** Cartão de endereço: ícone que diz a origem, duas linhas, marca quando escolhido. */
function CartaoDeLugar({
  ativo, onClick, disabled, icone, titulo, detalhe, extra,
}: {
  ativo: boolean; onClick: () => void; disabled?: boolean;
  icone: React.ReactNode; titulo: string; detalhe?: string; extra?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'group relative flex min-h-[4.25rem] items-start gap-3 rounded-lg border p-3 text-left transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60',
        ativo ? 'border-brand bg-brand-soft' : 'border-border-token bg-surface hover:border-border-strong-token hover:bg-surface-2',
      )}
    >
      {icone}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-fg-token">{titulo}</span>
        {detalhe && <span className="block truncate text-xs text-fg-muted-token">{detalhe}</span>}
        {extra}
      </span>
      {ativo && <CheckCircleIcon aria-hidden className="h-5 w-5 shrink-0 text-brand-ink" />}
    </button>
  );
}

function IconeDaOrigem({ pino, ativo }: { pino: boolean; ativo: boolean }) {
  const dica = pino ? 'Com pino no mapa' : 'Só texto, sem pino';
  return (
    <span
      title={dica}
      className={cn(
        'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
        pino ? 'bg-success-soft text-success-token' : 'bg-surface-2 text-fg-muted-token',
        ativo && 'bg-brand text-on-brand',
      )}
    >
      {pino ? <MapPinSolido aria-hidden className="h-4 w-4" /> : <DocumentTextIcon aria-hidden className="h-4 w-4" />}
      <span className="sr-only">{dica}</span>
    </span>
  );
}

const linhaDaRua = (e: UserAddress) => [e.street?.trim(), e.number?.trim()].filter(Boolean).join(', ') || rotuloDoEndereco(e);
const linhaDoBairro = (e: UserAddress) => {
  const cidade = [e.city?.trim(), e.state?.trim()].filter(Boolean).join('-');
  return [e.neighborhood?.trim(), cidade].filter(Boolean).join(' · ');
};

export function EntregaDoPedido({ wiz }: { wiz: NewOrderWizard }) {
  const enderecos = wiz.customer?.addresses;
  const lugares = useMemo(() => lugaresDoCliente(enderecos), [enderecos]);
  const pin = wiz.pinDoWhatsapp;
  const entrega = wiz.deliveryMethod === 'delivery';
  const idEscolhido = wiz.selectedAddress?.id;

  const usarLugar = (e: UserAddress) => {
    wiz.escolherEnderecoSalvo(e);
    // Com pino, cota pela coordenada: nada de geocodificar o texto de novo.
    void wiz.handleCalculateRoute(rotuloDoEndereco(e), temPino(e) ? { lat: Number(e.lat), lng: Number(e.lng) } : null);
  };

  // Pré-seleção: uma vez por cliente, só com nada escolhido nem cotado. Texto
  // já preenchido (rascunho da conversa) só é trocado pelo pino se falar do
  // MESMO lugar — o cliente pode ter pedido para outro endereço hoje.
  const preSelecionadoPara = useRef<string | null>(null);
  const chaveDoCliente = wiz.customer ? `${wiz.customer.id}|${wiz.customer.phone_number}` : '';
  useEffect(() => {
    // Pin do WhatsApp na tela = o cliente mandou onde está; quem escolhe é o operador.
    if (!entrega || !chaveDoCliente || pin || wiz.selectedAddress || wiz.routeQuote || wiz.calculatingRoute || wiz.pinEmUso) return;
    if (preSelecionadoPara.current === chaveDoCliente) return;
    const comPino = lugares.map((l) => l.endereco).filter(temPino);
    const texto = wiz.freeAddressText.trim();
    const alvo = texto ? comPino.find((e) => textoFalaDoLugar(texto, e)) : comPino[0];
    if (!alvo) return;
    preSelecionadoPara.current = chaveDoCliente;
    usarLugar(alvo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entrega, chaveDoCliente, pin, lugares, wiz.selectedAddress, wiz.routeQuote, wiz.calculatingRoute, wiz.pinEmUso, wiz.freeAddressText]);

  const calcular = () => {
    const texto = wiz.freeAddressText.trim();
    if (texto && !wiz.calculatingRoute) void wiz.handleCalculateRoute(texto);
  };

  const temCartoes = Boolean(pin) || lugares.length > 0;

  return (
    <div className="space-y-6">
      <Segmentado
        rotulo="Entrega ou retirada"
        valor={wiz.deliveryMethod}
        onChange={wiz.setDeliveryMethod}
        className="w-full sm:max-w-sm"
        opcoes={[
          { valor: 'delivery', rotulo: 'Entrega', icone: <TruckIcon className="h-4 w-4" /> },
          { valor: 'pickup', rotulo: 'Retirada', icone: <BuildingStorefrontIcon className="h-4 w-4" /> },
        ]}
      />

      {entrega && (
        <Bloco titulo="Endereço">
          {temCartoes && (
            <div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3" role="group" aria-label="Endereços do cliente">
              {pin && (
                <CartaoDeLugar
                  ativo={wiz.pinEmUso}
                  disabled={wiz.calculatingRoute}
                  onClick={() => void wiz.usarPinDoWhatsapp()}
                  icone={(
                    <span
                      title="Pino enviado no WhatsApp"
                      className={cn(
                        'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
                        wiz.pinEmUso ? 'bg-brand text-on-brand' : 'bg-success-soft text-success-token',
                      )}
                    >
                      <ChatBubbleLeftEllipsisIcon aria-hidden className="h-4 w-4" />
                    </span>
                  )}
                  titulo="Localização do WhatsApp"
                  detalhe={pin.address?.trim() || `${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}`}
                  extra={pin.shared_at ? (
                    <span className="block text-xs text-fg-muted-token">{formatRelativeTime(pin.shared_at)}</span>
                  ) : undefined}
                />
              )}
              {lugares.map(({ endereco: e, ids, vezes }) => {
                const ativo = Boolean(idEscolhido && ids.includes(idEscolhido));
                const pino = temPino(e);
                const bairro = linhaDoBairro(e);
                const rotulo = e.label?.trim();
                const detalhe = rotulo && rotulo.toLowerCase() !== (e.neighborhood || '').trim().toLowerCase()
                  ? [rotulo, bairro].filter(Boolean).join(' · ')
                  : bairro;
                return (
                  <CartaoDeLugar
                    key={e.id}
                    ativo={ativo}
                    disabled={wiz.calculatingRoute}
                    onClick={() => usarLugar(e)}
                    icone={<IconeDaOrigem pino={pino} ativo={ativo} />}
                    titulo={linhaDaRua(e)}
                    detalhe={detalhe}
                    extra={vezes > 1 ? (
                      <span className="mt-1 inline-block rounded-full bg-surface-2 px-1.5 text-badge tabular-nums text-fg-muted-token" title={`Salvo ${vezes} vezes`}>
                        {vezes}×
                      </span>
                    ) : undefined}
                  />
                );
              })}
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <Input
                label={temCartoes ? 'Outro endereço' : 'Endereço de entrega'}
                placeholder="Rua, número, bairro ou link do Maps"
                leftIcon={<MapPinIcon className="h-4 w-4" />}
                value={wiz.freeAddressText}
                onChange={(e) => wiz.setFreeAddressText(e.target.value)}
                onBlur={() => { if (!wiz.routeQuote) calcular(); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); calcular(); } }}
              />
            </div>
            <div className="flex gap-2">
              {wiz.customerHasPhone && !pin && (
                <Button
                  variant="outline"
                  aria-label="Usar localização enviada no WhatsApp"
                  title="Localização enviada no WhatsApp"
                  disabled={wiz.calculatingRoute}
                  onClick={() => void wiz.handleUseSharedLocation()}
                >
                  <ChatBubbleLeftEllipsisIcon className="h-4 w-4" />
                </Button>
              )}
              <Button
                variant="outline"
                className="flex-1 sm:flex-none"
                leftIcon={<CalculatorIcon className="h-4 w-4" />}
                disabled={!wiz.freeAddressText.trim() || wiz.calculatingRoute}
                isLoading={wiz.calculatingRoute}
                onClick={calcular}
                title="Enter"
              >
                Calcular frete
              </Button>
            </div>
          </div>

          <div
            data-testid="frete-do-pedido"
            aria-live="polite"
            className={cn(
              'flex items-center justify-between gap-3 rounded-lg px-4 py-3 text-sm',
              wiz.routeQuote ? 'bg-success-soft' : 'bg-surface-2',
            )}
          >
            <span className={cn('flex items-center gap-2', wiz.routeQuote ? 'font-medium text-fg-token' : 'text-fg-muted-token')}>
              <TruckIcon aria-hidden className={cn('h-4 w-4', wiz.routeQuote ? 'text-success-token' : 'text-fg-muted-token')} />
              {wiz.calculatingRoute ? 'Calculando…' : wiz.routeQuote ? 'Frete' : 'Frete ainda não calculado'}
              {wiz.routeQuote?.distance_km != null && (
                <span className="font-normal text-fg-muted-token">· {Number(wiz.routeQuote.distance_km).toFixed(1)} km</span>
              )}
              {wiz.routeQuote?.duration_minutes != null && (
                <span className="font-normal text-fg-muted-token">· {Math.round(Number(wiz.routeQuote.duration_minutes))} min</span>
              )}
            </span>
            {wiz.routeQuote && (
              <strong className="text-base tabular-nums text-fg-token">{formatCurrency(wiz.routeQuote.fee)}</strong>
            )}
          </div>
        </Bloco>
      )}

      <Bloco titulo="Quando">
        <Segmentado
          rotulo="Quando"
          valor={wiz.enableScheduling ? 'agendar' : 'agora'}
          onChange={(v) => wiz.setEnableScheduling(v === 'agendar')}
          className="w-full sm:max-w-sm"
          opcoes={[{ valor: 'agora', rotulo: 'Agora' }, { valor: 'agendar', rotulo: 'Agendar' }]}
        />
        {wiz.enableScheduling && (
          <SeletorDeFaixa
            storeSlug={wiz.storeSlug}
            data={wiz.scheduledDate}
            onData={wiz.setScheduledDate}
            faixa={wiz.scheduledTime}
            onFaixa={wiz.setScheduledTime}
          />
        )}
      </Bloco>
    </div>
  );
}
