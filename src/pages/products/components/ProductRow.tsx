import React, { memo } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { RowActions } from '../../../components/ui/RowActions';
import type { Product } from '../../../services/products';
import { InlineStockStepper } from './InlineStockStepper';
import { InlinePriceField } from './InlinePriceField';
import { StatusToggle, FeaturedToggle } from './InlineToggle';
import { resumoDasRegras, type RegrasDeVenda } from '../regrasDeVenda';
import PauseProductButton from '../../../components/products/PauseProductButton';
import { estaPausado, type EstadoDaPausa } from '../../../components/products/pausaDoProduto';

export type RowMenuAction = 'edit' | 'duplicate' | 'delete';
interface Props {
  product: Product;
  onOpen: (p: Product) => void;
  onStock: (id: string, qty: number) => void;
  onPrice: (id: string, price: number) => void;
  onStatus: (id: string, active: boolean) => void;
  onFeatured: (id: string, featured: boolean) => void;
  onPause: (id: string, estado: EstadoDaPausa) => void;
  onMenuAction: (id: string, action: RowMenuAction) => void;
}

const ProductRowBase: React.FC<Props> = ({ product, onOpen, onStock, onPrice, onStatus, onFeatured, onPause, onMenuAction }) => {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: product.id,
    data: { type: 'product', category: product.category ?? null },
  });
  const style = { transform: CSS.Transform.toString(transform), transition };
  const regras = resumoDasRegras((product as { regras_de_venda?: RegrasDeVenda }).regras_de_venda);
  const img = (product as any).main_image_url || product.image_url || product.image;
  return (
    <div ref={setNodeRef} style={style} className="flex items-center gap-3 border-b px-3 py-2">
      <button {...attributes} {...listeners} aria-label="arrastar" className="cursor-grab text-fg-muted-token"><GripVertical size={16} /></button>
      {img ? <img src={img} alt="" className="h-10 w-10 rounded object-cover" loading="lazy" decoding="async" /> : <div className="h-10 w-10 rounded bg-surface-muted-token" />}
      <button className="min-w-0 flex-1 text-left" onClick={() => onOpen(product)}>
        {product.name}
        {product.status === 'draft' && (
          <span className="ml-2 rounded bg-surface-2 px-1.5 py-0.5 text-xs text-fg-muted-token">Rascunho</span>
        )}
        {regras && <span className="ml-2 text-xs text-fg-muted-token">{regras}</span>}
      </button>
      {product.track_stock && <InlineStockStepper value={product.stock_quantity} onChange={(q) => onStock(product.id, q)} />}
      <InlinePriceField value={product.price} onCommit={(v) => onPrice(product.id, v)} />
      {/* Pausa por tempo só para o que está no ar: desligado no switch já
          está fora do cardápio, e lá fica até alguém religar. */}
      {product.status === 'active' && (
        <PauseProductButton
          productId={product.id}
          nome={product.name}
          isPaused={estaPausado(product)}
          pausadoAte={product.paused_until}
          onChanged={(estado) => onPause(product.id, estado)}
        />
      )}
      <StatusToggle active={product.status === 'active'} nome={product.name} onChange={(a) => onStatus(product.id, a)} />
      <FeaturedToggle featured={!!product.featured} nome={product.name} onChange={(f) => onFeatured(product.id, f)} />
      {/* O mesmo menu das outras listas. Antes era um ícone que só abria a
          edição — não havia como duplicar nem excluir produto pela tela. */}
      <RowActions
        rotulo={`Ações de ${product.name}`}
        acoes={[
          { rotulo: 'Editar', onClick: () => onMenuAction(product.id, 'edit') },
          { rotulo: 'Duplicar', onClick: () => onMenuAction(product.id, 'duplicate') },
          { rotulo: 'Excluir', onClick: () => onMenuAction(product.id, 'delete') },
        ]}
      />
    </div>
  );
};

// Memoizado: com rowHandlers estável (useMemo no ProductsPage), um re-render que
// não toca a lista de produtos (busca, filtro, colapso, reorderMode) deixa de
// re-renderizar todas as linhas.
export const ProductRow = memo(ProductRowBase);
