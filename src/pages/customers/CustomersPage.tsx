/**
 * Clientes — tabela indexada (molde M3 do redesign, aprovado pelo dono em
 * 04/12).
 *
 * De cima para baixo, a ordem em que o lojista pergunta:
 *
 *   resumo   → "quantos são, quantos compram, quanto deixaram" (uma linha;
 *              eram quatro cartões, e um deles — "Ativos" — contava cadastro
 *              habilitado com o mesmo nome da aba que conta quem compra)
 *   abas     → "quem precisa de mim": No ritmo · Hora de pedir · Parando ·
 *              Sumidos · Nunca compraram, pelo RITMO de cada um
 *   faixa    → a ação do grupo ("4 parando de comprar → Mandar cupom"),
 *              sempre num fluxo que já existe
 *   tabela   → quem são, com Último pedido e Costuma pedir
 *   ficha    → abre ao lado (gaveta) com endereço próprio, `?abrir=<id>`;
 *              J/K anda pela lista, Esc fecha
 *
 * A conta do ritmo mora em `ritmoDaBase.ts` (função pura, testada) e é a
 * mesma para a aba, a linha, a ficha e o resumo.
 */
import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  ArrowPathIcon,
  ArrowRightIcon,
  PhoneIcon,
  UserGroupIcon,
  ChatBubbleLeftRightIcon,
  BuildingOffice2Icon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import {
  AbasDeVisao, Aviso, Button, RowActions, PageShell, Tabela, SearchInput, SeloDeEstado, Skeleton,
  estadoDeCliente, estadoDePedido,
  type AbaDeVisao,
} from '../../components/ui';
import { ritmoDoCliente } from './rotulosDeCrm';
import { getErrorMessage } from '../../services';
import { StoreCustomer, StoreCustomerAddress, deleteCustomer, excluirEnderecoDoCliente, getCustomer } from '../../services/storesApi';
import { downloadBlob } from '../../services/reports';
import { useStore, useDebounce } from '../../hooks';
import { useCustomerStats } from '../../hooks/queries/useCustomerStats';
import { useConfirm } from '../../hooks/useConfirm';
import { getAvatarColor, getInitials } from '../../utils/avatar';
import { publicEmail } from '../../utils/internalEmail';
import { estadoDaLista } from '../../utils/estadoDaLista';
import { buscaInicialDaUrl } from './buscaPelaUrl';
import { useSaldoDoCliente } from '../../hooks/queries/useSaldoDoCliente';
import { OrderDetailModal } from '../../components/orders/OrderDetailModal';
import { formatCurrency, formatPhone } from '../../utils/formatters';
import { formatarDocumento } from '../../utils/documento';
import { complementoDoEndereco, linhaDoEndereco } from './enderecoDoCliente';
import { formatDate } from './formatoDeClientes';
import { CustomerDrawer } from './FichaDoCliente';
import { CustomerFormDrawer } from './FormularioDoCliente';
import { planilhaDaLista } from './planilhaDaLista';
import {
  GRUPOS_DE_RITMO, ROTULO_DA_PESSOA, ROTULO_DO_GRUPO, abaDaUrl, acaoDoGrupo, bateComBusca, fichaDaUrl,
  grupoDoCliente, indiceDeBusca, pedidosEmAndamentoPorCliente, ritmoDaBase, rotuloDoCostume, ultimoPedido, vizinhoNaLista,
  type AbaDeClientes, type GrupoDeRitmo,
} from './ritmoDaBase';
import { LOTE_DA_BASE, LOTES_NO_MAXIMO, useBaseDeClientes } from './useBaseDeClientes';
import { cn } from '../../utils/cn';

// As gavetas moraram aqui até 14/12 (1.590 linhas num arquivo). Continuam
// exportadas por este caminho para quem já as importa.
export { CustomerFormDrawer, type CustomerFormDrawerProps } from './FormularioDoCliente';
export { CustomerDrawer } from './FichaDoCliente';

const PAGE_SIZE = 30;

/**
 * Cor da contagem na aba. Só os dois grupos que ainda dá para segurar pedem
 * o olho: quem está na hora de pedir e quem está parando. Sumido e nunca
 * comprou são campanha, não urgência.
 */
const TOM_DA_ABA: Record<GrupoDeRitmo, AbaDeVisao['tom']> = {
  no_ritmo: 'neutro',
  hora_de_pedir: 'atencao',
  parando: 'perigo',
  sumidos: 'neutro',
  nunca_compraram: 'neutro',
};

const VAZIO_DO_GRUPO: Record<GrupoDeRitmo, string> = {
  no_ritmo: 'Ninguém no ritmo agora',
  hora_de_pedir: 'Ninguém na hora de pedir',
  parando: 'Ninguém parando de comprar',
  sumidos: 'Ninguém sumido',
  nunca_compraram: 'Todo cadastro já comprou',
};

const COR_DA_BARRA = { bom: 'bg-success-token', atencao: 'bg-warning-token', perigo: 'bg-danger-token', neutro: 'bg-fg-muted-token' } as const;
const COR_DO_TEXTO = { bom: 'text-success-token', atencao: 'text-warning-token', perigo: 'text-danger-token', neutro: 'text-fg-muted-token' } as const;

/** Tecla de atalho só quando ninguém está digitando nem há diálogo por cima. */
function teclaLivre(e: KeyboardEvent, modaisPermitidos: number): boolean {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return false;
  const alvo = e.target as HTMLElement | null;
  if (alvo?.closest?.('input, textarea, select, [contenteditable="true"]')) return false;
  return document.querySelectorAll('[aria-modal="true"]').length <= modaisPermitidos;
}

export const CustomersPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { storeId, storeSlug } = useStore();
  const storeQuery = storeSlug || storeId;
  const navigate = useNavigate();

  // ── Dados ────────────────────────────────────────────────────────────────
  const base = useBaseDeClientes(storeQuery);
  // Só a receita sai daqui: é a régua do Histórico/Pagamentos, e somar o
  // gasto dos cadastros daria um terceiro número para a mesma pergunta.
  const statsQuery = useCustomerStats(storeQuery);

  // "Hoje/Ontem" contados a partir de quando os dados chegaram.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const agora = useMemo(() => new Date(), [base.clientes, base.pedidosDoQuadro]);
  const emAndamento = useMemo(
    () => pedidosEmAndamentoPorCliente(base.clientes, base.pedidosDoQuadro),
    [base.clientes, base.pedidosDoQuadro],
  );
  const { grupoDe, contagem } = useMemo(() => ritmoDaBase(base.clientes, emAndamento), [base.clientes, emAndamento]);
  const indices = useMemo(() => new Map(base.clientes.map((c) => [c.id, indiceDeBusca(c)])), [base.clientes]);

  // ── Aba, busca e página: tudo na URL (F5 e link mantêm a tela) ──────────
  const aba = abaDaUrl(searchParams);
  const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10) || 1);

  const mudarUrl = useCallback((mudar: (p: URLSearchParams) => void, replace = false) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      mudar(next);
      return next;
    }, replace ? { replace: true } : undefined);
  }, [setSearchParams]);

  // `replace`, como no PageTabs: trocar de aba é olhar outro recorte da mesma
  // lista; o Voltar do navegador sai da tela (ou fecha a ficha), não
  // percorre abas.
  const mudarAba = (nova: AbaDeClientes) => mudarUrl((p) => {
    if (nova === 'todos') p.delete('aba'); else p.set('aba', nova);
    p.delete('segmento'); // link antigo, da régua fixa
    p.delete('page');
  }, true);
  const setPage = (n: number) => mudarUrl((p) => { if (n > 1) p.set('page', String(n)); else p.delete('page'); });

  // A busca nasce da URL: o link do relatório ("Fulana, em risco") chega
  // filtrado. Filtra na hora (a base está na memória); a URL só acompanha
  // depois do debounce, para não virar uma entrada de histórico por letra.
  const [search, setSearch] = useState(() => buscaInicialDaUrl(searchParams));
  const termo = useDeferredValue(search).trim();
  const debouncedSearch = useDebounce(search.trim(), 400);
  useEffect(() => {
    mudarUrl((p) => { if (debouncedSearch) p.set('busca', debouncedSearch); else p.delete('busca'); }, true);
  }, [debouncedSearch, mudarUrl]);

  const daBusca = useMemo(
    () => (termo ? base.clientes.filter((c) => bateComBusca(indices.get(c.id)!, termo)) : base.clientes),
    [base.clientes, indices, termo],
  );
  const visiveis = useMemo(
    () => (aba === 'todos' ? daBusca : daBusca.filter((c) => grupoDe.get(c.id) === aba)),
    [daBusca, aba, grupoDe],
  );
  const totalDePaginas = Math.max(1, Math.ceil(visiveis.length / PAGE_SIZE));
  const pagina = Math.min(page, totalDePaginas);
  const daPagina = visiveis.slice((pagina - 1) * PAGE_SIZE, pagina * PAGE_SIZE);

  const estado = estadoDaLista({
    temDados: base.temDados,
    buscando: base.buscando,
    falhou: base.falhou,
    quantidade: visiveis.length,
  });
  // Número só depois que a base inteira chegou: "0" enquanto carrega leria
  // como "ninguém".
  const contagemConhecida = base.temDados ? contagem : null;

  const refreshing = base.buscando || statsQuery.isFetching;
  const refresh = () => {
    base.refetch();
    statsQuery.refetch();
  };

  // Exporta o que está na tela — a aba de ritmo e a busca. O servidor não
  // filtra por ritmo (ver planilhaDaLista.ts).
  const exportar = () => {
    const csv = planilhaDaLista(visiveis.map((c) => ({ cliente: c, grupo: grupoDe.get(c.id) ?? 'nunca_compraram' })));
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `clientes-${aba}.csv`);
  };

  // ── Ficha ao lado: `?abrir=<id>` ─────────────────────────────────────────
  const idAberto = fichaDaUrl(searchParams);
  // Cópia mais nova do que a da base (acabou de salvar, de apagar um
  // endereço) ou de alguém fora da base carregada (link direto).
  const [avulso, setAvulso] = useState<StoreCustomer | null>(null);
  const naBase = useMemo(
    () => (idAberto ? base.clientes.find((c) => c.id === idAberto) : undefined),
    [base.clientes, idAberto],
  );
  const aberto = idAberto ? (avulso?.id === idAberto ? avulso : naBase ?? null) : null;

  useEffect(() => {
    if (!idAberto || naBase || !base.temDados || avulso?.id === idAberto) return undefined;
    let vivo = true;
    getCustomer(idAberto)
      .then((c) => { if (vivo) setAvulso(c); })
      .catch(() => { if (vivo) toast.error('Cliente não encontrado'); });
    return () => { vivo = false; };
  }, [idAberto, naBase, base.temDados, avulso?.id]);

  const abrirFicha = useCallback((c: { id: string } | null) => {
    if (!c) setAvulso(null);
    mudarUrl((p) => {
      p.delete('cliente'); // endereço antigo da ficha
      if (c) p.set('abrir', c.id); else p.delete('abrir');
    });
  }, [mudarUrl]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<StoreCustomer | null>(null);
  const novoCliente = () => { setEditingCustomer(null); setFormOpen(true); };

  // J/K: próximo/anterior da lista que está na tela, sem fechar a ficha.
  useEffect(() => {
    if (!idAberto) return undefined;
    const aoTeclar = (e: KeyboardEvent) => {
      const passo = e.key === 'j' ? 1 : e.key === 'k' ? -1 : 0;
      // A própria ficha é um diálogo; outro por cima (confirmar, editar) cala o atalho.
      if (!passo || !teclaLivre(e, 1)) return;
      const vizinho = vizinhoNaLista(visiveis, idAberto, passo);
      if (!vizinho) return;
      e.preventDefault();
      const indice = visiveis.indexOf(vizinho);
      // `replace`: andar dez fichas com J não pode virar dez Voltar.
      mudarUrl((p) => {
        p.delete('cliente');
        p.set('abrir', vizinho.id);
        const paginaDoVizinho = Math.floor(indice / PAGE_SIZE) + 1;
        if (paginaDoVizinho > 1) p.set('page', String(paginaDoVizinho)); else p.delete('page');
      }, true);
    };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [idAberto, visiveis, mudarUrl]);

  // "/" leva à busca, como no Novo pedido.
  const buscaRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== '/' || !teclaLivre(e, 0)) return;
      e.preventDefault();
      buscaRef.current?.focus();
    };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, []);

  const [ConfirmDialog, confirmar] = useConfirm();
  const excluirCliente = useCallback(async (c: StoreCustomer) => {
    const ok = await confirmar({
      title: `Excluir ${c.user_name || 'este cliente'}?`,
      message: 'Sai da lista de clientes da loja, junto com os endereços salvos. Pedidos, cashback e fidelidade continuam no histórico.',
      confirmText: 'Excluir cliente',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await deleteCustomer(c.id);
      toast.success('Cliente excluído');
      abrirFicha(null);
      base.refetch();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmar, abrirFicha]);
  const excluirEndereco = useCallback(async (c: StoreCustomer, endereco: StoreCustomerAddress) => {
    const ok = await confirmar({
      title: 'Excluir este endereço?',
      message: [linhaDoEndereco(endereco), complementoDoEndereco(endereco)].filter(Boolean).join(' · ') || 'Endereço sem rua',
      // A ficha já tem um "Excluir" — o do cliente inteiro.
      confirmText: 'Excluir endereço',
      variant: 'danger',
    });
    if (!ok || !endereco.id) return;
    try {
      setAvulso(await excluirEnderecoDoCliente(c.id, endereco.id));
      toast.success('Endereço excluído');
      base.refetch();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmar]);

  // O cashback vinha só na tela de Fidelidade: para saber o saldo de alguém o
  // dono saía da ficha, abria outra página e procurava o telefone na lista.
  const saldoQuery = useSaldoDoCliente(
    storeSlug ?? storeId,
    aberto?.whatsapp || aberto?.phone || null,
  );

  const chamar = (tel: string) => navigate(`/inbox/whatsapp?search=${tel}`);

  // ── Peças da tela ────────────────────────────────────────────────────────
  const abas: AbaDeVisao<AbaDeClientes>[] = [
    { id: 'todos', rotulo: 'Todos', contagem: contagemConhecida?.todos },
    ...GRUPOS_DE_RITMO.map((g) => ({
      id: g.id,
      rotulo: g.rotulo,
      contagem: contagemConhecida?.[g.id],
      tom: TOM_DA_ABA[g.id],
    })),
  ];

  const acao = aba !== 'todos' && contagemConhecida && contagemConhecida[aba] > 0 && storeQuery
    ? acaoDoGrupo(aba, contagemConhecida[aba], storeQuery)
    : null;

  const receita = statsQuery.data
    ? <span><strong className="font-semibold text-fg-token tabular-nums">{formatCurrency(Number(statsQuery.data.total_revenue ?? 0))}</strong> em pedidos pagos</span>
    : statsQuery.isError
      ? (
        <span className="inline-flex items-center gap-2">
          <span role="alert">Não foi possível carregar a receita</span>
          <Button size="xs" variant="link" onClick={() => statsQuery.refetch()}>Tentar novamente</Button>
        </span>
      )
      : <Skeleton className="inline-block h-4 w-32 align-middle" />;

  const vazio = termo
    ? {
      titulo: `Ninguém com "${termo}"${aba !== 'todos' ? ` em ${ROTULO_DO_GRUPO[aba]}` : ''}`,
      icone: <MagnifyingGlassIcon className="h-8 w-8" />,
      // Quem procura alguém quer achar a pessoa, não saber que ela está em
      // outra aba.
      acao: aba !== 'todos' && daBusca.length > 0
        ? <Button variant="outline" size="sm" onClick={() => mudarAba('todos')}>Ver {daBusca.length} em Todos</Button>
        : undefined,
    }
    : aba === 'todos'
      ? { titulo: 'Nenhum cliente ainda', icone: <UserGroupIcon className="h-8 w-8" />, acao: <Button onClick={novoCliente}>Novo cliente</Button> }
      : { titulo: VAZIO_DO_GRUPO[aba], icone: <UserGroupIcon className="h-8 w-8" /> };

  return (
    <>
    {/* pb-24: a bolinha do WhatsApp (56px, fixa a 20px do pé) cobria a
        coluna de ações e a paginação da última linha. Com a folga, o fim da
        tabela rola para cima dela. */}
    <PageShell
      titulo="Clientes"
      className="pb-24"
      acoes={
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            aria-label="Atualizar clientes"
            className="w-10 px-0"
            onClick={refresh}
            disabled={refreshing}
          >
            <ArrowPathIcon className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          </Button>
          <Button variant="outline" onClick={exportar} disabled={estado !== 'lista'}>
            Exportar
          </Button>
          <Button onClick={novoCliente}>Novo cliente</Button>
        </div>
      }
    >
      {/* Resumo: uma linha. Todos e Nunca compraram saem da MESMA conta das
          abas — o mesmo nome não tem dois números. */}
      <div data-testid="resumo-da-base" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-fg-muted-token">
        {contagemConhecida ? (
          <>
            <span><strong className="font-semibold text-fg-token tabular-nums">{contagemConhecida.todos}</strong> {contagemConhecida.todos === 1 ? 'cliente' : 'clientes'}</span>
            <span aria-hidden>·</span>
            <span><strong className="font-semibold text-fg-token tabular-nums">{contagemConhecida.todos - contagemConhecida.nunca_compraram}</strong> já compraram</span>
            <span aria-hidden>·</span>
          </>
        ) : estado !== 'falhou' && (
          <>
            <Skeleton className="inline-block h-4 w-40 align-middle" />
            <span aria-hidden>·</span>
          </>
        )}
        {receita}
      </div>

      {base.cortada && (
        <Aviso tom="info" titulo={`Contando os primeiros ${(LOTE_DA_BASE * LOTES_NO_MAXIMO).toLocaleString('pt-BR')} de ${base.total.toLocaleString('pt-BR')} clientes`} />
      )}

      <div className="flex flex-col gap-4">
        <AbasDeVisao<AbaDeClientes>
          abas={abas}
          ativa={aba}
          onMudar={mudarAba}
          ariaLabel="Grupos de clientes pelo ritmo"
          idDoPainel="lista-de-clientes"
          fim={
            <SearchInput
              ref={buscaRef}
              className="w-72 max-sm:w-full"
              placeholder="Buscar por nome, e-mail ou telefone…"
              aria-label="Buscar clientes"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                if (page !== 1) setPage(1);
              }}
            />
          }
        />

        {/* A ação do grupo: uma, num fluxo que já existe. */}
        {acao && (
          <div className="superficie flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <p className="text-sm font-semibold text-fg-token">{acao.frase}</p>
            <Button size="sm" rightIcon={<ArrowRightIcon className="h-4 w-4" />} onClick={() => navigate(acao.destino)}>
              {acao.rotulo}
            </Button>
          </div>
        )}

        <div
          id="lista-de-clientes"
          role="tabpanel"
          aria-label={aba === 'todos' ? 'Todos os clientes' : ROTULO_DO_GRUPO[aba]}
        >
          <Tabela<StoreCustomer>
            itens={estado === 'lista' ? daPagina : []}
            chave={(c) => String(c.id)}
            rotuloDaLinha={(c) => `Abrir ${c.user_name || 'cliente'}`}
            onAbrir={abrirFicha}
            classeDaLinha={(c) => cn(c.id === idAberto && 'bg-brand-soft')}
            carregando={estado === 'carregando'}
            falhou={estado === 'falhou'}
            falha={{ titulo: 'Não foi possível carregar os clientes' }}
            onTentarDeNovo={base.refetch}
            vazio={vazio}
            paginacao={{
              pagina,
              porPagina: PAGE_SIZE,
              total: visiveis.length,
              onPagina: setPage,
              rotulo: 'clientes',
            }}
            colunas={[
              {
                chave: 'cliente',
                cabecalho: 'Cliente',
                render: (c) => (
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                      style={{ backgroundColor: getAvatarColor(c.user_name || c.user_email || '') }}
                    >
                      {getInitials(c.user_name, c.whatsapp || c.phone)}
                    </div>
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 truncate font-semibold text-fg-token">
                        <span className="truncate">{c.user_name || '—'}</span>
                        {!c.is_active && (
                          <SeloDeEstado tone={estadoDeCliente(c.is_active).tone}>{estadoDeCliente(c.is_active).rotulo}</SeloDeEstado>
                        )}
                      </p>
                      {/* Um contato só: o telefone; o e-mail só sem telefone. */}
                      <p className="flex items-center gap-1.5 truncate text-xs text-fg-muted-token tabular-nums">
                        {(c.whatsapp || c.phone) && <PhoneIcon className="h-3 w-3 shrink-0" aria-hidden />}
                        {c.whatsapp || c.phone ? formatPhone(c.whatsapp || c.phone) : (c.email || publicEmail(c.user_email) || '')}
                        {c.tipo_pessoa === 'pj' && c.documento && (
                          <span className="flex items-center gap-1"><BuildingOffice2Icon className="h-3 w-3 shrink-0" aria-hidden />{formatarDocumento(c.documento)}</span>
                        )}
                      </p>
                    </div>
                  </div>
                ),
              },
              {
                chave: 'ultimo_pedido',
                cabecalho: 'Último pedido',
                render: (c) => {
                  const ultimo = ultimoPedido(c, emAndamento.get(c.id), agora);
                  const estadoDoPedido = ultimo.status ? estadoDePedido(ultimo.status) : null;
                  return (
                    <span
                      className={cn('flex flex-wrap items-center gap-2', !ultimo.quando && 'text-fg-muted-token')}
                      title={ultimo.quando ? formatDate(ultimo.quando.toISOString()) : undefined}
                    >
                      {ultimo.texto}
                      {estadoDoPedido && <SeloDeEstado tone={estadoDoPedido.tone}>{estadoDoPedido.rotulo}</SeloDeEstado>}
                    </span>
                  );
                },
              },
              {
                chave: 'costume',
                cabecalho: 'Costuma pedir',
                classe: 'max-lg:hidden',
                render: (c) => (
                  <span className={cn(!c.intervalo_de_costume && 'text-fg-muted-token')}>
                    {rotuloDoCostume(c.intervalo_de_costume, c.pedidos_reais ?? c.total_orders)}
                  </span>
                ),
              },
              {
                // A barra de ritmo: o traço do meio é o dia em que a pessoa
                // costuma pedir. Mesmos cortes da aba (ritmoDaBase).
                chave: 'ritmo',
                cabecalho: 'Ritmo',
                classe: 'max-xl:hidden w-[200px]',
                soNoDesktop: true,
                render: (c) => {
                  const grupo = grupoDe.get(c.id);
                  if (!grupo || grupo === 'nunca_compraram') return <span className="text-xs text-fg-muted-token">—</span>;
                  const ritmo = emAndamento.has(c.id)
                    ? { rotulo: ROTULO_DA_PESSOA.no_ritmo, tom: 'bom' as const, pct: 4 }
                    : ritmoDoCliente(c.dias_sem_comprar, c.intervalo_de_costume);
                  if (!ritmo) return null;
                  return (
                    <div className="flex flex-col gap-1">
                      <span className={cn('text-xs font-semibold', COR_DO_TEXTO[ritmo.tom])}>{ritmo.rotulo}</span>
                      <span className="relative h-1.5 w-full overflow-hidden rounded-pill bg-surface-2" aria-hidden>
                        <span className={cn('block h-full rounded-pill', COR_DA_BARRA[ritmo.tom])} style={{ width: `${ritmo.pct}%` }} />
                        <span className="absolute inset-y-0 left-1/2 w-px bg-fg-muted-token" />
                      </span>
                    </div>
                  );
                },
              },
              {
                chave: 'pedidos',
                cabecalho: 'Pedidos',
                alinhamento: 'direita',
                classe: 'max-lg:hidden',
                // Campos derivados dos pedidos: os contadores gravados por signal
                // divergiram em 12 dos 78 clientes da Cê Saladas. `??` e não `||`.
                render: (c) => <span className="tabular-nums text-fg-token">{c.pedidos_reais ?? c.total_orders ?? 0}</span>,
              },
              {
                chave: 'gasto',
                cabecalho: 'Gasto total',
                alinhamento: 'direita',
                render: (c) => {
                  const gasto = c.gasto_real ?? Number(c.total_spent ?? 0);
                  // Ouro, não verde: gasto alto não é estado, é o cliente que vale mais.
                  return (
                    <span className={cn('font-bold tabular-nums', Number(gasto) > 500 ? 'text-brand-ink' : 'text-fg-token')}>
                      {formatCurrency(gasto)}
                    </span>
                  );
                },
              },
              {
                chave: 'acoes',
                cabecalho: '',
                alinhamento: 'direita',
                render: (c) => {
                  const tel = (c.whatsapp || c.phone || '').replace(/\D/g, '');
                  return (
                    // Uma ação na linha: chamar. O resto fica no ⋯.
                    <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                      {tel && (
                        <Button size="xs" variant="outline" leftIcon={<ChatBubbleLeftRightIcon className="h-3.5 w-3.5" />}
                          onClick={() => chamar(tel)}>
                          Chamar
                        </Button>
                      )}
                      <RowActions
                        rotulo={`Ações de ${c.user_name || 'cliente'}`}
                        acoes={[
                          { rotulo: 'Ver ficha', onClick: () => abrirFicha(c) },
                          { rotulo: 'Editar', onClick: () => { setEditingCustomer(c); setFormOpen(true); } },
                          { rotulo: 'Falar no WhatsApp', desabilitada: !tel, onClick: () => chamar(tel) },
                          { rotulo: 'Excluir', onClick: () => excluirCliente(c) },
                        ]}
                      />
                    </div>
                  );
                },
              },
            ]}
          />
        </div>
      </div>
    </PageShell>

    {ConfirmDialog}
    <CustomerDrawer
      customer={aberto}
      onClose={() => abrirFicha(null)}
      onDelete={excluirCliente}
      onExcluirEndereco={excluirEndereco}
      onEdit={(c) => { setEditingCustomer(c); setFormOpen(true); }}
      grupo={aberto ? grupoDoCliente(aberto, emAndamento.has(aberto.id)) : null}
      emAndamento={aberto ? emAndamento.get(aberto.id) : undefined}
      saldo={saldoQuery.data ?? null}
      // O crédito acabou de ser lançado: sem refazer a consulta o bloco
      // continuaria mostrando o saldo de antes do ajuste.
      onAjustado={() => saldoQuery.refetch()}
    />
    {formOpen && (
      <CustomerFormDrawer
        storeSlug={storeSlug ?? storeId ?? undefined}
        customer={editingCustomer}
        onClose={() => setFormOpen(false)}
        onSaved={(salvo) => {
          setFormOpen(false);
          // A ficha que estava aberta mostra o que acabou de ser salvo, sem
          // fechar e procurar o cliente de novo na lista.
          if (salvo && aberto && aberto.id === salvo.id) setAvulso({ ...aberto, ...salvo });
          // "Abrir cadastro existente" (telefone repetido no Novo cliente)
          // devolve o cadastro que já existia: abre a ficha dele, como o
          // botão promete.
          else if (salvo && !editingCustomer) { setAvulso(salvo); abrirFicha(salvo); }
          base.refetch();
          statsQuery.refetch();
        }}
      />
    )}

    {/* O MESMO modal do kanban. A linha do histórico na ficha abre por
        `?pedido=<id>`; sem renderizar o modal aqui, o clique só mexeria na
        URL e nada apareceria. */}
    <OrderDetailModal />
    </>
  );
};

export default CustomersPage;
