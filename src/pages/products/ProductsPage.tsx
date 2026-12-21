/**
 * Produtos — o cardápio da loja no molde M3 (redesign 14/12).
 *
 * Antes: quatro cartões de número com frase explicando cada um, um bloco "O
 * que pede atenção", chips de filtro, trilho de categorias e uma caixa por
 * categoria com seis controles por linha; cinco botões no topo, dois de ouro.
 * Agora: abas com contagem (os números viraram recorte da lista), uma barra
 * (busca com `/`, categoria), a tabela, e UM botão de ouro — Novo produto.
 * A linha abre a página do produto (`/stores/:loja/products/:id`).
 *
 * Organizar a ordem e as categorias virou um modo (`?visao=organizar`), no
 * `⋯`: é tarefa de vez em quando, e o arrastar continua lá.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MagnifyingGlassIcon, PlusIcon } from '@heroicons/react/24/outline';
import { useNavigate, useSearchParams } from 'react-router-dom';
// react-hot-toast e NÃO useToast: aquele hook guarda os toasts num useState
// local que ninguém renderiza. O <Toaster/> do react-hot-toast está em main.tsx.
import toast from 'react-hot-toast';

import * as storesApi from '../../services/storesApi';
import type { StoreCategory, StoreProductType } from '../../services/storesApi';
import type { Product } from '../../services/products';
import {
  Aviso,
  Button,
  EmptyState,
  EsqueletoDe,
  FalhaAoCarregar,
  FiltroRapido,
  PageShell,
  RowActions,
  SearchInput,
  Select,
  useAtalho,
  type AbaDeVisao,
} from '../../components/ui';
import { useStore } from '../../hooks/useStore';
import { useProducts } from '../../hooks/queries/useProducts';
import { useConfirm } from '../../hooks/useConfirm';
import { abrirCardapioPdf } from '../../services/reports';
import { getErrorMessage } from '../../services/api';
import { reajusteDePrecoService } from '../../services/reajusteDePreco';
import { estadoDoCardapio } from './estadoDoCardapio';
import { insightsDeCardapio } from './insightsDeCardapio';
import { estaAcabando, filtrarPorEstado, fotoDoProduto, numerosDoCardapio, type EstadoDoProduto } from './numerosDoCardapio';
import { groupProducts, type CategoryGroup } from './hooks/useProductsGrouped';
import { useInlineProductMutations } from './hooks/useInlineProductMutations';
import { useProductReorder } from './hooks/useProductReorder';
import { useExcluirProduto } from './hooks/useExcluirProduto';
import { TabelaDeProdutos } from './components/TabelaDeProdutos';
import { OrganizarCardapio, type AcoesDaCategoria } from './components/OrganizarCardapio';
import { AddCategoryModal } from './components/AddCategoryModal';
import { MontadorModal, type ConfigMontador } from './components/MontadorModal';
import { ReajusteDePrecoModal } from './components/ReajusteDePrecoModal';
import { ProductFormModal, type ProductFormModalProps } from './ProductFormModal';

type Visao = 'categorias' | 'tabela';

const ESTADOS: EstadoDoProduto[] = ['todos', 'no_ar', 'pausados', 'sem_estoque', 'acabando', 'sem_foto'];

export const ProductsPage: React.FC = () => {
  const { storeId } = useStore();
  const navegar = useNavigate();
  const sid = storeId ?? undefined;

  // Produtos: fetch/cache/dedup via react-query; o estado local é semeado pela
  // query e é a fonte da edição otimista (pausar, destacar, arrastar).
  const productsQuery = useProducts(sid);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<StoreCategory[]>([]);
  const [productTypes, setProductTypes] = useState<StoreProductType[]>([]);
  const [montadorCat, setMontadorCat] = useState<StoreCategory | null>(null);
  const [salvandoMontador, setSalvandoMontador] = useState(false);
  const [addCatOpen, setAddCatOpen] = useState(false);
  const [addCatSaving, setAddCatSaving] = useState(false);
  const [reajusteAberto, setReajusteAberto] = useState(false);
  const [podeDesfazerReajuste, setPodeDesfazerReajuste] = useState(false);
  // Criar E editar abrem o modal (dono, 18/12: a página do produto de 15/12
  // "ficou lixo" — volta o editor de antes, com as setas ‹ › pela lista).
  const [novoProduto, setNovoProduto] = useState<{ category?: string | null } | null>(null);
  const [editando, setEditando] = useState<Product | null>(null);

  // Busca, aba, categoria e modo na URL: sair para editar um prato e voltar
  // não apaga o recorte (auditoria 20/10; Clientes e Histórico já faziam assim).
  const [params, setParams] = useSearchParams();
  const busca = params.get('busca') ?? '';
  const estadoNaUrl = params.get('estado') as EstadoDoProduto | null;
  const aba: EstadoDoProduto = estadoNaUrl && ESTADOS.includes(estadoNaUrl) ? estadoNaUrl : 'todos';
  const categoriaFiltro = params.get('categoria') ?? '';
  // A tela abre POR CATEGORIA, como era até 14/12: é lá que mora o que é da
  // categoria (aviso no cardápio, nome, montador, pausar, excluir, arrastar,
  // "+ item"). A tabela plana virou a outra vista (abas, ações em massa).
  const porTabela = params.get('visao') === 'tabela';
  const mudarParam = useCallback((chave: string, valor: string, padrao: string) => {
    setParams((atual) => {
      const novo = new URLSearchParams(atual);
      if (!valor || valor === padrao) novo.delete(chave);
      else novo.set(chave, valor);
      return novo;
    }, { replace: true });
  }, [setParams]);
  const setBusca = useCallback((v: string) => mudarParam('busca', v, ''), [mudarParam]);
  const setAba = useCallback((v: EstadoDoProduto) => mudarParam('estado', v, 'todos'), [mudarParam]);
  const setCategoriaFiltro = useCallback((v: string) => mudarParam('categoria', v, ''), [mudarParam]);
  const setVisao = useCallback((v: Visao) => mudarParam('visao', v, 'categorias'), [mudarParam]);

  const onError = useCallback((e: unknown) => {
    console.error(e);
    const detalhe =
      (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
      (e as Error)?.message;
    toast.error(detalhe ? `Erro ao salvar: ${detalhe}` : 'Erro ao salvar');
  }, []);

  // Categorias + tipos em fetch manual; produtos por useProducts (cache por loja).
  const [carregandoCategorias, setCarregandoCategorias] = useState(true);
  const carregarCategorias = async () => {
    setCarregandoCategorias(true);
    try {
      const [cats, pt] = await Promise.all([storesApi.getCategories(sid), storesApi.getProductTypes(sid)]);
      setCategories(Array.isArray(cats) ? cats : (cats?.results ?? []));
      setProductTypes(Array.isArray(pt) ? pt : (pt?.results ?? []));
    } catch (e) {
      onError(e);
    } finally {
      setCarregandoCategorias(false);
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void carregarCategorias(); }, [storeId]);

  useEffect(() => {
    if (productsQuery.data) setProducts((productsQuery.data.results ?? []) as unknown as Product[]);
  }, [productsQuery.data]);

  const abrirProduto = useCallback(
    (p: { id: string | number }) => setEditando(products.find((x) => x.id === p.id) ?? (p as Product)),
    [products],
  );

  // `?abrir=<id>`: link direto (e a antiga página do produto, que redireciona
  // para cá). Abre quando a lista chega e sai da URL.
  const abrirNaUrl = params.get('abrir');
  useEffect(() => {
    if (!abrirNaUrl || !productsQuery.data) return;
    // Da consulta, não do estado: no primeiro render com dados o estado
    // `products` ainda está vazio (é semeado num efeito).
    const lista = (productsQuery.data.results ?? []) as unknown as Product[];
    const alvo = lista.find((p) => String(p.id) === abrirNaUrl);
    if (alvo) setEditando(alvo);
    mudarParam('abrir', '', '');
  }, [abrirNaUrl, productsQuery.data, mudarParam]);

  const mut = useInlineProductMutations({ products, setProducts, onError });
  const { onDragEnd } = useProductReorder({ products, setProducts, categories, setCategories, onError });
  const [ConfirmDialog, confirmar] = useConfirm();
  const [ConfirmaExclusao, excluirProduto] = useExcluirProduto();

  // ── Recortes ─────────────────────────────────────────────────────────────
  // Ordem do cardápio (categoria, depois a ordem do item): a lista se lê como
  // o cliente vê, mesmo sem a caixa por categoria.
  const grupos = useMemo(() => groupProducts(products, categories), [products, categories]);
  const naOrdem = useMemo(() => grupos.flatMap((g) => g.products), [grupos]);
  const nomeDaCategoria = useMemo(() => {
    const porId = new Map(categories.map((c) => [c.id, c.name]));
    return (id: string | null | undefined) => (id ? porId.get(id) ?? null : null);
  }, [categories]);

  const daCategoria = useMemo(() => {
    if (!categoriaFiltro) return naOrdem;
    if (categoriaFiltro === 'sem') return naOrdem.filter((p) => !p.category);
    return naOrdem.filter((p) => p.category === categoriaFiltro);
  }, [naOrdem, categoriaFiltro]);

  const termo = busca.trim().toLowerCase();
  const daBusca = useMemo(
    () => (termo ? daCategoria.filter((p) => p.name.toLowerCase().includes(termo)) : daCategoria),
    [daCategoria, termo],
  );
  const visiveis = useMemo(() => filtrarPorEstado(daBusca, aba), [daBusca, aba]);

  // Por categoria, a busca recorta os itens dentro de cada categoria; com
  // busca, categoria sem nenhum item que case sai da tela.
  const gruposVisiveis = useMemo(() => {
    if (!termo) return grupos;
    return grupos
      .map((g) => ({ ...g, products: g.products.filter((p) => p.name.toLowerCase().includes(termo)) }))
      .filter((g) => g.products.length > 0);
  }, [grupos, termo]);

  // As contagens das abas são do cardápio inteiro (a régua dos números de
  // antes); a busca e a categoria recortam o que a aba mostra.
  const numeros = useMemo(() => numerosDoCardapio(products), [products]);
  const abas: AbaDeVisao<EstadoDoProduto>[] = useMemo(() => [
    { id: 'todos', rotulo: 'Todos', contagem: numeros.cadastrados },
    { id: 'no_ar', rotulo: 'No ar', contagem: numeros.ativos },
    { id: 'pausados', rotulo: 'Pausados', contagem: numeros.pausados },
    { id: 'sem_estoque', rotulo: 'Sem estoque', contagem: numeros.semEstoque, tom: 'perigo' },
    { id: 'acabando', rotulo: 'Acabando', contagem: products.filter(estaAcabando).length, tom: 'atencao' },
    { id: 'sem_foto', rotulo: 'Sem foto', contagem: products.filter((p) => !fotoDoProduto(p)).length, tom: 'atencao' },
  ], [numeros, products]);

  // Do bloco "O que pede atenção" ficam só os dois avisos que nenhuma aba
  // mostra: item ativo que o cliente não vê (sem categoria ativa) e sem preço.
  const avisos = useMemo(
    () => insightsDeCardapio(products as never, categories).filter((i) => i.chave === 'orfaos' || i.chave === 'sem_preco'),
    [products, categories],
  );

  // ── Estado da tela ───────────────────────────────────────────────────────
  const estado = estadoDoCardapio({
    temDados: productsQuery.data !== undefined,
    buscando: productsQuery.isFetching || (carregandoCategorias && categories.length === 0),
    falhou: productsQuery.isError,
    quantidade: products.length,
  });

  // ── Ações ────────────────────────────────────────────────────────────────
  const duplicar = useCallback(async (alvo: Product) => {
    try {
      const data = (await storesApi.duplicateProduct(String(alvo.id))) as unknown as Product;
      setProducts((ps) => [...ps, data]);
      toast.success(`"${alvo.name}" duplicado`);
    } catch {
      toast.error('Não foi possível duplicar o produto');
    }
  }, []);

  const excluir = useCallback(async (alvo: Product) => {
    if (await excluirProduto(alvo)) setProducts((ps) => ps.filter((p) => p.id !== alvo.id));
  }, [excluirProduto]);

  const acoesDaLinha = useMemo(() => ({
    onAbrir: abrirProduto,
    onAtivar: mut.setStatus,
    onDestacar: mut.setFeatured,
    onPausa: mut.setPausa,
    onDuplicar: duplicar,
    onExcluir: excluir,
  }), [abrirProduto, mut.setStatus, mut.setFeatured, mut.setPausa, duplicar, excluir]);

  // O modo organizar segue com as linhas de antes (arrastar, preço e estoque na linha).
  const rowHandlers = useMemo(() => ({
    onOpen: abrirProduto,
    onStock: mut.setStock,
    onPrice: mut.setPrice,
    onStatus: mut.setStatus,
    onFeatured: mut.setFeatured,
    onPause: mut.setPausa,
    onMenuAction: (id: string, acao: string) => {
      const alvo = products.find((p) => p.id === id);
      if (!alvo) return;
      if (acao === 'edit') abrirProduto(alvo);
      else if (acao === 'duplicate') void duplicar(alvo);
      else if (acao === 'delete') void excluir(alvo);
    },
  }), [abrirProduto, mut.setStock, mut.setPrice, mut.setStatus, mut.setFeatured, mut.setPausa, products, duplicar, excluir]);

  // Pausar/ativar em massa: o mesmo PATCH de status da linha, um por item (o
  // backend não tem rota em lote para produto). Otimista e com reversão por
  // item, como na linha.
  const mudarEmMassa = async (marcados: Product[], ativo: boolean, limpar: () => void) => {
    const alvo = marcados.filter((p) => (p.status === 'active') !== ativo);
    await Promise.all(alvo.map((p) => mut.setStatus(p.id, ativo)));
    toast.success(
      `${alvo.length} ${alvo.length === 1 ? 'produto' : 'produtos'} ${ativo ? 'no cardápio' : 'fora do cardápio'}`,
    );
    limpar();
  };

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
      await carregarCategorias();
    } catch (e) {
      onError(e);
    } finally {
      setAddCatSaving(false);
    }
  };

  const acoesDaCategoria: AcoesDaCategoria = {
    onPausar: async (g: CategoryGroup, ativa: boolean) => {
      if (!g.id) return;
      try {
        await storesApi.updateCategory(g.id, { is_active: ativa });
        setCategories((cs) => cs.map((c) => (c.id === g.id ? { ...c, is_active: ativa } : c)));
      } catch (e) {
        onError(e);
      }
    },
    onRenomear: async (g, name) => {
      if (!g.id) return;
      try {
        await storesApi.updateCategory(g.id, { name });
        setCategories((cs) => cs.map((c) => (c.id === g.id ? { ...c, name } : c)));
      } catch (e) {
        onError(e);
      }
    },
    onAviso: async (g, aviso) => {
      if (!g.id) return;
      try {
        await storesApi.updateCategory(g.id, { aviso });
        setCategories((cs) => cs.map((c) => (c.id === g.id ? { ...c, aviso } : c)));
        toast.success(aviso ? 'Aviso no cardápio' : 'Aviso removido');
      } catch (e) {
        onError(e);
      }
    },
    onExcluir: async (g) => {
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
    },
    onMontador: (g) => {
      const cat = categories.find((c) => c.id === g.id);
      if (cat) setMontadorCat(cat);
    },
    onNovoItem: (catId) => setNovoProduto({ category: catId }),
  };

  const baixarPdf = () => {
    abrirCardapioPdf().catch((erro) => toast.error(`Não foi possível gerar o PDF: ${getErrorMessage(erro)}`));
  };

  useAtalho('n', () => setNovoProduto({}), { descricao: 'Novo produto' });

  // ── Peças ────────────────────────────────────────────────────────────────
  const opcoesDeCategoria = [
    ...[...categories].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).map((c) => ({ valor: c.id, rotulo: c.name })),
    ...(products.some((p) => !p.category) ? [{ valor: 'sem', rotulo: 'Sem categoria' }] : []),
  ];

  const vazioDaAba = (() => {
    if (categoriaFiltro || aba !== 'todos') {
      return {
        titulo: aba === 'sem_estoque' ? 'Nada sem estoque' : aba === 'acabando' ? 'Nenhum item acabando' : aba === 'sem_foto' ? 'Todos têm foto' : 'Nenhum produto aqui',
        icone: <MagnifyingGlassIcon className="h-8 w-8" />,
        acao: (
          <Button variant="outline" size="sm" onClick={() => { setAba('todos'); setCategoriaFiltro(''); }}>
            Ver todos
          </Button>
        ),
      };
    }
    return { titulo: 'Nenhum produto ainda', acao: <Button onClick={() => setNovoProduto({})}>Novo produto</Button> };
  })();

  const maisAcoes = (
    <RowActions
      rotulo="Mais ações do cardápio"
      acoes={[
        { rotulo: 'Nova categoria', onClick: () => setAddCatOpen(true) },
        { rotulo: 'Reajustar preços', onClick: () => setReajusteAberto(true) },
        // Informativos não ganhou item no menu (trava de destinos, 03/10): o
        // aviso aparece no cardápio, então a porta de entrada é daqui.
        { rotulo: 'Avisos no cardápio', onClick: () => navegar('/marketing/informativos') },
        { rotulo: 'Importar planilha', onClick: () => navegar('/cardapio/importar') },
        { rotulo: 'Baixar PDF', onClick: baixarPdf },
      ]}
    />
  );

  return (
    <PageShell
      titulo="Produtos"
      className="pb-24"
      acoes={
        <>
          {maisAcoes}
          <Button onClick={() => setNovoProduto({})} leftIcon={<PlusIcon className="h-4 w-4" />} title="Novo produto (atalho: N)">
            Novo produto
          </Button>
        </>
      }
      filtros={estado === 'vazio' ? undefined : (
        <div className="flex flex-wrap items-center gap-2">
          <FiltroRapido<Visao>
            rotulo="Vista"
            valor={porTabela ? 'tabela' : 'categorias'}
            onChange={setVisao}
            opcoes={[{ valor: 'categorias', rotulo: 'Categorias' }, { valor: 'tabela', rotulo: 'Tabela' }]}
          />
          {/* A tabela traz a própria barra de busca. */}
          {!porTabela && (
            <SearchInput
              aria-label="Buscar produto"
              size="sm"
              placeholder="Buscar produto"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="w-full sm:w-72"
            />
          )}
        </div>
      )}
    >
      {ConfirmDialog}
      {ConfirmaExclusao}

      {estado === 'vazio' ? (
        /* O momento de ativação do cliente novo: o importador resolve a maior
           fatia da implantação. */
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
              <Button onClick={() => navegar('/cardapio/importar')}>Importar planilha</Button>
              <Button variant="outline" onClick={() => setNovoProduto({})}>Cadastrar um produto</Button>
            </div>
          }
        />
      ) : (
        <>
          {podeDesfazerReajuste && (
            <Aviso
              tom="info"
              titulo="Reajuste de preços aplicado"
              acao={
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
              }
            />
          )}
          {estado === 'lista' && avisos.map((a) => (
            <Aviso key={a.chave} tom="atencao" titulo={a.titulo}>{a.valor}</Aviso>
          ))}

          {estado === 'carregando' ? (
            <EsqueletoDe molde="tabela" linhas={8} colunas={6} rotulo="Carregando o cardápio…" />
          ) : !porTabela && estado === 'falhou' ? (
            <FalhaAoCarregar
              titulo="Não foi possível carregar o cardápio"
              descricao="Seus produtos continuam salvos."
              onTentarDeNovo={() => void productsQuery.refetch()}
            />
          ) : !porTabela ? (
            gruposVisiveis.length ? (
              <OrganizarCardapio grupos={gruposVisiveis} rowHandlers={rowHandlers} onDragEnd={onDragEnd} acoes={acoesDaCategoria} />
            ) : (
              <EmptyState
                icone={<MagnifyingGlassIcon className="h-8 w-8" />}
                titulo="Nenhum produto com esse nome"
                acao={<Button variant="outline" size="sm" onClick={() => setBusca('')}>Limpar busca</Button>}
              />
            )
          ) : (
            <TabelaDeProdutos
              produtos={estado === 'lista' ? visiveis : []}
              abas={abas}
              aba={aba}
              onMudarAba={setAba}
              busca={busca}
              onBuscar={setBusca}
              filtros={
                <Select
                  rotuloOculto="Categoria"
                  vazio="Todas as categorias"
                  opcoes={opcoesDeCategoria}
                  valor={categoriaFiltro}
                  onMudar={setCategoriaFiltro}
                  className="w-full sm:w-56"
                />
              }
              nomeDaCategoria={nomeDaCategoria}
              acoes={acoesDaLinha}
              falhou={estado === 'falhou'}
              onTentarDeNovo={() => void productsQuery.refetch()}
              vazio={vazioDaAba}
              acoesEmMassa={(marcados, limpar) => (
                <>
                  <Button size="sm" variant="outline" onClick={() => void mudarEmMassa(marcados, false, limpar)}>
                    Pausar
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void mudarEmMassa(marcados, true, limpar)}>
                    Ativar
                  </Button>
                </>
              )}
            />
          )}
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
              await storesApi.updateCategory(montadorCat.id, config as Parameters<typeof storesApi.updateCategory>[1]);
              setCategories((cs) => cs.map((c) => (c.id === montadorCat.id ? { ...c, ...config } : c)));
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
      {novoProduto !== null && (
        <ProductFormModal
          isOpen
          product={novoProduto}
          categories={categories}
          flatProducts={[]}
          storeId={sid}
          productTypes={productTypes}
          onClose={() => setNovoProduto(null)}
          onSaved={() => { void productsQuery.refetch(); void carregarCategorias(); }}
        />
      )}
      {editando && (
        <ProductFormModal
          isOpen
          // A lista usa o `Product` do serviço antigo; o modal, o `StoreProduct`
          // (mesmo objeto da API) — o cast é o mesmo de antes de 15/12.
          product={editando as unknown as ProductFormModalProps['product']}
          categories={categories}
          // As setas ‹ › andam na ordem do cardápio (categoria, depois o item).
          flatProducts={naOrdem as unknown as ProductFormModalProps['flatProducts']}
          storeId={sid}
          productTypes={productTypes}
          onClose={() => setEditando(null)}
          // O modal reabre lendo o produto da LISTA: sem rebuscar, o preço
          // "de/por" salvo voltava velho ao reabrir (01/12).
          onSaved={() => { void productsQuery.refetch(); void carregarCategorias(); }}
          onExcluir={async () => {
            if (await excluirProduto(editando)) {
              setProducts((ps) => ps.filter((p) => p.id !== editando.id));
              setEditando(null);
            }
          }}
        />
      )}
    </PageShell>
  );
};
