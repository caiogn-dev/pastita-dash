/**
 * A meta é o próprio número (17/12) — sem formulário, sem botão Salvar.
 *
 * Mostra "25.000" como texto clicável, na fonte do número ao lado. Um toque
 * troca o texto por um campo no mesmo lugar e tamanho, já selecionado, com
 * até duas sugestões logo abaixo. Enter ou sair do campo salva; Esc desfaz;
 * o que não for número faz o campo tremer e ele continua aberto.
 */
import React, { useLayoutEffect, useRef, useState } from 'react';
import { textoDaMeta } from './formato';
import { lerNumeroBr } from './numeroBr';
import { CampoNoLugar } from '../ui';

export interface SugestaoDeMeta {
  rotulo: string;
  valor: number;
}

interface Props {
  valor: number | null;
  formato: 'dinheiro' | 'inteiro';
  rotulo: string;
  onSalvar: (valor: number | null) => void;
  sugestoes?: SugestaoDeMeta[];
  editavel?: boolean;
  className?: string;
}

export const MetaEditavel: React.FC<Props> = ({
  valor, formato, rotulo, onSalvar, sugestoes = [], editavel = true, className = '',
}) => {
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState('');
  const [tremendo, setTremendo] = useState(false);
  const [largura, setLargura] = useState(0);
  const botao = useRef<HTMLButtonElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  // O Chrome dispara blur no campo que some: depois do Esc ou do Enter esse
  // blur não pode salvar de novo (nem salvar o que o Esc desfez).
  const fechou = useRef(false);
  const exibido = valor === null ? null : textoDaMeta(valor, formato);

  useLayoutEffect(() => {
    if (!aberto) return;
    campo.current?.focus();
    campo.current?.select();
  }, [aberto]);

  if (!editavel) {
    return <span className={className}>{exibido ?? '—'}</span>;
  }

  const abrir = () => {
    setLargura(botao.current?.offsetWidth ?? 0);
    setTexto(exibido ?? '');
    fechou.current = false;
    setAberto(true);
  };

  const fechar = () => {
    fechou.current = true;
    setAberto(false);
  };

  const salvar = (novo: number | null) => {
    fechar();
    if (novo !== valor) onSalvar(novo);
  };

  const confirmar = (aoSair = false) => {
    const lido = lerNumeroBr(texto);
    if (lido !== null && !(lido > 0)) {
      // Saindo do campo com lixo, desfaz calado; no Enter, treme e espera.
      if (aoSair) fechar();
      else setTremendo(true);
      return;
    }
    salvar(lido);
  };

  if (!aberto) {
    return (
      <button
        ref={botao}
        type="button"
        onClick={abrir}
        aria-label={`${rotulo}: ${exibido ?? 'Definir meta'}`}
        className={`inline rounded-sm underline decoration-dotted decoration-transparent underline-offset-4 transition-colors hover:decoration-current focus-visible:decoration-current focus-visible:outline-none ${
          exibido === null ? 'font-semibold text-fg-muted-token hover:text-fg-token' : ''
        } ${className}`}
      >
        {exibido ?? 'Definir meta'}
      </button>
    );
  }

  return (
    <span className="relative inline-block align-baseline">
      <CampoNoLugar
        ref={campo}
        inputMode="decimal"
        aria-label={rotulo}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); confirmar(); }
          if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); }
        }}
        onBlur={() => { if (!fechou.current) confirmar(true); }}
        onAnimationEnd={() => setTremendo(false)}
        style={{ width: Math.max(largura + 12, 72) }}
        className={`${tremendo ? 'animate-tremer' : ''} ${className}`}
      />
      {sugestoes.length > 0 && (
        <span className="absolute left-0 top-full z-20 mt-1.5 flex gap-1.5 whitespace-nowrap">
          {sugestoes.slice(0, 2).map((s) => (
            <button
              key={s.rotulo}
              type="button"
              // mouseDown: salva antes do blur do campo, que fecharia a sugestão
              onMouseDown={(e) => { e.preventDefault(); salvar(s.valor); }}
              className="rounded-md border border-border-strong-token bg-surface px-2 py-1 font-sans text-xs font-semibold text-fg-token shadow-sm hover:border-fg-token"
            >
              {s.rotulo} · {textoDaMeta(s.valor, formato)}
            </button>
          ))}
        </span>
      )}
    </span>
  );
};
