import { tarefasDeSaude } from '../alertasDeSaude';

/**
 * Até 14/12 os alertas eram linhas do bloco "Precisa de você"
 * (`itensDeSaude`); agora são tarefas do "Para fazer agora". O
 * comportamento coberto é o mesmo: quantos, para onde leva, singular e
 * alerta desconhecido ignorado.
 */

it('sem alerta, nenhuma tarefa — nada aparece quando não há nada esperando', () => {
  expect(tarefasDeSaude([], 'loja-x')).toEqual([]);
});

it('entrega sem endereço leva para onde se marca a loja no mapa', () => {
  const [t] = tarefasDeSaude([{ key: 'entrega_sem_endereco', quantidade: 1 }], 'loja-x');
  expect(t.titulo).toBe('Loja sem endereço');
  expect(t.contagem).toBeUndefined();
  expect(t.acao).toEqual({ rotulo: 'Marcar no mapa', destino: '/stores/loja-x/settings' });
});

it('produto a R$ 0 diz quantos e leva aos produtos', () => {
  const [t] = tarefasDeSaude([{ key: 'produto_sem_preco', quantidade: 2 }], 'loja-x');
  expect(t.titulo).toBe('Produtos sem preço');
  expect(t.contagem).toBe(2);
  expect(t.detalhe).toBe('à venda por R$ 0,00');
  expect(t.acao.destino).toBe('/stores/loja-x/products');
});

it('singular quando é um só', () => {
  const [t] = tarefasDeSaude([{ key: 'produto_escondido', quantidade: 1 }], 'loja-x');
  expect(t.titulo).toBe('Produto escondido');
  expect(t.tom).toBe('danger');
});

it('alerta que o painel ainda não conhece é ignorado, não quebra a tela', () => {
  expect(tarefasDeSaude([{ key: 'novo_alerta_do_backend', quantidade: 1 }], 'loja-x')).toEqual([]);
});
