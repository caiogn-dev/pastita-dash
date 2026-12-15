/**
 * Organizar o cardápio: a ordem das categorias e dos itens, e o que é de
 * cada categoria (nome, aviso, montador, ligar/desligar, excluir).
 *
 * Era a tela inteira de Produtos até 14/12. Virou um modo, aberto pelo `⋯`:
 * arrumar a ordem é tarefa de vez em quando; ler e mexer num produto é a do
 * dia. A lista ficou no molde M3 e isto segue com o arrastar de antes.
 */
import React, { useMemo, useState } from 'react';
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';

import { TrilhoDeSecoes } from '../../../components/ui';
import { useSecaoVisivel } from '../../../hooks/useSecaoVisivel';
import type { CategoryGroup } from '../hooks/useProductsGrouped';
import { CategorySection, type RowHandlers } from './CategorySection';

export interface AcoesDaCategoria {
  onPausar: (grupo: CategoryGroup, ativa: boolean) => void;
  onRenomear: (grupo: CategoryGroup, nome: string) => void | Promise<void>;
  onAviso: (grupo: CategoryGroup, aviso: string) => void | Promise<void>;
  onExcluir: (grupo: CategoryGroup) => void;
  onMontador: (grupo: CategoryGroup) => void;
  onNovoItem: (categoriaId: string | null) => void;
}

interface Props {
  grupos: CategoryGroup[];
  rowHandlers: RowHandlers;
  onDragEnd: (e: DragEndEvent) => void;
  acoes: AcoesDaCategoria;
}

const PREFIXO_SECAO = 'categoria-';
const idDaSecao = (id: string | null) => id ?? 'sem-categoria';

export const OrganizarCardapio: React.FC<Props> = ({ grupos, rowHandlers, onDragEnd, acoes }) => {
  const [recolhidas, setRecolhidas] = useState<Set<string | null>>(new Set());
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  // Trilho de categorias (06/10): navegar, não filtrar. O chip rola até a
  // categoria e o trilho marca a que está na tela.
  const itensDoTrilho = useMemo(
    () => grupos
      .filter((g) => g.products.length > 0 || g.id)
      .map((g) => ({ id: idDaSecao(g.id), rotulo: g.name, contador: g.products.length })),
    [grupos],
  );
  const secaoNaTela = useSecaoVisivel(itensDoTrilho.map((i) => i.id), PREFIXO_SECAO);
  const irParaCategoria = (id: string) => {
    const grupo = grupos.find((g) => idDaSecao(g.id) === id);
    if (grupo && recolhidas.has(grupo.id)) {
      setRecolhidas((s) => { const n = new Set(s); n.delete(grupo.id); return n; });
    }
    document.getElementById(`${PREFIXO_SECAO}${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const idsDasCategorias = useMemo(
    () => grupos.map((g) => g.id).filter((id): id is string => !!id),
    [grupos],
  );

  return (
    <>
      <TrilhoDeSecoes rotulo="Categorias" itens={itensDoTrilho} ativo={secaoNaTela} onEscolher={irParaCategoria} />
      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <SortableContext items={idsDasCategorias} strategy={verticalListSortingStrategy}>
          {grupos.map((g) => (
            <div key={String(g.id)} id={`${PREFIXO_SECAO}${idDaSecao(g.id)}`} className="scroll-mt-16">
              <CategorySection
                group={g}
                collapsed={recolhidas.has(g.id)}
                rowHandlers={rowHandlers}
                reorderMode
                onToggleCollapse={() =>
                  setRecolhidas((s) => {
                    const n = new Set(s);
                    if (n.has(g.id)) n.delete(g.id);
                    else n.add(g.id);
                    return n;
                  })
                }
                onOpenMontador={() => acoes.onMontador(g)}
                onTogglePause={(ativa) => acoes.onPausar(g, ativa)}
                onDelete={() => acoes.onExcluir(g)}
                onRename={(nome) => acoes.onRenomear(g, nome)}
                onSaveAviso={(aviso) => acoes.onAviso(g, aviso)}
                onAddItem={acoes.onNovoItem}
              />
            </div>
          ))}
        </SortableContext>
      </DndContext>
    </>
  );
};
