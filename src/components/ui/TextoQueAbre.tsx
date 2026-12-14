/**
 * TextoQueAbre — texto longo cortado em poucas linhas, inteiro com um toque.
 *
 * 14/12: em "O que a loja sabe" cada fato é um parágrafo inteiro de instrução
 * para a IA, e a lista virava uma parede de texto: para achar o fato do
 * feriado você lia todos. Cortado em duas linhas, a lista volta a ser lista;
 * quem quer o texto inteiro abre ali mesmo, sem modal.
 *
 * O "Mostrar tudo" só aparece quando o texto foi cortado de verdade (mede
 * `scrollHeight` contra `clientHeight`, e de novo quando a largura muda).
 * Sem layout para medir (elemento fora da tela, ambiente de teste), decide
 * pelo tamanho do texto — melhor oferecer abrir à toa do que esconder o fim.
 *
 * O corte é só visual (`line-clamp`): o leitor de tela lê o texto inteiro.
 */
import React, { useId, useLayoutEffect, useRef, useState } from 'react';

import { cn } from '../../utils/cn';

export interface TextoQueAbreProps {
  /** O texto. Quebras de linha são respeitadas quando aberto. */
  texto: string;
  /** Quantas linhas mostrar fechado. */
  linhas?: 1 | 2 | 3;
  /** Conteúdo em linha ANTES do texto, cortado junto (ex.: o selo do tema). */
  antes?: React.ReactNode;
  /** Classes do parágrafo: cor, tamanho, riscado. */
  className?: string;
}

const CORTE: Record<NonNullable<TextoQueAbreProps['linhas']>, string> = {
  1: 'line-clamp-1',
  2: 'line-clamp-2',
  3: 'line-clamp-3',
};

/** Sem layout para medir: caracteres que cabem por linha numa coluna estreita. */
const POR_LINHA_SEM_LAYOUT = 60;

function textoPassaDe(texto: string, linhas: number): boolean {
  return texto.split('\n').length > linhas || texto.length > POR_LINHA_SEM_LAYOUT * linhas;
}

export const TextoQueAbre: React.FC<TextoQueAbreProps> = ({ texto, linhas = 2, antes, className }) => {
  const [aberto, setAberto] = useState(false);
  const [cortado, setCortado] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);
  const id = useId();

  useLayoutEffect(() => {
    const el = ref.current;
    // Aberto não tem o que medir: o botão fica para poder fechar.
    if (!el || aberto) return undefined;
    const medir = () => {
      setCortado(el.clientHeight === 0 ? textoPassaDe(texto, linhas) : el.scrollHeight - el.clientHeight > 1);
    };
    medir();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, [texto, linhas, aberto]);

  return (
    <div className="min-w-0">
      <p
        ref={ref}
        id={id}
        className={cn('whitespace-pre-line break-words text-sm text-fg-token', !aberto && CORTE[linhas], className)}
      >
        {antes}
        {texto}
      </p>
      {(aberto || cortado) && (
        <button
          type="button"
          aria-expanded={aberto}
          aria-controls={id}
          onClick={(e) => {
            // Mora dentro de linhas clicáveis: abrir o texto não é abrir o item.
            e.stopPropagation();
            setAberto((v) => !v);
          }}
          className="mt-0.5 rounded text-caption font-medium text-brand-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {aberto ? 'Mostrar menos' : 'Mostrar tudo'}
        </button>
      )}
    </div>
  );
};

TextoQueAbre.displayName = 'TextoQueAbre';

export default TextoQueAbre;
