/**
 * Assinantes do plano de saladas.
 *
 * Até 29/11 o dono só sabia quem assinou abrindo o shell de produção. Aqui:
 * quem tem plano, quanto falta, quando vence — e as ações que antes eram feitas
 * no console (estender, creditar, cancelar), sempre com motivo gravado.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { XMarkIcon } from '@heroicons/react/24/outline';
import {
  Button, EmptyState, FalhaAoCarregar, Gaveta, KpiGrid, PageShell, Progresso, Segmentado,
} from '../../components/ui';
import { useStore } from '../../hooks/useStore';
import {
  planosService,
  type AcaoDoPlano,
  type Assinante,
  type FiltroDeAssinantes,
  type ListaDeAssinantes,
} from '../../services/planos';
import { estadoDaLista } from '../../utils/estadoDaLista';
import { formatCurrency } from '../../utils/formatters';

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

  const carregar = useCallback(async () => {
    if (!storeSlug) return;
    setBuscando(true);
    setFalhou(false);
    try {
      setDados(await planosService.assinantes(storeSlug, filtro));
    } catch {
      setFalhou(true);
    } finally {
      setBuscando(false);
    }
  }, [storeSlug, filtro]);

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
      filtros={(
        <Segmentado rotulo="Filtro" opcoes={FILTROS} valor={filtro} onChange={setFiltro} />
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
        {estado === 'vazio' && <EmptyState titulo="Nenhum assinante aqui" />}
        {estado === 'lista' && (
          <ul className="divide-y divide-border-token rounded-xl border border-border-token bg-surface">
            {lista.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => setAberto(a)}
                  className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 text-left hover:bg-surface-2 sm:grid-cols-[1.4fr_1fr_1.2fr_auto]"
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
    </PageShell>
  );
};

type Acao = Exclude<AcaoDoPlano['acao'], 'confirmar_pagamento'>;

const ROTULO_DA_ACAO: Record<Acao, string> = {
  estender: 'Estender validade',
  creditar: 'Creditar saladas',
  cancelar: 'Cancelar plano',
};

const ROTULO_DO_AJUSTE: Record<AcaoDoPlano['acao'], string> = {
  ...ROTULO_DA_ACAO,
  confirmar_pagamento: 'Pagamento confirmado',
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
    const corpo: AcaoDoPlano = acao === 'estender'
      ? { acao, dias: qtd, motivo: motivo.trim() }
      : acao === 'creditar'
        ? { acao, saladas: qtd, motivo: motivo.trim() }
        : { acao, motivo: motivo.trim() };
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
        <button onClick={onClose} aria-label="Fechar" className="rounded p-2 text-fg-muted-token hover:bg-surface-2 hover:text-fg-token">
          <XMarkIcon className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div><dt className="text-fg-muted-token">Plano</dt><dd className="font-semibold text-fg-token">{a.plano}</dd></div>
          <div><dt className="text-fg-muted-token">Pago</dt><dd className="font-semibold text-fg-token">{formatCurrency(Number(a.valor))}</dd></div>
          <div><dt className="text-fg-muted-token">Saladas</dt><dd className="font-semibold text-fg-token">{a.restantes} de {a.saladas}</dd></div>
          <div><dt className="text-fg-muted-token">Entregas grátis</dt><dd className="font-semibold text-fg-token">{a.entregas_restantes} de {a.entregas}</dd></div>
          <div><dt className="text-fg-muted-token">Assinou</dt><dd className="font-semibold text-fg-token">{dia(a.pago_em)}</dd></div>
          <div><dt className="text-fg-muted-token">Vence</dt><dd className="font-semibold text-fg-token">{dia(a.vence_em)}</dd></div>
        </dl>

        {excluivel && (
          <div className="space-y-3 rounded-xl border border-border-token bg-surface-2 p-4">
            {pendente && (
              <p className="text-sm font-semibold text-fg-token">{comoPaga(a)} · {formatCurrency(Number(a.valor))}</p>
            )}
            {erro && <p role="alert" className="text-sm text-red-600">{erro}</p>}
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
                  onClick={() => { setAcao(acao === k ? null : k); setErro(''); }}
                >
                  {ROTULO_DA_ACAO[k]}
                </Button>
              ))}
            </div>

            {acao && (
              <div className="space-y-3 rounded-xl border border-border-token bg-surface-2 p-4">
                {acao !== 'cancelar' && (
                  <label className="block text-sm">
                    <span className="mb-1 block font-medium text-fg-token">{acao === 'estender' ? 'Dias' : 'Saladas'}</span>
                    <input
                      type="number" min={1} inputMode="numeric" value={quantidade}
                      onChange={(e) => setQuantidade(e.target.value)}
                      className="w-full rounded-lg border border-border-token bg-surface px-3 py-2"
                    />
                  </label>
                )}
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-fg-token">Motivo</span>
                  <input
                    type="text" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                    className="w-full rounded-lg border border-border-token bg-surface px-3 py-2"
                  />
                </label>
                {acao === 'cancelar' && (
                  <p className="text-xs text-fg-muted-token">O estorno do Pix é feito no Mercado Pago.</p>
                )}
                {erro && <p role="alert" className="text-sm text-red-600">{erro}</p>}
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
                  {j.dias ? ` +${j.dias} dias` : ''}{j.saladas ? ` +${j.saladas}` : ''} · {j.motivo} · {j.autor}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Gaveta>
  );
};

export default AssinantesPage;
