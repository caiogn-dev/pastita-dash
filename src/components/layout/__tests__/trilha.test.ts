/**
 * A trilha de navegação sai da MESMA árvore que desenha o menu.
 *
 * Se cada página escrever seu próprio breadcrumb à mão, no primeiro rename de
 * seção metade delas passa a mentir sobre onde o usuário está — e ninguém
 * percebe, porque breadcrumb errado não quebra build.
 *
 * `trilhaDoCaminho` deriva do array de seções. Uma definição, dois consumidores
 * (menu lateral e trilha). Renomear "Cardápio" para "Produtos" muda os dois.
 */
import { trilhaDoCaminho, buildNavSections } from '../navSections';

const sections = buildNavSections({
  storeHref: (p) => `/stores/minha-loja/${p}`,
  automationEnabled: false,
});

describe('trilhaDoCaminho', () => {
  it('item dentro de seção devolve seção + item', () => {
    const trilha = trilhaDoCaminho(sections, '/stores/minha-loja/link-bio');
    expect(trilha.map((t) => t.rotulo)).toEqual(['Marketing', 'Link na Bio']);
  });

  it('o último elo não é clicável — é onde você está', () => {
    const trilha = trilhaDoCaminho(sections, '/stores/minha-loja/link-bio');
    expect(trilha[trilha.length - 1].href).toBeUndefined();
  });

  it('Clientes virou seção (26/10): a lista ganha o segundo elo', () => {
    const trilha = trilhaDoCaminho(sections, '/stores/minha-loja/customers');
    expect(trilha.map((t) => t.rotulo)).toEqual(['Clientes', 'Lista de clientes']);
  });

  it('caminho desconhecido devolve trilha vazia em vez de inventar', () => {
    // Melhor não mostrar trilha do que mostrar uma trilha falsa.
    expect(trilhaDoCaminho(sections, '/rota/que/nao/existe')).toEqual([]);
  });

  it('sub-rota de um item casa com o item pai', () => {
    // /link-bio/editar continua sendo "Cardápio › Link na Bio" — a sub-rota
    // não vira seção nova.
    const trilha = trilhaDoCaminho(sections, '/stores/minha-loja/link-bio/editar');
    expect(trilha.map((t) => t.rotulo)).toEqual(['Marketing', 'Link na Bio']);
    // …e o item pai vira link (18/12): o título da sub-rota entra depois dele
    // e "Link na Bio" leva de volta.
    expect(trilha[1].href).toBe('/stores/minha-loja/link-bio');
  });

  it('a raiz não gera trilha', () => {
    // Você já está em casa; a trilha seria "Início" apontando para si mesma.
    expect(trilhaDoCaminho(sections, '/')).toEqual([]);
  });
});
