import { buildNavSections, type BuildNavSectionsOpts } from '../navSections';
import type { PapelNaLoja } from '../../../utils/papelNaLoja';

const storeHref = (p: string) => `/stores/loja-x/${p}`;
const tudoLigado: BuildNavSectionsOpts = {
  storeHref, automationEnabled: true, caixaEnabled: true, planosEnabled: true,
  grupoEnabled: true, marcasEnabled: true,
};
const nomes = (opts: Partial<BuildNavSectionsOpts> = {}) =>
  buildNavSections({ ...tudoLigado, ...opts }).flatMap((s) => s.items.map((i) => `${s.label} › ${i.name}`));
const rotulos = (opts: Partial<BuildNavSectionsOpts> = {}) =>
  buildNavSections({ ...tudoLigado, ...opts }).map((s) => s.label);

describe('menu por papel: esconde só o que o servidor recusaria', () => {
  /**
   * REGRA DO DONO: o menu nunca esconde tela que o papel consegue usar. Cada
   * `precisa` aqui foi conferido na view que a tela chama (21/12):
   *
   *   Venda no balcão → 'orders' → server2 apps/stores/api/serializers.py
   *     StoreOrderCreateSerializer._resolve_store (`has_store_permission(...,
   *     'orders')`), que é o POST /stores/<loja>/orders/ que fecha a venda.
   *
   * As demais telas abrem para qualquer membro da loja (accessible_store_ids /
   * user_can_access_store) ou têm uma aba que abre — e por isso ficam.
   * Item novo com `precisa` tem de entrar nesta lista COM a checagem do servidor.
   */
  it('a lista de itens com ação exigida é exatamente a conferida no servidor', () => {
    const exigidos = buildNavSections(tudoLigado)
      .flatMap((s) => s.items)
      .filter((i) => i.precisa)
      .map((i) => [i.name, i.precisa]);
    expect(exigidos).toEqual([['Venda no balcão', 'orders']]);
  });

  it('sem papel (servidor antigo) o menu fica como sempre foi', () => {
    expect(nomes({ papel: null })).toEqual(nomes());
    expect(nomes({ papel: undefined })).toEqual(nomes());
  });

  it.each<PapelNaLoja>(['owner', 'manager', 'operator'])('%s vê o menu inteiro', (papel) => {
    expect(nomes({ papel })).toEqual(nomes());
  });

  it('visualizador não vê a venda no balcão (o servidor recusa o pedido) e vê o resto', () => {
    const doVisualizador = nomes({ papel: 'viewer' });
    expect(doVisualizador).not.toContain('Balcão › Venda no balcão');
    expect(doVisualizador).toContain('Balcão › Caixa');
    expect(doVisualizador).toEqual(nomes().filter((n) => n !== 'Balcão › Venda no balcão'));
  });

  it('seção que fica sem item some; o Início (link direto, sem itens) fica', () => {
    const semCaixa = { caixaEnabled: false };
    expect(rotulos({ ...semCaixa, papel: 'operator' })).toContain('Balcão');
    expect(rotulos({ ...semCaixa, papel: 'viewer' })).not.toContain('Balcão');
    expect(rotulos({ ...semCaixa, papel: 'viewer' })).toContain('Início');
  });
});

describe('sinônimos da busca (Ctrl+K)', () => {
  const itens = buildNavSections(tudoLigado).flatMap((s) => s.items);
  const tambemDe = (nome: string, secao?: string) =>
    buildNavSections(tudoLigado)
      .filter((s) => !secao || s.label === secao)
      .flatMap((s) => s.items)
      .find((i) => i.name === nome)?.tambem ?? [];

  it('todo item tem outro nome que o lojista digitaria', () => {
    const sem = itens.filter((i) => !i.tambem?.length).map((i) => i.name);
    expect(sem).toEqual([]);
  });

  it('sinônimo é minúsculo e não repete o nome do item', () => {
    for (const i of itens) {
      for (const t of i.tambem ?? []) {
        expect(t).toBe(t.toLowerCase());
        expect(t).not.toBe(i.name.toLowerCase());
      }
    }
  });

  it('as palavras do balcão e do cardápio estão lá', () => {
    expect(tambemDe('Histórico')).toEqual(expect.arrayContaining(['pedidos antigos', 'buscar pedido']));
    expect(tambemDe('Caixa')).toEqual(expect.arrayContaining(['abrir caixa', 'fechar caixa', 'sangria']));
    expect(tambemDe('Produtos')).toEqual(expect.arrayContaining(['cardápio', 'item', 'preço', 'foto']));
    expect(tambemDe('Clientes', 'Relatórios').length).toBeGreaterThan(0);
  });
});
