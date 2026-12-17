/**
 * Metas de faturamento do mês, uma linha por escopo (17/12).
 *
 * "R$ 14.852 de 25.000": o 25.000 é a própria meta, clicável (MetaEditavel).
 * Ao confirmar, a barra anda na hora — rascunho local + cache otimista do
 * useSalvarMeta — e um pontinho discreto fica na linha até o servidor
 * responder. Se recusar, a barra volta deslizando e o toast diz por quê.
 */
import React, { useState } from 'react';
import { useSalvarMeta } from '../../hooks/queries/useGrupo';
import type { LojaDoGrupo, MetaDoEscopo, MetasDoMes } from '../../services/grupo';
import { corDaSituacao, fracaoDoMes, nomeDoMes, reais, reaisCurto } from './formato';
import { LogoRedondo } from './LogoRedondo';
import { MetaEditavel, type SugestaoDeMeta } from './MetaEditavel';

interface Props {
  metas: MetasDoMes;
  /** Lojas selecionadas, na ordem da tela. */
  lojas: LojaDoGrupo[];
  /** O grupo só tem meta própria quando todas as lojas estão na conta. */
  selecaoCompleta: boolean;
}

interface Linha {
  chave: string;
  loja: string | null;
  nome: string;
  meta: MetaDoEscopo;
  editavel: boolean;
  avatar: React.ReactNode;
}

const sugestoesPara = (meta: MetaDoEscopo, atual: number | null): SugestaoDeMeta[] => {
  const lista: SugestaoDeMeta[] = [];
  if (meta.ritmo_faturamento && meta.ritmo_faturamento > 0) {
    lista.push({ rotulo: 'No ritmo', valor: Math.round(meta.ritmo_faturamento) });
  }
  if (atual && atual > 0) lista.push({ rotulo: '+10%', valor: Math.round(atual * 1.1) });
  return lista;
};

const PilhaDeLogos: React.FC<{ lojas: LojaDoGrupo[] }> = ({ lojas }) => (
  <span aria-hidden="true" className="flex w-10 shrink-0 -space-x-3">
    {lojas.slice(0, 3).map((l) => (
      <span key={l.slug} className="rounded-full ring-2 ring-[var(--surface)]">
        <LogoRedondo nome={l.nome} logo={l.logo_url} cor={l.cor} tamanho={22} />
      </span>
    ))}
  </span>
);

const LinhaDeMeta: React.FC<{
  linha: Linha;
  valorMeta: number | null;
  salvando: boolean;
  fracao: number | null;
  onSalvar: (v: number | null) => void;
}> = ({ linha, valorMeta, salvando, fracao, onSalvar }) => {
  const { meta, nome } = linha;
  const feito = meta.feito_faturamento;
  const temMeta = valorMeta !== null && valorMeta > 0;
  const pct = temMeta ? Math.round((feito / valorMeta) * 100) : 0;
  const base = meta.ritmo_faturamento ?? feito;
  const cor = temMeta ? corDaSituacao(base, valorMeta) : 'var(--fg-muted)';
  const bateu = temMeta && feito >= valorMeta;
  const rotulo = `Meta de faturamento – ${nome}`;

  return (
    <li className="grid grid-cols-1 gap-x-6 gap-y-2 px-5 py-4 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] sm:items-center">
      <div className="flex min-w-0 items-center gap-3">
        {linha.avatar}
        <span className="truncate text-[15px] font-semibold text-fg-token">{nome}</span>
        {salvando && (
          <span role="status" aria-label="salvando" className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-fg-muted-token" />
        )}
      </div>

      <div className="min-w-0">
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 font-display text-xl font-bold tabular-nums text-fg-token">
            {reais(feito)}
            <span className="mx-1.5 font-sans text-sm font-normal text-fg-muted-token">de</span>
            <span className={temMeta ? '' : 'font-sans text-sm'}>
              {temMeta && 'R$ '}
              <MetaEditavel
                valor={valorMeta}
                formato="dinheiro"
                rotulo={rotulo}
                editavel={linha.editavel}
                sugestoes={sugestoesPara(meta, valorMeta)}
                onSalvar={onSalvar}
              />
            </span>
          </p>
          {temMeta && (
            <span className="font-display text-lg font-bold tabular-nums transition-colors duration-500" style={{ color: cor }}>
              {pct}%
            </span>
          )}
        </div>

        <div className="relative mt-2 h-2.5">
          {temMeta ? (
            <div
              role="progressbar"
              aria-label={`Faturamento – ${nome}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.min(pct, 100)}
              className="h-full overflow-hidden rounded-full bg-surface-2"
            >
              <div
                className="h-full rounded-full transition-[width,background-color] duration-500 ease-out"
                style={{ width: `${Math.min(pct, 100)}%`, backgroundColor: cor }}
              />
            </div>
          ) : (
            <div className="h-full rounded-full border border-dashed border-border-strong-token" />
          )}
          {fracao !== null && (
            <span
              aria-hidden="true"
              className="absolute -top-1 h-[18px] w-0.5 -translate-x-1/2 rounded-full bg-fg-token opacity-60"
              style={{ left: `${fracao * 100}%` }}
            />
          )}
        </div>

        {temMeta && (
          <p className="mt-1.5 text-xs text-fg-muted-token">
            {bateu ? (
              <span className="font-semibold" style={{ color: 'var(--success)' }}>bateu a meta</span>
            ) : (
              <>
                faltam <span className="font-semibold text-fg-token">{reais(valorMeta - feito)}</span>
                {meta.ritmo_faturamento !== null && (
                  <>
                    {' · '}no ritmo: <span className="font-semibold" style={{ color: cor }}>{reaisCurto(meta.ritmo_faturamento)}</span>
                  </>
                )}
              </>
            )}
          </p>
        )}
      </div>
    </li>
  );
};

export const BlocoDeMetas: React.FC<Props> = ({ metas, lojas, selecaoCompleta }) => {
  const mutacao = useSalvarMeta();
  const [rascunho, setRascunho] = useState<Record<string, number | null>>({});
  const mes = metas.mes.slice(0, 7);
  const fracao = fracaoDoMes(metas.mes);

  const linhas: Linha[] = [];
  if (lojas.length > 1) {
    linhas.push({
      chave: 'grupo', loja: null, nome: 'Grupo', meta: metas.grupo, editavel: selecaoCompleta,
      avatar: <PilhaDeLogos lojas={lojas} />,
    });
  }
  for (const loja of lojas) {
    const meta = metas.lojas[loja.slug];
    if (!meta) continue;
    linhas.push({
      chave: `loja:${loja.slug}`, loja: loja.slug, nome: loja.nome, meta, editavel: true,
      avatar: <LogoRedondo nome={loja.nome} logo={loja.logo_url} cor={loja.cor} tamanho={32} />,
    });
  }

  const salvar = (linha: Linha, valor: number | null) => {
    setRascunho((r) => ({ ...r, [linha.chave]: valor }));
    const limpar = () => setRascunho(({ [linha.chave]: _feito, ...resto }) => resto);
    mutacao
      .mutateAsync({ mes, loja: linha.loja, marca: null, campo: 'faturamento', valor })
      .catch(() => undefined) // o hook já desfez o cache e avisou
      .finally(limpar);
  };

  return (
    <section aria-label="Metas do mês" className="rounded-xl border border-border-token bg-surface">
      <header className="flex items-baseline justify-between gap-3 px-5 pb-1 pt-4">
        <h2 className="font-display text-2xl font-extrabold text-fg-token">Metas de {nomeDoMes(metas.mes)}</h2>
      </header>
      <ul className="divide-y divide-border-token">
        {linhas.map((linha) => (
          <LinhaDeMeta
            key={linha.chave}
            linha={linha}
            valorMeta={linha.chave in rascunho ? rascunho[linha.chave] : linha.meta.faturamento}
            salvando={linha.chave in rascunho}
            fracao={fracao}
            onSalvar={(v) => salvar(linha, v)}
          />
        ))}
      </ul>
    </section>
  );
};
