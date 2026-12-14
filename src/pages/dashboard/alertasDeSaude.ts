import type { InsightItem } from '../../components/ui/InsightList';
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

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/**
 * Alertas de saúde da loja (backend: onboarding_checklist.alertas_de_saude)
 * viram linhas do "Precisa de você": o que hoje impede a loja de vender, e
 * o botão que leva ao lugar de resolver. Em 03/10 o cardápio inteiro da
 * Agrião estava escondido e nada avisou.
 *
 * @deprecated sai junto com o bloco "Precisa de você" (redesign do Início).
 */
export function itensDeSaude(
  alertas: AlertaDeSaude[],
  storeRoute: string,
  ir: (rota: string) => void,
): InsightItem[] {
  const produtos = `/stores/${storeRoute}/products`;
  return alertas.flatMap((a): InsightItem[] => {
    switch (a.key) {
      case 'entrega_sem_endereco':
        return [{
          direcao: 'alta',
          titulo: 'Entrega ligada sem o endereço da loja',
          recomendacao: 'sem ele o frete não é calculado',
          acao: { rotulo: 'Marcar no mapa', onClick: () => ir(`/stores/${storeRoute}/settings`) },
        }];
      case 'produto_sem_preco':
        return [{
          direcao: 'alta',
          titulo: `${plural(a.quantidade, 'produto', 'produtos')} à venda por R$ 0,00`,
          valor: String(a.quantidade),
          recomendacao: 'o cliente leva sem pagar',
          acao: { rotulo: 'Ver produtos', onClick: () => ir(produtos) },
        }];
      case 'produto_escondido':
        return [{
          direcao: 'alta',
          titulo: `${plural(a.quantidade, 'produto à venda escondido', 'produtos à venda escondidos')} do cardápio`,
          valor: String(a.quantidade),
          recomendacao: 'a categoria deles está desligada',
          acao: { rotulo: 'Ver produtos', onClick: () => ir(produtos) },
        }];
      default:
        return [];
    }
  });
}
