/**
 * Página do produto — `/stores/:loja/products/:productId` (molde M6, 14/12).
 *
 * Substitui o modal de 7 abas para EDITAR (criar continua no modal do Novo
 * produto: variações e receita precisam do produto gravado). Três colunas:
 *   - partes (âncoras, com o ponto do que mudou e o aviso do que falta);
 *   - as seções numa página só, de cima a baixo;
 *   - a coluna de contexto: o card como o cliente vê, preço, estado, estoque.
 * Um salvar só (BarraDeSalvar: aparece com alteração, Ctrl+S, pergunta antes
 * de sair). O produto tem link próprio — dá para mandar num grupo, abrir de
 * uma campanha, voltar com F5.
 *
 * Dados: os MESMOS do modal — o produto sai da lista (`useProducts`, já em
 * cache quando se vem da lista), categorias e tipos de `storesApi`.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronLeftIcon, ChevronRightIcon, CubeIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

import {
  BarraDeSalvar,
  Button,
  ColunaDeContexto,
  EmptyState,
  EsqueletoDe,
  FalhaAoCarregar,
  PageShell,
  RowActions,
  SeloDeEstado,
  useAtalho,
} from '../../../components/ui';
import { PaywallModal } from '../../../components/billing/PaywallModal';
import * as storesApi from '../../../services/storesApi';
import type { StoreCategory, StoreProduct, StoreProductType } from '../../../services/storesApi';
import { useStore } from '../../../hooks/useStore';
import { useProducts } from '../../../hooks/queries/useProducts';
import { useSecaoVisivel } from '../../../hooks/useSecaoVisivel';
import { cn } from '../../../utils/cn';
import { formatCurrency } from '../../../utils/formatters';
import { estadoDaLista } from '../../../utils/estadoDaLista';
import { groupProducts } from '../hooks/useProductsGrouped';
import { useExcluirProduto } from '../hooks/useExcluirProduto';
import { lerSelos, sugestoesDeSelos } from '../SelosDoProduto';
import { seloDoProduto } from '../seloDoProduto';
import type { AbaDoProduto } from '../validarProduto';
import type { Product } from '../../../services/products';
import { useFormularioDoProduto } from './useFormularioDoProduto';
import { PreviaDoProduto } from './PreviaDoProduto';
import { PREFIXO_DA_SECAO, SECOES } from './partesDoProduto';
import {
  SecaoBasico,
  SecaoEstoque,
  SecaoFoto,
  SecaoGoogle,
  SecaoNutricao,
  SecaoPreco,
  SecaoVariacoes,
} from './SecoesDoProduto';

/** Quais campos moram em qual seção — para o ponto de "alterado" nas partes. */
const SECAO_DO_CAMPO: Record<string, AbaDoProduto> = {
  name: 'basic', description: 'basic', short_description: 'basic', sku: 'basic', barcode: 'basic',
  category: 'basic', product_type: 'basic', type_attributes: 'basic', attributes: 'basic', featured: 'basic',
  price: 'pricing', compare_at_price: 'pricing', cost_price: 'pricing', promo_price: 'pricing', promo_weekday: 'pricing', is_brinde: 'pricing',
  status: 'inventory', track_stock: 'inventory', stock_quantity: 'inventory', low_stock_threshold: 'inventory',
  allow_backorder: 'inventory', pausar_ao_zerar: 'inventory', regras_de_venda: 'inventory',
  main_image: 'media', main_image_url: 'media',
  meta_title: 'seo', meta_description: 'seo',
};

const irParaSecao = (id: AbaDoProduto) =>
  document.getElementById(`${PREFIXO_DA_SECAO}${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

export const ProdutoPage: React.FC = () => {
  const { productId = '', storeId: lojaDaUrl = '' } = useParams();
  const { storeId } = useStore();
  const navegar = useNavigate();
  const cliente = useQueryClient();
  const sid = storeId ?? '';
  const listaDaLoja = `/stores/${lojaDaUrl}/products`;

  // ── Dados (os mesmos do modal) ───────────────────────────────────────────
  const productsQuery = useProducts(sid || undefined);
  const [categorias, setCategorias] = useState<StoreCategory[]>([]);
  const [tipos, setTipos] = useState<StoreProductType[]>([]);
  useEffect(() => {
    if (!sid) return;
    let vivo = true;
    Promise.all([storesApi.getCategories(sid), storesApi.getProductTypes(sid)])
      .then(([cats, pt]) => {
        if (!vivo) return;
        setCategorias(Array.isArray(cats) ? cats : (cats?.results ?? []));
        setTipos(Array.isArray(pt) ? pt : (pt?.results ?? []));
      })
      .catch(() => { /* a categoria fica sem nome; o resto da página segue */ });
    return () => { vivo = false; };
  }, [sid]);

  const todos = useMemo(
    () => (productsQuery.data?.results ?? []) as unknown as StoreProduct[],
    [productsQuery.data],
  );
  // Anterior/próximo na ordem do cardápio (categoria, depois a ordem do item).
  const naOrdem = useMemo(
    () => groupProducts(todos as unknown as Product[], categorias).flatMap((g) => g.products) as unknown as StoreProduct[],
    [todos, categorias],
  );
  const produto = useMemo(() => todos.find((p) => String(p.id) === productId) ?? null, [todos, productId]);
  const indice = naOrdem.findIndex((p) => String(p.id) === productId);
  const anterior = indice > 0 ? naOrdem[indice - 1] : null;
  const proximo = indice >= 0 && indice < naOrdem.length - 1 ? naOrdem[indice + 1] : null;

  const estado = estadoDaLista({
    temDados: productsQuery.data !== undefined,
    buscando: productsQuery.isFetching,
    falhou: productsQuery.isError,
    quantidade: produto ? 1 : 0,
  });

  const recarregar = useCallback(() => {
    void cliente.invalidateQueries({ queryKey: ['products', sid] });
  }, [cliente, sid]);

  const f = useFormularioDoProduto(produto, sid, recarregar);
  const [ConfirmaExclusao, excluirProduto] = useExcluirProduto();

  // ── Partes (âncoras à esquerda) ──────────────────────────────────────────
  const secoes = SECOES;
  const secaoNaTela = useSecaoVisivel(secoes.map((s) => s.id), PREFIXO_DA_SECAO) as AbaDoProduto | null;
  const secoesAlteradas = useMemo(() => new Set(f.alterados.map((c) => SECAO_DO_CAMPO[c]).filter(Boolean)), [f.alterados]);
  const secoesComErro = useMemo(() => new Set(f.erros.map((e) => e.aba)), [f.erros]);

  const nomeRef = useRef<HTMLInputElement>(null);
  const salvar = useCallback(async () => {
    const erro = await f.salvar();
    if (erro) {
      irParaSecao(erro.aba);
      if (erro.campo === 'name') nomeRef.current?.focus();
    }
  }, [f]);

  // J/K: produto anterior/próximo, como a gaveta das listas. Com alteração,
  // a troca passa pela proteção de saída (vai pelo clique no link).
  const linkAnterior = useRef<HTMLAnchorElement>(null);
  const linkProximo = useRef<HTMLAnchorElement>(null);
  useAtalho('k', () => linkAnterior.current?.click(), { descricao: 'Produto anterior', ativo: Boolean(anterior) });
  useAtalho('j', () => linkProximo.current?.click(), { descricao: 'Próximo produto', ativo: Boolean(proximo) });

  const duplicar = async () => {
    if (!produto) return;
    try {
      const novo = await storesApi.duplicateProduct(String(produto.id));
      toast.success(`"${produto.name}" duplicado`);
      recarregar();
      navegar(`${listaDaLoja}/${novo.id}`);
    } catch {
      toast.error('Não foi possível duplicar o produto');
    }
  };
  const excluir = async () => {
    if (produto && (await excluirProduto(produto))) {
      recarregar();
      navegar(listaDaLoja, { replace: true });
    }
  };

  const sugestoes = useMemo(
    () => sugestoesDeSelos(todos.flatMap((p) => lerSelos(p.attributes as Record<string, unknown> | undefined))),
    [todos],
  );

  // ── Estados da tela ──────────────────────────────────────────────────────
  if (estado === 'carregando' || (estado === 'vazio' && productsQuery.isFetching)) {
    return (
      <PageShell titulo="Produto" trilha={[{ rotulo: 'Cardápio' }, { rotulo: 'Produtos', href: listaDaLoja }, { rotulo: 'Produto' }]}>
        <EsqueletoDe molde="editor" rotulo="Carregando o produto" />
      </PageShell>
    );
  }
  if (estado === 'falhou') {
    return (
      <PageShell titulo="Produto" trilha={[{ rotulo: 'Cardápio' }, { rotulo: 'Produtos', href: listaDaLoja }, { rotulo: 'Produto' }]}>
        <FalhaAoCarregar
          titulo="Não foi possível carregar o produto"
          descricao="Ele continua salvo."
          onTentarDeNovo={() => void productsQuery.refetch()}
        />
      </PageShell>
    );
  }
  if (produto && !f.form) {
    return (
      <PageShell titulo={produto.name} trilha={[{ rotulo: 'Cardápio' }, { rotulo: 'Produtos', href: listaDaLoja }, { rotulo: produto.name }]}>
        <EsqueletoDe molde="editor" rotulo="Carregando o produto" />
      </PageShell>
    );
  }
  if (!produto || !f.form) {
    return (
      <PageShell titulo="Produto" trilha={[{ rotulo: 'Cardápio' }, { rotulo: 'Produtos', href: listaDaLoja }, { rotulo: 'Produto' }]}>
        <EmptyState
          icone={<CubeIcon className="h-8 w-8" />}
          titulo="Produto não encontrado"
          descricao="Pode ter sido excluído ou ser de outra loja."
          acao={<Button onClick={() => navegar(listaDaLoja)}>Ver os produtos</Button>}
        />
      </PageShell>
    );
  }

  const form = f.form;
  const selo = seloDoProduto({ ...produto, status: form.status, track_stock: form.track_stock, stock_quantity: form.stock_quantity, low_stock_threshold: form.low_stock_threshold });
  const nomeDaCategoria = categorias.find((c) => c.id === form.category)?.name;
  const preco = Number(form.price) || 0;

  return (
    <PageShell
      // Respiro no fim: a barra de salvar e a bolinha do WhatsApp não cobrem a última seção.
      className="pb-28"
      titulo={form.name.trim() || produto.name}
      selo={<SeloDeEstado tone={selo.tone} ponto>{selo.rotulo}</SeloDeEstado>}
      trilha={[{ rotulo: 'Cardápio' }, { rotulo: 'Produtos', href: listaDaLoja }, { rotulo: produto.name }]}
      acoes={
        <>
          {indice >= 0 && (
            <nav aria-label="Outros produtos" className="flex items-center gap-1">
              <span className="px-1 text-caption tabular-nums text-fg-muted-token">{indice + 1} de {naOrdem.length}</span>
              <LinkDeProduto para={anterior && `${listaDaLoja}/${anterior.id}`} rotulo="Produto anterior (K)" refDoLink={linkAnterior}>
                <ChevronLeftIcon className="h-4 w-4" aria-hidden />
              </LinkDeProduto>
              <LinkDeProduto para={proximo && `${listaDaLoja}/${proximo.id}`} rotulo="Próximo produto (J)" refDoLink={linkProximo}>
                <ChevronRightIcon className="h-4 w-4" aria-hidden />
              </LinkDeProduto>
            </nav>
          )}
          <RowActions
            rotulo={`Mais ações de ${produto.name}`}
            acoes={[
              { rotulo: 'Duplicar', onClick: () => void duplicar() },
              { rotulo: 'Excluir produto', onClick: () => void excluir(), destrutiva: true },
            ]}
          />
        </>
      }
    >
      {ConfirmaExclusao}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[11rem_minmax(0,1fr)_22rem]">
        {/* ── Partes ── */}
        <nav aria-label="Partes do produto" className="hidden xl:sticky xl:top-4 xl:flex xl:flex-col xl:gap-0.5">
          {secoes.map((s) => {
            const ativa = s.id === (secaoNaTela ?? 'basic');
            const comErro = secoesComErro.has(s.id);
            return (
              <button
                key={s.id}
                type="button"
                aria-current={ativa ? 'true' : undefined}
                onClick={() => irParaSecao(s.id)}
                className={cn(
                  'flex min-h-10 items-center gap-2 rounded-lg px-3 text-left text-body transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                  ativa ? 'bg-surface-2 font-medium text-fg-token' : 'text-fg-muted-token hover:bg-bg-hover hover:text-fg-token',
                )}
              >
                <span className="flex-1 truncate">{s.rotulo}</span>
                {comErro ? (
                  <span className="h-1.5 w-1.5 shrink-0 rounded-pill bg-[var(--danger)]" aria-label="Falta corrigir" title="Falta corrigir" />
                ) : secoesAlteradas.has(s.id) ? (
                  <span className="h-1.5 w-1.5 shrink-0 rounded-pill bg-brand" aria-label="Alterado, ainda não salvo" title="Alterado, ainda não salvo" />
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* ── Seções ── */}
        <div className="flex min-w-0 flex-col gap-4">
          <SecaoBasico
            form={form}
            mudar={f.mudar}
            erros={f.erros}
            categorias={categorias}
            tipos={tipos}
            sugestoesDeSelos={sugestoes}
            nomeRef={nomeRef}
          />
          <SecaoPreco form={form} mudar={f.mudar} erros={f.erros} />
          <SecaoEstoque form={form} mudar={f.mudar} erros={f.erros} statusGravado={produto.status} />
          <SecaoVariacoes produto={produto} />
          <SecaoFoto
            form={form}
            mudar={f.mudar}
            previa={f.previa}
            onEscolher={(arquivo) => void f.escolherImagem(arquivo)}
            onRemover={f.removerImagem}
            onInvalido={() => toast.error('Escolha uma imagem (JPG, PNG ou WebP)')}
          />
          <SecaoGoogle form={form} mudar={f.mudar} />
          <SecaoNutricao produtoId={String(produto.id)} storeId={sid} />

          <BarraDeSalvar
            quantidade={f.alterados.length}
            salvando={f.salvando}
            onSalvar={() => void salvar()}
            onDescartar={f.descartar}
            // No celular a coluna de contexto vira barra fixa no pé: a de salvar sobe acima dela.
            className="max-lg:bottom-28"
          />
        </div>

        {/* ── Contexto: como o cliente vê ── */}
        <ColunaDeContexto
          titulo="Como o cliente vê"
          selo={<SeloDeEstado tone={selo.tone} ponto>{selo.rotulo}</SeloDeEstado>}
          resumo={<><span className="text-fg-muted-token">Preço</span> <strong className="tabular-nums">{formatCurrency(preco)}</strong></>}
          linhas={[
            { rotulo: 'Preço', valor: formatCurrency(preco), vazio: preco <= 0, onClick: () => irParaSecao('pricing'), dica: 'Ir para Preço' },
            { rotulo: 'Categoria', valor: nomeDaCategoria ?? 'Sem categoria', vazio: !nomeDaCategoria, onClick: () => irParaSecao('basic'), dica: 'Ir para Básico' },
            {
              rotulo: 'Estoque',
              valor: form.track_stock ? `${Number(form.stock_quantity ?? 0)} un.` : 'Sem controle',
              vazio: !form.track_stock,
              onClick: () => irParaSecao('inventory'),
              dica: 'Ir para Estoque e venda',
            },
          ]}
        >
          <PreviaDoProduto form={form} foto={f.previa} />
        </ColunaDeContexto>
      </div>

      <PaywallModal open={!!f.paywall} message={f.paywall ?? ''} onClose={f.fecharPaywall} />
    </PageShell>
  );
};

/** Seta de anterior/próximo: link de verdade (a proteção de saída segura o clique). */
const LinkDeProduto: React.FC<{
  para: string | null;
  rotulo: string;
  refDoLink: React.Ref<HTMLAnchorElement>;
  children: React.ReactNode;
}> = ({ para, rotulo, refDoLink, children }) => {
  const classe = 'inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border-token text-fg-muted-token';
  if (!para) {
    return (
      <span aria-disabled="true" aria-label={rotulo} className={cn(classe, 'opacity-40')}>
        {children}
      </span>
    );
  }
  return (
    <Link
      ref={refDoLink}
      to={para}
      aria-label={rotulo}
      title={rotulo}
      className={cn(classe, 'transition-colors hover:bg-bg-hover hover:text-fg-token focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand')}
    >
      {children}
    </Link>
  );
};

export default ProdutoPage;
