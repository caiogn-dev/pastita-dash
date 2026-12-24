import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PhoneIcon,
  MapPinIcon,
  EnvelopeIcon,
  ShoppingBagIcon,
  SparklesIcon,
  XMarkIcon,
  ChatBubbleLeftRightIcon,
  CalendarDaysIcon,
  TagIcon,
  TrashIcon,
  PencilSquareIcon,
  BuildingOffice2Icon,
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import {
  Button, Badge, Input, Tabela, EmptyState, FalhaAoCarregar, SeloDeEstado, Skeleton, Gaveta,
  estadoDePedido,
} from '../../components/ui';
import { getErrorMessage } from '../../services';
import type { StoreCustomer, StoreCustomerAddress } from '../../services/storesApi';
import { useStore } from '../../hooks';
import { useCustomerOrders } from '../../hooks/queries/useCustomerOrders';
import { CLASSE_DO_AVATAR, getInitials } from '../../utils/avatar';
import { publicEmail } from '../../utils/internalEmail';
import { useOrderDetailModal } from '../../hooks/useOrderDetailModal';
import { cashbackService, type CashbackClienteRow } from '../../services/cashback';
import { ExtratoDeCashback } from './ExtratoDeCashback';
import { formatCurrency, formatPhone } from '../../utils/formatters';
import { formatarDocumento } from '../../utils/documento';
import { cn } from '../../utils/cn';
import { complementoDoEndereco, linhaDoEndereco, mapaDoEndereco } from './enderecoDoCliente';
import { TITULO_DE_BLOCO, formatDate } from './formatoDeClientes';
import { linhaDoTempo } from './linhaDoTempo';
import {
  ROTULO_DA_PESSOA, TOM_DO_GRUPO, rotuloDoCostume, ultimoPedido,
  type GrupoDeRitmo, type PedidoEmAndamento,
} from './ritmoDaBase';

/**
 * Pontos dos pedidos nos últimos 6 meses. Quem pede toda semana vira uma
 * fileira; quem sumiu vira um vazio à direita.
 */
const LinhaDoTempoDoCliente: React.FC<{
  pedidos: Array<{ id: string | number; created_at: string; status: string; total: number | string }>;
}> = ({ pedidos }) => {
  const { pontos, marcas } = useMemo(() => linhaDoTempo(pedidos, new Date()), [pedidos]);
  return (
    <div className="space-y-1.5">
      <h3 className={TITULO_DE_BLOCO}>Últimos 6 meses</h3>
      <div
        role="img"
        aria-label={`${pontos.length} ${pontos.length === 1 ? 'pedido' : 'pedidos'} nos últimos 6 meses`}
        className="relative h-6 rounded-pill bg-surface-2"
      >
        {marcas.slice(1).map((m) => (
          <span key={m.rotulo} aria-hidden className="absolute inset-y-1 w-px bg-border-token" style={{ left: `${m.pct}%` }} />
        ))}
        {pontos.map((p) => (
          <span
            key={p.id}
            title={`${formatDate(p.quando.toISOString())} · ${formatCurrency(p.total)}`}
            className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-pill bg-brand ring-2 ring-surface"
            style={{ left: `${Math.min(97, Math.max(3, p.pct))}%` }}
          />
        ))}
      </div>
      <div aria-hidden className="relative h-4 text-caption text-fg-muted-token">
        {marcas.map((m) => (
          <span key={m.rotulo} className="absolute" style={{ left: `${m.pct}%` }}>{m.rotulo}</span>
        ))}
      </div>
    </div>
  );
};

// ─── Customer Drawer ──────────────────────────────────────────────────────────

export interface CustomerDrawerProps {
  customer: StoreCustomer | null;
  /** Elemento dentro da ficha: é a `camada` dos atalhos J/K da página. */
  camadaRef?: React.RefObject<HTMLDivElement>;
  onClose: () => void;
  onEdit?: (customer: StoreCustomer) => void;
  /**
   * Grupo de ritmo, resolvido pelo pai com a MESMA conta das abas.
   *
   * Até 14/12 a ficha mostrava o segmento RFM do relatório (campeão, em
   * risco…) ao lado de uma lista que agora fala em ritmo: "Em risco" na
   * ficha e "No ritmo" na aba, para a mesma pessoa, era o "Ativos 39 × 15"
   * de novo. Opcional: sem ele a ficha só não mostra o selo.
   */
  grupo?: GrupoDeRitmo | null;
  /** Pedido do quadro deste cliente (em aberto ou entregue hoje), se houver. */
  emAndamento?: PedidoEmAndamento;
  /**
   * Saldo de cashback, buscado pelo PAI.
   *
   * Mesma regra do `grupo`: buscar aqui dentro faria uma consulta por ficha
   * aberta e obrigaria todo teste que monta o drawer isolado a carregar um
   * QueryClient só por causa disso — o arquivo já avisava e eu quebrei a regra
   * uma vez (05/09).
   */
  saldo?: CashbackClienteRow | null;
  /** Avisa o pai que o saldo mudou, para ele refazer a consulta. */
  onAjustado?: () => void;
  /** Excluir o cliente (o pai confirma e remove). Sem ele, o botão não aparece. */
  onDelete?: (customer: StoreCustomer) => void;
  /** Lixeira de cada endereço (o pai confirma e apaga). Sem ele, a lixeira não aparece. */
  onExcluirEndereco?: (customer: StoreCustomer, endereco: StoreCustomerAddress) => void;
}

export const CustomerDrawer: React.FC<CustomerDrawerProps> = ({
  customer, onClose, onEdit, grupo = null, emAndamento, saldo = null, onAjustado, onDelete, onExcluirEndereco, camadaRef,
}) => {
  const { storeId, storeSlug } = useStore();
  const storeQuery = storeSlug || storeId;
  const navigate = useNavigate();

  // Pedidos filtrados server-side por telefone (?customer=<phone>) — sem baixar 200.
  const customerPhone = customer?.phone || customer?.whatsapp || '';
  const ordersQuery = useCustomerOrders(storeQuery, customerPhone);

  // O grupo de ritmo chega PRONTO do pai, da mesma conta das abas.
  const orders = useMemo(() => ordersQuery.data?.results ?? [], [ordersQuery.data]);
  // Mesma convenção do kanban: o detalhe do pedido é um modal em `?pedido=`.
  const { openOrder } = useOrderDetailModal();

  const loadingOrders = ordersQuery.isLoading && ordersQuery.fetchStatus !== 'idle';
  // Falha ao buscar os pedidos SEM nada em cache. O histórico e os três KPIs
  // do topo saem todos daqui; sem esta guarda, a lista virava `[]` e a ficha
  // exibia "Gasto total R$ 0,00 · Pedidos 0" + "Nenhum pedido encontrado" —
  // exatamente o engano de "zeros" do incidente do Vinicius acima, só que
  // nascido de uma falha de rede/500 em vez de contador defasado. Com dado em
  // cache (falha só ao atualizar), mantém os números anteriores.
  const pedidosFalharam = ordersQuery.isError && ordersQuery.data === undefined;

  /**
   * Os indicadores saem dos MESMOS pedidos que a tabela abaixo mostra.
   *
   * Vinham de `total_orders`/`total_spent`, contadores gravados no cadastro
   * que ninguém mantém: a ficha do Vinicius dizia "0 pedidos, R$ 0,00" com o
   * pedido de R$ 36,99 listado logo abaixo, na mesma tela (04/09). Duas
   * fontes discordando na mesma janela é pior que não ter o número — quem lê
   * não sabe em qual acreditar.
   *
   * Cancelado não conta como venda; o histórico continua listando tudo,
   * porque lá o assunto é o que aconteceu, não o que a loja faturou.
   */
  const resumoDosPedidos = useMemo(() => {
    const pagos = orders.filter((o) => o.status !== 'cancelled');
    const gasto = pagos.reduce((t, o) => t + Number(o.total || 0), 0);
    return {
      pedidos: pagos.length,
      gasto,
      ticket: pagos.length ? gasto / pagos.length : 0,
    };
  }, [orders]);

  // Ajuste de saldo pela própria ficha. Antes só existia na tela de
  // Fidelidade, com o telefone digitado à mão: a ficha mostrava o número do
  // cliente e não deixava mexer nele.
  const [ajusteAberto, setAjusteAberto] = useState(false);
  // "De onde veio esse dinheiro?" — a pergunta que a ficha não respondia.
  // Fica fechado por padrão: o extrato só é buscado quando alguém pergunta.
  const [extratoAberto, setExtratoAberto] = useState(false);
  const [valorDoAjuste, setValorDoAjuste] = useState('');
  const [motivoDoAjuste, setMotivoDoAjuste] = useState('');
  const [ajustando, setAjustando] = useState(false);

  // J/K troca o cliente com a gaveta aberta. Sem zerar, o valor de ajuste
  // digitado para um cliente ficava pronto para "Creditar" no seguinte.
  useEffect(() => {
    setAjusteAberto(false);
    setExtratoAberto(false);
    setValorDoAjuste('');
    setMotivoDoAjuste('');
  }, [customer?.id]);

  const aplicarAjuste = async (sinal: 1 | -1) => {
    const telefone = customer?.whatsapp || customer?.phone || '';
    const valor = valorDoAjuste.replace(',', '.').trim();
    // `motivo` é obrigatório no backend de propósito: crédito sem
    // justificativa é o buraco por onde some dinheiro num programa de
    // fidelidade. A trava vive aqui também para não gastar a ida ao servidor.
    if (!telefone || !valor || Number(valor) <= 0 || !motivoDoAjuste.trim() || ajustando) return;
    setAjustando(true);
    try {
      await cashbackService.ajustar(String(storeQuery), {
        phone: telefone,
        valor: sinal > 0 ? valor : `-${valor}`,
        motivo: motivoDoAjuste.trim(),
      });
      toast.success(sinal > 0 ? 'Saldo creditado' : 'Saldo debitado');
      setValorDoAjuste('');
      setMotivoDoAjuste('');
      setAjusteAberto(false);
      onAjustado?.();
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setAjustando(false);
    }
  };

  const whatsappNumber = customer?.whatsapp || customer?.phone || '';
  const cleanPhone = whatsappNumber.replace(/\D/g, '');

  if (!customer) return null;

  const enderecosDaFicha = customer.address_list ?? [];
  const ultimo = ultimoPedido(customer, emAndamento, new Date());
  const estadoDoUltimo = ultimo.status ? estadoDePedido(ultimo.status) : null;
  const costume = rotuloDoCostume(customer.intervalo_de_costume, customer.pedidos_reais ?? customer.total_orders);

  return (
    <>
      <Gaveta ariaLabel={`Ficha de ${customer.user_name || 'cliente'}`} onClose={onClose} className="max-w-lg">

        {/* Header */}
        <div ref={camadaRef} className="flex items-center justify-between px-6 py-4 border-b border-border-token">
          <div className="flex items-center gap-3">
            {(() => {
              const initials = getInitials(customer.user_name, customer.whatsapp || customer.phone);
              return (
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${CLASSE_DO_AVATAR}`}>
                  {initials}
                </div>
              );
            })()}
            <div>
              <p className="font-bold text-fg-token leading-tight">{customer.user_name || '—'}</p>
              <p className="text-xs text-fg-muted-token">
                Cliente desde {formatDate(customer.created_at)}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="p-2 rounded text-fg-muted-token hover:text-fg-token hover:bg-bg-hover transition-colors"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        {/* KPI strip */}
        <div className="grid grid-cols-3 divide-x divide-border-token border-b border-border-token">
          <div className="px-4 py-3 text-center">
            <p className="mb-1 text-caption text-fg-muted-token">Gasto total</p>
            <p className="text-lg font-bold tabular-nums text-fg-token">
              {pedidosFalharam ? '—' : formatCurrency(resumoDosPedidos.gasto)}
            </p>
          </div>
          <div className="px-4 py-3 text-center">
            <p className="mb-1 text-caption text-fg-muted-token">Pedidos</p>
            <p className="text-lg font-bold tabular-nums text-fg-token">
              {pedidosFalharam ? '—' : resumoDosPedidos.pedidos}
            </p>
          </div>
          <div className="px-4 py-3 text-center">
            <p className="mb-1 text-caption text-fg-muted-token">Ticket médio</p>
            <p className="text-lg font-bold tabular-nums text-fg-token">
              {pedidosFalharam ? '—' : formatCurrency(resumoDosPedidos.ticket)}
            </p>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* Um ponto por pedido nos últimos 6 meses (protótipo de 04/12):
              o ritmo da pessoa num relance, antes da tabela do histórico. */}
          {!loadingOrders && !pedidosFalharam && orders.length > 0 && (
            <LinhaDoTempoDoCliente pedidos={orders} />
          )}

          {/* Contact */}
          <div className="space-y-2">
            <h3 className={TITULO_DE_BLOCO}>Contato</h3>
            <div className="rounded border border-border-token divide-y divide-border-token overflow-hidden">
              {(customer.whatsapp || customer.phone) && (
                <div className="flex items-center gap-3 px-4 py-3">
                  <PhoneIcon className="h-4 w-4 text-fg-muted-token shrink-0" />
                  <span className="text-sm text-fg-token">
                    <a
                      href={`tel:+${(customer.whatsapp || customer.phone || '').replace(/\D/g, '')}`}
                      className="hover:underline"
                    >
                      {formatPhone(customer.whatsapp || customer.phone)}
                    </a>
                  </span>
                </div>
              )}
              {customer.tipo_pessoa === 'pj' && (
                <div className="flex items-start gap-3 px-4 py-3">
                  <BuildingOffice2Icon className="h-4 w-4 mt-0.5 text-fg-muted-token shrink-0" />
                  <span className="text-sm text-fg-token">
                    {customer.razao_social}
                    <span className="block text-xs text-fg-muted-token tabular-nums">
                      {[customer.documento && `CNPJ ${formatarDocumento(customer.documento)}`,
                        customer.inscricao_estadual ? `IE ${customer.inscricao_estadual}` : 'IE isento']
                        .filter(Boolean).join(' · ')}
                    </span>
                  </span>
                </div>
              )}
              {customer.tipo_pessoa !== 'pj' && customer.documento && (
                <div className="flex items-center gap-3 px-4 py-3 text-sm text-fg-token tabular-nums">
                  <span className="w-4 text-center text-badge font-bold text-fg-muted-token">CPF</span>
                  {formatarDocumento(customer.documento)}
                </div>
              )}
              {(customer.email || publicEmail(customer.user_email)) && (
                <div className="flex items-center gap-3 px-4 py-3">
                  <EnvelopeIcon className="h-4 w-4 text-fg-muted-token shrink-0" />
                  <span className="text-sm text-fg-token">{customer.email || publicEmail(customer.user_email)}</span>
                </div>
              )}
              {/* Último pedido pela MESMA conta da lista. Era o
                  `last_order_at`, contador gravado por signal, que discorda
                  dos pedidos; e não via o pedido em preparo ainda não pago. */}
              {ultimo.quando && (
                <div className="flex items-center gap-3 px-4 py-3">
                  <CalendarDaysIcon className="h-4 w-4 text-fg-muted-token shrink-0" />
                  <span className="flex flex-wrap items-center gap-2 text-sm text-fg-token">
                    Último pedido: {ultimo.texto.toLowerCase()}
                    {estadoDoUltimo && (
                      <SeloDeEstado tone={estadoDoUltimo.tone}>{estadoDoUltimo.rotulo}</SeloDeEstado>
                    )}
                  </span>
                </div>
              )}
              {grupo && (
                <div className="flex items-center gap-3 px-4 py-3">
                  <SparklesIcon className="h-4 w-4 text-fg-muted-token shrink-0" />
                  <span className="flex flex-wrap items-center gap-2 text-sm text-fg-token">
                    <SeloDeEstado tone={TOM_DO_GRUPO[grupo]}>{ROTULO_DA_PESSOA[grupo]}</SeloDeEstado>
                    {costume !== '—' && <span className="text-fg-muted-token">costuma pedir {costume}</span>}
                  </span>
                </div>
              )}
              {customer.tags?.length > 0 && (
                <div className="flex items-start gap-3 px-4 py-3">
                  <TagIcon className="h-4 w-4 text-fg-muted-token shrink-0 mt-0.5" />
                  <div className="flex flex-wrap gap-1.5">
                    {/* Etiqueta é rótulo, não estado: verde aqui dizia "tudo
                        certo" sobre uma palavra qualquer. */}
                    {customer.tags.map(tag => (
                      <Badge key={tag} tone="neutral">{tag}</Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Endereços — todos, com o padrão marcado. A ficha não mostrava
              nenhum: para conferir onde entregar era preciso abrir a edição. */}
          {enderecosDaFicha.length > 0 && (
            <div className="space-y-2">
              <h3 className={TITULO_DE_BLOCO}>Endereços ({enderecosDaFicha.length})</h3>
              <ul className="rounded border border-border-token divide-y divide-border-token overflow-hidden">
                {enderecosDaFicha.map((a, i) => (
                  <li key={a.id ?? i} className="flex items-start gap-3 px-4 py-3">
                    <MapPinIcon className="h-4 w-4 text-fg-muted-token shrink-0 mt-0.5" />
                    <span className="text-sm text-fg-token">
                      <span className="flex items-center gap-2">
                        <a
                          href={mapaDoEndereco(a)}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:underline"
                          title="Abrir no mapa"
                        >
                          {linhaDoEndereco(a) || '—'}
                        </a>
                        {a.is_default && <Badge tone="brand">Padrão</Badge>}
                      </span>
                      {complementoDoEndereco(a) && (
                        <span className="block text-xs text-fg-muted-token">{complementoDoEndereco(a)}</span>
                      )}
                    </span>
                    {onExcluirEndereco && (
                      <button
                        type="button"
                        onClick={() => onExcluirEndereco(customer, a)}
                        aria-label={`Excluir endereço ${linhaDoEndereco(a) || i + 1}`}
                        title="Excluir endereço"
                        className="ml-auto -my-1 shrink-0 rounded-lg p-2 text-fg-muted-token hover:bg-bg-hover hover:text-danger-token focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Cashback — sempre presente enquanto a loja usa o programa.
              Escondê-lo com saldo zero deixava "cliente sem saldo" e "a loja
              não tem cashback" com exatamente a mesma cara — e o telefone
              gravado em outra grafia (com/sem o nono dígito) cai no mesmo
              zero, o que fazia a ficha mentir em silêncio. */}
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className={TITULO_DE_BLOCO}>Cashback</h3>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setExtratoAberto((v) => !v)}
                  className="text-xs font-semibold text-brand-ink hover:underline"
                >
                  De onde veio
                </button>
                <button
                  type="button"
                  onClick={() => setAjusteAberto((v) => !v)}
                  className="text-xs font-semibold text-brand-ink hover:underline"
                >
                  Ajustar saldo
                </button>
              </div>
            </div>
            <div className="rounded border border-border-token px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-lg font-bold text-brand-ink">
                  {formatCurrency(saldo?.saldo ?? 0)}
                </span>
                {saldo && Number(saldo.saldo) > 0 && (
                  <span className="text-xs text-fg-muted-token">
                    {saldo.dias_para_vencer === 0
                      ? 'vence hoje'
                      : `vence em ${saldo.dias_para_vencer} dia${saldo.dias_para_vencer > 1 ? 's' : ''}`}
                  </span>
                )}
              </div>
              {saldo && (Number(saldo.saldo_carteira) > 0 || saldo.cupons_entrega > 0) && (
                <p className="mt-1.5 text-xs text-fg-muted-token">
                  {Number(saldo.saldo_carteira) > 0 && (
                    // O comprado separado do concedido: são dinheiros
                    // diferentes e só um deles a loja ainda deve.
                    <>{formatCurrency(saldo.saldo_carteira)} são de carteira comprada</>
                  )}
                  {Number(saldo.saldo_carteira) > 0 && saldo.cupons_entrega > 0 && ' · '}
                  {saldo.cupons_entrega > 0 && (
                    <>{saldo.cupons_entrega} entrega{saldo.cupons_entrega > 1 ? 's' : ''} grátis</>
                  )}
                </p>
              )}

              {/* Montado só depois do clique: assim a consulta acontece uma
                  vez, quando alguém realmente pergunta. */}
              {extratoAberto && customerPhone && (
                <ExtratoDeCashback storeSlug={String(storeQuery)} telefone={customerPhone} />
              )}

              {ajusteAberto && (
                <div className="mt-3 space-y-2 border-t border-border-token pt-3">
                  <div className="grid grid-cols-3 gap-2">
                    <Input
                      label="Valor"
                      inputMode="decimal"
                      placeholder="10,00"
                      value={valorDoAjuste}
                      onChange={(e) => setValorDoAjuste(e.target.value)}
                    />
                    <div className="col-span-2">
                      <Input
                        label="Motivo"
                        placeholder="cortesia pelo atraso"
                        value={motivoDoAjuste}
                        onChange={(e) => setMotivoDoAjuste(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" isLoading={ajustando} onClick={() => aplicarAjuste(1)}>
                      Creditar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      isLoading={ajustando}
                      onClick={() => aplicarAjuste(-1)}
                    >
                      Debitar
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Order history */}
          <div className="space-y-2">
            <h3 className={TITULO_DE_BLOCO}>Histórico de pedidos</h3>
            {!customerPhone ? (
              <EmptyState
                className="rounded-lg border border-dashed border-border-token py-8"
                icone={<PhoneIcon className="h-7 w-7" />}
                titulo="Cliente sem telefone"
               
              />
            ) : loadingOrders ? (
              <Skeleton count={3} className="h-8" />
            ) : pedidosFalharam ? (
              <FalhaAoCarregar
                titulo="Não foi possível carregar os pedidos"
                onTentarDeNovo={() => ordersQuery.refetch()}
              />
            ) : orders.length === 0 ? (
              <EmptyState
                className="rounded-lg border border-dashed border-border-token py-8"
                icone={<ShoppingBagIcon className="h-7 w-7" />}
                titulo="Nenhum pedido encontrado"
                descricao="Nenhum pedido com o telefone deste cliente."
              />
            ) : (
              <Tabela<(typeof orders)[number]>
                itens={orders.slice(0, 15)}
                chave={(o) => String(o.id)}
                rotuloDaLinha={(o) => `Abrir pedido ${o.order_number}`}
                // Abre o MESMO modal de detalhe do kanban (`?pedido=<id>`): o
                // dono clicava na linha esperando ver itens e frete e não
                // acontecia nada.
                onAbrir={(o) => openOrder(String(o.id))}
                colunas={[
                  {
                    chave: 'numero',
                    cabecalho: 'Pedido',
                    render: (o) => (
                      <span className="font-mono text-xs font-semibold">#{o.order_number}</span>
                    ),
                  },
                  {
                    chave: 'data',
                    cabecalho: 'Data',
                    classe: 'max-sm:hidden',
                    render: (o) => (
                      <span className="text-xs text-fg-muted-token">{formatDate(o.created_at)}</span>
                    ),
                  },
                  {
                    chave: 'status',
                    cabecalho: 'Status',
                    render: (o) => {
                      const estado = estadoDePedido(o.status);
                      return <SeloDeEstado tone={estado.tone}>{estado.rotulo}</SeloDeEstado>;
                    },
                  },
                  {
                    chave: 'total',
                    cabecalho: 'Total',
                    alinhamento: 'direita',
                    render: (o) => <span className="font-bold tabular-nums">{formatCurrency(o.total)}</span>,
                  },
                ]}
              />
            )}
          </div>

          {/* Notes */}
          {customer.notes && (
            <div className="space-y-2">
              <h3 className={TITULO_DE_BLOCO}>Observações</h3>
              <p className="text-sm text-fg-muted-token bg-surface-2 rounded p-4 leading-relaxed">
                {customer.notes}
              </p>
            </div>
          )}
        </div>

        {/* Rodapé: a ação destrutiva fica à parte, à esquerda e sem moldura.
            "Excluir" entre dois botões dourados (27/10) era o botão mais
            fácil de acertar sem querer. */}
        <div className="px-6 py-4 border-t border-border-token flex items-center gap-2">
          {onDelete && (
            <Button
              variant="ghost"
              size="sm"
              className="mr-auto text-[var(--danger)] hover:bg-[var(--danger-soft)]"
              leftIcon={<TrashIcon className="h-4 w-4" />}
              onClick={() => onDelete(customer)}
            >
              Excluir
            </Button>
          )}
          {onEdit && (
            <Button
              variant="outline"
              className={cn('justify-center', !onDelete && 'mr-auto')}
              leftIcon={<PencilSquareIcon className="h-4 w-4" />}
              // A ficha fica aberta por baixo: salvar volta para ela já atualizada.
              onClick={() => onEdit(customer)}
            >
              Editar
            </Button>
          )}
          {cleanPhone && (
            <Button
              className="justify-center"
              leftIcon={<ChatBubbleLeftRightIcon className="h-4 w-4" />}
              onClick={() => {
                onClose();
                // Rota viva do inbox; WhatsAppInboxPage lê `?search` (não `?phone`).
                navigate(`/inbox/whatsapp?search=${cleanPhone}`);
              }}
            >
              Conversar no WhatsApp
            </Button>
          )}
        </div>
      </Gaveta>
    </>
  );
};
