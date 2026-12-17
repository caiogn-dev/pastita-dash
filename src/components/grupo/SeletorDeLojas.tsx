/**
 * Quais lojas do dono entram nos números (17/12).
 *
 * Os chips marcam e desmarcam na hora; "Trocar" abre a lista com as marcas
 * de cada loja (popover no computador, gaveta de baixo no celular). Não há
 * botão Aplicar: cada toque já vale. A última loja não sai — relatório de
 * nenhuma loja é tela vazia.
 */
import React, { useEffect, useRef, useState } from 'react';
import { CheckIcon, ChevronDownIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { selecaoValida, useRootStore } from '../../stores/rootStore';
import { useStore } from '../../hooks/useStore';
import type { LojaDoGrupo, NumerosDoGrupo } from '../../services/grupo';
import { pedidosTexto, reais } from './formato';
import { LogoRedondo } from './LogoRedondo';

interface Props {
  disponiveis: LojaDoGrupo[];
  numeros?: NumerosDoGrupo;
  /** Slug da loja aberta no painel (padrão: a do seletor do topo). */
  lojaAberta?: string | null;
}

export const SeletorDeLojas: React.FC<Props> = ({ disponiveis, numeros, lojaAberta }) => {
  const lojasDoGrupo = useRootStore((s) => s.lojasDoGrupo);
  const marcasFora = useRootStore((s) => s.marcasFora);
  const setLojasDoGrupo = useRootStore((s) => s.setLojasDoGrupo);
  const alternarMarca = useRootStore((s) => s.alternarMarca);
  const { storeSlug } = useStore();
  const aberta = lojaAberta ?? storeSlug;
  const [aberto, setAberto] = useState(false);
  const painel = useRef<HTMLDivElement>(null);

  const escolhidas = selecaoValida(disponiveis, lojasDoGrupo);
  const todas = disponiveis.map((l) => l.slug);

  // Loja que o dono não tem mais (ou nunca teve neste aparelho) sai da seleção.
  useEffect(() => {
    if (!disponiveis.length) return;
    const limpa = lojasDoGrupo.filter((slug) => todas.includes(slug));
    if (limpa.length !== lojasDoGrupo.length) setLojasDoGrupo(limpa);
  }, [disponiveis, lojasDoGrupo]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (aberto) painel.current?.focus();
  }, [aberto]);

  const gravar = (slugs: string[]) => setLojasDoGrupo(slugs.length === todas.length ? [] : slugs);

  const alternarLoja = (slug: string) => {
    if (escolhidas.includes(slug)) {
      if (escolhidas.length === 1) return;
      gravar(escolhidas.filter((s) => s !== slug));
    } else {
      gravar(todas.filter((s) => s === slug || escolhidas.includes(s)));
    }
  };

  const dados = numeros && numeros.grupo === true ? numeros : null;
  const daLoja = (slug: string) => dados?.por_loja.find((l) => l.slug === slug);
  const daMarca = (chave: string) => dados?.por_marca.find((m) => m.chave === chave);

  return (
    <section
      aria-label="Lojas selecionadas"
      className="relative flex flex-wrap items-center gap-2 rounded-xl border border-border-token bg-surface p-2.5"
    >
      {disponiveis.map((loja) => {
        const marcada = escolhidas.includes(loja.slug);
        return (
          <button
            key={loja.slug}
            type="button"
            aria-pressed={marcada}
            onClick={() => alternarLoja(loja.slug)}
            className={`flex min-h-[46px] items-center gap-2.5 rounded-lg py-1.5 pl-1.5 pr-3.5 text-sm font-semibold transition-colors ${
              marcada
                ? 'border-[1.5px] border-fg-token text-fg-token'
                : 'border-[1.5px] border-dashed border-border-strong-token text-fg-muted-token hover:text-fg-token'
            }`}
          >
            <LogoRedondo nome={loja.nome} logo={loja.logo_url} cor={loja.cor} apagado={!marcada} />
            <span className="flex flex-col items-start leading-tight">
              <span>{loja.nome}</span>
              {loja.marcas.length > 1 && (
                <span className="text-xs font-normal text-fg-muted-token">{loja.marcas.length} marcas</span>
              )}
            </span>
            {marcada && <CheckIcon aria-hidden="true" className="h-4 w-4 text-success-token" strokeWidth={3} />}
          </button>
        );
      })}

      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
        className="ml-auto flex min-h-[46px] items-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold text-fg-token hover:bg-surface-2"
      >
        Trocar
        <ChevronDownIcon aria-hidden="true" className={`h-4 w-4 transition-transform ${aberto ? 'rotate-180' : ''}`} />
      </button>

      {aberto && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-40 bg-black/30 sm:bg-transparent" onClick={() => setAberto(false)} />
          <div
            ref={painel}
            role="dialog"
            aria-label="Lojas no relatório"
            tabIndex={-1}
            onKeyDown={(e) => { if (e.key === 'Escape') setAberto(false); }}
            className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85vh] flex-col rounded-t-2xl border border-border-token bg-surface shadow-xl outline-none sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-full sm:mt-2 sm:max-h-[70vh] sm:w-[26rem] sm:rounded-xl"
          >
            <header className="flex flex-col gap-3 border-b border-border-token p-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-extrabold text-fg-token">Lojas no relatório</h2>
                <button
                  type="button"
                  aria-label="Fechar"
                  onClick={() => setAberto(false)}
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-fg-token hover:bg-surface-2"
                >
                  <XMarkIcon aria-hidden="true" className="h-5 w-5" />
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setLojasDoGrupo([])}
                  className={`min-h-10 rounded-lg bg-surface px-3.5 text-sm font-semibold ${
                    escolhidas.length === todas.length ? 'border-[1.5px] border-fg-token text-fg-token' : 'border border-border-strong-token text-fg-muted-token'
                  }`}
                >
                  Todas
                </button>
                {aberta && todas.includes(aberta) && (
                  <button
                    type="button"
                    onClick={() => setLojasDoGrupo([aberta])}
                    className={`min-h-10 rounded-lg bg-surface px-3.5 text-sm font-semibold ${
                      escolhidas.length === 1 && escolhidas[0] === aberta
                        ? 'border-[1.5px] border-fg-token text-fg-token'
                        : 'border border-border-strong-token text-fg-muted-token'
                    }`}
                  >
                    Só a loja aberta
                  </button>
                )}
              </div>
            </header>

            <ul className="flex-1 overflow-y-auto p-2">
              {disponiveis.map((loja) => {
                const marcada = escolhidas.includes(loja.slug);
                const linha = daLoja(loja.slug);
                return (
                  <li key={loja.slug}>
                    <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-surface-2">
                      <input
                        type="checkbox"
                        checked={marcada}
                        disabled={marcada && escolhidas.length === 1}
                        onChange={() => alternarLoja(loja.slug)}
                        className="h-5 w-5 shrink-0 accent-[var(--fg)]"
                      />
                      <LogoRedondo nome={loja.nome} logo={loja.logo_url} cor={loja.cor} tamanho={36} />
                      <span className="flex-1 text-[15px] font-bold text-fg-token">{loja.nome}</span>
                      {linha && (
                        <span className="text-right text-xs text-fg-muted-token">
                          <span className="block font-display text-base font-bold tabular-nums text-fg-token">{reais(linha.faturamento)}</span>
                          {pedidosTexto(linha.pedidos)}
                        </span>
                      )}
                    </label>
                    {loja.marcas.length > 1 && (
                      <ul className="mb-1 ml-8 border-l border-border-token pl-3">
                        {loja.marcas.map((marca) => {
                          const valor = daMarca(marca.chave);
                          return (
                            <li key={marca.chave}>
                              <label className={`flex min-h-11 items-center gap-2.5 rounded-lg px-2 ${marcada ? 'cursor-pointer hover:bg-surface-2' : 'opacity-50'}`}>
                                <input
                                  type="checkbox"
                                  checked={!marcasFora.includes(marca.chave)}
                                  disabled={!marcada}
                                  onChange={() => alternarMarca(marca.chave)}
                                  className="h-[18px] w-[18px] shrink-0 accent-[var(--fg)]"
                                />
                                <LogoRedondo nome={marca.nome} logo={marca.logo_url} cor={marca.cor} tamanho={24} />
                                <span className="flex-1 text-sm text-fg-token">{marca.nome}</span>
                                {valor && (
                                  <span className={`text-sm tabular-nums ${valor.faturamento > 0 ? 'font-display font-bold text-fg-token' : 'text-fg-muted-token'}`}>
                                    {valor.faturamento > 0 ? reais(valor.faturamento) : 'sem venda'}
                                  </span>
                                )}
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}
    </section>
  );
};
