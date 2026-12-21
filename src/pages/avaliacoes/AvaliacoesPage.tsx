/**
 * Avaliações — o que o cliente achou, prato por prato.
 *
 * Decisão do dono (21/09): a nota da LOJA é número de vitrine; o que muda
 * decisão é saber QUAL prato decepcionou. Por isso o ranking de produtos vem
 * antes da lista.
 *
 * Onda 2 da paridade com o Prefiro (21/12): os números de cima são o NPS na
 * régua de 5 estrelas (5 promove, 4 é neutro, 1 a 3 detrata), as abas recortam
 * por esses segmentos e a lista vai até o fim com "Ver mais" — até aqui o
 * painel lia só a 1ª página (20 de 102 na Cê) e a nota de 1 estrela não
 * aparecia em "Todas".
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { StarIcon } from '@heroicons/react/24/solid';

import {
  AbasDeVisao, Button, EmptyState, FalhaAoCarregar, KpiGrid, Modal, PageShell, Select,
} from '../../components/ui';
import { LinkIcon } from '@heroicons/react/24/outline';
import { LinkDoGoogle } from './LinkDoGoogle';
import { useStore } from '../../hooks/useStore';
import { getAnalyticsReport } from '../../services/reports';
import {
  avaliacoesService,
  type Avaliacao,
  type FiltroDeAvaliacoes,
  type NumerosDasAvaliacoes,
  type SegmentoDeAvaliacao,
} from '../../services/avaliacoes';
import { leituraDeAvaliacoes, type ResumoDeAvaliacoes } from '../dashboard/leituraDeAvaliacoes';

const NOTAS = [5, 4, 3, 2, 1];

type Aba = 'todas' | SegmentoDeAvaliacao;

const ABAS: { id: Aba; rotulo: string; contagem: (n: NumerosDasAvaliacoes) => number; tom?: 'perigo' }[] = [
  { id: 'todas', rotulo: 'Todas', contagem: (n) => n.total },
  { id: 'detratores', rotulo: 'Detratores', contagem: (n) => n.detratores, tom: 'perigo' },
  { id: 'neutros', rotulo: 'Neutros', contagem: (n) => n.neutros },
  { id: 'promotores', rotulo: 'Promotores', contagem: (n) => n.promotores },
  { id: 'com_comentario', rotulo: 'Com comentário', contagem: (n) => n.com_comentario },
];

const quando = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });

// Nota com uma casa, como o resto do painel escreve nota (ver DashboardPage).
// `toLocaleString` com FractionDigits é a assinatura de formatação de DINHEIRO,
// que tem fonte única — e nota não é dinheiro.
const numero = (n: number) => n.toFixed(1).replace('.', ',');

const Estrelas: React.FC<{ nota: number }> = ({ nota }) => (
  <span className="inline-flex items-center gap-0.5" aria-label={`${nota} de 5`}>
    {[1, 2, 3, 4, 5].map((i) => (
      <StarIcon
        key={i}
        className={`h-4 w-4 ${i <= nota ? 'text-warning-token' : 'text-border-token'}`}
        aria-hidden
      />
    ))}
  </span>
);

const LinhaDaAvaliacao: React.FC<{ avaliacao: Avaliacao; loja?: string }> = ({ avaliacao, loja }) => {
  const pratos = (avaliacao.items || []).filter((i) => i.product_name);
  return (
    <li className="flex flex-col gap-2 border-b border-border-token px-5 py-4 last:border-b-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Estrelas nota={avaliacao.rating} />
        <span className="font-semibold text-fg-token">{avaliacao.customer_name || 'Cliente'}</span>
        {avaliacao.order_number && (
          // A avaliação era só leitura (26/10): do pedido o dono vê o que foi
          // servido e fala com o cliente.
          loja && avaliacao.order ? (
            <Link
              to={`/stores/${loja}/orders/${avaliacao.order}`}
              aria-label={`Ver pedido ${avaliacao.order_number}`}
              className="text-caption text-brand hover:underline"
            >
              pedido {avaliacao.order_number}
            </Link>
          ) : (
            <span className="text-caption text-fg-muted-token">pedido {avaliacao.order_number}</span>
          )
        )}
        <time className="ml-auto text-caption text-fg-muted-token" dateTime={avaliacao.created_at}>
          {quando(avaliacao.created_at)}
        </time>
      </div>

      {avaliacao.comment ? (
        <p className="text-body text-fg-token">{avaliacao.comment}</p>
      ) : (
        <p className="text-caption text-fg-muted-token">
          Só deu a nota e não escreveu nada.
        </p>
      )}

      {!!pratos.length && (
        <ul className="flex flex-wrap gap-2">
          {pratos.map((prato, i) => (
            <li
              key={i}
              className="inline-flex items-center gap-1 rounded-full border border-border-token px-2.5 py-1 text-caption text-fg-token"
            >
              {prato.product_name}
              <strong className={prato.rating <= 3 ? 'text-danger-token' : 'text-success-token'}>
                {prato.rating}★
              </strong>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
};

export const AvaliacoesPage: React.FC = () => {
  const { store } = useStore();
  const slug = (store as { slug?: string } | null)?.slug;
  const [linkAberto, setLinkAberto] = useState(false);
  const [nota, setNota] = useState<number | undefined>();
  const [aba, setAba] = useState<Aba>('todas');
  const [lista, setLista] = useState<Avaliacao[] | null>(null);
  const [total, setTotal] = useState(0);
  const [temMais, setTemMais] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erro, setErro] = useState(false);
  const [numeros, setNumeros] = useState<NumerosDasAvaliacoes | null>(null);
  const [numerosFalharam, setNumerosFalharam] = useState(false);
  const [resumo, setResumo] = useState<ResumoDeAvaliacoes | null>(null);
  // Só a busca mais recente escreve: trocar o filtro com outra em andamento não
  // deixa a resposta atrasada sobrescrever a seleção atual.
  const ultimaBusca = useRef(0);

  const filtro = useMemo<FiltroDeAvaliacoes>(() => ({
    ...(nota ? { nota } : {}),
    ...(aba !== 'todas' ? { segmento: aba } : {}),
  }), [nota, aba]);

  const carregar = useCallback(async () => {
    if (!slug) return;
    const busca = ++ultimaBusca.current;
    try {
      const primeira = await avaliacoesService.listar(slug, filtro, 1);
      if (busca !== ultimaBusca.current) return;
      setLista(primeira.itens);
      setTotal(primeira.total);
      setTemMais(primeira.temMais);
      setPagina(1);
      setErro(false);
    } catch {
      if (busca !== ultimaBusca.current) return;
      // Toda busca vem de trocar a loja ou o filtro: a lista em memória é de
      // outra seleção e não pode ficar na tela sob o filtro novo.
      setLista(null);
      setErro(true);
    }
  }, [slug, filtro]);

  const verMais = async () => {
    if (!slug || carregandoMais) return;
    const busca = ultimaBusca.current;
    setCarregandoMais(true);
    try {
      const proxima = await avaliacoesService.listar(slug, filtro, pagina + 1);
      if (busca !== ultimaBusca.current) return;
      setLista((atual) => [...(atual ?? []), ...proxima.itens]);
      setTotal(proxima.total);
      setTemMais(proxima.temMais);
      setPagina((p) => p + 1);
    } catch {
      // A página que já está na tela continua certa; o botão fica para tentar de novo.
    } finally {
      setCarregandoMais(false);
    }
  };

  // Os números não dependem do filtro: carregam com a loja (e no tentar de novo).
  const carregarNumeros = useCallback(async () => {
    if (!slug) return;
    const loja = slug;
    try {
      const n = await avaliacoesService.resumo(loja);
      setNumeros(n);
      setNumerosFalharam(false);
    } catch {
      setNumeros(null);
      setNumerosFalharam(true);
    }
    // Ranking por prato e pilares vêm do relatório do BI, que é do plano Pro.
    // Recusado, a tela segue sem eles em vez de virar erro inteira.
    getAnalyticsReport<ResumoDeAvaliacoes>('reviews')
      .then(setResumo)
      .catch(() => setResumo(null));
  }, [slug]);

  // Troca de loja: lista/resumo/erro em memória são da loja ANTERIOR. Zera tudo
  // para a nova loja não herdar avaliações de outra — e para uma falha na nova
  // loja não ser classificada como "cache válido" (vazamento entre lojas).
  useEffect(() => {
    setLista(null);
    setResumo(null);
    setNumeros(null);
    setNumerosFalharam(false);
    setTemMais(false);
    setErro(false);
  }, [slug]);

  useEffect(() => { void carregar(); }, [carregar]);
  useEffect(() => { void carregarNumeros(); }, [carregarNumeros]);

  const leitura = useMemo(() => leituraDeAvaliacoes(resumo ?? undefined), [resumo]);

  // Piores primeiro — o backend já devolve nessa ordem, e é o diagnóstico.
  const pratos = (resumo?.by_product || []).slice(0, 6);
  const piorPilar = leitura.piorPilar;
  const temFiltro = nota !== undefined || aba !== 'todas';
  const limparFiltros = () => {
    setNota(undefined);
    setAba('todas');
  };

  return (
    <PageShell
      titulo="Avaliações"
      acoes={slug ? (
        <Button variant="secondary" leftIcon={<LinkIcon className="h-4 w-4" />} onClick={() => setLinkAberto(true)}>
          Link do Google
        </Button>
      ) : undefined}
     
      filtros={(
        <Select
          tamanho="sm"
          rotuloOculto="Filtrar por nota"
          vazio="Todas as notas"
          valor={nota ? String(nota) : ''}
          onMudar={(v) => setNota(v ? Number(v) : undefined)}
          opcoes={NOTAS.map((n) => ({ valor: String(n), rotulo: `${n} ${n === 1 ? 'estrela' : 'estrelas'}` }))}
        />
      )}
    >
      <div className="flex flex-col gap-4">
        {numerosFalharam ? (
          <div className="superficie flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="text-body text-fg-muted-token">Não foi possível carregar os números.</p>
            <Button variant="secondary" onClick={() => void carregarNumeros()}>
              Tentar de novo
            </Button>
          </div>
        ) : numeros && (
          <KpiGrid
            celular="compacto"
            itens={[
              {
                label: 'Nota',
                // "0,0" seria uma nota péssima inventada para quem ninguém avaliou.
                value: numeros.media === null ? '—' : numero(numeros.media),
                definicao: 'média das notas, de 1 a 5 estrelas',
              },
              {
                label: 'NPS',
                value: numeros.nps === null ? '—' : String(numeros.nps),
                definicao: '% de 5 estrelas menos % de 1 a 3',
              },
              {
                label: 'Promotores',
                value: numeros.promotores,
                definicao: 'deram 5 estrelas',
              },
              {
                label: 'Detratores',
                value: numeros.detratores,
                definicao: 'deram de 1 a 3 estrelas',
              },
            ]}
          />
        )}

        {/* PRATO primeiro. "Nota 4,9" não diz o que fazer; "Salada Camarão
            2,5 em 4 avaliações" diz. */}
        {!!pratos.length && (
          <section className="superficie p-4 sm:p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-body font-semibold text-fg-token">Como cada prato foi avaliado</h2>
              {/* O ranking vem do relatório de 30 dias; a lista é de sempre. */}
              <span className="shrink-0 text-caption text-fg-muted-token">Últimos 30 dias</span>
            </div>
            <ul className="mt-4 flex flex-col gap-2">
              {pratos.map((p) => (
                <li key={p.product_name} className="flex items-center gap-3">
                  <span className="min-w-0 flex-1 truncate text-body text-fg-token">{p.product_name}</span>
                  {/* No celular a barra sai: o nome do prato é o que não pode sumir. */}
                  <span className="hidden h-1.5 w-28 overflow-hidden rounded-pill bg-surface-muted-token sm:block">
                    <span
                      className={`block h-full ${p.avg_rating < 4 ? 'bg-danger-token' : 'bg-success-token'}`}
                      style={{ width: `${(p.avg_rating / 5) * 100}%` }}
                    />
                  </span>
                  <strong
                    className={`w-10 text-right text-body tabular-nums ${
                      p.avg_rating < 4 ? 'text-danger-token' : 'text-fg-token'
                    }`}
                  >
                    {numero(p.avg_rating)}
                  </strong>
                  <span className="shrink-0 text-caption text-fg-muted-token sm:w-28">
                    {p.count} {p.count === 1 ? 'avaliação' : 'avaliações'}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {piorPilar?.media != null && (
          <p className="superficie p-4 text-body text-fg-token">
            O ponto mais fraco é <strong>{piorPilar.rotulo}</strong>, com{' '}
            {numero(piorPilar.media)} em {piorPilar.total}{' '}
            {piorPilar.total === 1 ? 'resposta' : 'respostas'}.
          </p>
        )}

        <div className="superficie overflow-hidden">
          <AbasDeVisao<Aba>
            ariaLabel="Segmentos"
            className="px-2"
            idDoPainel="avaliacoes-lista"
            abas={ABAS.map((a) => ({
              id: a.id,
              rotulo: a.rotulo,
              contagem: numeros ? a.contagem(numeros) : undefined,
              tom: a.tom,
            }))}
            ativa={aba}
            onMudar={setAba}
          />
          <div id="avaliacoes-lista">
            {erro && lista === null ? (
              <FalhaAoCarregar
                titulo="Não foi possível carregar as avaliações"
                onTentarDeNovo={() => { void carregar(); void carregarNumeros(); }}
              />
            ) : lista === null ? (
              <p className="p-5 text-body text-fg-muted-token">Carregando…</p>
            ) : lista.length === 0 ? (
              <EmptyState
                titulo={temFiltro ? 'Nenhuma avaliação com esse filtro' : 'Nenhuma avaliação ainda'}
                acao={temFiltro ? (
                  <Button variant="secondary" onClick={limparFiltros}>Limpar filtros</Button>
                ) : undefined}
              />
            ) : (
              <>
                <ul>
                  {lista.map((a) => <LinhaDaAvaliacao key={a.id} avaliacao={a} loja={slug} />)}
                </ul>
                {(temMais || lista.length < total) && (
                  <div className="flex items-center justify-between gap-3 border-t border-border-token px-5 py-3">
                    <span className="text-caption tabular-nums text-fg-muted-token">
                      {lista.length} de {total}
                    </span>
                    {temMais && (
                      <Button variant="secondary" onClick={() => void verMais()} disabled={carregandoMais}>
                        Ver mais
                      </Button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
      {/* Morava em Configurações → Geral → Avaliações (26/10). */}
      <Modal open={linkAberto} onClose={() => setLinkAberto(false)} title="Link de avaliação do Google">
        {linkAberto && slug && <LinkDoGoogle loja={slug} onSalvo={() => setLinkAberto(false)} />}
      </Modal>
    </PageShell>
  );
};

export default AvaliacoesPage;
