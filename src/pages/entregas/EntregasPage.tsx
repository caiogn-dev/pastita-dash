/**
 * Entregas — rotas da casa.
 *
 * Uma tela para a casa inteira (todas as marcas, aberta de qualquer uma):
 * à esquerda os pedidos para sair, no meio o mapa com o traçado pelas ruas,
 * à direita as rotas já sugeridas pelo servidor, prontas para enviar. Em
 * "Na rua", o andamento de cada entregador.
 *
 * Spec: docs/superpowers/specs/2026-12-09-entregas-rotas-design.md (§6.8).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

import { ConfirmModal, FalhaAoCarregar, PageShell, SearchInput, Skeleton } from '../../components/ui';
import { useStore } from '../../hooks';
import { getErrorMessage } from '../../services/api';
import {
  entregasService, type DiaDasEntregas, type EntregasDoDia, type ParadaDaRota, type RotaDaCasa,
} from '../../services/entregas';
import { cn } from '../../utils/cn';
import { FilaDePedidos, type LugarNaRota } from './FilaDePedidos';
import { MapaDasEntregas, type LinhaDoMapa, type MotoDoMapa, type PinoDoMapa } from './MapaDasEntregas';
import {
  aplicarPrevia, conciliar, corDaRota, esquecerRascunho, filtrarFila, gruposDaRota, guardarRascunho, lerRascunho, moverParada,
  novaRota, ondeEsta, paraEnviar, porNaRota, proximoRascunho, rascunhoDaRecomendacao, semRota, tirarParada, trocarEntregador, type Lugar, type RotaRascunho,
} from './montagem';
import { NaRua } from './NaRua';
import { RotasParaEnviar } from './RotasParaEnviar';

type Vista = 'montar' | 'rua';
const ATIVAS = new Set(['enviada', 'em_andamento']);
const CINZA = '#a89880';
/** Chave dos destinos da fila que são rotas já enviadas (as do rascunho são r1, r2…). */
const ENVIADA = 'enviada:';

export const EntregasPage: React.FC = () => {
  const { storeId, storeSlug } = useStore();
  const loja = storeSlug || storeId || '';
  const cliente = useQueryClient();

  const [vista, setVista] = useState<Vista>('montar');
  const [dia, setDia] = useState<DiaDasEntregas>('hoje');
  const [busca, setBusca] = useState('');
  const [marca, setMarca] = useState('');
  const [destaque, setDestaque] = useState<number | null>(null);
  const [rascunho, setRascunho] = useState<RotaRascunho[]>([]);
  const [recalculando, setRecalculando] = useState<Set<string>>(new Set());
  const [enviando, setEnviando] = useState<Set<string>>(new Set());
  const [ocupadas, setOcupadas] = useState<Set<string>>(new Set());
  const [refazendo, setRefazendo] = useState(false);
  const [aCancelar, setACancelar] = useState<RotaDaCasa | null>(null);
  const [agora, setAgora] = useState(() => new Date());
  // Ref e não estado: mexer no rascunho não deve refazer a conciliação.
  const tocado = useRef(false);
  const atual = useRef<RotaRascunho[]>([]);
  atual.current = rascunho;
  // O rascunho guardado na aba volta uma vez por dia aberto (F5 não perde o trabalho).
  const restaurado = useRef(false);

  const chave = useMemo(() => ['entregas', loja, dia] as const, [loja, dia]);
  const consulta = useQuery({
    queryKey: chave,
    queryFn: () => entregasService.doDia(loja, dia),
    enabled: Boolean(loja),
    refetchInterval: vista === 'rua' ? 10_000 : 20_000,
  });
  const dados = consulta.data;

  useEffect(() => {
    const t = window.setInterval(() => setAgora(new Date()), 5_000);
    return () => window.clearInterval(t);
  }, []);

  // Dia trocado: o rascunho de hoje não vale para amanhã.
  useEffect(() => {
    tocado.current = false;
    restaurado.current = false;
    setRascunho([]);
  }, [dia, loja]);

  // A sugestão chegou (ou a fila mudou): sem mexida vale a nova; com mexida
  // o trabalho do lojista fica e só sai o que deixou a fila.
  useEffect(() => {
    if (!dados) return;
    if (!restaurado.current) {
      restaurado.current = true;
      const salvo = lerRascunho(dados.loja_base.slug, dados.dia);
      if (salvo) {
        tocado.current = true;
        setRascunho(conciliar(salvo, new Set(dados.fila.map((p) => p.id))));
        return;
      }
    }
    setRascunho((r) => proximoRascunho(r, dados.recomendacao, dados.fila, tocado.current));
  }, [dados]);

  // Mexeu: guarda na aba. Voltou para a sugestão (Refazer): esquece.
  const dadosAtuais = useRef(dados);
  dadosAtuais.current = dados;
  useEffect(() => {
    const d = dadosAtuais.current;
    if (!d) return;
    if (tocado.current) guardarRascunho(d.loja_base.slug, d.dia, rascunho);
    else esquecerRascunho(d.loja_base.slug, d.dia);
  }, [rascunho]);

  const recarregar = useCallback(() => cliente.invalidateQueries({ queryKey: chave }), [cliente, chave]);

  const recalcular = useCallback(async (rota: RotaRascunho) => {
    if (!rota.paradas.length) return;
    const pedido = rota.paradas.map((p) => p.pedidos);
    setRecalculando((s) => new Set(s).add(rota.chave));
    try {
      const previa = await entregasService.previa(loja, pedido);
      // Só vale se a rota ainda está na ordem que foi calculada.
      setRascunho((rs) => rs.map((r) => (
        r.chave === rota.chave && JSON.stringify(r.paradas.map((p) => p.pedidos)) === JSON.stringify(pedido)
          ? aplicarPrevia(r, previa) : r
      )));
    } catch {
      // Sem prévia a rota continua enviável: o servidor recalcula ao enviar.
    } finally {
      setRecalculando((s) => { const n = new Set(s); n.delete(rota.chave); return n; });
    }
  }, [loja]);

  const mexer = useCallback((muda: (r: RotaRascunho[]) => RotaRascunho[]) => {
    tocado.current = true;
    const antes = atual.current;
    const depois = muda(antes);
    setRascunho(depois);
    depois.filter((r) => r.mexida && !antes.includes(r)).forEach((r) => { void recalcular(r); });
  }, [recalcular]);

  // ── Números das rotas: as do rascunho continuam a contagem do dia ────────
  const ultimaDoDia = useMemo(
    () => (dados?.rotas ?? []).filter((r) => r.dia === dados?.dia).reduce((m, r) => Math.max(m, r.numero), 0),
    [dados],
  );
  const numeroDe = useCallback(
    (c: string) => ultimaDoDia + rascunho.findIndex((r) => r.chave === c) + 1,
    [ultimaDoDia, rascunho],
  );

  const pedidos = useMemo(() => {
    const m = new Map<string, EntregasDoDia['fila'][number]>();
    dados?.fila.forEach((p) => m.set(p.id, p));
    return m;
  }, [dados]);
  const naRua = useMemo(() => (dados?.rotas ?? []).filter((r) => ATIVAS.has(r.status)), [dados]);
  const soltos = useMemo(() => (dados ? semRota(dados.fila, rascunho) : []), [dados, rascunho]);

  // ── Ações ────────────────────────────────────────────────────────────────
  const enviar = useCallback(async (c: string): Promise<boolean> => {
    const rota = atual.current.find((r) => r.chave === c);
    if (!rota) return false;
    const pedido = paraEnviar(rota);
    if ('motivo' in pedido) { toast.error(pedido.motivo); return false; }
    setEnviando((s) => new Set(s).add(c));
    try {
      const enviada = await entregasService.enviar(loja, pedido.entregador, pedido.paradas);
      setRascunho((rs) => rs.filter((r) => r.chave !== c));
      if (enviada.aviso_erro) toast.error(`Rota ${enviada.numero} criada, mas o WhatsApp não foi: ${enviada.aviso_erro}`);
      else toast.success(`Rota ${enviada.numero} enviada para ${enviada.entregador.nome}`);
      return true;
    } catch (e) {
      toast.error(getErrorMessage(e));
      return false;
    } finally {
      setEnviando((s) => { const n = new Set(s); n.delete(c); return n; });
      void recarregar();
    }
  }, [loja, recarregar]);

  const enviarTodas = async () => {
    for (const r of atual.current.filter((x) => !('motivo' in paraEnviar(x)))) {
      if (!(await enviar(r.chave))) break;
    }
  };

  const refazer = async () => {
    setRefazendo(true);
    try {
      const rec = await entregasService.recomendar(loja, dia);
      tocado.current = false;
      setRascunho(rascunhoDaRecomendacao(rec));
      cliente.setQueryData<EntregasDoDia>(chave, (d) => (d ? { ...d, recomendacao: rec } : d));
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setRefazendo(false);
    }
  };

  const turno = async (id: string, noTurno: boolean) => {
    try {
      await entregasService.turno(loja, id, noTurno);
      cliente.setQueryData<EntregasDoDia>(chave, (d) => (d
        ? { ...d, entregadores: d.entregadores.map((e) => (e.id === id ? { ...e, no_turno: noTurno } : e)) }
        : d));
      if (!tocado.current) await refazer();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };

  const naRota = async (rota: RotaDaCasa, acao: () => Promise<unknown>, ok: string) => {
    setOcupadas((s) => new Set(s).add(rota.id));
    try {
      await acao();
      toast.success(ok);
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setOcupadas((s) => { const n = new Set(s); n.delete(rota.id); return n; });
      void recarregar();
    }
  };
  const rotaDaParada = (p: ParadaDaRota) => naRua.find((r) => r.paradas.some((x) => x.id === p.id));

  // ── Fila e mapa ──────────────────────────────────────────────────────────
  const montar = vista === 'montar';
  // Na rua, "ainda sem rota" é a fila inteira: o rascunho ainda não saiu.
  const semLugar = useMemo(() => (montar ? soltos : dados?.fila ?? []), [montar, soltos, dados]);
  const filaVisivel = useMemo(() => (dados ? filtrarFila(dados.fila, busca, marca) : []), [dados, busca, marca]);

  const lugarDe = useCallback((id: string): LugarNaRota | null => {
    if (!montar) return null;
    const l = ondeEsta(rascunho, id);
    return l ? { rota: numeroDe(l.chave), parada: l.parada } : null;
  }, [montar, rascunho, numeroDe]);

  const mapa = useMemo(() => {
    const linhas: LinhaDoMapa[] = [];
    const pinos: PinoDoMapa[] = [];
    const motos: MotoDoMapa[] = [];
    const apagada = (n: number) => destaque !== null && destaque !== n;
    if (montar) {
      rascunho.forEach((r) => {
        const n = numeroDe(r.chave);
        const cor = corDaRota(n);
        if (!r.mexida) linhas.push({ cor, polyline: r.polyline, apagada: apagada(n), aproximada: r.aproximado });
        r.paradas.forEach((p, i) => {
          const primeiro = pedidos.get(p.pedidos[0]);
          if (primeiro?.lat == null || primeiro.lng == null) return;
          const lista = p.pedidos.map((id) => pedidos.get(id)).filter(Boolean);
          pinos.push({
            lat: primeiro.lat, lng: primeiro.lng, rotulo: String(i + 1), cor, apagado: apagada(n),
            oco: lista.some((x) => x?.em_preparo),
            dica: `Rota ${n} · parada ${i + 1} — ${lista.map((x) => `${x?.cliente} (${x?.marca.nome})`).join(', ')}`,
          });
        });
      });
    } else {
      naRua.forEach((r) => {
        const cor = corDaRota(r.numero);
        linhas.push({ cor, polyline: r.polyline, apagada: apagada(r.numero), aproximada: r.aproximado });
        r.paradas.forEach((p) => {
          if (p.lat == null || p.lng == null) return;
          pinos.push({
            lat: p.lat, lng: p.lng, cor, apagado: apagada(r.numero), oco: p.status === 'pendente',
            rotulo: p.status === 'entregue' ? '✓' : p.status === 'nao_entregue' ? '✕' : String(p.ordem),
            dica: `Rota ${r.numero} · parada ${p.ordem} — ${p.pedidos.map((x) => x.cliente).join(', ')}`,
          });
        });
        if (r.posicao?.lat != null && r.posicao.lng != null) {
          motos.push({
            lat: r.posicao.lat, lng: r.posicao.lng, cor, semSinal: r.sem_sinal,
            inicial: r.entregador.nome.slice(0, 1).toUpperCase(),
            dica: `${r.entregador.nome} — ${r.sem_sinal ? 'sem sinal' : 'ao vivo'}`,
          });
        }
      });
    }
    semLugar.forEach((p) => {
      if (p.lat == null || p.lng == null) return;
      pinos.push({ lat: p.lat, lng: p.lng, rotulo: '+', cor: CINZA, oco: true, dica: `${p.cliente} — ${p.marca.nome} · ainda sem rota` });
    });
    return { linhas, pinos, motos };
  }, [montar, rascunho, naRua, semLugar, pedidos, destaque, numeroDe]);

  const sede = dados?.loja_base.lat != null && dados.loja_base.lng != null
    ? { lat: dados.loja_base.lat, lng: dados.loja_base.lng, nome: dados.loja_base.nome }
    : null;
  const destacar = (n: number) => setDestaque((d) => (d === n ? null : n));

  // ── Tela ─────────────────────────────────────────────────────────────────
  const aba = (v: Vista, rotulo: React.ReactNode) => (
    <button
      type="button"
      role="tab"
      aria-selected={vista === v}
      onClick={() => { setVista(v); setMarca(''); setDestaque(null); }}
      className={cn('flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold', vista === v ? 'bg-surface-2 text-fg-token' : 'text-fg-muted-token')}
    >
      {rotulo}
    </button>
  );
  const botaoDia = (d: DiaDasEntregas, rotulo: string) => (
    <button
      type="button"
      aria-pressed={dia === d}
      onClick={() => setDia(d)}
      className={cn('rounded-md px-2.5 py-1 text-xs font-semibold', dia === d ? 'bg-surface-2 text-fg-token' : 'text-fg-muted-token')}
    >
      {rotulo}
    </button>
  );

  return (
    <PageShell
      variante="quadro"
      titulo="Entregas"
      filtros={(
        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Vista" className="flex rounded-lg border border-border-token bg-surface p-0.5">
            {aba('montar', 'Montar rotas')}
            {aba('rua', <>Na rua{naRua.length > 0 && <span className="text-brand">{naRua.length}</span>}</>)}
          </div>
          <div role="group" aria-label="Dia" className="flex rounded-lg border border-border-token bg-surface p-0.5">
            {botaoDia('hoje', 'Hoje')}
            {botaoDia('amanha', 'Amanhã')}
          </div>
          <div className="ml-auto w-60 max-md:w-full">
            <SearchInput
              value={busca}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setBusca(e.target.value)}
              placeholder="Nº, nome ou bairro"
              aria-label="Buscar pedido"
            />
          </div>
        </div>
      )}
    >
      {consulta.isError && !dados ? (
        <FalhaAoCarregar titulo="Não foi possível carregar as entregas" onTentarDeNovo={() => void consulta.refetch()} />
      ) : !dados ? (
        <Skeleton className="h-[480px] w-full" />
      ) : (
        <div className="grid min-h-[560px] flex-1 grid-cols-[300px_minmax(0,1fr)_372px] grid-rows-[minmax(0,1fr)] gap-3 max-xl:grid-cols-[280px_minmax(0,1fr)_340px] max-lg:grid-cols-1 max-lg:grid-rows-[auto_420px_auto]">
          <FilaDePedidos
            titulo={montar ? 'Para sair' : 'Ainda sem rota'}
            pedidos={filaVisivel}
            todos={dados.fila}
            marca={marca}
            onMarca={setMarca}
            lugarDe={lugarDe}
            destinos={[
              ...(montar ? rascunho.map((r) => ({
                chave: r.chave,
                rotulo: `Rota ${numeroDe(r.chave)}${r.entregadorId ? ` · ${dados.entregadores.find((e) => e.id === r.entregadorId)?.nome ?? ''}` : ''}`,
              })) : []),
              // Rota enviada que ainda não saiu também recebe pedido (vai direto, sem rascunho).
              ...naRua.filter((r) => r.status === 'enviada').map((r) => ({
                chave: `${ENVIADA}${r.id}`, rotulo: `Rota ${r.numero} · ${r.entregador.nome} (enviada)`,
              })),
            ]}
            onPor={(id, c) => {
              const enviada = c?.startsWith(ENVIADA) ? naRua.find((r) => r.id === c.slice(ENVIADA.length)) : undefined;
              if (enviada) {
                void naRota(enviada, () => entregasService.editar(loja, enviada.id, { paradas: [...gruposDaRota(enviada), [id]] }),
                  `Pedido na Rota ${enviada.numero}`);
                return;
              }
              if (!montar) setVista('montar');
              mexer((rs) => {
                if (c) return porNaRota(rs, c, id);
                const comNova = novaRota(rs);
                return porNaRota(comNova, comNova[comNova.length - 1].chave, id);
              });
            }}
            levadosPeloApp={dados.levados_pelo_app}
            rotaDestacada={montar ? destaque : null}
          />
          <MapaDasEntregas sede={sede} linhas={mapa.linhas} pinos={mapa.pinos} motos={mapa.motos} />
          {montar ? (
            <RotasParaEnviar
              rascunho={rascunho}
              numeroDe={numeroDe}
              pedidos={pedidos}
              entregadores={dados.entregadores}
              aviso={dados.recomendacao.aviso}
              podeEnviar={dados.pode_enviar}
              enviando={enviando}
              recalculando={recalculando}
              refazendo={refazendo}
              rotaDestacada={destaque}
              onDestacar={destacar}
              onMover={(de: Lugar, para: Lugar) => mexer((rs) => moverParada(rs, de, para))}
              onTirar={(c, i) => mexer((rs) => tirarParada(rs, c, i))}
              onEntregador={(c, id) => { tocado.current = true; setRascunho((rs) => trocarEntregador(rs, c, id)); }}
              onNovaRota={() => { tocado.current = true; setRascunho((rs) => novaRota(rs)); }}
              onEnviar={(c) => { void enviar(c); }}
              onEnviarTodas={() => { void enviarTodas(); }}
              onRefazer={() => { void refazer(); }}
              onTurno={(id, v) => { void turno(id, v); }}
            />
          ) : (
            <NaRua
              rotas={naRua}
              agora={agora}
              semRota={dados.fila.length}
              ocupadas={ocupadas}
              rotaDestacada={destaque}
              onDestacar={destacar}
              onIniciar={(r) => naRota(r, () => entregasService.iniciar(loja, r.id), `Rota ${r.numero} saiu`)}
              onCancelar={setACancelar}
              onEntregue={(p) => { const r = rotaDaParada(p); if (r) void naRota(r, () => entregasService.entregue(loja, p.id), 'Entregue'); }}
              onNaoEntregue={(p, m) => { const r = rotaDaParada(p); if (r) void naRota(r, () => entregasService.naoEntregue(loja, p.id, m), 'Marcado como não entregue'); }}
              onMontar={() => setVista('montar')}
              entregadores={dados.entregadores}
              onReordenar={(r, ids) => { void naRota(r, () => entregasService.reordenar(loja, r.id, ids), 'Ordem trocada'); }}
              onTirar={(r, p) => {
                void naRota(r, () => entregasService.tirarParada(loja, p.id),
                  r.status === 'enviada' ? 'Tirado da rota' : 'Tirado da rota — voltou para a fila');
              }}
              onMover={(p, d) => {
                const ids = p.pedidos.map((x) => x.id);
                void naRota(d, () => entregasService.editar(loja, d.id, { paradas: [...gruposDaRota(d), ids] }), `Movido para a Rota ${d.numero}`);
              }}
              onPassar={(r, id) => {
                const nome = dados.entregadores.find((e) => e.id === id)?.nome ?? '';
                void naRota(r, () => entregasService.editar(loja, r.id, { entregador: id }), `Rota ${r.numero} passou para ${nome}`);
              }}
            />
          )}
        </div>
      )}
      <ConfirmModal
        open={aCancelar !== null}
        onClose={() => setACancelar(null)}
        onConfirm={() => {
          const r = aCancelar;
          setACancelar(null);
          if (r) void naRota(r, () => entregasService.cancelar(loja, r.id), `Rota ${r.numero} cancelada — os pedidos voltaram para a fila`);
        }}
        title={aCancelar ? `Cancelar a rota ${aCancelar.numero}?` : ''}
        message={aCancelar ? `Os pedidos voltam para a fila. Avise o ${aCancelar.entregador.nome}.` : ''}
        confirmText={aCancelar ? `Cancelar a rota ${aCancelar.numero}` : 'Cancelar a rota'}
        cancelText="Voltar"
        variant="danger"
      />
    </PageShell>
  );
};

export default EntregasPage;
