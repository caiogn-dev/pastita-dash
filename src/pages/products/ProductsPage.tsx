import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircleIcon,
  CubeIcon,
  ExclamationTriangleIcon,
  PauseCircleIcon,
} from '@heroicons/react/24/outline';
import { DndContext, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import * as storesApi from '../../services/storesApi';
import type { StoreCategory, StoreProductType } from '../../services/storesApi';
import type { Product } from '../../services/products';
import { Button, EmptyState, InsightList, KpiGrid, PageShell, TrilhoDeSecoes } from '../../components/ui';
import { Loading } from '../../components/common';
import { estadoDoCardapio } from './estadoDoCardapio';
import { insightsDeCardapio } from './insightsDeCardapio';
import { filtrarPorEstado, numerosDoCardapio, type EstadoDoProduto } from './numerosDoCardapio';
import { useSecaoVisivel } from '../../hooks/useSecaoVisivel';
import { useStore } from '../../hooks/useStore';
// react-hot-toast e NÃO useToast: aquele hook guarda os toasts num useState
// local e devolve o array para o componente renderizar — mas o ToastProvider
// nunca é montado em lugar nenhum, então os 8 caminhos de erro desta página
// ficavam 100% mudos. O <Toaster/> do react-hot-toast está em main.tsx.
import toast from 'react-hot-toast';
import { groupProducts } from './hooks/useProductsGrouped';
import { useInlineProductMutations } from './hooks/useInlineProductMutations';
import { useProductReorder } from './hooks/useProductReorder';
import { useProducts } from '../../hooks/queries/useProducts';
import { AcoesDoCardapio, ProductsToolbar } from './components/ProductsToolbar';
import { CategorySection } from './components/CategorySection';
import { AddCategoryModal } from './components/AddCategoryModal';
import { MontadorModal, type ConfigMontador } from './components/MontadorModal';
import { ReajusteDePrecoModal } from './components/ReajusteDePrecoModal';
import { reajusteDePrecoService } from '../../services/reajusteDePreco';
import { ProductFormModal } from './ProductFormModal';
import { useConfirm } from '../../hooks/useConfirm';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { abrirCardapioPdf } from '../../services/reports';
import { getErrorMessage } from '../../services/api';

export const ProductsPage: React.FC = () => {
  const { storeId } = useStore();
  const navegar = useNavigate();

  // Produtos: fetch/cache/dedup via react-query; estado local é semeado a partir
  // da query e continua sendo a fonte para edição inline + reorder (otimista).
  const productsQuery = useProducts(storeId ?? undefined);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<StoreCategory[]>([]);
  // Configuracao do montador por categoria: antes era codigo cravado no
  // storefront, agora e dado que o lojista edita aqui.
  const [montadorCat, setMontadorCat] = useState<StoreCategory | null>(null);
  const [salvandoMontador, setSalvandoMontador] = useState(false);
  const [productTypes, setProductTypes] = useState<StoreProductType[]>([]);
  const [loading, setLoading] = useState(true);
  // Busca e filtro na URL: sair para editar um prato e voltar não apaga o
  // recorte (auditoria 20/10; Clientes e Histórico já faziam assim).
  const [params, setParams] = useSearchParams();
  const search = params.get('busca') ?? '';
  const estadoFiltro = (params.get('estado') as EstadoDoProduto | null) ?? 'todos';
  const mudarParam = useCallback((chave: string, valor: string, padrao: string) => {
    setParams((atual) => {
      const novo = new URLSearchParams(atual);
      if (!valor || valor === padrao) novo.delete(chave);
      else novo.set(chave, valor);
      return novo;
    }, { replace: true });
  }, [setParams]);
  const setSearch = useCallback((v: string) => mudarParam('busca', v, ''), [mudarParam]);
  const setEstadoFiltro = useCallback((v: EstadoDoProduto) => mudarParam('estado', v, 'todos'), [mudarParam]);
  const [collapsed, setCollapsed] = useState<Set<string | null>>(new Set());
  const [reorderMode, setReorderMode] = useState(false);
  const [addCatOpen, setAddCatOpen] = useState(false);
  const [reajusteAberto, setReajusteAberto] = useState(false);
  const [podeDesfazerReajuste, setPodeDesfazerReajuste] = useState(false);
  const [addCatSaving, setAddCatSaving] = useState(false);
  const [modalProduct, setModalProduct] = useState<
    Product | null | { category?: string | null; [key: string]: unknown } | undefined
  >(undefined);

  const sid = storeId ?? undefined;

  const onError = (e: unknown) => {
    console.error(e);
    const detalhe =
      (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
      (e as Error)?.message;
    toast.error(detalhe ? `Erro ao salvar: ${detalhe}` : 'Erro ao salvar');
  };

  // Categorias + tipos seguem em fetch manual (fora do escopo do react-query aqui).
  // Produtos são servidos por useProducts (cache por loja → sem spinner ao renavegar).
  const load = async () => {
    setLoading(true);
    try {
      const [cats, pt] = await Promise.all([
        storesApi.getCategories(sid),
        storesApi.getProductTypes(sid),
      ]);
      setCategories(Array.isArray(cats) ? cats : (cats?.results ?? []));
      setProductTypes(Array.isArray(pt) ? pt : (pt?.results ?? []));
    } catch (e) {
      onError(e);
    } finally {
      setLoading(false);
    }
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [storeId]);

  // Semeia o estado local de produtos a partir da query — preserva intacta a
  // edição inline e o drag-and-drop, que operam sobre `products`/`setProducts`.
  useEffect(() => {
    if (productsQuery.data) {
      const raw = productsQuery.data.results ?? [];
      setProducts(raw as unknown as Product[]);
    }
  }, [productsQuery.data]);

  const mut = useInlineProductMutations({ products, setProducts, onError });
  const { onDragEnd } = useProductReorder({ products, setProducts, categories, setCategories, onError });
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const groups = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = filtrarPorEstado(products as never[], estadoFiltro).filter((p: Product) =>
      !term || p.name.toLowerCase().includes(term)
    ) as Product[];
    return groupProducts(filtered, categories);
  }, [products, categories, search, estadoFiltro]);

  // Trilho de categorias (06/10): navegar, não filtrar. Cada categoria tem um
  // id na página; o chip rola até ela e o trilho marca a que está na tela.
  const PREFIXO_SECAO = 'categoria-';
  const idDaSecao = (id: string | null) => id ?? 'sem-categoria';
  const itensDoTrilho = useMemo(
    () => groups
      .filter((g) => g.products.length > 0 || g.id)
      .map((g) => ({ id: idDaSecao(g.id), rotulo: g.name, contador: g.products.length })),
    [groups],
  );
  const secaoNaTela = useSecaoVisivel(itensDoTrilho.map((i) => i.id), PREFIXO_SECAO);
  const irParaCategoria = (id: string) => {
    const grupo = groups.find((g) => idDaSecao(g.id) === id);
    if (grupo && collapsed.has(grupo.id)) {
      setCollapsed((s) => { const n = new Set(s); n.delete(grupo.id); return n; });
    }
    document.getElementById(`${PREFIXO_SECAO}${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Lista achatada na ORDEM exibida (categoria + sort_order) — usada pelas setas ‹ › do modal
  const flatProducts = useMemo(() => groups.flatMap((g) => g.products), [groups]);

  // Ids de categorias reais (exclui o grupo "Sem categoria") — usado pelo SortableContext de categorias
  const categoryIds = useMemo(
    () => groups.map((g) => g.id).filter((id): id is string => !!id),
    [groups],
  );

  const handleCreateCategory = async (name: string) => {
    if (!sid) {
      onError(new Error('Nenhuma loja selecionada'));
      return;
    }
    setAddCatSaving(true);
    try {
      const nextOrder = categories.reduce((max, c) => Math.max(max, c.sort_order ?? 0), -1) + 1;
      await storesApi.createCategory({ store: sid, name, sort_order: nextOrder, is_active: true });
      setAddCatOpen(false);
      await load();
    } catch (e) {
      onError(e);
    } finally {
      setAddCatSaving(false);
    }
  };

  // Handlers estáveis: onOpen só usa o setter (estável); onMenuAction precisa de
  // `products` fresco, então entra nas deps. mut.* já são useCallback estáveis.
  const onOpen = useCallback((p: Product) => setModalProduct(p), []);
  const [ConfirmDialog, confirmar] = useConfirm();

  /**
   * Excluir produto — a MESMA confirmação no menu da lista e no formulário.
   *
   * Não quebra o histórico (o pedido guarda o nome do item), mas tira o
   * produto de todo combo em silêncio. Por isso mostra onde ele aparece e
   * lembra que desativar esconde sem apagar. Devolve se excluiu.
   */
  const excluirProduto = useCallback(async (alvo: Product): Promise<boolean> => {
    const id = String(alvo.id);
    const partes: string[] = [];
    try {
      const data = await storesApi.getProductUso(id);
      if (data.combos) partes.push(`Sai de ${data.combos} combo${data.combos > 1 ? 's' : ''}.`);
      if (data.pedidos) partes.push(`${data.pedidos} pedido${data.pedidos > 1 ? 's' : ''} antigo${data.pedidos > 1 ? 's' : ''} continua${data.pedidos > 1 ? 'm' : ''} com o nome do item.`);
    } catch { /* sem o uso, confirma do mesmo jeito */ }
    partes.push('Para tirar só do cardápio por um tempo, desative em vez de excluir.');
    const ok = await confirmar({
      title: `Excluir "${alvo.name}"?`,
      message: partes.join(' '),
      confirmText: 'Excluir produto',
      variant: 'danger',
    });
    if (!ok) return false;
    try {
      await storesApi.deleteStoreProduct(id);
      setProducts((ps) => ps.filter((p) => p.id !== alvo.id));
      toast.success('Produto excluído');
      return true;
    } catch {
      toast.error('Não foi possível excluir o produto');
      return false;
    }
  }, [confirmar]);

  /**
   * Editar, duplicar e excluir — o menu de cada produto.
   *
   * Excluir não quebra o histórico (o pedido guarda o nome do item), mas tira
   * o produto de todo combo em silêncio. Por isso a confirmação mostra onde ele
   * aparece e lembra que pausar esconde sem apagar.
   */
  const onMenuAction = useCallback(async (id: string, action: string) => {
    const alvo = products.find((p) => p.id === id);
    if (!alvo) return;
    if (action === 'edit') { setModalProduct(alvo); return; }
    if (action === 'duplicate') {
      try {
        const data = (await storesApi.duplicateProduct(id)) as unknown as Product;
        setProducts((ps) => [...ps, data]);
        toast.success(`"${alvo.name}" duplicado`);
      } catch {
        toast.error('Não foi possível duplicar o produto');
      }
      return;
    }
    if (action === 'delete') await excluirProduto(alvo);
  }, [products, confirmar, excluirProduto]);

  // Objeto memoizado: literal recriado a cada render quebrava o React.memo do
  // ProductRow downstream. Agora a referência só muda quando um handler muda.
  const rowHandlers = useMemo(() => ({
    onOpen,
    onStock: mut.setStock,
    onPrice: mut.setPrice,
    onStatus: mut.setStatus,
    onFeatured: mut.setFeatured,
    onPause: mut.setPausa,
    onMenuAction,
  }), [onOpen, onMenuAction, mut.setStock, mut.setPrice, mut.setStatus, mut.setFeatured, mut.setPausa]);

  // Spinner apenas na carga inicial real (sem dados ainda). Na renavegação a
  // query de produtos vem do cache (isLoading=false) e não bloqueia a tela.
  const initialLoading = (loading || productsQuery.isLoading) && categories.length === 0 && products.length === 0;
  // A regra mora em `insightsDeCardapio` (pura e testada); aqui só se liga à
  // lista já carregada — um endpoint novo para reprocessar o que está na
  // memória adicionaria latência e um segundo lugar onde a regra diverge.
  //
  // ANTES do return antecipado: hook depois de `if (…) return` muda a ordem
  // de chamada entre renders e o React quebra — foi o que aconteceu aqui.
  const insights = useMemo(() => insightsDeCardapio(products as never, categories), [products, categories]);

  // Sem dados de produtos (nunca chegaram) — `productsQuery.data` fica undefined
  // e `products` continua []. Sem tratar isso, a tela mostrava as categorias sem
  // nenhum item: um cardápio "vazio" que na verdade é uma consulta que caiu.
  // Dois estados distintos, e em NENHUM se renderiza esse cardápio enganoso:
  //   - `produtosCarregando`: a busca está em voo. Cobre também o RETRY — ao
  //     clicar "Tentar novamente", o React Query tira a query de `error` e a põe
  //     de volta em `pending` (isError vira false) ainda sem dados; sem isto, o
  //     cardápio vazio reaparecia durante todo o refetch (que pode se arrastar
  //     por timeouts/retries).
  //   - `produtosFalharam`: falhou e parou (erro, sem refetch em voo) → erro
  //     acionável com retry.
  // Com dado em cache (falha/atualização só de fundo) mantém o cardápio anterior.
  const semProdutos = productsQuery.data === undefined;
  const estado = estadoDoCardapio({
    temDados: !semProdutos,
    buscando: productsQuery.isFetching,
    falhou: productsQuery.isError,
    quantidade: products.length,
  });
  const produtosCarregando = estado === 'carregando';
  const produtosFalharam = estado === 'falhou';
  // Quatro números antes da lista: a lista diz o que a loja vende, os números
  // dizem quanto do cardápio está realmente no ar.
  const numeros = useMemo(() => numerosDoCardapio(products as never), [products]);
  const indicadores = useMemo(() => [
    {
      label: 'Produtos cadastrados',
      onClick: () => setEstadoFiltro('todos'),
      value: numeros.cadastrados,
      definicao: 'Tudo que existe no cardápio, no ar ou não.',
      icone: <CubeIcon className="h-5 w-5" />,
    },
    {
      label: 'No ar agora',
      onClick: () => setEstadoFiltro('no_ar'),
      value: numeros.ativos,
      definicao: 'O cliente vê e consegue pedir.',
      tone: 'success' as const,
      icone: <CheckCircleIcon className="h-5 w-5" />,
    },
    {
      label: 'Pausados',
      onClick: () => setEstadoFiltro('pausados'),
      value: numeros.pausados,
      definicao: 'Cadastrados e fora do cardápio — ninguém vê.',
      tone: numeros.pausados > 0 ? ('warning' as const) : undefined,
      icone: <PauseCircleIcon className="h-5 w-5" />,
    },
    {
      label: 'Sem estoque',
      onClick: () => setEstadoFiltro('sem_estoque'),
      value: numeros.semEstoque,
      definicao: 'Controlam estoque e estão zerados. Ainda aparecem para o cliente.',
      tone: numeros.semEstoque > 0 ? ('danger' as const) : undefined,
      icone: <ExclamationTriangleIcon className="h-5 w-5" />,
    },
  ], [numeros]);

  if (initialLoading) return <div>Carregando…</div>;

  return (
    <PageShell
      titulo="Produtos"
      acoes={
        <AcoesDoCardapio
          reorderMode={reorderMode}
          onReorderCategories={() => setReorderMode((v) => !v)}
          onAddCategory={() => setAddCatOpen(true)}
          onReajustarPrecos={() => setReajusteAberto(true)}
          onInformativos={() => navegar('/marketing/informativos')}
          onBaixarPdf={() => {
            abrirCardapioPdf().catch((erro) => toast.error(`Não foi possível gerar o PDF: ${getErrorMessage(erro)}`));
          }}
        />
      }
      filtros={
        <ProductsToolbar
          search={search}
          onSearch={setSearch}
          estado={estadoFiltro}
          onEstado={setEstadoFiltro}
        />
      }
    >
      {produtosCarregando ? (
        <div className="flex justify-center py-16">
          <Loading size="md" rotulo="Carregando o cardápio…" />
        </div>
      ) : produtosFalharam ? (
        <EmptyState
          icone={<ExclamationTriangleIcon className="h-8 w-8 text-[var(--warning)]" />}
          titulo="Não foi possível carregar o cardápio"
          descricao="Seus produtos continuam salvos."
          acao={
            <Button variant="outline" onClick={() => productsQuery.refetch()}>
              Tentar novamente
            </Button>
          }
        />
      ) : estado === 'vazio' ? (
        /* O momento de ativação do cliente novo. Antes ele caía numa página de
           indicadores zerados e uma lista vazia, sem nada dizendo o que fazer
           — justo a hora em que o importador resolve a maior fatia das 7,9 h
           de implantação. */
        <EmptyState
          variante="ativacao"
          titulo="Seu cardápio ainda está vazio"
         
          beneficios={[
            { titulo: 'Cardápio inteiro de uma vez', descricao: 'Uma planilha com nome, preço e categoria.' },
            { titulo: 'Você confere antes', descricao: 'Vê o que entra e o que ficou de fora antes de gravar.' },
            { titulo: 'Corrigiu? Suba de novo', descricao: 'Reimportar atualiza os preços em vez de duplicar.' },
          ]}
          acao={
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => navegar('/cardapio/importar')}>
                Importar planilha
              </Button>
              <Button variant="outline" onClick={() => setModalProduct({})}>
                Cadastrar um produto
              </Button>
            </div>
          }
        />
      ) : (
        <>
      {/* Diagnóstico antes da lista.
          203 linhas de produto respondem "o que eu vendo"; nenhuma responde
          "o que eu faço com o cardápio esta semana". Item sem estoque, sem
          preço ou sem foto está na tela e não salta aos olhos. */}
      <KpiGrid className="mb-4" itens={indicadores} />

      <InsightList
        className="mb-4"
        titulo="O que pede atenção no cardápio"
        tom="alerta"
        itens={insights.map((i) => ({
          direcao: i.direcao,
          titulo: i.titulo,
          valor: i.valor,
          recomendacao: i.recomendacao,
          // Só quando é UM item: com dez, apontar para um seria arbitrário, e
          // o que fazer é abrir a lista, não um produto.
          acao: i.produtoId
            ? {
                rotulo: 'Abrir item',
                onClick: () => {
                  const alvo = products.find((p) => String(p.id) === i.produtoId);
                  if (alvo) rowHandlers.onOpen(alvo);
                },
              }
            : undefined,
        }))}
      />

      {ConfirmDialog}
      {podeDesfazerReajuste && (
        <div role="status" className="mb-4 flex items-center justify-between gap-3 rounded border border-[var(--border)] px-4 py-2 text-sm">
          <span className="text-fg-token">Reajuste de preços aplicado.</span>
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              try {
                const r = await reajusteDePrecoService.desfazer(String(sid));
                setPodeDesfazerReajuste(false);
                toast.success(r.mantidos.length
                  ? `Desfeito. ${r.mantidos.length} item(ns) editado(s) depois ficaram como estão.`
                  : 'Reajuste desfeito.');
                await productsQuery.refetch();
              } catch {
                toast.error('Não consegui desfazer o reajuste.');
              }
            }}
          >
            Desfazer
          </Button>
        </div>
      )}
      <TrilhoDeSecoes
        rotulo="Categorias"
        itens={itensDoTrilho}
        ativo={secaoNaTela}
        onEscolher={irParaCategoria}
      />
      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <SortableContext items={categoryIds} strategy={verticalListSortingStrategy}>
        {groups.map((g) => (
          <div key={String(g.id)} id={`${PREFIXO_SECAO}${idDaSecao(g.id)}`} className="scroll-mt-16">
          <CategorySection
            group={g}
            collapsed={collapsed.has(g.id)}
            rowHandlers={rowHandlers}
            reorderMode={reorderMode}
            onToggleCollapse={() =>
              setCollapsed((s) => {
                const n = new Set(s);
                n.has(g.id) ? n.delete(g.id) : n.add(g.id);
                return n;
              })
            }
            onOpenMontador={() => {
              const cat = categories.find((c) => c.id === g.id);
              if (cat) setMontadorCat(cat);
            }}
            onTogglePause={async (active) => {
              if (g.id) {
                try {
                  await storesApi.updateCategory(g.id, { is_active: active });
                  setCategories((cs) => cs.map((c) => (c.id === g.id ? { ...c, is_active: active } : c)));
                } catch (e) {
                  onError(e);
                }
              }
            }}
            onDelete={async () => {
              const cat = categories.find((c) => c.id === g.id);
              if (!cat) return;
              const n = g.products.length;
              const ok = await confirmar({
                title: `Excluir a categoria "${cat.name}"?`,
                message: n
                  ? `${n} produto${n > 1 ? 's' : ''} fica${n > 1 ? 'm' : ''} em "Sem categoria" — nenhum produto é apagado.`
                  : 'A categoria está vazia.',
                confirmText: 'Excluir categoria',
                variant: 'danger',
              });
              if (!ok) return;
              try {
                await storesApi.deleteCategory(String(g.id));
                setCategories((cs) => cs.filter((c) => c.id !== g.id));
                setProducts((ps) => ps.map((p) => (p.category === g.id ? { ...p, category: null as unknown as Product['category'] } : p)));
                toast.success('Categoria excluída');
              } catch {
                toast.error('Não foi possível excluir a categoria');
              }
            }}
            onRename={async (name) => {
              if (g.id) {
                try {
                  await storesApi.updateCategory(g.id, { name });
                  setCategories((cs) => cs.map((c) => (c.id === g.id ? { ...c, name } : c)));
                } catch (e) {
                  onError(e);
                }
              }
            }}
            onSaveAviso={async (aviso) => {
              if (g.id) {
                try {
                  await storesApi.updateCategory(g.id, { aviso });
                  setCategories((cs) => cs.map((c) => (c.id === g.id ? { ...c, aviso } : c)));
                  toast.success(aviso ? 'Aviso no cardápio' : 'Aviso removido');
                } catch (e) {
                  onError(e);
                }
              }
            }}
            onAddItem={(catId) => setModalProduct({ category: catId })}
          />
          </div>
        ))}
        </SortableContext>
      </DndContext>
        </>
      )}
      {reajusteAberto && sid && (
        <ReajusteDePrecoModal
          isOpen
          loja={sid}
          produtos={products}
          categorias={categories}
          onClose={() => setReajusteAberto(false)}
          onAplicado={() => {
            setPodeDesfazerReajuste(true);
            void productsQuery.refetch();
          }}
        />
      )}
      <AddCategoryModal
        isOpen={addCatOpen}
        saving={addCatSaving}
        onClose={() => setAddCatOpen(false)}
        onCreate={handleCreateCategory}
      />
      {montadorCat && (
        <MontadorModal
          isOpen
          saving={salvandoMontador}
          category={montadorCat}
          outrasCategorias={categories}
          onClose={() => setMontadorCat(null)}
          onSave={async (config: ConfigMontador) => {
            setSalvandoMontador(true);
            try {
              await storesApi.updateCategory(montadorCat.id, config as any);
              setCategories((cs) =>
                cs.map((c) => (c.id === montadorCat.id ? { ...c, ...config } : c)),
              );
              toast.success(
                config.builder_step_order == null
                  ? `${montadorCat.name} saiu do montador`
                  : `${montadorCat.name} configurada no montador`,
              );
              setMontadorCat(null);
            } catch {
              toast.error('Não foi possível salvar a configuração do montador');
            } finally {
              setSalvandoMontador(false);
            }
          }}
        />
      )}
      {modalProduct !== undefined && (
        <ProductFormModal
          isOpen
          product={modalProduct as any}
          categories={categories}
          flatProducts={flatProducts as any}
          storeId={sid}
          productTypes={productTypes}
          onClose={() => setModalProduct(undefined)}
          // O modal reabre lendo o produto da LISTA — sem rebuscar, o preço
          // "de/por" salvo voltava velho ao reabrir (01/12).
          onSaved={() => { void productsQuery.refetch(); void load(); }}
          onExcluir={async () => {
            if (modalProduct && 'id' in (modalProduct as object) && (await excluirProduto(modalProduct as Product))) {
              setModalProduct(undefined);
            }
          }}
        />
      )}
    </PageShell>
  );
};
