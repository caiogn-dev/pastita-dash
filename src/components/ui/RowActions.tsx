/**
 * RowActions — as ações de um registro atrás de um kebab, com rótulo em texto.
 *
 * Hoje cada tabela inventa a sua. Em Cupons são três ícones nus na última
 * coluna; em Clientes não há ação alguma e você precisa abrir o detalhe para
 * fazer qualquer coisa. Três problemas:
 *
 *   - Ícone sem rótulo é adivinhação. Lápis todo mundo lê; "duplicar" não.
 *   - Cada ação come largura da tabela — e é a tabela que carrega o dado.
 *   - O destrutivo fica a um clique dos inofensivos, colado neles, bem onde o
 *     dedo cai ao rolar a lista no celular.
 *
 * O kebab resolve os três de uma vez: rótulo em texto, largura de uma coluna
 * fixa, e o destrutivo isolado por uma divisória no fim do menu.
 *
 * `stopPropagation` no gatilho é obrigatório: as linhas são clicáveis, e sem
 * ele abrir o menu navegaria para o detalhe, levando o menu junto.
 */
import React, { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EllipsisVerticalIcon } from '@heroicons/react/24/outline';

import { cn } from '../../utils/cn';

export interface RowAction {
  rotulo: string;
  onClick: () => void;
  /** Ação irreversível: pintada de vermelho e separada por divisória. */
  destrutiva?: boolean;
  desabilitada?: boolean;
  icone?: React.ReactNode;
}

export interface RowActionsProps {
  /** Nome acessível do gatilho. Inclua o registro: "Ações do cupom BEMVINDO". */
  rotulo: string;
  acoes: RowAction[];
  className?: string;
}

export interface PosicaoDoMenu {
  top: number;
  left: number;
  /** Só quando não cabe inteiro em nenhum dos lados: o menu rola por dentro. */
  maxHeight?: number;
}

const FOLGA = 4;

/**
 * Onde o menu aparece, em coordenadas da janela (position: fixed).
 *
 * Embaixo e alinhado pela direita do gatilho, como sempre foi nas tabelas.
 * Sem espaço embaixo, abre em cima; alinhado pela direita sairia da tela pela
 * esquerda (kebab na borda esquerda, caso da fila de Entregas), abre para a
 * direita. Nunca sai da janela.
 */
export function posicaoDoMenu(
  gatilho: { top: number; bottom: number; left: number; right: number },
  menu: { largura: number; altura: number },
  janela: { largura: number; altura: number },
  margem = 8,
): PosicaoDoMenu {
  let left = gatilho.right - menu.largura;
  if (left < margem) left = gatilho.left;
  left = Math.max(margem, Math.min(left, janela.largura - margem - menu.largura));

  const abaixo = janela.altura - margem - (gatilho.bottom + FOLGA);
  const acima = gatilho.top - FOLGA - margem;
  if (menu.altura <= abaixo) return { top: gatilho.bottom + FOLGA, left };
  if (menu.altura <= acima) return { top: gatilho.top - FOLGA - menu.altura, left };
  if (abaixo >= acima) return { top: gatilho.bottom + FOLGA, left, maxHeight: abaixo };
  return { top: margem, left, maxHeight: acima };
}

export const RowActions: React.FC<RowActionsProps> = ({ rotulo, acoes, className }) => {
  const [aberto, setAberto] = useState(false);
  const [foco, setFoco] = useState(-1);
  const [posicao, setPosicao] = useState<PosicaoDoMenu | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const gatilho = useRef<HTMLButtonElement>(null);
  const itens = useRef<(HTMLButtonElement | null)[]>([]);
  // Quando o menu abre por ArrowUp no gatilho, o foco deve cair no ÚLTIMO item
  // (não no primeiro), como manda o padrão de menu button. Este ref carrega essa
  // intenção do handler do gatilho até o efeito de abertura.
  const abrirNoUltimo = useRef(false);

  // Normais primeiro, destrutivas depois — a MESMA ordem visual do menu, para
  // que a navegação por seta e por índice case com o que se lê na tela.
  const normais = acoes.filter((a) => !a.destrutiva);
  const destrutivas = acoes.filter((a) => a.destrutiva);
  const ordenadas = [...normais, ...destrutivas];

  const primeiroAtivo = () => ordenadas.findIndex((a) => !a.desabilitada);
  const ultimoAtivo = () => {
    for (let i = ordenadas.length - 1; i >= 0; i--) {
      if (!ordenadas[i].desabilitada) return i;
    }
    return -1;
  };
  // Próximo índice ativo a partir de `de`, andando em `passo` (+1/-1) com volta
  // ao começo/fim. Pula itens desabilitados (que sequer recebem foco).
  const proximoAtivo = (de: number, passo: 1 | -1) => {
    const n = ordenadas.length;
    if (n === 0) return -1;
    for (let i = 1; i <= n; i++) {
      const idx = (de + passo * i + n * i) % n;
      if (!ordenadas[idx].desabilitada) return idx;
    }
    return de;
  };

  const focarItem = (idx: number) => {
    if (idx < 0) return;
    setFoco(idx);
    itens.current[idx]?.focus();
  };

  const fechar = (devolverFoco: boolean) => {
    setAberto(false);
    setFoco(-1);
    if (devolverFoco) gatilho.current?.focus();
  };

  // Ao abrir, leva o foco para o primeiro item ativo — é o que o padrão ARIA de
  // menu button promete a quem navega por teclado. Sem isso o foco ficava preso
  // no gatilho e as setas não faziam nada, apesar do role="menu".
  useEffect(() => {
    if (!aberto) return;
    const idx = abrirNoUltimo.current ? ultimoAtivo() : primeiroAtivo();
    abrirNoUltimo.current = false;
    if (idx >= 0) {
      setFoco(idx);
      itens.current[idx]?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  // O menu mora no <body> (fora de qualquer overflow que o cortaria) e segue o
  // gatilho quando a lista rola ou a janela muda de tamanho.
  useLayoutEffect(() => {
    if (!aberto) return undefined;
    const posicionar = () => {
      const g = gatilho.current;
      const m = menu.current;
      if (!g || !m) return;
      setPosicao(posicaoDoMenu(
        g.getBoundingClientRect(),
        { largura: m.offsetWidth, altura: m.scrollHeight },
        { largura: window.innerWidth, altura: window.innerHeight },
      ));
    };
    posicionar();
    window.addEventListener('resize', posicionar);
    window.addEventListener('scroll', posicionar, true);
    return () => {
      window.removeEventListener('resize', posicionar);
      window.removeEventListener('scroll', posicionar, true);
      setPosicao(null);
    };
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fechar(true);
    };
    const aoClicarFora = (e: MouseEvent) => {
      // Clique fora fecha, mas NÃO rouba o foco de volta ao gatilho: o foco
      // deve seguir para onde o usuário clicou.
      const alvo = e.target as Node;
      if (raiz.current?.contains(alvo) || menu.current?.contains(alvo)) return;
      fechar(false);
    };
    document.addEventListener('keydown', aoTeclar);
    document.addEventListener('mousedown', aoClicarFora);
    return () => {
      document.removeEventListener('keydown', aoTeclar);
      document.removeEventListener('mousedown', aoClicarFora);
    };
  }, [aberto]);

  const aoTeclarNoMenu = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        focarItem(proximoAtivo(foco, 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        focarItem(proximoAtivo(foco, -1));
        break;
      case 'Home':
        e.preventDefault();
        focarItem(primeiroAtivo());
        break;
      case 'End':
        e.preventDefault();
        focarItem(ultimoAtivo());
        break;
    }
  };

  const item = (a: RowAction, idx: number) => (
    <button
      key={a.rotulo}
      type="button"
      role="menuitem"
      ref={(el) => {
        itens.current[idx] = el;
      }}
      // Roving tabindex: só o item em foco fica tabbável; os demais saem da
      // ordem de Tab e são alcançados pelas setas, como manda o padrão de menu.
      tabIndex={idx === foco ? 0 : -1}
      disabled={a.desabilitada}
      onClick={(e) => {
        e.stopPropagation();
        if (a.desabilitada) return;
        a.onClick();
        fechar(true);
      }}
      className={cn(
        'flex w-full items-center gap-2 px-3 py-2 text-left text-body transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-40',
        a.destrutiva
          ? 'text-[var(--danger)] hover:bg-[var(--danger)]/10'
          : 'text-fg-token hover:bg-bg-hover'
      )}
    >
      {a.icone}
      {a.rotulo}
    </button>
  );

  return (
    <div ref={raiz} className={cn('relative inline-block', className)}>
      <button
        ref={gatilho}
        type="button"
        aria-label={rotulo}
        aria-haspopup="menu"
        aria-expanded={aberto}
        onClick={(e) => {
          // A linha é clicável: sem isto, abrir o menu navega para o detalhe.
          e.stopPropagation();
          setAberto((v) => !v);
        }}
        onKeyDown={(e) => {
          // Seta abre o menu já com o foco no item certo, sem exigir um clique:
          // ↓ cai no primeiro item, ↑ no último — o modelo do menu button.
          if (!aberto && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault();
            e.stopPropagation();
            abrirNoUltimo.current = e.key === 'ArrowUp';
            setAberto(true);
          }
        }}
        className="rounded-md p-1.5 text-fg-muted-token transition-colors hover:bg-bg-hover hover:text-fg-token focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <EllipsisVerticalIcon className="h-5 w-5" />
      </button>

      {aberto && createPortal(
        <div
          ref={menu}
          role="menu"
          // O menu carrega o nome do REGISTRO. Sem isso, um leitor de tela
          // anuncia só "Editar" e o usuário perde de qual cupom se trata —
          // exatamente o problema que os ícones nus tinham.
          aria-label={rotulo}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={aoTeclarNoMenu}
          // Até medir, transparente (e não `visibility: hidden`, que tiraria o
          // foco que o efeito de abertura põe no primeiro item).
          style={{
            position: 'fixed',
            top: posicao?.top ?? 0,
            left: posicao?.left ?? 0,
            maxHeight: posicao?.maxHeight,
            opacity: posicao ? 1 : 0,
            zIndex: 9999,
          }}
          className="min-w-44 overflow-y-auto rounded border border-border-token bg-surface py-1 shadow-lg"
        >
          {ordenadas.map((a, idx) => (
            <Fragment key={a.rotulo}>
              {idx === normais.length && destrutivas.length > 0 && normais.length > 0 && (
                <div className="my-1 h-px bg-border-token" aria-hidden />
              )}
              {item(a, idx)}
            </Fragment>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
};

RowActions.displayName = 'RowActions';

/**
 * Props para tornar uma linha inteira clicável SEM perder o teclado.
 *
 * `onClick` num `<tr>` funciona com mouse e não existe para quem navega por
 * Tab. O helper devolve foco, rótulo e Enter/Espaço para que nenhuma tabela
 * precise lembrar disso de novo.
 *
 * NÃO coloca `role="button"`. Trocar o papel de um `<tr>` o remove da estrutura
 * da tabela: o leitor de tela deixa de anunciar "linha 4 de 20" e de casar
 * célula com cabeçalho — você ganha um botão e perde a tabela inteira. Fica o
 * papel nativo de linha, com `aria-label` dizendo o que acontece ao acionar.
 *
 * O clique na linha é CONVENIÊNCIA, não o único caminho: toda tabela que usa
 * este helper também expõe a mesma ação no `RowActions` da linha, que é um
 * botão de verdade. Assim ninguém depende de um `<tr>` se comportar como
 * controle.
 *
 *   <tr {...linhaClicavel(() => abrir(p), `Abrir pedido ${p.numero}`)}>
 */
export function linhaClicavel(onAcionar: () => void, rotulo: string) {
  return {
    tabIndex: 0,
    'aria-label': rotulo,
    onClick: onAcionar,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        // Espaço rola a página por padrão; num "botão" isso é surpresa.
        e.preventDefault();
        onAcionar();
      }
    },
    className:
      'cursor-pointer transition-colors hover:bg-bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand',
  };
}

export default RowActions;
