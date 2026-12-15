/**
 * BarraDeSalvar — UM salvar para a página inteira (molde M6/M7), evolução da
 * `BarraDeAlteracoes` (que continua exportada, como apelido desta).
 *
 * - **Só aparece com alteração** (padrão do editor de tema da Shopify): mexeu,
 *   a barra lembra que nada foi gravado ainda.
 * - **Ctrl/⌘+S salva** — inclusive com o cursor no campo, que é onde a mão
 *   está. Sem alteração, o Ctrl+S não abre o "salvar página" do navegador.
 * - **Sair com alteração pergunta antes** (`ProtecaoDeSaida`), no modal do
 *   kit — nunca `window.confirm`. Fechar/recarregar a aba: aviso do navegador
 *   (`beforeunload`, o único que ele permite).
 *
 * Como a saída é segurada depende do roteador:
 *   - roteador de dados (`createBrowserRouter`): `useBlocker` — segura tudo,
 *     inclusive o Voltar do navegador;
 *   - `BrowserRouter` (o do painel hoje, em `main.tsx`): o `useBlocker` não
 *     existe ali, então a proteção segura o CLIQUE em link interno (coluna
 *     lateral, trilha, links da página). Não alcança `navigate()` chamado por
 *     código (Ctrl+K) nem o Voltar do navegador. Trocar `main.tsx` para
 *     `createBrowserRouter` liga o caminho completo sem mexer nas telas.
 *
 *   <BarraDeSalvar quantidade={mudancas} salvando={salvando} onSalvar={salvar} onDescartar={descartar} />
 */
import React, { useContext, useEffect, useId, useRef, useState } from 'react';
import {
  UNSAFE_DataRouterContext,
  useBlocker,
  useInRouterContext,
  useLocation,
  useNavigate,
} from 'react-router-dom';

import { Button } from './Button';
import { Modal } from './modal';
import { cn } from '../../utils/cn';
import { teclasParaMostrar, useAtalho } from '../../hooks/useAtalho';

export interface BarraDeSalvarProps {
  /** Quantas alterações. 0 = a barra some. */
  quantidade?: number;
  /** Para quem não conta alterações: `true` = há o que salvar ("Alterações não salvas"). */
  sujo?: boolean;
  salvando?: boolean;
  onSalvar: () => void;
  onDescartar: () => void;
  /** Na barra de ferramentas da página (editor), sem flutuar. */
  embutida?: boolean;
  /** "Publicar" onde o efeito é o cliente ver (aparência da loja). */
  rotuloSalvar?: string;
  /** Ctrl/⌘+S salva. Padrão: `true`. */
  atalhoDeSalvar?: boolean;
  /** Pergunta antes de sair da página com alteração. Padrão: `true`. */
  protegerSaida?: boolean;
  className?: string;
}

const frase = (quantidade: number | undefined) =>
  quantidade && quantidade > 0
    ? `${quantidade} ${quantidade === 1 ? 'alteração' : 'alterações'}`
    : 'Alterações não salvas';

// ─── Proteção de saída ──────────────────────────────────────────────────────

export interface ProtecaoDeSaidaProps {
  /** Há alteração não salva. */
  ativo: boolean;
  /** Para a frase do modal: "3 alterações vão se perder". */
  quantidade?: number;
}

const ConfirmarSaida: React.FC<{ aberto: boolean; quantidade?: number; onFicar: () => void; onSair: () => void }> = ({
  aberto,
  quantidade,
  onFicar,
  onSair,
}) => {
  const idDoTitulo = useId();
  return (
    <Modal open={aberto} onClose={onFicar} ariaLabelledby={idDoTitulo} size="sm" showCloseButton={false}>
      <div className="flex flex-col gap-2 p-6">
        <h2 id={idDoTitulo} className="text-lead font-semibold text-fg-token">Sair sem salvar?</h2>
        <p className="text-body text-fg-muted-token">
          {quantidade && quantidade > 0 ? `${frase(quantidade)} vão se perder.` : 'As alterações vão se perder.'}
        </p>
        {/* "Continuar editando" vem primeiro: é ele que recebe o foco (o seguro). */}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onFicar}>Continuar editando</Button>
          <Button variant="danger" onClick={onSair}>Sair sem salvar</Button>
        </div>
      </div>
    </Modal>
  );
};

/** Roteador de dados: `useBlocker` segura toda troca de página (link, código, Voltar). */
const SaidaNoRoteadorDeDados: React.FC<ProtecaoDeSaidaProps> = ({ ativo, quantidade }) => {
  // Trocar só o `?` (abrir uma gaveta, mudar de aba) não é sair da página.
  const bloqueio = useBlocker(
    ({ currentLocation, nextLocation }) => ativo && currentLocation.pathname !== nextLocation.pathname,
  );
  return (
    <ConfirmarSaida
      aberto={bloqueio.state === 'blocked'}
      quantidade={quantidade}
      onFicar={() => bloqueio.reset?.()}
      onSair={() => bloqueio.proceed?.()}
    />
  );
};

/** `BrowserRouter`: segura o clique em link interno que troca de página. */
const SaidaPelosLinks: React.FC<ProtecaoDeSaidaProps> = ({ ativo, quantidade }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [destino, setDestino] = useState<string | null>(null);

  useEffect(() => {
    if (!ativo) return undefined;
    const aoClicar = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
      const url = new URL(link.getAttribute('href') ?? '', window.location.href);
      // Fora do painel: quem avisa é o `beforeunload`.
      if (url.origin !== window.location.origin) return;
      if (url.pathname === pathname) return;
      // Fase de captura no documento: o React (na raiz) nem vê o clique.
      e.preventDefault();
      e.stopPropagation();
      setDestino(`${url.pathname}${url.search}${url.hash}`);
    };
    document.addEventListener('click', aoClicar, true);
    return () => document.removeEventListener('click', aoClicar, true);
  }, [ativo, pathname]);

  return (
    <ConfirmarSaida
      aberto={destino !== null}
      quantidade={quantidade}
      onFicar={() => setDestino(null)}
      onSair={() => {
        const para = destino;
        setDestino(null);
        if (para) navigate(para);
      }}
    />
  );
};

/**
 * Pergunta antes de sair da página com alteração não salva. Já vem dentro da
 * `BarraDeSalvar`; use sozinha só em tela que salva de outro jeito.
 * Fora de um roteador (teste, storybook), fica só o aviso do navegador.
 */
export const ProtecaoDeSaida: React.FC<ProtecaoDeSaidaProps> = ({ ativo, quantidade }) => {
  const dentroDoRoteador = useInRouterContext();
  const roteadorDeDados = useContext(UNSAFE_DataRouterContext) !== null;

  // Fechar ou recarregar a aba: o navegador só deixa o aviso dele.
  useEffect(() => {
    if (!ativo) return undefined;
    const avisar = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [ativo]);

  if (!dentroDoRoteador) return null;
  return roteadorDeDados ? (
    <SaidaNoRoteadorDeDados ativo={ativo} quantidade={quantidade} />
  ) : (
    <SaidaPelosLinks ativo={ativo} quantidade={quantidade} />
  );
};

ProtecaoDeSaida.displayName = 'ProtecaoDeSaida';

// ─── A barra ────────────────────────────────────────────────────────────────

export const BarraDeSalvar: React.FC<BarraDeSalvarProps> = ({
  quantidade,
  sujo = false,
  salvando = false,
  onSalvar,
  onDescartar,
  embutida = false,
  rotuloSalvar = 'Salvar',
  atalhoDeSalvar = true,
  protegerSaida = true,
  className,
}) => {
  const temAlteracao = (quantidade ?? 0) > 0 || sujo;
  // Âncora sempre montada: diz ao registro de atalhos em que camada a barra
  // mora (página ou gaveta), mesmo quando ela está escondida.
  const ancora = useRef<HTMLSpanElement>(null);

  useAtalho('mod+s', () => { if (temAlteracao && !salvando) onSalvar(); }, {
    descricao: rotuloSalvar === 'Salvar' ? 'Salvar alterações' : rotuloSalvar,
    aoDigitar: true,
    ativo: atalhoDeSalvar,
    camada: ancora,
  });

  const atalho = teclasParaMostrar('mod+s').join('+');

  return (
    <>
      <span ref={ancora} hidden />
      {temAlteracao && (
        <div
          role="region"
          aria-label="Alterações não salvas"
          className={cn(
            embutida
              ? 'flex items-center gap-3'
              : 'superficie sticky bottom-4 z-20 flex items-center justify-between gap-3 px-4 py-3 shadow-flutuante',
            className,
          )}
        >
          <span className="flex items-center gap-2 text-body font-semibold text-fg-token">
            <span className="inline-block h-2 w-2 rounded-full bg-brand" aria-hidden />
            {frase(quantidade)}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size={embutida ? 'sm' : undefined} onClick={onDescartar} disabled={salvando}>
              Descartar
            </Button>
            <Button
              size={embutida ? 'sm' : undefined}
              onClick={onSalvar}
              isLoading={salvando}
              disabled={salvando}
              title={atalhoDeSalvar ? atalho : undefined}
              aria-keyshortcuts={atalhoDeSalvar ? 'Control+S Meta+S' : undefined}
            >
              {rotuloSalvar}
            </Button>
          </div>
        </div>
      )}
      {protegerSaida && <ProtecaoDeSaida ativo={temAlteracao} quantidade={quantidade} />}
    </>
  );
};

BarraDeSalvar.displayName = 'BarraDeSalvar';

export default BarraDeSalvar;
