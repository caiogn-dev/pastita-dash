import { QueryClient } from '@tanstack/react-query';
import { chavesAfetadas, aoGravar } from '../gravouAtualiza';

// 01/12: "mudo algo e só aparece com F5". O cache do painel guarda tudo por
// 5 min e nenhuma gravação o avisava — voltar à tela remontava com o velho.
describe('chavesAfetadas: o que cada gravação deixa velho', () => {
  test('produto/categoria/combo/nutrição → produtos e relatórios', () => {
    for (const url of ['/stores/products/p1/', '/stores/categories/c1/', '/stores/combos/', '/nutrition/ingredients/', '/stores/product-types/t/']) {
      expect(chavesAfetadas(url)).toEqual(expect.arrayContaining([['products'], ['reports']]));
    }
  });
  test('pedido → pedidos, estatísticas, clientes, saldo, relatórios', () => {
    const k = chavesAfetadas('/stores/orders/o1/update_status/');
    for (const c of [['orders'], ['order-stats'], ['customers'], ['customer-stats'], ['cashback'], ['reports'], ['historico-pedidos'], ['historico-resumo']]) {
      expect(k).toContainEqual(c);
    }
  });
  test('cliente → clientes e estatísticas', () => {
    expect(chavesAfetadas('/stores/customers/x/')).toEqual(expect.arrayContaining([['customers'], ['customer-stats']]));
  });
  test('ignora query string e URL absoluta', () => {
    expect(chavesAfetadas('https://api.x/api/v1/stores/products/p1/?store=a')).toContainEqual(['products']);
  });
  test('rota sem relação não refaz nada de propósito', () => {
    expect(chavesAfetadas('/auth/login/')).toEqual([]);
  });
});

describe('aoGravar', () => {
  test('GET não mexe no cache', () => {
    const qc = new QueryClient();
    qc.setQueryData(['products', 's'], { results: [] });
    aoGravar(qc, 'get', '/stores/products/');
    expect(qc.getQueryState(['products', 's'])?.isInvalidated).toBe(false);
  });
  test('gravação invalida as chaves afetadas', () => {
    const qc = new QueryClient();
    qc.setQueryData(['products', 's'], { results: [] });
    aoGravar(qc, 'patch', '/stores/products/p1/');
    expect(qc.getQueryState(['products', 's'])?.isInvalidated).toBe(true);
  });
  test('qualquer gravação marca o resto como velho (sem rebuscar) — volta à tela busca de novo', () => {
    const qc = new QueryClient();
    qc.setQueryData(['vigias', 's'], { x: 1 });
    aoGravar(qc, 'post', '/automation/flows/');
    expect(qc.getQueryState(['vigias', 's'])?.isInvalidated).toBe(true);
  });
});
