import { QueryClient, type QueryKey } from '@tanstack/react-query';

/**
 * Gravou → a tela mostra o estado real, sem F5.
 *
 * O cache do painel considera dados frescos por 5 min (`staleTime`). Até
 * 01/12 nenhuma gravação o avisava: o lojista mudava preço/pausa/cliente,
 * saía da tela, voltava, e ela remontava com o valor velho. Esta regra roda
 * no interceptor do axios, então vale para TODA escrita — inclusive as que
 * não passam por `useMutation`.
 *
 * Duas camadas:
 *  1. As chaves que a rota claramente afeta são invalidadas e, se estiverem
 *     na tela, rebuscadas na hora.
 *  2. Todo o resto é marcado como velho SEM rebuscar — custo zero agora, e a
 *     próxima tela que montar busca de novo em vez de confiar no cache.
 */

const PRODUTOS: QueryKey[] = [['products'], ['reports'], ['lotes']];
const PEDIDOS: QueryKey[] = [
  ['orders'], ['order-stats'], ['customers'], ['customer-stats'], ['cashback'],
  ['reports'], ['historico-pedidos'], ['historico-resumo'],
];
const CLIENTES: QueryKey[] = [['customers'], ['customer-stats'], ['cashback']];

const REGRAS: Array<[RegExp, QueryKey[]]> = [
  [/\/(products|categories|combos|product-types|nutrition|reajuste)/, PRODUTOS],
  [/\/(orders|pedidos|payments|99food|ifood)/, PEDIDOS],
  [/\/(customers|clientes)/, CLIENTES],
  [/\/(cashback|fidelidade|carteira)/, [['cashback'], ['customers']]],
  [/\/(avaliacoes|reviews)/, [['avaliacoes-home']]],
];

export function chavesAfetadas(url: string): QueryKey[] {
  const caminho = url.split('?')[0];
  const vistas = new Set<string>();
  const chaves: QueryKey[] = [];
  for (const [padrao, lista] of REGRAS) {
    if (!padrao.test(caminho)) continue;
    for (const k of lista) {
      const id = JSON.stringify(k);
      if (!vistas.has(id)) { vistas.add(id); chaves.push(k); }
    }
  }
  return chaves;
}

const ESCRITAS = new Set(['post', 'put', 'patch', 'delete']);

export function aoGravar(qc: QueryClient, metodo: string | undefined, url: string | undefined): void {
  if (!metodo || !url || !ESCRITAS.has(metodo.toLowerCase())) return;
  for (const queryKey of chavesAfetadas(url)) {
    void qc.invalidateQueries({ queryKey });
  }
  void qc.invalidateQueries({ refetchType: 'none' });
}
