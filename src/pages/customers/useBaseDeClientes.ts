/**
 * A base de clientes inteira da loja + os pedidos do quadro.
 *
 * As abas por ritmo contam a BASE, não a página: "Parando 4" tem de ser 4
 * entre todos os cadastros. O servidor devolve por cliente `dias_sem_comprar`
 * e `intervalo_de_costume`, mas não agrega por ritmo (só a régua fixa de
 * `stats.segmentos`); então a base vem em lotes de 500 — o teto do servidor —
 * e é repartida no navegador (`ritmoDaBase`). Quase toda loja cabe num lote.
 *
 * Nada aqui muda serviço ou hook existente: o primeiro lote É o
 * `useCustomers` (mesma chave de cache), os seguintes usam a mesma chave com
 * outra página, e o quadro é o mesmo `getOrders({ quadro: 1 })` da Central de
 * pedidos.
 *
 * Os pedidos do quadro existem para uma coisa: quem tem pedido em aberto (ou
 * entregue hoje) não é "Nunca comprou", mesmo que o servidor ainda não conte
 * o pedido por não estar pago.
 */
import { useMemo } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';

import { useCustomers } from '../../hooks/queries/useCustomers';
import { getCustomers, getOrders, type StoreCustomer, type StoreOrder } from '../../services/storesApi';

/** `max_page_size` do `StoreOperationsPagination` no servidor. */
export const LOTE_DA_BASE = 500;
/** 10.000 cadastros. Acima disso a contagem cobre só os primeiros. */
export const LOTES_NO_MAXIMO = 20;

export interface BaseDeClientes {
  clientes: StoreCustomer[];
  /** `count` do servidor: quantos cadastros a loja tem. */
  total: number;
  /** Todos os lotes chegaram ao menos uma vez. */
  temDados: boolean;
  buscando: boolean;
  falhou: boolean;
  /** A loja passou do teto: abas e resumo contam só os primeiros lotes. */
  cortada: boolean;
  pedidosDoQuadro: StoreOrder[];
  refetch: () => void;
}

const SEM_PEDIDOS: StoreOrder[] = [];

export function useBaseDeClientes(loja: string | null | undefined): BaseDeClientes {
  const primeira = useCustomers(loja, '', 1, LOTE_DA_BASE);
  const total = primeira.data?.count ?? 0;
  const lotes = Math.min(LOTES_NO_MAXIMO, Math.ceil(total / LOTE_DA_BASE));

  const demais = useQueries({
    queries: Array.from({ length: Math.max(0, lotes - 1) }, (_, i) => ({
      // A chave do `useCustomers` (loja, busca, página, tamanho, segmento):
      // o "atualizar" e a invalidação de ['customers'] valem para todos.
      queryKey: ['customers', loja, '', i + 2, LOTE_DA_BASE, null],
      queryFn: () => getCustomers({ store: loja ?? undefined, page: i + 2, page_size: LOTE_DA_BASE }),
      enabled: Boolean(loja) && primeira.data !== undefined,
    })),
  });

  const quadro = useQuery({
    queryKey: ['orders', loja, 'quadro', 'clientes'],
    queryFn: () => getOrders({ store: loja ?? undefined, quadro: 1 }),
    enabled: Boolean(loja),
    // Pedido entra a toda hora; cinco minutos (o padrão) deixaria a Flávia
    // como "Nunca comprou" por tempo demais depois de pedir.
    staleTime: 60 * 1000,
  });

  // A lista só muda quando algum lote chega de novo — é isso que a mantém
  // estável para os `useMemo` da página (grupos, busca), em vez de um array
  // novo a cada render.
  const assinatura = [primeira.dataUpdatedAt, ...demais.map((d) => d.dataUpdatedAt)].join(',');
  const clientes = useMemo(() => {
    const vistos = new Set<string>();
    const lista: StoreCustomer[] = [];
    // Sem ordenação no servidor, dois lotes podem repetir alguém: fica a
    // primeira aparição.
    for (const lote of [primeira.data, ...demais.map((d) => d.data)]) {
      for (const c of lote?.results ?? []) {
        if (vistos.has(c.id)) continue;
        vistos.add(c.id);
        lista.push(c);
      }
    }
    return lista;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assinatura]);

  const refetchDosLotes = demais.map((d) => d.refetch);
  return {
    clientes,
    total,
    temDados: primeira.data !== undefined && demais.every((d) => d.data !== undefined),
    buscando: primeira.isFetching || demais.some((d) => d.isFetching),
    falhou: primeira.isError || demais.some((d) => d.isError),
    cortada: total > LOTE_DA_BASE * LOTES_NO_MAXIMO,
    pedidosDoQuadro: quadro.data?.results ?? SEM_PEDIDOS,
    refetch: () => {
      primeira.refetch();
      refetchDosLotes.forEach((r) => r());
      quadro.refetch();
    },
  };
}
