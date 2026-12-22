/**
 * O dinheiro do pedido, no corpo da coluna de contexto: o que falta, como
 * receber (maquininha/dinheiro na mão, PIX, link) e as cobranças já feitas.
 *
 * Só desenha o que tem algo a dizer. Pedido pago no cartão sem cobrança extra
 * não tem corpo — a linha "Pagamento · Pago" da coluna já respondeu.
 *
 * Nenhum botão aqui é ouro: o ouro da tela é o passo seguinte do pedido.
 */
import React, { useState } from 'react';
import { ArrowTopRightOnSquareIcon, DocumentDuplicateIcon } from '@heroicons/react/24/outline';

import { Button, CampoDeDinheiro } from '../../../components/ui';
import { dinheiroNaFrase } from '../../../utils/formatters';
import type { Order, Payment } from '../../../types';
import { PAYMENT_RECORD_STATUS_LABELS, rotuloDePagamento } from '../../../utils/rotulosDeEstado';
import { urlSegura } from '../../../utils/urlSegura';
import { DesfazerLancamento } from '../../../components/orders/DesfazerLancamento';
import { saldoDoPedido, podeRegistrarPagamento } from '../saldoDoPedido';
import { Reais } from './Reais';

export interface PixGerado {
  pix_code?: string;
  pix_qr_code?: string;
  ticket_url?: string;
  /** O MP recusou o PIX e a cobrança seguiu por link (Checkout Pro). */
  via_link?: boolean;
}

export interface PagamentoDoPedidoProps {
  order: Order;
  payments: Payment[];
  /** Quanto falta receber (0 quando pago ou sem saldo informado). */
  falta: number;
  onRegistrarPagamento: () => void;
  valorDaCobranca: string;
  onMudarValorDaCobranca: (valor: string) => void;
  onGerarCobranca: () => void;
  gerandoCobranca: boolean;
  pixGerado: PixGerado | null;
  onCopiarPix: (codigo: string) => void;
  storeSlug?: string;
  /** Lançamento à mão desfeito: devolve o pedido refeito. */
  onPagamentoDesfeito?: (atualizado: Order) => void;
}

/** Código PIX visível e truncado: se o navegador negar a área de
 *  transferência, o aviso manda copiar à mão — e sem o texto na tela não
 *  haveria o que copiar. */
const CodigoPix: React.FC<{ codigo: string; onCopiar: (codigo: string) => void }> = ({ codigo, onCopiar }) => (
  <div className="flex items-center gap-2">
    <code
      title={codigo}
      className="min-w-0 flex-1 truncate rounded-md border border-dashed border-border-token px-2 py-2 text-caption text-fg-muted-token"
    >
      {codigo}
    </code>
    <Button
      variant="outline"
      size="sm"
      onClick={() => onCopiar(codigo)}
      aria-label="Copiar código PIX"
      leftIcon={<DocumentDuplicateIcon className="h-4 w-4" />}
    >
      Copiar
    </Button>
  </div>
);

const LinkDePagamento: React.FC<{ href: string }> = ({ href }) => (
  <a
    href={urlSegura(href)}
    target="_blank"
    rel="noreferrer"
    className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded border border-border-token text-body font-semibold text-fg-token transition-colors hover:bg-bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
  >
    <ArrowTopRightOnSquareIcon className="h-4 w-4" aria-hidden />
    Abrir link de pagamento
  </a>
);

/**
 * O corpo tem algo a dizer? Sem isto a coluna desenhava uma faixa vazia entre
 * "Forma" e o botão em todo pedido pago sem cobrança extra.
 */
export function pagamentoTemCorpo(
  order: Order,
  payments: Payment[],
  falta: number,
  pixGerado: PixGerado | null,
): boolean {
  const link = order.pix_ticket_url || order.payment_url || order.payment_link || order.init_point;
  return Boolean(
    saldoDoPedido(order).aMenor
      || podeRegistrarPagamento(order)
      || order.pix_code
      || link
      || falta > 0
      || pixGerado
      || payments.length > 0,
  );
}

export const PagamentoDoPedido: React.FC<PagamentoDoPedidoProps> = ({
  order,
  payments,
  falta,
  onRegistrarPagamento,
  valorDaCobranca,
  onMudarValorDaCobranca,
  onGerarCobranca,
  gerandoCobranca,
  pixGerado,
  onCopiarPix,
  storeSlug,
  onPagamentoDesfeito,
}) => {
  const [outroValor, setOutroValor] = useState(false);
  const lido = Number(String(valorDaCobranca).replace(',', '.'));
  const valorDigitado = valorDaCobranca !== '' && Number.isFinite(lido) ? lido : null;
  const saldo = saldoDoPedido(order);
  const link = order.pix_ticket_url || order.payment_url || order.payment_link || order.init_point || null;
  // Cobranças que não viraram dinheiro ficam recolhidas: um pedido pago com 3
  // tentativas canceladas mostrava 4 linhas de mesmo valor e mesmo peso, e a
  // que importa é a que entrou.
  const vivas = payments.filter((p) => p.status !== 'cancelled' && p.status !== 'failed');
  const mortas = payments.filter((p) => p.status === 'cancelled' || p.status === 'failed');

  return (
    <div className="flex flex-col gap-3">
      {/* Pago a menor era mudo: o pedido só parava em "processando". */}
      {saldo.aMenor && <p className="text-body font-semibold text-[var(--warning)]">{saldo.texto}</p>}

      {/* Dinheiro na mão / maquininha: sem isto o pedido ficava "Falta
          receber" para sempre. */}
      {podeRegistrarPagamento(order) && (
        <Button variant="outline" className="w-full" onClick={onRegistrarPagamento}>
          Registrar pagamento
        </Button>
      )}

      {/* PIX gravado no pedido: era texto de 200 caracteres para selecionar
          na mão, em 117 dos 172 pedidos da loja. */}
      {order.pix_code && <CodigoPix codigo={order.pix_code} onCopiar={onCopiarPix} />}
      {link && <LinkDePagamento href={link} />}

      {/* PIX: um botão com o valor já escrito. O campo cru ("94.8", com
          ponto) ao lado do botão era o que mais poluía a coluna; valor
          diferente do saldo é raro e mora atrás de "Outro valor". */}
      {falta > 0 && (
        <div className="flex flex-col gap-2">
          {outroValor && (
            <CampoDeDinheiro
              rotulo="Valor da cobrança"
              valor={valorDigitado}
              onMudar={(v) => onMudarValorDaCobranca(v === null ? '' : String(v))}
            />
          )}
          <div className="flex items-center gap-2">
            <Button variant="outline" className="min-w-0 flex-1" onClick={onGerarCobranca} isLoading={gerandoCobranca}>
              {gerandoCobranca ? 'Gerando…' : `Gerar cobrança PIX de ${dinheiroNaFrase(valorDigitado ?? falta)}`}
            </Button>
          </div>
          {!outroValor && (
            <button
              type="button"
              onClick={() => setOutroValor(true)}
              className="self-start text-caption font-medium text-fg-muted-token underline-offset-2 hover:text-fg-token hover:underline"
            >
              Outro valor
            </button>
          )}
        </div>
      )}

      {pixGerado && (
        <div className="flex flex-col gap-2 border-t border-border-token pt-3">
          {pixGerado.via_link && (
            <p className="text-caption text-fg-muted-token">O Mercado Pago recusou o PIX: mande o link ao cliente.</p>
          )}
          {pixGerado.pix_code && <CodigoPix codigo={pixGerado.pix_code} onCopiar={onCopiarPix} />}
          {pixGerado.pix_qr_code && (
            <img
              src={pixGerado.pix_qr_code.startsWith('data:') ? pixGerado.pix_qr_code : `data:image/png;base64,${pixGerado.pix_qr_code}`}
              alt="QR Code PIX"
              className="mx-auto h-32 w-32 rounded-lg bg-white p-1"
            />
          )}
          {pixGerado.ticket_url && <LinkDePagamento href={pixGerado.ticket_url} />}
        </div>
      )}

      {vivas.length > 0 && (
        <div className="flex flex-col gap-1.5 border-t border-border-token pt-3">
          <h3 className="text-caption font-medium text-fg-muted-token">Cobranças</h3>
          <ul className="flex flex-col gap-1.5 text-caption">
            {vivas.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate text-fg-token">
                  {rotuloDePagamento(p.payment_method)}
                  {' · '}
                  {/* Vocabulário da COBRANÇA, não do pedido: aqui o dinheiro
                      fica `completed`, o pedido fica `paid`. */}
                  <span className="text-fg-muted-token">{PAYMENT_RECORD_STATUS_LABELS[p.status] ?? p.status}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {/* O link mora no StorePayment. Sem ele na linha, ao reabrir
                      o pedido sobrava "Aguardando" e nada para mandar. */}
                  {p.payment_url && p.status === 'pending' && (
                    <a
                      href={urlSegura(p.payment_url)}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-brand-ink hover:underline"
                    >
                      Abrir cobrança
                    </a>
                  )}
                  {/* Só o que foi lançado à mão se desfaz aqui; o do
                      gateway é estorno (CE-2612151525: débito lançado
                      em cima do link já pago no crédito). */}
                  {p.status === 'completed' && p.lancamento_manual && !p.lancamento_manual.desfeito_em && onPagamentoDesfeito && (
                    <DesfazerLancamento
                      orderId={order.id}
                      paymentId={p.id}
                      storeSlug={storeSlug}
                      onDesfeito={onPagamentoDesfeito}
                    />
                  )}
                  <Reais valor={p.amount} className="font-semibold text-fg-token" />
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {mortas.length > 0 && (
        <details className="text-caption">
          <summary className="cursor-pointer text-fg-muted-token hover:text-fg-token">
            {mortas.length} tentativa{mortas.length > 1 ? 's' : ''} sem sucesso
          </summary>
          <ul className="mt-1.5 flex flex-col gap-1">
            {mortas.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 text-fg-muted-token">
                <span className="min-w-0 truncate">
                  {rotuloDePagamento(p.payment_method)}
                  {' · '}
                  {p.lancamento_manual?.desfeito_em
                    ? `Desfeito${p.lancamento_manual.desfeito_por ? ` por ${p.lancamento_manual.desfeito_por}` : ''}`
                    : (PAYMENT_RECORD_STATUS_LABELS[p.status] ?? p.status)}
                </span>
                <Reais valor={p.amount} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
};

PagamentoDoPedido.displayName = 'PagamentoDoPedido';

export default PagamentoDoPedido;
