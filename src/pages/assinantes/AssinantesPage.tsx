/**
 * Assinantes do plano de saladas.
 *
 * Até 29/11 o dono só sabia quem assinou abrindo o shell de produção. Aqui:
 * quem tem plano, quanto falta, quando vence — e as ações que antes eram feitas
 * no console (estender, creditar, cancelar), sempre com motivo gravado.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { XMarkIcon } from '@heroicons/react/24/outline';
import {
  Button, CampoDeTelefone, EmptyState, FalhaAoCarregar, Gaveta, Input, KpiGrid, PageShell, Progresso,
  SearchInput, Segmentado,
} from '../../components/ui';
import { useStore } from '../../hooks/useStore';
import { CustomerSearchInput } from '../../components/crm/CustomerSearchInput';
import type { CustomerSearchResult } from '../../types/crm';
import {
  planosService,
  type AcaoDoPlano,
  type Assinante,
  type FiltroDeAssinantes,
  type ListaDeAssinantes,
  type PagamentoNoBalcao,
  type VitrineDePlanos,
} from '../../services/planos';
import { estadoDaLista } from '../../utils/estadoDaLista';
import { dinheiroNaFrase, formatCurrency } from '../../utils/formatters';

const FILTROS: { valor: FiltroDeAssinantes; rotulo: string }[] = [
  { valor: 'ativos', rotulo: 'Ativos' },
  { valor: 'vencendo', rotulo: 'Vencendo' },
  { valor: 'vencidos', rotulo: 'Vencidos' },
  { valor: 'pendentes', rotulo: 'Pendentes' },
  { valor: 'cancelados', rotulo: 'Cancelados' },
];

const dia = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '—';

const AssinantesPage: React.FC = () => {
  const { storeSlug } = useStore();
  const [filtro, setFiltro] = useState<FiltroDeAssinantes>('ativos');
  const [dados, setDados] = useState<ListaDeAssinantes | null>(null);
  const [buscando, setBuscando] = useState(true);
  const [falhou, setFalhou] = useState(false);
  const [aberto, setAberto] = useState<Assinante | null>(null);
  const [lancando, setLancando] = useState(false);
  const [texto, setTexto] = useState('');
  const [busca, setBusca] = useState('');
  const pedido = useRef(0);

  // Espera parar de digitar; resposta velha não pinta a lista.
  useEffect(() => {
    const t = setTimeout(() => setBusca(texto.trim()), 300);
    return () => clearTimeout(t);
  }, [texto]);

  const carregar = useCallback(async () => {
    if (!storeSlug) return;
    const meu = ++pedido.current;
    setBuscando(true);
    setFalhou(false);
    try {
      const novos = busca
        ? await planosService.assinantes(storeSlug, filtro, busca)
        : await planosService.assinantes(storeSlug, filtro);
      if (meu === pedido.current) setDados(novos);
    } catch {
      if (meu === pedido.current) setFalhou(true);
    } finally {
      if (meu === pedido.current) setBuscando(false);
    }
  }, [storeSlug, filtro, busca]);

  useEffect(() => { carregar(); }, [carregar]);

  const lista = dados?.assinantes ?? [];
  const estado = estadoDaLista({
    temDados: dados !== null, buscando, falhou, quantidade: lista.length,
  });
  const r = dados?.resumo;

  const aoAjustar = (novo: Assinante) => {
    setAberto(novo);
    carregar();
  };

  return (
    <PageShell
      titulo="Assinantes"
      acoes={<Button variant="primary" onClick={() => setLancando(true)}>Lançar plano</Button>}
      filtros={(
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            aria-label="Buscar assinante"
            placeholder="Telefone ou nome"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className="w-56"
          />
          {!busca && <Segmentado rotulo="Filtro" opcoes={FILTROS} valor={filtro} onChange={setFiltro} />}
        </div>
      )}
    >
      {r && (
        <KpiGrid
          itens={[
            { label: 'Assinantes ativos', value: r.ativos, definicao: 'Planos pagos e dentro da validade.' },
            { label: 'Saladas a entregar', value: r.saladas_a_entregar, definicao: 'Saladas já pagas que ainda não saíram.' },
            { label: 'Vencendo em 5 dias', value: r.vencendo, definicao: 'Planos ativos que vencem nos próximos 5 dias.' },
            { label: 'Vendido no mês', value: formatCurrency(Number(r.vendido_no_mes)), definicao: 'Planos pagos desde o dia 1º.' },
          ]}
        />
      )}

      <div className="mt-4">
        {estado === 'carregando' && <p className="text-sm text-fg-muted-token">Carregando…</p>}
        {estado === 'falhou' && <FalhaAoCarregar titulo="Não deu para carregar os assinantes" onTentarDeNovo={carregar} />}
        {estado === 'vazio' && <EmptyState titulo={busca ? 'Ninguém com plano nesse número' : 'Nenhum assinante aqui'} />}
        {estado === 'lista' && (
          <ul className="superficie divide-y divide-border-token">
            {lista.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => setAberto(a)}
                  className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 text-left hover:bg-bg-hover sm:grid-cols-[1.4fr_1fr_1.2fr_auto]"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-fg-token">{a.nome || a.phone}</span>
                    <span className="block text-xs text-fg-muted-token">{a.plano}</span>
                  </span>
                  <span className="text-right text-sm text-fg-muted-token sm:text-left">
                    {a.status === 'pendente' ? comoPaga(a) : `vence ${dia(a.vence_em)}`}
                  </span>
                  <span className="col-span-2 flex items-center gap-2 sm:col-span-1">
                    <Progresso pct={a.saladas ? (a.restantes / a.saladas) * 100 : 0} rotulo="Saladas restantes" className="flex-1" />
                    <span className="whitespace-nowrap text-sm font-semibold text-fg-token">{a.restantes} de {a.saladas}</span>
                  </span>
                  <span className="hidden text-sm text-fg-muted-token sm:block">
                    {a.entregas_restantes} entregas
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {aberto && storeSlug && (
        <FichaDoAssinante
          storeSlug={storeSlug}
          assinante={aberto}
          onClose={() => setAberto(null)}
          onAjustado={aoAjustar}
          onExcluido={() => { setAberto(null); carregar(); }}
        />
      )}

      {lancando && storeSlug && (
        <LancarPlano
          storeSlug={storeSlug}
          onClose={() => setLancando(false)}
          onLancado={(a) => { setLancando(false); setAberto(a); carregar(); }}
        />
      )}
    </PageShell>
  );
};

type Acao = Exclude<AcaoDoPlano['acao'], 'confirmar_pagamento'>;

const ROTULO_DA_ACAO: Record<Acao, string> = {
  baixar_saladas: 'Dar baixa em saladas',
  baixar_entregas: 'Dar baixa em entrega',
  estender: 'Estender validade',
  creditar: 'Creditar saladas',
  cancelar: 'Cancelar plano',
};

const ROTULO_DO_AJUSTE: Record<string, string> = {
  ...ROTULO_DA_ACAO,
  baixar_saladas: 'Baixa',
  baixar_entregas: 'Baixa de entrega',
  confirmar_pagamento: 'Pagamento confirmado',
  lancar: 'Lançado no painel',
};

/** Onde a salada saiu fora do site — um toque preenche o motivo. */
const MOTIVOS_DA_BAIXA = ['Loja física', 'WhatsApp', 'iFood/99'];

const CAMPO_DA_ACAO: Partial<Record<Acao, string>> = {
  baixar_saladas: 'Saladas',
  baixar_entregas: 'Entregas',
  estender: 'Dias',
  creditar: 'Saladas',
};

const corpoDa = (acao: Acao, qtd: number, motivo: string): AcaoDoPlano => {
  if (acao === 'estender') return { acao, dias: qtd, motivo };
  if (acao === 'creditar' || acao === 'baixar_saladas') return { acao, saladas: qtd, motivo };
  if (acao === 'baixar_entregas') return { acao, entregas: qtd, motivo };
  return { acao, motivo };
};

const FORMA_NO_BALCAO: Record<string, string> = {
  cash: 'Dinheiro', card_on_delivery: 'Maquininha', voucher_on_delivery: 'Vale na maquininha',
  bank_transfer: 'Transferência',
};

const comoPaga = (a: Assinante) => {
  if (a.forma_pagamento === 'cartao') return 'Cartão em análise';
  if (a.forma_pagamento === 'vale') return 'Vale em análise';
  if (a.forma_pagamento !== 'maquininha') return 'Pix pendente';
  return `Maquininha · ${a.bandeira === 'cartao' ? 'cartão' : a.bandeira || ''}`;
};

interface FichaProps {
  storeSlug: string;
  assinante: Assinante;
  onClose: () => void;
  onAjustado: (a: Assinante) => void;
  onExcluido: () => void;
}

const FichaDoAssinante: React.FC<FichaProps> = ({ storeSlug, assinante: a, onClose, onAjustado, onExcluido }) => {
  const [acao, setAcao] = useState<Acao | null>(null);
  const [quantidade, setQuantidade] = useState('');
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  const ativo = a.status === 'ativo' || a.status === 'vencido';
  const pendente = a.status === 'pendente';
  const aReceber = pendente && a.forma_pagamento === 'maquininha';
  // Plano que nunca foi pago some de vez; pago fica como histórico de venda.
  const excluivel = pendente || (a.status === 'cancelado' && !a.pago_em);
  const [excluindo, setExcluindo] = useState(false);

  const erroDe = (e: unknown, padrao: string) =>
    (e as { response?: { data?: { error?: string } } })?.response?.data?.error || padrao;

  const cancelarPendente = async () => {
    setEnviando(true);
    setErro('');
    try {
      onAjustado(await planosService.ajustar(storeSlug, a.id, { acao: 'cancelar' }));
    } catch (e: unknown) {
      setErro(erroDe(e, 'Não foi possível cancelar.'));
    } finally {
      setEnviando(false);
    }
  };

  const excluirDeVez = async () => {
    setEnviando(true);
    setErro('');
    try {
      await planosService.excluir(storeSlug, a.id);
      onExcluido();
    } catch (e: unknown) {
      setErro(erroDe(e, 'Não foi possível excluir.'));
      setEnviando(false);
    }
  };

  const confirmarPagamento = async () => {
    setEnviando(true);
    setErro('');
    try {
      onAjustado(await planosService.ajustar(storeSlug, a.id, { acao: 'confirmar_pagamento' }));
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setErro(msg || 'Não foi possível confirmar.');
    } finally {
      setEnviando(false);
    }
  };
  const qtd = Number(quantidade);
  const pronto = motivo.trim().length > 0 && (acao === 'cancelar' || (Number.isInteger(qtd) && qtd > 0));

  const confirmar = async () => {
    if (!acao || !pronto) return;
    const corpo = corpoDa(acao, qtd, motivo.trim());
    setEnviando(true);
    setErro('');
    try {
      const novo = await planosService.ajustar(storeSlug, a.id, corpo);
      setAcao(null);
      setQuantidade('');
      setMotivo('');
      onAjustado(novo);
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setErro(msg || 'Não foi possível salvar.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Gaveta ariaLabel={`Plano de ${a.nome || a.phone}`} onClose={onClose} className="max-w-md">
      <div className="flex items-center justify-between border-b border-border-token px-6 py-4">
        <div className="min-w-0">
          <p className="truncate font-bold text-fg-token">{a.nome || a.phone}</p>
          <p className="text-xs text-fg-muted-token">{a.phone}</p>
        </div>
        <button onClick={onClose} aria-label="Fechar" className="rounded p-2 text-fg-muted-token hover:bg-bg-hover hover:text-fg-token">
          <XMarkIcon className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div><dt className="text-fg-muted-token">Plano</dt><dd className="font-semibold text-fg-token">{a.plano}</dd></div>
          <div>
            <dt className="text-fg-muted-token">Pago</dt>
            <dd className="font-semibold text-fg-token">
              {formatCurrency(Number(a.valor))}
              {a.forma_pagamento && FORMA_NO_BALCAO[a.forma_pagamento] ? ` · ${FORMA_NO_BALCAO[a.forma_pagamento]}` : ''}
            </dd>
          </div>
          <div><dt className="text-fg-muted-token">Saladas</dt><dd className="font-semibold text-fg-token">{a.restantes} de {a.saladas}</dd></div>
          <div><dt className="text-fg-muted-token">Entregas grátis</dt><dd className="font-semibold text-fg-token">{a.entregas_restantes} de {a.entregas}</dd></div>
          <div><dt className="text-fg-muted-token">Assinou</dt><dd className="font-semibold text-fg-token">{dia(a.pago_em)}</dd></div>
          <div><dt className="text-fg-muted-token">Vence</dt><dd className="font-semibold text-fg-token">{dia(a.vence_em)}</dd></div>
        </dl>

        {excluivel && (
          <div className="superficie space-y-3 p-4">
            {pendente && (
              <p className="text-sm font-semibold text-fg-token">{comoPaga(a)} · {dinheiroNaFrase(Number(a.valor))}</p>
            )}
            {erro && <p role="alert" className="text-sm text-danger-token">{erro}</p>}
            {excluindo ? (
              <div className="flex flex-wrap gap-2">
                <Button variant="danger" onClick={excluirDeVez} disabled={enviando}>Excluir de vez</Button>
                <Button variant="outline" onClick={() => setExcluindo(false)} disabled={enviando}>Voltar</Button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {aReceber && (
                  <Button variant="primary" onClick={confirmarPagamento} disabled={enviando}>
                    Confirmar pagamento
                  </Button>
                )}
                {pendente && (
                  <Button variant="outline" onClick={cancelarPendente} disabled={enviando}>Cancelar</Button>
                )}
                <Button variant="danger" onClick={() => { setExcluindo(true); setErro(''); }} disabled={enviando}>
                  Excluir
                </Button>
              </div>
            )}
          </div>
        )}

        {ativo && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {(Object.keys(ROTULO_DA_ACAO) as Acao[]).map((k) => (
                <Button
                  key={k}
                  variant={acao === k ? 'primary' : k === 'cancelar' ? 'danger' : 'outline'}
                  size="sm"
                  onClick={() => {
                    setAcao(acao === k ? null : k);
                    setErro('');
                    setQuantidade(k === 'baixar_saladas' || k === 'baixar_entregas' ? '1' : '');
                  }}
                >
                  {ROTULO_DA_ACAO[k]}
                </Button>
              ))}
            </div>

            {acao && (
              <div className="superficie space-y-3 p-4">
                {CAMPO_DA_ACAO[acao] && (
                  <Input
                    label={CAMPO_DA_ACAO[acao]}
                    type="number" min={1} inputMode="numeric" value={quantidade}
                    onChange={(e) => setQuantidade(e.target.value)}
                  />
                )}
                <Input label="Motivo" type="text" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
                {(acao === 'baixar_saladas' || acao === 'baixar_entregas') && (
                  <div className="flex flex-wrap gap-2">
                    {MOTIVOS_DA_BAIXA.map((m) => (
                      <Button key={m} size="sm" variant={motivo === m ? 'primary' : 'outline'} onClick={() => setMotivo(m)}>
                        {m}
                      </Button>
                    ))}
                  </div>
                )}
                {acao === 'cancelar' && (
                  <p className="text-xs text-fg-muted-token">O estorno do Pix é feito no Mercado Pago.</p>
                )}
                {erro && <p role="alert" className="text-sm text-danger-token">{erro}</p>}
                <Button
                  variant={acao === 'cancelar' ? 'danger' : 'primary'}
                  onClick={confirmar}
                  disabled={!pronto || enviando}
                >
                  Confirmar
                </Button>
              </div>
            )}
          </div>
        )}

        {a.usos.length > 0 && (
          <section>
            <h3 className="mb-2 text-sm font-semibold text-fg-token">Pedidos com o plano</h3>
            <ul className="space-y-1 text-sm">
              {a.usos.map((u) => (
                <li key={`${u.pedido_id}-${u.em}`} className="flex justify-between gap-3">
                  {u.pedido_id
                    ? <Link to={`../orders/${u.pedido_id}`} relative="path" className="font-medium text-fg-token underline-offset-2 hover:underline">#{u.pedido}</Link>
                    : <span>—</span>}
                  <span className="text-fg-muted-token">
                    {u.quantidade} salada{u.quantidade > 1 ? 's' : ''} · {dia(u.em)}{u.devolvido ? ' · devolvido' : ''}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {a.ajustes.length > 0 && (
          <section>
            <h3 className="mb-2 text-sm font-semibold text-fg-token">Ajustes</h3>
            <ul className="space-y-1 text-sm text-fg-muted-token">
              {[...a.ajustes].reverse().map((j) => (
                <li key={j.em}>
                  {dia(j.em)} · {ROTULO_DO_AJUSTE[j.acao]}
                  {j.dias ? ` +${j.dias} dias` : ''}
                  {j.saladas ? ` ${j.acao === 'creditar' ? '+' : '−'}${j.saladas} salada${j.saladas > 1 ? 's' : ''}` : ''}
                  {j.entregas ? ` −${j.entregas} entrega${j.entregas > 1 ? 's' : ''}` : ''} · {j.motivo} · {j.autor}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Gaveta>
  );
};

const PAGAMENTOS: { valor: PagamentoNoBalcao; rotulo: string }[] = [
  { valor: 'pix', rotulo: 'Pix' },
  { valor: 'cash', rotulo: 'Dinheiro' },
  { valor: 'card_on_delivery', rotulo: 'Maquininha' },
  { valor: 'voucher_on_delivery', rotulo: 'Vale' },
];

type Faixa = VitrineDePlanos['faixas'][number];
type Tamanho = VitrineDePlanos['tamanhos'][number];

const escada = (f: Faixa) => Object.keys(f.precos_por_tamanho || {}).length > 0;
const semEscolhaDa = (f: Faixa) => (escada(f) ? !!f.todos : f.precos.todos != null);
const limiteDa = (f: Faixa) => (escada(f)
  ? f.max_sabores || 3
  : Math.max(0, ...Object.keys(f.precos).filter((k) => /^\d+$/.test(k)).map(Number)));

/** Mesma conta do servidor: escada por tamanho + sabor mais caro (ou tabela antiga por nº de sabores). */
const precoDaSalada = (f: Faixa, t: Tamanho, sabores: string[]): number | null => {
  if (escada(f)) {
    const base = f.precos_por_tamanho?.[t.id];
    if (base == null) return null;
    if (f.todos) return Number(base);
    if (!sabores.length) return null;
    const extras = sabores.map((s) => Number(f.produtos.find((p) => p.id === s)?.acrescimo || 0));
    const extra = f.preco_pela_media
      ? Math.round((extras.reduce((x, y) => x + y, 0) / extras.length) * 100) / 100
      : Math.max(...extras);
    return Math.round((Number(base) + extra) * 100) / 100;
  }
  if (f.precos.todos != null) return Number(f.precos.todos);
  const p = f.precos[String(sabores.length)];
  return p != null ? Number(p) : null;
};

interface LancarProps {
  storeSlug: string;
  onClose: () => void;
  onLancado: (a: Assinante) => void;
}

/** Plano vendido no balcão ou no WhatsApp: entra pago e o cliente já vê o saldo no site. */
const LancarPlano: React.FC<LancarProps> = ({ storeSlug, onClose, onLancado }) => {
  const [vitrine, setVitrine] = useState<VitrineDePlanos | null>(null);
  const [falhou, setFalhou] = useState(false);
  // Mesma busca da base de clientes do criador de pedidos (dono, 02/12).
  const [cliente, setCliente] = useState<CustomerSearchResult | null>(null);
  const [phone, setPhone] = useState('');
  const [nome, setNome] = useState('');
  const escolherCliente = (c: CustomerSearchResult) => {
    setCliente(c);
    setPhone(c.phone_number || '');
    setNome(c.name || '');
  };
  const [tamanho, setTamanho] = useState('');
  const [faixa, setFaixa] = useState('');
  const [sabores, setSabores] = useState<string[]>([]);
  const [pagamento, setPagamento] = useState<PagamentoNoBalcao>('pix');
  const [jaUsadas, setJaUsadas] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    planosService.vitrine(storeSlug)
      .then((v) => {
        setVitrine(v);
        setTamanho(v.tamanhos.find((x) => x.destaque)?.id ?? v.tamanhos[0]?.id ?? '');
        setFaixa(v.faixas[0]?.id ?? '');
      })
      .catch(() => setFalhou(true));
  }, [storeSlug]);

  const t = vitrine?.tamanhos.find((x) => x.id === tamanho);
  const f = vitrine?.faixas.find((x) => x.id === faixa);
  const semEscolha = f ? semEscolhaDa(f) : false;
  const limite = f ? limiteDa(f) : 0;
  const unit = f && t ? precoDaSalada(f, t, sabores) : null;
  const presente = Math.max(0, t?.bonus || 0);
  const total = t && unit != null ? (t.preco_fixo != null ? Number(t.preco_fixo) : unit * t.saladas) : null;
  const digitos = phone.replace(/\D/g, '');
  const pronto = digitos.length >= 10 && !!t && !!f && (semEscolha || (sabores.length > 0 && unit != null));

  const alternar = (id: string) => setSabores((atual) => {
    if (atual.includes(id)) return atual.filter((s) => s !== id);
    if (atual.length >= limite) return [...atual.slice(1), id];
    return [...atual, id];
  });

  const lancar = async () => {
    if (!pronto) return;
    setEnviando(true);
    setErro('');
    try {
      const usadas = Number(jaUsadas) || 0;
      onLancado(await planosService.lancar(storeSlug, {
        phone, nome: nome.trim(), tamanho, faixa, sabores, pagamento,
        ...(usadas > 0 ? { ja_usadas: usadas } : {}),
      }));
    } catch (e: unknown) {
      setErro((e as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Não foi possível lançar.');
      setEnviando(false);
    }
  };

  return (
    <Gaveta ariaLabel="Lançar plano" onClose={onClose} className="max-w-md">
      <div className="flex items-center justify-between border-b border-border-token px-6 py-4">
        <p className="font-bold text-fg-token">Lançar plano vendido</p>
        <button onClick={onClose} aria-label="Fechar" className="rounded p-2 text-fg-muted-token hover:bg-bg-hover hover:text-fg-token">
          <XMarkIcon className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        {falhou && <FalhaAoCarregar titulo="Não deu para carregar os planos da loja" />}
        {!vitrine && !falhou && <p className="text-sm text-fg-muted-token">Carregando…</p>}
        {vitrine && (
          <>
            <CustomerSearchInput
              emLista
              storeSlug={storeSlug}
              selectedCustomer={cliente}
              onSelect={escolherCliente}
              onClear={() => { setCliente(null); setPhone(''); setNome(''); }}
            />
            {/* Cliente novo (ou sem número na base): pede o que falta. */}
            {cliente && !cliente.phone_number && (
              <CampoDeTelefone rotulo="Celular do cliente" valor={phone} onMudar={setPhone} obrigatorio />
            )}
            {cliente && !cliente.name && (
              <Input label="Nome" type="text" value={nome} onChange={(e) => setNome(e.target.value)} />
            )}

            <Segmentado
              rotulo="Plano"
              opcoes={vitrine.tamanhos.map((x) => ({ valor: x.id, rotulo: x.nome }))}
              valor={tamanho}
              onChange={setTamanho}
            />
            <Segmentado
              rotulo="Faixa"
              opcoes={vitrine.faixas.map((x) => ({ valor: x.id, rotulo: x.nome }))}
              valor={faixa}
              onChange={(v) => { setFaixa(v); setSabores([]); }}
            />

            {f && !semEscolha && (
              <fieldset>
                <legend className="mb-2 text-sm font-semibold text-fg-token">
                  Sabores <span className="font-normal text-fg-muted-token">(até {limite})</span>
                </legend>
                <div className="flex flex-wrap gap-2">
                  {f.produtos.map((p) => (
                    <Button
                      key={p.id}
                      size="sm"
                      variant={sabores.includes(p.id) ? 'primary' : 'outline'}
                      aria-pressed={sabores.includes(p.id)}
                      onClick={() => alternar(p.id)}
                    >
                      {p.nome}
                    </Button>
                  ))}
                </div>
              </fieldset>
            )}

            <Segmentado rotulo="Como pagou" opcoes={PAGAMENTOS} valor={pagamento} onChange={setPagamento} />
            <Input
              label="Saladas já levadas"
              type="number" min={0} inputMode="numeric" value={jaUsadas}
              onChange={(e) => setJaUsadas(e.target.value)}
            />

            {t && total != null && (
              <p className="text-sm text-fg-token">
                <span className="font-semibold">{formatCurrency(total)}</span>
                {' · '}{t.saladas + presente} saladas{presente ? ` (${presente} de presente)` : ''} + {t.entregas} entregas · {t.dias} dias
              </p>
            )}
            {erro && <p role="alert" className="text-sm text-danger-token">{erro}</p>}
            <Button variant="primary" onClick={lancar} disabled={!pronto || enviando}>Lançar</Button>
          </>
        )}
      </div>
    </Gaveta>
  );
};

export default AssinantesPage;
