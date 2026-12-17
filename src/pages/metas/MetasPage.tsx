/**
 * Relatórios › Metas (17/12): as metas do mês por grupo, loja e marca.
 *
 * Mestre-detalhe: a coluna lista os escopos com o % feito na cor da
 * situação; o escopo aberto mostra o objetivo do mês e três cartões
 * (faturamento, pedidos, ticket médio). Nenhum formulário: cada número de
 * meta é clicável e salva sozinho, otimista — a barra anda no clique e volta
 * se o servidor recusar. Mês e escopo moram na URL (?mes=&escopo=).
 */
import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutationState } from '@tanstack/react-query';
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import { EsqueletoDe, FalhaAoCarregar, PageShell, SeloDeEstado, Tabela, type ColunaDaTabela } from '../../components/ui';
import { BarraDeMeta } from '../../components/grupo/BarraDeMeta';
import { LogoRedondo } from '../../components/grupo/LogoRedondo';
import { MetaEditavel, type SugestaoDeMeta } from '../../components/grupo/MetaEditavel';
import { ObjetivoEditavel } from '../../components/grupo/ObjetivoEditavel';
import { corDaSituacao, fracaoDoMes, nomeDoMes, reais, reaisCurto } from '../../components/grupo/formato';
import { CHAVE_DE_SALVAR_META, useMetas, useSalvarMeta } from '../../hooks/queries/useGrupo';
import type { CampoDaMeta, LojaDoGrupo, MetaDoEscopo, MetasDoMes, SalvarMetaInput } from '../../services/grupo';
import { formatCurrency } from '../../utils/formatters';

// ── Mês ─────────────────────────────────────────────────────────────────────

const doisDigitos = (n: number) => String(n).padStart(2, '0');
const mesDe = (d: Date) => `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}`;
const somarMes = (mes: string, n: number) => {
  const [a, m] = mes.split('-').map(Number);
  return mesDe(new Date(a, m - 1 + n, 1));
};
const nomeCompletoDoMes = (mes: string) => {
  const nome = nomeDoMes(`${mes}-01`);
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)} ${mes.slice(0, 4)}`;
};

// ── Escopos ─────────────────────────────────────────────────────────────────

interface Escopo {
  chave: string;
  nome: string;
  loja: string | null;
  marca: string | null;
  meta: MetaDoEscopo;
  logo: React.ReactNode;
}

function escoposDe(metas: MetasDoMes): Escopo[] {
  const lojas = metas.lojas_disponiveis ?? [];
  const lista: Escopo[] = [];
  if (lojas.length > 1) {
    lista.push({
      chave: 'grupo', nome: 'Grupo', loja: null, marca: null, meta: metas.grupo,
      logo: (
        <span aria-hidden="true" className="flex w-9 shrink-0 -space-x-3">
          {lojas.slice(0, 3).map((l) => (
            <span key={l.slug} className="rounded-full ring-2 ring-[var(--surface)]">
              <LogoRedondo nome={l.nome} logo={l.logo_url} cor={l.cor} tamanho={20} />
            </span>
          ))}
        </span>
      ),
    });
  }
  for (const loja of lojas) {
    const meta = metas.lojas[loja.slug];
    if (meta) {
      lista.push({
        chave: `loja:${loja.slug}`, nome: loja.nome, loja: loja.slug, marca: null, meta,
        logo: <LogoRedondo nome={loja.nome} logo={loja.logo_url} cor={loja.cor} tamanho={28} />,
      });
    }
    for (const marca of loja.marcas.filter((m) => !m.principal)) {
      const daMarca = metas.marcas[marca.chave];
      if (!daMarca) continue;
      lista.push({
        chave: marca.chave, nome: marca.nome, loja: loja.slug, marca: marca.chave, meta: daMarca,
        logo: <LogoRedondo nome={marca.nome} logo={marca.logo_url} cor={marca.cor} tamanho={24} />,
      });
    }
  }
  return lista;
}

const pctDe = (feito: number, meta: number | null) => (meta && meta > 0 ? Math.round((feito / meta) * 100) : null);

const sugestoes = (ritmo: number | null, atual: number | null): SugestaoDeMeta[] => {
  const lista: SugestaoDeMeta[] = [];
  if (ritmo && ritmo > 0) lista.push({ rotulo: 'No ritmo', valor: Math.round(ritmo) });
  if (atual && atual > 0) lista.push({ rotulo: '+10%', valor: Math.round(atual * 1.1) });
  return lista;
};

// ── Cartão de uma meta ──────────────────────────────────────────────────────

interface Cartao {
  campo: Exclude<CampoDaMeta, 'objetivo'>;
  titulo: string;
  feito: number | null;
  meta: number | null;
  /** Projeção do mês; no ticket é o próprio ticket (razão não acumula). */
  ritmo: number | null;
  formato: 'dinheiro' | 'inteiro';
  acumula: boolean;
}

const textoDoFeito = (c: Cartao) => {
  if (c.feito === null) return '—';
  if (c.campo === 'faturamento') return reais(c.feito);
  if (c.campo === 'ticket_medio') return formatCurrency(c.feito);
  return String(c.feito);
};

const textoDaFalta = (c: Cartao, falta: number) => {
  if (c.campo === 'pedidos') return `${Math.ceil(falta)} pedidos`;
  if (c.campo === 'ticket_medio') return `${formatCurrency(falta)} por pedido`;
  return reais(falta);
};

const textoDoRitmo = (c: Cartao) =>
  c.campo === 'pedidos' ? `${Math.round(c.ritmo ?? 0)} pedidos` : reaisCurto(c.ritmo);

const CartaoDeMeta: React.FC<{
  cartao: Cartao;
  nome: string;
  fracao: number | null;
  salvando: boolean;
  onSalvar: (v: number | null) => void;
}> = ({ cartao: c, nome, fracao, salvando, onSalvar }) => {
  const pct = c.feito !== null ? pctDe(c.feito, c.meta) : null;
  const base = c.ritmo ?? c.feito ?? 0;
  const cor = c.meta ? corDaSituacao(base, c.meta) : 'var(--fg-muted)';
  const bateu = c.meta !== null && c.feito !== null && c.feito >= c.meta;

  return (
    <section aria-label={c.titulo} className="flex flex-col gap-2 superficie p-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-fg-muted-token">{c.titulo}</h3>
        {salvando && <span role="status" aria-label="salvando" className="h-1.5 w-1.5 animate-pulse rounded-full bg-fg-muted-token" />}
      </div>
      <p className="font-display text-4xl font-extrabold leading-none tabular-nums text-fg-token">{textoDoFeito(c)}</p>
      <p className="flex items-baseline gap-1.5 text-sm text-fg-muted-token">
        de
        <span className="font-display text-lg font-bold tabular-nums text-fg-token">
          {c.meta !== null && c.formato === 'dinheiro' && 'R$ '}
          <MetaEditavel
            valor={c.meta}
            formato={c.formato}
            rotulo={`Meta de ${c.titulo.toLowerCase()} – ${nome}`}
            sugestoes={sugestoes(c.acumula ? c.ritmo : null, c.meta)}
            onSalvar={onSalvar}
          />
        </span>
        {pct !== null && (
          <span className="ml-auto font-display text-lg font-bold tabular-nums transition-colors duration-500" style={{ color: cor }}>
            {pct}%
          </span>
        )}
      </p>
      <BarraDeMeta rotulo={`${c.titulo} – ${nome}`} pct={pct} cor={cor} fracao={c.acumula ? fracao : null} className="mt-1" />
      {c.meta !== null && (
        <p className="text-xs text-fg-muted-token">
          {bateu ? (
            <span className="font-semibold" style={{ color: 'var(--success)' }}>
              {c.acumula ? 'bateu a meta' : 'acima da meta'}
            </span>
          ) : (
            <>
              faltam <span className="font-semibold text-fg-token">{textoDaFalta(c, c.meta - (c.feito ?? 0))}</span>
              {c.acumula && c.ritmo !== null && (
                <>
                  {' · '}no ritmo: <span className="font-semibold" style={{ color: cor }}>{textoDoRitmo(c)}</span>
                </>
              )}
            </>
          )}
        </p>
      )}
    </section>
  );
};

const cartoesDe = (m: MetaDoEscopo): Cartao[] => [
  { campo: 'faturamento', titulo: 'Faturamento', feito: m.feito_faturamento, meta: m.faturamento, ritmo: m.ritmo_faturamento, formato: 'dinheiro', acumula: true },
  { campo: 'pedidos', titulo: 'Pedidos', feito: m.feito_pedidos, meta: m.pedidos, ritmo: m.ritmo_pedidos, formato: 'inteiro', acumula: true },
  { campo: 'ticket_medio', titulo: 'Ticket médio', feito: m.feito_ticket, meta: m.ticket_medio, ritmo: m.feito_ticket, formato: 'dinheiro', acumula: false },
];

// ── Tabela de metas de faturamento ──────────────────────────────────────────

interface LinhaDeMeta {
  id: string;
  nome: string;
  logo?: React.ReactNode;
  meta: MetaDoEscopo;
  loja: string | null;
  marca: string | null;
  total?: boolean;
}

const situacao = (m: MetaDoEscopo) => {
  if (!m.faturamento) return <span className="text-fg-muted-token">—</span>;
  const base = m.ritmo_faturamento ?? m.feito_faturamento;
  if (base >= m.faturamento) {
    return <SeloDeEstado tone="success">{m.ritmo_faturamento !== null ? 'passa da meta' : 'bateu a meta'}</SeloDeEstado>;
  }
  // Mesma régua da barra (corDaSituacao): quase (≥ 90%) ou longe.
  return (
    <SeloDeEstado tone={base / m.faturamento >= 0.9 ? 'warning' : 'danger'}>
      {m.ritmo_faturamento !== null ? 'faltam' : 'faltou'} {reais(m.faturamento - base)}
    </SeloDeEstado>
  );
};

const TabelaDeMetas: React.FC<{
  titulo: string;
  linhas: LinhaDeMeta[];
  onSalvar: (l: LinhaDeMeta, v: number | null) => void;
}> = ({ titulo, linhas, onSalvar }) => {
  const colunas: ColunaDaTabela<LinhaDeMeta>[] = [
    {
      chave: 'nome', cabecalho: titulo.startsWith('Meta por marca') ? 'Marca' : 'Loja',
      render: (l) => (
        <span className="flex min-w-0 items-center gap-2.5">
          {l.logo}
          <span className="truncate font-semibold">{l.nome}</span>
        </span>
      ),
    },
    {
      chave: 'meta', cabecalho: 'Meta', numero: true,
      render: (l) => (
        <span className="font-display text-base font-bold">
          <MetaEditavel valor={l.meta.faturamento} formato="dinheiro" rotulo={`Meta do mês – ${l.nome}`} onSalvar={(v) => onSalvar(l, v)} />
        </span>
      ),
    },
    { chave: 'feito', cabecalho: 'Feito', numero: true, render: (l) => reais(l.meta.feito_faturamento) },
    {
      chave: 'pct', cabecalho: '%', numero: true,
      render: (l) => {
        const p = pctDe(l.meta.feito_faturamento, l.meta.faturamento);
        return p === null ? '—' : `${p}%`;
      },
    },
    {
      chave: 'ritmo', cabecalho: 'No ritmo', numero: true, soNoDesktop: true,
      render: (l) => (l.meta.ritmo_faturamento === null ? '—' : reais(l.meta.ritmo_faturamento)),
    },
    { chave: 'situacao', cabecalho: 'Situação', render: (l) => situacao(l.meta) },
  ];
  return (
    <section aria-label={titulo} className="flex flex-col gap-3">
      <h2 className="font-display text-2xl font-extrabold text-fg-token">{titulo}</h2>
      <Tabela<LinhaDeMeta>
        itens={linhas}
        colunas={colunas}
        chave={(l) => l.id}
        rotuloDaLinha={(l) => l.nome}
        classeDaLinha={(l) => (l.total ? 'font-bold [&>td]:border-t [&>td]:border-border-strong-token' : '')}
      />
    </section>
  );
};

// ── Página ──────────────────────────────────────────────────────────────────

export const MetasPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const pedido = params.get('mes') || '';
  const mes = /^\d{4}-\d{2}$/.test(pedido) ? pedido : mesDe(new Date());
  const consulta = useMetas(mes);
  const salvar = useSalvarMeta();
  const pendentes = useMutationState({
    filters: { mutationKey: CHAVE_DE_SALVAR_META, status: 'pending' },
    select: (m) => m.state.variables as SalvarMetaInput,
  });

  const irPara = (novo: string) => {
    const proximos = new URLSearchParams(params);
    proximos.set('mes', novo);
    setParams(proximos);
  };
  const hrefDoEscopo = (chave: string) => `?mes=${mes}&escopo=${encodeURIComponent(chave)}`;

  const seletorDeMes = (
    <div className="flex items-center gap-1">
      <button type="button" aria-label="Mês anterior" onClick={() => irPara(somarMes(mes, -1))}
        className="flex h-10 w-10 items-center justify-center rounded-lg text-fg-token hover:bg-surface-2">
        <ChevronLeftIcon aria-hidden="true" className="h-5 w-5" />
      </button>
      <h2 className="min-w-[10rem] text-center font-display text-2xl font-extrabold text-fg-token">{nomeCompletoDoMes(mes)}</h2>
      <button type="button" aria-label="Próximo mês" onClick={() => irPara(somarMes(mes, 1))}
        className="flex h-10 w-10 items-center justify-center rounded-lg text-fg-token hover:bg-surface-2">
        <ChevronRightIcon aria-hidden="true" className="h-5 w-5" />
      </button>
    </div>
  );

  const metas = consulta.data;
  if (!metas) {
    return (
      <PageShell titulo="Metas" filtros={seletorDeMes}>
        {consulta.isError
          ? <FalhaAoCarregar titulo="Não consegui abrir as metas" onTentarDeNovo={() => void consulta.refetch()} />
          : <EsqueletoDe molde="mestre-detalhe" />}
      </PageShell>
    );
  }

  const lojas: LojaDoGrupo[] = metas.lojas_disponiveis ?? [];
  const escopos = escoposDe(metas);
  const aberto = escopos.find((e) => e.chave === params.get('escopo')) ?? escopos[0];
  const fracao = fracaoDoMes(metas.mes);
  const lojaAberta = aberto?.loja ?? null;

  const gravar = (alvo: { loja: string | null; marca: string | null }, campo: CampoDaMeta, valor: number | string | null) => {
    salvar.mutate({ mes, loja: alvo.loja, marca: alvo.marca, campo, valor });
  };
  const salvandoEm = (alvo: { loja: string | null; marca: string | null }, campo: CampoDaMeta) =>
    pendentes.some((v) => v && v.mes === mes && v.loja === alvo.loja && v.marca === alvo.marca && v.campo === campo);

  const linhasDasLojas: LinhaDeMeta[] = lojas
    .filter((l) => metas.lojas[l.slug])
    .map((l) => ({
      id: l.slug, nome: l.nome, meta: metas.lojas[l.slug], loja: l.slug, marca: null,
      logo: <LogoRedondo nome={l.nome} logo={l.logo_url} cor={l.cor} tamanho={26} />,
    }));
  if (lojas.length > 1) {
    linhasDasLojas.push({ id: 'grupo', nome: 'Grupo', meta: metas.grupo, loja: null, marca: null, total: true });
  }

  const lojaComMarcas = lojas.find((l) => l.slug === lojaAberta && l.marcas.some((m) => !m.principal));
  const linhasDasMarcas: LinhaDeMeta[] = lojaComMarcas
    ? [
        ...lojaComMarcas.marcas
          .filter((m) => !m.principal && metas.marcas[m.chave])
          .map((m) => ({
            id: m.chave, nome: m.nome, meta: metas.marcas[m.chave], loja: lojaComMarcas.slug, marca: m.chave,
            logo: <LogoRedondo nome={m.nome} logo={m.logo_url} cor={m.cor} tamanho={26} />,
          })),
        ...(metas.lojas[lojaComMarcas.slug]
          ? [{ id: `loja:${lojaComMarcas.slug}`, nome: `${lojaComMarcas.nome} inteira`, meta: metas.lojas[lojaComMarcas.slug], loja: lojaComMarcas.slug, marca: null, total: true }]
          : []),
      ]
    : [];

  return (
    <PageShell titulo="Metas" filtros={seletorDeMes}>
      <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <nav aria-label="Escopos" className="lg:sticky lg:top-4 lg:self-start">
          <ul className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
            {escopos
              .filter((e) => !e.marca || e.loja === lojaAberta)
              .map((e) => {
                const p = pctDe(e.meta.feito_faturamento, e.meta.faturamento);
                const cor = e.meta.faturamento
                  ? corDaSituacao(e.meta.ritmo_faturamento ?? e.meta.feito_faturamento, e.meta.faturamento)
                  : 'var(--fg-muted)';
                const ativo = e.chave === aberto?.chave;
                return (
                  <li key={e.chave} className={`shrink-0 ${e.marca ? 'lg:ml-6' : ''}`}>
                    <Link
                      to={hrefDoEscopo(e.chave)}
                      aria-current={ativo ? 'page' : undefined}
                      className={`flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
                        ativo ? 'bg-surface font-semibold text-fg-token shadow-sm ring-1 ring-[var(--border)]' : 'text-fg-token hover:bg-surface-2'
                      }`}
                    >
                      {e.logo}
                      <span className="min-w-0 flex-1 truncate">{e.nome}</span>
                      <span className="font-display text-base font-bold tabular-nums" style={{ color: cor }}>
                        {p === null ? '—' : `${p}%`}
                      </span>
                    </Link>
                  </li>
                );
              })}
          </ul>
        </nav>

        {aberto && (
          <div className="flex min-w-0 flex-col gap-6">
            <section aria-label="Objetivo" className="flex flex-col gap-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-fg-muted-token">
                Objetivo de {nomeDoMes(metas.mes)} · {aberto.nome}
              </p>
              <ObjetivoEditavel
                key={aberto.chave}
                valor={aberto.meta.objetivo}
                onSalvar={(t) => gravar(aberto, 'objetivo', t)}
                className="font-display text-2xl font-extrabold"
              />
            </section>

            <div className="grid gap-4 md:grid-cols-3">
              {cartoesDe(aberto.meta).map((c) => (
                <CartaoDeMeta
                  key={`${aberto.chave}-${c.campo}`}
                  cartao={c}
                  nome={aberto.nome}
                  fracao={fracao}
                  salvando={salvandoEm(aberto, c.campo)}
                  onSalvar={(v) => gravar(aberto, c.campo, v)}
                />
              ))}
            </div>

            <TabelaDeMetas titulo="Meta por loja" linhas={linhasDasLojas} onSalvar={(l, v) => gravar(l, 'faturamento', v)} />
            {lojaComMarcas && linhasDasMarcas.length > 0 && (
              <TabelaDeMetas
                titulo={`Meta por marca · ${lojaComMarcas.nome}`}
                linhas={linhasDasMarcas}
                onSalvar={(l, v) => gravar(l, 'faturamento', v)}
              />
            )}
          </div>
        )}
      </div>
    </PageShell>
  );
};

export default MetasPage;
