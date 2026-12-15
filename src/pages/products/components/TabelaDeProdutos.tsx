/**
 * A lista de produtos no molde M3 (14/12): foto, nome, categoria, estoque,
 * preço e estado numa linha de 44px; a linha abre a página do produto.
 *
 * Antes era uma caixa por categoria, cada linha com seis controles (arrastar,
 * preço editável, pausar, liga/desliga, estrela, menu) — a tela inteira era
 * controle e nada era leitura. Ficou na linha só o que se faz em pé, no meio
 * do serviço: pausar por um tempo. O resto mora no `⋯` e na página.
 */
import React from 'react';
import { PhotoIcon } from '@heroicons/react/24/outline';

import { RowActions, SeloDeEstado, TabelaIndexada, type AbaDeVisao, type TabelaIndexadaProps } from '../../../components/ui';
import PauseProductButton from '../../../components/products/PauseProductButton';
import { estaPausado, type EstadoDaPausa } from '../../../components/products/pausaDoProduto';
import type { Product } from '../../../services/products';
import { formatCurrency } from '../../../utils/formatters';
import { resumoDasRegras, type RegrasDeVenda } from '../regrasDeVenda';
import { fotoDoProduto, type EstadoDoProduto } from '../numerosDoCardapio';
import { seloDoProduto } from '../seloDoProduto';

/** Dinheiro com a unidade pequena e em tinta 2 (DIRECAO, regra 4). */
export const Preco: React.FC<{ valor: number | string | null | undefined; className?: string }> = ({ valor, className }) => (
  <span className={className}>
    <span className="text-caption text-fg-muted-token">R$</span>{' '}
    <span className="tabular-nums">{formatCurrency(valor ?? 0, { semSimbolo: true })}</span>
  </span>
);

export const FotoDoProduto: React.FC<{ produto: Product; tamanho?: 'linha' | 'grande' }> = ({ produto, tamanho = 'linha' }) => {
  const url = fotoDoProduto(produto);
  const caixa = tamanho === 'linha' ? 'h-9 w-9 rounded-lg' : 'h-full w-full';
  return url ? (
    <img src={url} alt="" loading="lazy" decoding="async" className={`${caixa} shrink-0 object-cover`} />
  ) : (
    <span
      className={`${caixa} flex shrink-0 items-center justify-center bg-surface-2 text-fg-muted-token`}
      title="Sem foto"
    >
      <PhotoIcon className={tamanho === 'linha' ? 'h-4 w-4' : 'h-10 w-10'} aria-hidden />
      <span className="sr-only">Sem foto</span>
    </span>
  );
};

export interface AcoesDaLinha {
  onAbrir: (p: Product) => void;
  onAtivar: (id: string, ativo: boolean) => void;
  onDestacar: (id: string, destaque: boolean) => void;
  onPausa: (id: string, estado: EstadoDaPausa) => void;
  onDuplicar: (p: Product) => void;
  onExcluir: (p: Product) => void;
}

interface Props
  extends Pick<
    TabelaIndexadaProps<Product, EstadoDoProduto>,
    'busca' | 'onBuscar' | 'filtros' | 'carregando' | 'falhou' | 'onTentarDeNovo' | 'vazio' | 'acoesEmMassa'
  > {
  produtos: Product[];
  abas: AbaDeVisao<EstadoDoProduto>[];
  aba: EstadoDoProduto;
  onMudarAba: (aba: EstadoDoProduto) => void;
  nomeDaCategoria: (id: string | null | undefined) => string | null;
  acoes: AcoesDaLinha;
}

export const TabelaDeProdutos: React.FC<Props> = ({
  produtos,
  abas,
  aba,
  onMudarAba,
  nomeDaCategoria,
  acoes,
  ...resto
}) => (
  <TabelaIndexada<Product, EstadoDoProduto>
    rotulo="Produtos"
    abas={abas}
    abaAtiva={aba}
    onMudarAba={onMudarAba}
    placeholderDaBusca="Buscar produto"
    itens={produtos}
    chave={(p) => String(p.id)}
    rotuloDaLinha={(p) => `Abrir ${p.name}`}
    onAbrir={acoes.onAbrir}
    chaveDaDensidade="produtos"
    falha={{ titulo: 'Não foi possível carregar o cardápio', descricao: 'Seus produtos continuam salvos.' }}
    colunas={[
      {
        chave: 'foto',
        cabecalho: 'Foto',
        classe: 'w-14',
        soNoDesktop: true,
        render: (p) => <FotoDoProduto produto={p} />,
      },
      {
        chave: 'nome',
        cabecalho: 'Produto',
        render: (p) => {
          const regras = resumoDasRegras((p as { regras_de_venda?: RegrasDeVenda }).regras_de_venda);
          const extra = [p.featured ? 'Destaque' : null, regras || null].filter(Boolean).join(' · ');
          // Uma linha só (44px): o que acompanha o nome vem ao lado, em tinta 2.
          return (
            <span className="flex min-w-0 items-baseline gap-2">
              <span className={`truncate font-medium ${p.status === 'active' ? 'text-fg-token' : 'text-fg-muted-token'}`}>{p.name}</span>
              {extra && <span className="shrink-0 truncate text-caption text-fg-muted-token">{extra}</span>}
            </span>
          );
        },
      },
      {
        chave: 'categoria',
        cabecalho: 'Categoria',
        classe: 'max-lg:hidden',
        // No celular o cartão fica com o que decide: nome, preço, estado, ações.
        soNoDesktop: true,
        render: (p) => {
          const nome = nomeDaCategoria(p.category);
          return <span className={nome ? 'text-fg-token' : 'text-fg-muted-token'}>{nome ?? 'Sem categoria'}</span>;
        },
      },
      {
        chave: 'estoque',
        cabecalho: 'Estoque',
        numero: true,
        soNoDesktop: true,
        classe: 'w-24 max-md:hidden',
        render: (p) =>
          p.track_stock ? (
            <span className="tabular-nums">{Number(p.stock_quantity ?? 0)}</span>
          ) : (
            <span className="text-fg-muted-token" title="Não controla estoque">—</span>
          ),
      },
      {
        chave: 'preco',
        cabecalho: 'Preço',
        numero: true,
        classe: 'w-28',
        render: (p) => <Preco valor={p.price} className="font-medium text-fg-token" />,
      },
      {
        chave: 'estado',
        cabecalho: 'Estado',
        classe: 'w-36',
        render: (p) => {
          const selo = seloDoProduto(p);
          return <SeloDeEstado tone={selo.tone} ponto>{selo.rotulo}</SeloDeEstado>;
        },
      },
      {
        chave: 'acoes',
        cabecalho: 'Ações',
        alinhamento: 'direita',
        classe: 'w-40',
        render: (p) => {
          const ativo = p.status === 'active';
          return (
            // A linha abre a página: clique nas ações não pode navegar junto.
            <span
              className="inline-flex items-center justify-end gap-1"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              role="presentation"
            >
              {/* Pausa por tempo só para o que está no ar: desligado já está
                  fora do cardápio e lá fica até alguém religar. */}
              {ativo && (
                <PauseProductButton
                  productId={p.id}
                  nome={p.name}
                  isPaused={estaPausado(p)}
                  pausadoAte={p.paused_until}
                  onChanged={(estado) => acoes.onPausa(p.id, estado)}
                />
              )}
              <RowActions
                rotulo={`Ações de ${p.name}`}
                acoes={[
                  { rotulo: 'Editar', onClick: () => acoes.onAbrir(p) },
                  { rotulo: ativo ? 'Tirar do cardápio' : 'Pôr no cardápio', onClick: () => acoes.onAtivar(p.id, !ativo) },
                  { rotulo: p.featured ? 'Tirar do destaque' : 'Destacar', onClick: () => acoes.onDestacar(p.id, !p.featured) },
                  { rotulo: 'Duplicar', onClick: () => acoes.onDuplicar(p) },
                  { rotulo: 'Excluir', onClick: () => acoes.onExcluir(p), destrutiva: true },
                ]}
              />
            </span>
          );
        },
      },
    ]}
    {...resto}
  />
);
