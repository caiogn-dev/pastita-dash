/**
 * Novo pedido — assistente em 4 passos (28/10).
 *
 *   1 Cliente → 2 Itens → 3 Entrega → 4 Pagamento
 *
 * Um passo por vez, ocupando a tela; o pedido (itens e conta) fica sempre à
 * direita com o botão que segue. A versão anterior punha as quatro perguntas
 * na mesma tela e o dono se perdia: "não está no fluxo, estou me perdendo
 * para lançar pedidos". A trilha deixa voltar a qualquer passo.
 *
 * A lógica (cliente, frete, criação) é a mesma do assistente do celular:
 * `useNewOrderWizard`. Só a tela muda.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftIcon, ArrowRightIcon, BuildingStorefrontIcon, CheckIcon, ClockIcon, CreditCardIcon,
  MagnifyingGlassIcon, ShoppingBagIcon, TruckIcon, UserIcon,
} from '@heroicons/react/24/outline';
import { PageShell, SearchInput, Button, Switch } from '../../../components/ui';
import { useStore } from '../../../hooks';
import { cn } from '../../../utils/cn';
import { dinheiroNaFrase, formatCurrency } from '../../../utils/formatters';
import { precoVigenteDoProduto } from '../../../utils/precoVigente';
import { useNewOrderWizard, type NewOrderWizard } from '../../../components/orders/newOrder/useNewOrderWizard';
import { useProdutosDaLoja } from '../../../components/orders/newOrder/useProdutosDaLoja';
import { rascunhoDoEstado } from '../../../components/orders/newOrder/rascunhoDaConversa';
import { PAYMENT_LABELS } from '../../../components/orders/newOrder/types';
import { categoriasDoCatalogo, filtrarCatalogo, seloDeEstoque } from './catalogoDoPedido';
import { ClienteDoPedido } from './ClienteDoPedido';
import { EntregaDoPedido } from './EntregaDoPedido';
import { ResumoDoPedido, contaDoPedido } from './ResumoDoPedido';
import { PagamentoDoPedido } from './PagamentoDoPedido';
import { EscolhasDoCombo } from './EscolhasDoCombo';
import { EscolhaDoTamanho } from './EscolhaDoTamanho';
import { variantesAtivas, linhaDaVariante } from './variantesDoPedido';
import type { Product } from '../../../services/products';
import { chaveDoCombo, comboComoProduto, comboDoProduto, precoDoCombo, resumoDasEscolhas } from './combosDoPedido';
import type { StoreCombo } from '../../../services/storesApi';

const SEM_COMBOS: StoreCombo[] = [];

const TOM_DO_SELO = {
  ok: 'bg-success-soft text-success-token',
  alerta: 'bg-warning-soft text-warning-token',
  perigo: 'bg-danger-soft text-danger-token',
} as const;

type CamposDoQueFalta = Pick<NewOrderWizard, 'customer' | 'cart' | 'deliveryMethod' | 'freeAddressText' | 'routeQuote' | 'enableScheduling' | 'scheduledDate' | 'scheduledTime' | 'paymentMethod' | 'bandeiraDoVale'>;

export const PASSOS = [
  { id: 'cliente', rotulo: 'Cliente', pergunta: 'Quem é o cliente?' },
  { id: 'itens', rotulo: 'Itens', pergunta: 'O que vai no pedido?' },
  { id: 'entrega', rotulo: 'Entrega', pergunta: 'Entrega ou retirada?' },
  { id: 'pagamento', rotulo: 'Pagamento', pergunta: 'Como vai pagar?' },
] as const;
export type Passo = typeof PASSOS[number]['id'];

/** O que segura cada passo — o botão diz, em vez de só ficar cinza. */
export function faltaNoPasso(passo: Passo, wiz: CamposDoQueFalta): string | null {
  if (passo === 'cliente') {
    if (!wiz.customer) return 'Escolha o cliente';
    if (wiz.customer.id === '') {
      const tel = (wiz.customer.phone_number_edited || wiz.customer.phone_number || '').replace(/\D/g, '');
      if (tel.length < 10) return 'Informe o telefone do cliente';
    }
  }
  if (passo === 'itens' && wiz.cart.length === 0) return 'Adicione pelo menos um item';
  if (passo === 'entrega') {
    if (wiz.deliveryMethod === 'delivery') {
      if (!wiz.freeAddressText.trim()) return 'Informe o endereço de entrega';
      if (!wiz.routeQuote) return 'Calcule o frete';
    }
    if (wiz.enableScheduling && (!wiz.scheduledDate || !wiz.scheduledTime)) return 'Escolha a data e a faixa do agendamento';
  }
  if (passo === 'pagamento' && wiz.paymentMethod === 'voucher_on_delivery' && !wiz.bandeiraDoVale) {
    return 'Escolha a bandeira do vale';
  }
  return null;
}

/** Primeiro passo com pendência — é para onde "Falta: …" leva. */
export function passoPendente(wiz: CamposDoQueFalta): Passo | null {
  return PASSOS.find((p) => faltaNoPasso(p.id, wiz))?.id ?? null;
}

/** O que ainda impede concluir o pedido inteiro. */
export function oQueFalta(wiz: CamposDoQueFalta): string | null {
  const passo = passoPendente(wiz);
  return passo ? faltaNoPasso(passo, wiz) : null;
}

export const NovoPedidoPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { storeId, storeSlug } = useStore();
  const voltar = () => navigate(storeId ? `/stores/${storeId}/orders` : '/orders');

  const wiz = useNewOrderWizard({
    storeSlug: storeSlug || '',
    storeId: storeId || undefined,
    onCreated: voltar,
  });

  // "Criar pedido desta conversa" (inbox) chega com o rascunho no state.
  useEffect(() => {
    const rascunho = rascunhoDoEstado(location.state);
    if (rascunho) wiz.aplicarRascunho(rascunho);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { produtos: soProdutos, combos = SEM_COMBOS, carregando } = useProdutosDaLoja(wiz.productStoreKey);
  // Combos entram no catálogo como cartões da categoria "Combos", na frente.
  const produtos = useMemo(() => [...combos.map(comboComoProduto), ...soProdutos], [combos, soProdutos]);
  const [comboAberto, setComboAberto] = useState<StoreCombo | null>(null);
  const [tamanhoAberto, setTamanhoAberto] = useState<Product | null>(null);
  const [categoria, setCategoria] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const buscaRef = useRef<HTMLInputElement>(null);
  const [passo, setPasso] = useState<Passo>('cliente');

  const categorias = useMemo(() => categoriasDoCatalogo(produtos), [produtos]);
  const visiveis = useMemo(() => filtrarCatalogo(produtos, categoria, busca), [produtos, categoria, busca]);
  const qtd = new Map<string, number>();
  for (const c of wiz.cart) {
    // Linhas do mesmo combo (escolhas diferentes) somam no cartão dele.
    const chave = c.combo ? `combo:${c.combo.id}` : c.variant ? c.variant.produtoId : c.product.id;
    qtd.set(chave, (qtd.get(chave) ?? 0) + c.quantity);
  }
  const itensNoPedido = wiz.cart.reduce((n, c) => n + c.quantity, 0);
  const conta = contaDoPedido(wiz);

  const indice = PASSOS.findIndex((p) => p.id === passo);
  const ultimo = indice === PASSOS.length - 1;
  const faltaAqui = faltaNoPasso(passo, wiz);
  const pendente = passoPendente(wiz);
  const falta = oQueFalta(wiz);

  const irPara = (p: Passo) => setPasso(p);
  const seguir = () => {
    if (faltaAqui) return;
    if (ultimo) { if (!falta) void wiz.handleSubmit(); return; }
    setPasso(PASSOS[indice + 1].id);
  };

  // Itens: a busca já vem com o cursor.
  useEffect(() => {
    if (passo === 'itens') buscaRef.current?.focus();
  }, [passo]);

  // Atalhos do balcão: "/" busca produto; Ctrl+Enter segue (ou conclui).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null;
      const digitando = alvo && (alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA' || alvo.isContentEditable);
      if (e.key === '/' && !digitando && passo === 'itens') { e.preventDefault(); buscaRef.current?.focus(); }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); seguir(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const adicionar = (id: string) => {
    const p = produtos.find((x) => x.id === id);
    if (!p) return;
    const combo = comboDoProduto(p);
    if (combo) { setComboAberto(combo); return; }
    // Com tamanhos (5/10 pessoas), escolhe o tamanho antes de entrar.
    if (variantesAtivas(p).length > 0) { setTamanhoAberto(p); return; }
    const atual = qtd.get(id) ?? 0;
    if (atual > 0) wiz.changeQty(id, atual + 1);
    else wiz.addToCart(p);
  };

  const opcoesDeCategoria = [
    { nome: null as string | null, rotulo: 'Todos', quantidade: produtos.length },
    ...categorias.map((c) => ({ nome: c.nome as string | null, rotulo: c.nome, quantidade: c.quantidade })),
  ];

  // O que cada passo já decidiu, na própria trilha.
  const resumoDoPasso: Record<Passo, string> = {
    cliente: wiz.customer ? (wiz.customer.name || 'Cliente novo') : '',
    itens: itensNoPedido ? `${itensNoPedido} ${itensNoPedido === 1 ? 'item' : 'itens'}` : '',
    entrega: wiz.deliveryMethod === 'pickup' ? 'Retirada' : (wiz.routeQuote ? 'Entrega' : ''),
    pagamento: '',
  };

  const catalogo = (
    <div className="space-y-3">
      {/* Busca e categorias numa faixa só: os produtos ficam com a largura toda. */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="sm:w-72 sm:shrink-0">
          <SearchInput
            ref={buscaRef}
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar ( / )"
            aria-label="Buscar produto"
            onKeyDown={(e) => { if (e.key === 'Enter' && visiveis[0]) adicionar(visiveis[0].id); }}
          />
        </div>
        <nav
          aria-label="Categorias"
          className="scrollbar-none -mx-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-1 py-0.5"
        >
          {opcoesDeCategoria.map((c) => {
            const ativa = categoria === c.nome && !busca;
            return (
              <button
                key={c.rotulo}
                type="button"
                aria-pressed={ativa}
                onClick={() => { setCategoria(c.nome); setBusca(''); }}
                className={cn(
                  'flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                  ativa ? 'border-brand bg-brand-soft font-semibold text-brand-ink' : 'border-border-token text-fg-token hover:bg-bg-hover',
                )}
              >
                <span className="whitespace-nowrap">{c.rotulo}</span>
                <span className={cn('text-xs tabular-nums', ativa ? 'text-brand-ink' : 'text-fg-muted-token')}>{c.quantidade}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <section aria-label="Produtos" aria-busy={carregando} className="min-w-0">
        {carregando ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5" aria-hidden>
            {Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton h-[5.5rem] rounded-lg" />)}
          </div>
        ) : visiveis.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg bg-surface-2 py-10 text-center text-sm text-fg-muted-token">
            <MagnifyingGlassIcon aria-hidden className="h-6 w-6" />
            {busca ? `Nada encontrado para "${busca}"` : 'Nenhum produto nesta categoria'}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {visiveis.map((p) => {
              const selo = seloDeEstoque(p);
              const n = qtd.get(p.id) ?? 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={selo?.esgotado}
                  aria-label={`Adicionar ${p.name}`}
                  onClick={() => adicionar(p.id)}
                  className={cn(
                    'relative flex h-[5.5rem] flex-col justify-between rounded-lg border p-3 text-left transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                    'disabled:cursor-not-allowed disabled:opacity-50',
                    n > 0 ? 'border-brand bg-brand-soft' : 'border-border-token bg-surface hover:border-border-strong-token hover:bg-bg-hover',
                  )}
                >
                  <span className="flex min-w-0 items-start gap-2.5 pr-6">
                    {fotoDoProduto(p) && (
                      <img src={fotoDoProduto(p)!} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-md object-cover" />
                    )}
                    <span className="line-clamp-2 text-sm font-medium leading-tight text-fg-token">{p.name}</span>
                  </span>
                  <span className="flex items-end justify-between gap-2">
                    <span className="text-sm font-semibold tabular-nums text-fg-token">{formatCurrency(precoVigenteDoProduto(p))}</span>
                    {selo && (
                      <span className={cn('rounded-full px-2 py-0.5 text-overline font-semibold', TOM_DO_SELO[selo.tom])}>
                        {selo.texto}
                      </span>
                    )}
                  </span>
                  {n > 0 && (
                    <span className="absolute right-2 top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-badge font-bold tabular-nums text-on-brand">
                      {n}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );

  // O pedido como ficou até aqui, em linhas que levam ao passo que as decide.
  const contexto: { passo: Passo; icone: React.ReactNode; rotulo: string; valor: string; vazio: boolean }[] = [
    {
      passo: 'cliente', icone: <UserIcon className="h-4 w-4" />, rotulo: 'Cliente',
      valor: wiz.customer ? (wiz.customer.name || wiz.customer.phone_number_edited || 'Cliente novo') : 'Sem cliente',
      vazio: !wiz.customer,
    },
    {
      passo: 'entrega',
      icone: wiz.deliveryMethod === 'pickup' ? <BuildingStorefrontIcon className="h-4 w-4" /> : <TruckIcon className="h-4 w-4" />,
      rotulo: wiz.deliveryMethod === 'pickup' ? 'Retirada' : 'Entrega',
      valor: wiz.deliveryMethod === 'pickup' ? 'Na loja' : (wiz.freeAddressText.trim() || 'Sem endereço'),
      vazio: wiz.deliveryMethod === 'delivery' && !wiz.routeQuote,
    },
    {
      passo: 'entrega', icone: <ClockIcon className="h-4 w-4" />, rotulo: 'Quando',
      valor: wiz.enableScheduling
        ? [dataCurta(wiz.scheduledDate), wiz.scheduledTime].filter(Boolean).join(' · ') || 'Agendar'
        : 'Agora',
      vazio: wiz.enableScheduling && (!wiz.scheduledDate || !wiz.scheduledTime),
    },
    {
      passo: 'pagamento', icone: <CreditCardIcon className="h-4 w-4" />, rotulo: 'Pagamento',
      valor: PAYMENT_LABELS[wiz.paymentMethod], vazio: false,
    },
  ];

  return (
    <PageShell
      titulo="Novo pedido"
      variante="quadro"
      acoes={
        <Button variant="outline" size="sm" leftIcon={<ArrowLeftIcon className="h-4 w-4" />} onClick={voltar} title="Voltar ao quadro de pedidos">
          Pedidos
        </Button>
      }
    >
      <div className="grid items-start gap-4 pb-28 lg:grid-cols-[minmax(0,1fr)_22rem] lg:pb-0 xl:grid-cols-[minmax(0,1fr)_25rem]">
        <div className="superficie flex min-w-0 flex-col lg:min-h-[calc(100dvh-10rem)]">
          {/* Trilha: número, nome e o que o passo já decidiu. Volta a qualquer um. */}
          <nav aria-label="Passos do pedido" className="overflow-hidden rounded-t-xl border-b border-border-token bg-surface-2">
            <ol className="grid grid-cols-4">
              {PASSOS.map((p, i) => {
                const ativo = p.id === passo;
                const feito = !faltaNoPasso(p.id, wiz) && i < indice;
                return (
                  <li key={p.id} className="min-w-0">
                    <button
                      type="button"
                      aria-current={ativo ? 'step' : undefined}
                      onClick={() => irPara(p.id)}
                      className={cn(
                        'flex w-full min-w-0 items-center gap-2 px-2 py-2.5 text-left transition-colors sm:gap-2.5 sm:px-4 sm:py-3',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand',
                        ativo ? 'bg-surface shadow-inner-primary' : 'hover:bg-surface',
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums',
                          ativo ? 'bg-brand text-on-brand' : feito ? 'bg-success-soft text-success-token' : 'bg-surface text-fg-muted-token',
                        )}
                      >
                        {feito ? <CheckIcon className="h-3.5 w-3.5" /> : i + 1}
                      </span>
                      <span className="min-w-0">
                        <span className={cn('block truncate text-sm', ativo ? 'font-semibold text-fg-token' : 'font-medium text-fg-token')}>{p.rotulo}</span>
                        <span className="block truncate text-xs text-fg-muted-token">{resumoDoPasso[p.id] || '—'}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <section aria-label={PASSOS[indice].rotulo} className="flex-1 p-4 sm:p-5">
            <header className="mb-4 flex items-baseline justify-between gap-3">
              <h2 className="text-base font-semibold text-fg-token">{PASSOS[indice].pergunta}</h2>
              <span className="shrink-0 text-xs tabular-nums text-fg-muted-token">{indice + 1}/{PASSOS.length}</span>
            </header>
            {passo === 'cliente' && (
              <ClienteDoPedido wiz={wiz} onEscolhido={() => setPasso('itens')} />
            )}
            {passo === 'itens' && catalogo}
            {passo === 'entrega' && <EntregaDoPedido wiz={wiz} />}
            {passo === 'pagamento' && (
              <div className="space-y-5">
                <PagamentoDoPedido wiz={wiz} total={conta.total} />
                <div className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 px-4 py-3 text-sm text-fg-token">
                  <span>Avisar o cliente no WhatsApp</span>
                  <Switch
                    ligado={!wiz.suppressNotifications}
                    onMudar={(v) => wiz.setSuppressNotifications(!v)}
                    rotulo="Avisar o cliente no WhatsApp"
                  />
                </div>
              </div>
            )}
          </section>
        </div>

        <aside aria-label="Pedido" className="superficie min-w-0 lg:sticky lg:top-4">
          <header className="flex items-center justify-between gap-3 border-b border-border-token px-4 py-3">
            <h2 className="flex items-center gap-2 text-base font-semibold text-fg-token">
              <ShoppingBagIcon aria-hidden className="h-5 w-5 text-fg-muted-token" />
              Pedido
            </h2>
            {itensNoPedido > 0 && (
              <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-medium tabular-nums text-fg-muted-token">
                {itensNoPedido} {itensNoPedido === 1 ? 'item' : 'itens'}
              </span>
            )}
          </header>

          <ul aria-label="Dados do pedido" className="divide-y divide-border-token border-b border-border-token text-sm">
            {contexto.map((c) => (
              <li key={c.rotulo}>
                <button
                  type="button"
                  onClick={() => irPara(c.passo)}
                  title={`Ir para ${PASSOS.find((p) => p.id === c.passo)?.rotulo}`}
                  className="grid w-full grid-cols-[1.25rem_5.5rem_minmax(0,1fr)] items-center gap-2 px-4 py-2 text-left transition-colors hover:bg-bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
                >
                  <span aria-hidden className="text-fg-muted-token">{c.icone}</span>
                  <span className="text-fg-muted-token">{c.rotulo}</span>
                  <span className={cn('truncate text-right', c.vazio ? 'text-fg-muted-token' : 'font-medium text-fg-token')}>{c.valor}</span>
                </button>
              </li>
            ))}
          </ul>

          <div className="px-4 py-3 lg:max-h-[calc(100vh-26rem)] lg:overflow-y-auto">
            <ResumoDoPedido wiz={wiz} />
          </div>

          {/* No celular a barra de ação desce para o rodapé da tela, com o total à vista. */}
          <div className="fixed inset-x-0 bottom-0 z-30 space-y-1.5 border-t border-border-token bg-surface px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-flutuante lg:static lg:z-auto lg:rounded-b-xl lg:bg-surface-2 lg:pb-3 lg:shadow-none">
            <div className="flex items-center gap-2">
              {indice > 0 && (
                <Button variant="outline" size="lg" onClick={() => setPasso(PASSOS[indice - 1].id)} aria-label="Voltar" title="Passo anterior">
                  <ArrowLeftIcon className="h-4 w-4" />
                </Button>
              )}
              <span className="shrink-0 text-right lg:hidden">
                <span className="block text-xs text-fg-muted-token">Total</span>
                <span className="block text-base font-bold tabular-nums text-fg-token">{formatCurrency(conta.total)}</span>
              </span>
              <Button
                className="flex-1 justify-center"
                size="lg"
                disabled={Boolean(faltaAqui) || (ultimo && Boolean(falta))}
                isLoading={wiz.submitting}
                onClick={seguir}
                title="Ctrl+Enter"
                rightIcon={ultimo ? <CheckIcon className="h-4 w-4" /> : <ArrowRightIcon className="h-4 w-4" />}
              >
                {ultimo ? `Concluir · ${dinheiroNaFrase(conta.total)}` : `Continuar · ${PASSOS[indice + 1].rotulo}`}
              </Button>
            </div>
            {faltaAqui ? (
              <p role="status" className="text-center text-xs text-danger-token">{faltaAqui}</p>
            ) : ultimo && falta && pendente ? (
              <button
                type="button"
                onClick={() => irPara(pendente)}
                className="w-full text-center text-xs text-danger-token underline"
              >
                {falta}
              </button>
            ) : null}
          </div>
        </aside>
      </div>
      {tamanhoAberto && (
        <EscolhaDoTamanho
          produto={tamanhoAberto}
          onFechar={() => setTamanhoAberto(null)}
          onEscolher={(v) => {
            wiz.addComboToCart(linhaDaVariante(tamanhoAberto, v));
            setTamanhoAberto(null);
          }}
        />
      )}
      {comboAberto && (
        <EscolhasDoCombo
          combo={comboAberto}
          onFechar={() => setComboAberto(null)}
          onAdicionar={(escolhas) => {
            const c = comboAberto;
            wiz.addComboToCart({
              product: { ...comboComoProduto(c), id: chaveDoCombo(c.id, escolhas), price: precoDoCombo(c, escolhas) },
              quantity: 1,
              combo: { id: c.id, selections: escolhas, resumo: resumoDasEscolhas(c, escolhas) },
            });
            setComboAberto(null);
          }}
        />
      )}
    </PageShell>
  );
};

/** Foto do produto, se houver — ajuda a achar o item no olho. */
function fotoDoProduto(p: { image_url?: string | null; main_image_url?: string | null; image?: string | null; main_image?: string | null }): string | null {
  return p.main_image_url || p.image_url || p.main_image || p.image || null;
}

/** "2026-12-01" → "01/12". */
function dataCurta(iso: string): string {
  const [, m, d] = (iso || '').split('-');
  return m && d ? `${d}/${m}` : '';
}

export default NovoPedidoPage;
