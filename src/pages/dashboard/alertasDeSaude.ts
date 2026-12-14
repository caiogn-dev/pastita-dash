import type { TarefaDoInicio } from './paraFazerAgora';

export interface AlertaDeSaude {
  key: string;
  quantidade: number;
}

/**
 * Alertas de saúde da loja (backend: onboarding_checklist.alertas_de_saude)
 * viram tarefas do "Para fazer agora": o que hoje impede a loja de vender, e
 * o botão que leva ao lugar de resolver. Em 03/10 o cardápio inteiro da
 * Agrião estava escondido e nada avisou.
 *
 * Até 14/12 eram linhas de um bloco à parte ("Precisa de você"), com a frase
 * inteira ("3 produtos à venda escondidos do cardápio"). Na lista de tarefas
 * o número já vem ao lado, então o título é curto e o motivo cabe em 4
 * palavras.
 */
export function tarefasDeSaude(alertas: AlertaDeSaude[], rotaDaLoja: string): TarefaDoInicio[] {
  const produtos = `/stores/${rotaDaLoja}/products`;
  return alertas.flatMap((a): TarefaDoInicio[] => {
    switch (a.key) {
      case 'entrega_sem_endereco':
        return [{
          chave: 'entrega_sem_endereco',
          titulo: 'Loja sem endereço',
          detalhe: 'frete sem cálculo',
          tom: 'danger',
          acao: { rotulo: 'Marcar no mapa', destino: `/stores/${rotaDaLoja}/settings` },
        }];
      case 'produto_sem_preco':
        return [{
          chave: 'produto_sem_preco',
          titulo: a.quantidade === 1 ? 'Produto sem preço' : 'Produtos sem preço',
          contagem: a.quantidade,
          detalhe: 'à venda por R$ 0,00',
          tom: 'danger',
          acao: { rotulo: 'Cardápio', destino: produtos },
        }];
      case 'produto_escondido':
        return [{
          chave: 'produto_escondido',
          titulo: a.quantidade === 1 ? 'Produto escondido' : 'Produtos escondidos',
          contagem: a.quantidade,
          detalhe: 'categoria desligada',
          tom: 'danger',
          acao: { rotulo: 'Cardápio', destino: produtos },
        }];
      default:
        return [];
    }
  });
}
