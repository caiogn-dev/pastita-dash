import React, { useState, useRef, useEffect } from 'react';
import { PauseCircleIcon, PlayCircleIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { pauseProduct, unpauseProduct } from '../../services/commerce';
import { cn } from '../../utils/cn';
import { rotuloDaPausa, type EstadoDaPausa } from './pausaDoProduto';

interface PauseProductButtonProps {
  productId: string;
  isPaused: boolean;
  /** Recebe o estado que o servidor gravou — a lista atualiza a linha sem rebuscar. */
  onChanged: (estado: EstadoDaPausa) => void;
  /** Nome do item: entra no rótulo acessível ("Pausar Arroz por um tempo"). */
  nome?: string;
  /** `paused_until` do produto, para dizer até quando. */
  pausadoAte?: string | null;
}

const PAUSE_OPTIONS = [
  { label: '2 horas', minutes: 120 },
  { label: '4 horas', minutes: 240 },
  { label: 'Até amanhã', minutes: undefined },
];

/**
 * Pausa rápida de item esgotado — 1 clique, sem editar o produto, e volta
 * sozinha. É diferente do switch da linha (tira do cardápio até alguém
 * religar).
 *
 * Em repouso é discreto como a estrela do destaque: numa lista de 75 itens,
 * um botão âmbar por linha competia com o que de fato está pausado.
 */
const PauseProductButton: React.FC<PauseProductButtonProps> = ({ productId, isPaused, onChanged, nome, pausadoAte }) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const gatilhoRef = useRef<HTMLButtonElement>(null);
  const itensRef = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!open) return;
    itensRef.current[0]?.focus();
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [open]);

  const fecharMenu = (devolverFoco: boolean) => {
    setOpen(false);
    if (devolverFoco) gatilhoRef.current?.focus();
  };

  // Padrão de menu: setas andam entre as opções, Esc fecha e devolve o foco,
  // Tab sai do menu fechando-o.
  const aoTeclarNoMenu = (e: React.KeyboardEvent) => {
    const itens = itensRef.current.filter(Boolean) as HTMLButtonElement[];
    const atual = itens.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') { e.preventDefault(); fecharMenu(true); return; }
    if (e.key === 'Tab') { setOpen(false); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const passo = e.key === 'ArrowDown' ? 1 : -1;
      itens[(atual + passo + itens.length) % itens.length]?.focus();
    }
    if (e.key === 'Home') { e.preventDefault(); itens[0]?.focus(); }
    if (e.key === 'End') { e.preventDefault(); itens[itens.length - 1]?.focus(); }
  };

  const handlePause = async (minutes?: number) => {
    setLoading(true);
    fecharMenu(true);
    try {
      const resposta = await pauseProduct(productId, minutes);
      const data = resposta?.data as Partial<EstadoDaPausa> | undefined;
      toast.success(minutes ? `Item pausado por ${minutes / 60}h` : 'Item pausado até amanhã');
      onChanged({ is_paused: data?.is_paused ?? true, paused_until: data?.paused_until ?? null });
    } catch {
      toast.error('Erro ao pausar item');
    } finally {
      setLoading(false);
    }
  };

  const handleUnpause = async () => {
    setLoading(true);
    try {
      await unpauseProduct(productId);
      toast.success('Item disponível novamente');
      onChanged({ is_paused: false, paused_until: null });
    } catch {
      toast.error('Erro ao retomar item');
    } finally {
      setLoading(false);
    }
  };

  if (isPaused) {
    const ate = rotuloDaPausa(pausadoAte);
    return (
      <span className="inline-flex items-center gap-1.5">
        {ate && <span className="whitespace-nowrap text-xs font-medium text-warning-token max-sm:hidden">{ate}</span>}
        <button
          type="button"
          onClick={handleUnpause}
          disabled={loading}
          aria-label={nome ? `Retomar ${nome}` : undefined}
          title={ate ? `Pausado ${ate}` : 'Pausado'}
          className="inline-flex items-center gap-1 rounded-md bg-success-soft px-2 py-1 text-xs font-medium text-success-token hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50"
        >
          <PlayCircleIcon className="h-4 w-4" aria-hidden />
          Retomar
        </button>
      </span>
    );
  }

  return (
    <div className="relative inline-block" ref={containerRef}>
      <button
        ref={gatilhoRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={loading}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={nome ? `Pausar ${nome} por um tempo` : undefined}
        title="Pausar por um tempo"
        className={cn(
          'inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-caption font-medium text-fg-muted-token transition-colors',
          'hover:bg-surface-muted-token hover:text-fg-token focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50',
          open && 'bg-surface-muted-token text-fg-token',
        )}
      >
        <PauseCircleIcon className="h-4 w-4" aria-hidden />
        <span className="max-sm:sr-only">Pausar</span>
      </button>
      {open && (
        <div
          role="menu"
          aria-label={nome ? `Pausar ${nome} por` : 'Pausar por'}
          onKeyDown={aoTeclarNoMenu}
          className="absolute right-0 z-20 mt-1 w-36 rounded-md border border-border-token bg-surface py-1 text-fg-token shadow-hover"
        >
          {PAUSE_OPTIONS.map((opt, i) => (
            <button
              key={opt.label}
              ref={(el) => { itensRef.current[i] = el; }}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => handlePause(opt.minutes)}
              className="block w-full px-3 py-1.5 text-left text-xs hover:bg-bg-hover focus:bg-surface-2 focus:outline-none"
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default PauseProductButton;
