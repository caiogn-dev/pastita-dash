/**
 * O objetivo do mês em uma frase (17/12), editado no próprio lugar — mesmo
 * jeito da meta: toque no texto, escreva, Enter ou sair do campo salva, Esc
 * desfaz. Sem texto, o lugar diz "Escrever objetivo".
 */
import React, { useLayoutEffect, useRef, useState } from 'react';

interface Props {
  valor: string;
  onSalvar: (texto: string) => void;
  className?: string;
}

export const ObjetivoEditavel: React.FC<Props> = ({ valor, onSalvar, className = '' }) => {
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState('');
  const campo = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    if (aberto) campo.current?.select();
  }, [aberto]);

  const salvar = () => {
    setAberto(false);
    const novo = texto.trim();
    if (novo !== valor.trim()) onSalvar(novo);
  };

  if (aberto) {
    return (
      <input
        ref={campo}
        aria-label="Objetivo"
        value={texto}
        maxLength={140}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={salvar}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); salvar(); }
          if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setAberto(false); }
        }}
        className={`w-full border-0 border-b-2 border-fg-token bg-transparent p-0 text-inherit outline-none [font:inherit] ${className}`}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => { setTexto(valor); setAberto(true); }}
      className={`block w-full text-left underline decoration-dotted decoration-transparent underline-offset-4 transition-colors hover:decoration-current focus-visible:decoration-current focus-visible:outline-none ${
        valor ? 'text-fg-token' : 'text-fg-muted-token hover:text-fg-token'
      } ${className}`}
    >
      {valor || 'Escrever objetivo'}
    </button>
  );
};
