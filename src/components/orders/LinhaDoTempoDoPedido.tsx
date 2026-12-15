/**
 * LinhaDoTempoDoPedido — onde o pedido está e QUANDO passou por cada etapa.
 *
 * Solicitado → Confirmado → Em preparo → Pronto → Saiu para entrega → Entregue.
 * Retirada no balcão troca as duas últimas por "Retirado": não existe
 * entregador, e desenhar a etapa vazia sugeriria que algo travou ali.
 *
 * Quem manda na POSIÇÃO é o status; quem manda na HORA é o carimbo gravado
 * pelo backend (`confirmed_at`, `preparing_at`...). Pedido antigo ou ajustado
 * à mão pode ter avançado sem carimbo — a etapa fica concluída, sem hora, em
 * vez de a linha fingir que o pedido não saiu do lugar.
 *
 * Cancelado não some: a linha mostra até onde o pedido chegou e termina numa
 * etapa vermelha "Cancelado", com a hora. É o que responde "cancelou antes ou
 * depois de a cozinha começar?".
 *
 * Régua horizontal em todo tamanho; no celular os nomes das etapas somem e
 * fica só a da vez embaixo (seis rótulos em 360px viravam duas letras).
 */
import React from 'react';

import { horaNoFuso } from '../../utils/fusoDeNegocio';
import { duracaoLegivel } from '../../pages/orders/marcosDoPedido';

export type EstadoDaEtapaNaLinha = 'concluida' | 'atual' | 'futura' | 'cancelada';

export type ChaveDaEtapa =
  | 'solicitado'
  | 'confirmado'
  | 'preparo'
  | 'pronto'
  | 'saiu'
  | 'fim'
  | 'cancelado';

export interface EtapaDaLinhaDoTempo {
  chave: ChaveDaEtapa;
  rotulo: string;
  estado: EstadoDaEtapaNaLinha;
  /** "19:05" no fuso da loja, ou `null` quando o backend não carimbou. */
  hora: string | null;
  /** Minutos desde a etapa anterior que tem hora — "ficou 20 min na cozinha". */
  minutos: number | null;
  /** Quando a etapa começou (ms), para o "há 3 min" da etapa da vez. */
  desde?: number | null;
}

type Carimbo = string | null | undefined;

export interface PedidoDaLinhaDoTempo {
  status: string;
  delivery_method?: string | null;
  created_at: string;
  confirmed_at?: Carimbo;
  paid_at?: Carimbo;
  preparing_at?: Carimbo;
  ready_at?: Carimbo;
  out_for_delivery_at?: Carimbo;
  shipped_at?: Carimbo;
  picked_up_at?: Carimbo;
  delivered_at?: Carimbo;
  cancelled_at?: Carimbo;
}

const ehRetirada = (metodo?: string | null) => metodo === 'pickup' || metodo === 'digital';

function hora(carimbo: Carimbo): string | null {
  if (!carimbo) return null;
  const quando = new Date(carimbo);
  if (Number.isNaN(quando.getTime())) return null;
  return horaNoFuso(quando);
}

/**
 * Pendura em cada etapa a duração desde a anterior com hora. Nunca negativa:
 * ajuste manual consegue gravar `ready_at` antes de `preparing_at`, e "-5 min"
 * na tela lê como bug.
 */
function comDuracoes(
  etapas: Array<Omit<EtapaDaLinhaDoTempo, 'minutos'> & { carimbo: Carimbo }>,
): EtapaDaLinhaDoTempo[] {
  let anterior: number | null = null;
  return etapas.map(({ carimbo, ...etapa }) => {
    const ms = etapa.hora !== null && carimbo ? new Date(carimbo).getTime() : null;
    const minutos = ms !== null && anterior !== null ? Math.max(0, Math.round((ms - anterior) / 60_000)) : null;
    if (ms !== null) anterior = ms;
    return { ...etapa, minutos, desde: ms };
  });
}

/** Primeiro carimbo válido entre os candidatos. */
const primeiro = (...carimbos: Carimbo[]) => carimbos.find((c) => hora(c) !== null) ?? null;

/** Posição do status na linha. Status desconhecido cai no começo. */
function posicaoDoStatus(status: string, retirada: boolean): number {
  switch (status) {
    case 'confirmed':
    case 'paid':
      return 1;
    case 'preparing':
      return 2;
    case 'ready':
      return 3;
    case 'out_for_delivery':
    case 'shipped':
      return retirada ? 3 : 4;
    case 'delivered':
    case 'completed':
      return retirada ? 4 : 5;
    default:
      return 0;
  }
}

export function etapasDaLinhaDoTempo(pedido: PedidoDaLinhaDoTempo): EtapaDaLinhaDoTempo[] {
  const status = (pedido.status || '').toLowerCase();
  const retirada = ehRetirada(pedido.delivery_method);

  const base: Array<{ chave: ChaveDaEtapa; rotulo: string; carimbo: Carimbo }> = [
    { chave: 'solicitado', rotulo: 'Solicitado', carimbo: pedido.created_at },
    { chave: 'confirmado', rotulo: 'Confirmado', carimbo: primeiro(pedido.confirmed_at, pedido.paid_at) },
    { chave: 'preparo', rotulo: 'Em preparo', carimbo: pedido.preparing_at },
    { chave: 'pronto', rotulo: 'Pronto', carimbo: pedido.ready_at },
    ...(retirada
      ? [{ chave: 'fim' as const, rotulo: 'Retirado', carimbo: primeiro(pedido.picked_up_at, pedido.delivered_at) }]
      : [
          { chave: 'saiu' as const, rotulo: 'Saiu para entrega', carimbo: primeiro(pedido.out_for_delivery_at, pedido.shipped_at) },
          { chave: 'fim' as const, rotulo: 'Entregue', carimbo: pedido.delivered_at },
        ]),
  ];

  if (status === 'cancelled') {
    // Parou depois da última etapa que deixou carimbo. Sem nenhum além do
    // `created_at`, parou logo depois do Solicitado.
    let ultima = 0;
    base.forEach((etapa, i) => {
      if (hora(etapa.carimbo) !== null) ultima = i;
    });
    return comDuracoes([
      ...base.slice(0, ultima + 1).map((etapa) => ({
        ...etapa,
        estado: 'concluida' as const,
        hora: hora(etapa.carimbo),
      })),
      {
        chave: 'cancelado',
        rotulo: 'Cancelado',
        estado: 'cancelada',
        hora: hora(pedido.cancelled_at),
        carimbo: pedido.cancelled_at,
      },
    ]);
  }

  const atual = posicaoDoStatus(status, retirada);
  const terminou = atual === base.length - 1 && (status === 'delivered' || status === 'completed');

  return comDuracoes(base.map((etapa, i) => ({
    ...etapa,
    estado: i < atual || (terminou && i === atual) ? 'concluida' : i === atual ? 'atual' : 'futura',
    // Etapa futura não tem hora, mesmo se algum carimbo velho sobrou de um
    // ajuste manual: a linha não pode dizer que algo aconteceu e ainda falta.
    hora: i <= atual ? hora(etapa.carimbo) : null,
  })));
}

const CLASSE_DO_ROTULO: Record<EstadoDaEtapaNaLinha, string> = {
  concluida: 'text-fg-token',
  atual: 'font-semibold text-fg-token',
  futura: 'text-fg-muted-token',
  cancelada: 'font-semibold text-[var(--danger)]',
};

interface LinhaDoTempoDoPedidoProps {
  pedido: PedidoDaLinhaDoTempo;
  /** Só a régua: os nomes ficam para leitor de tela (a gaveta já diz a etapa em frase). */
  soARegua?: boolean;
  className?: string;
}

/** Cor do trecho de régua de cada etapa (computador). */
const CLASSE_DA_REGUA: Record<EstadoDaEtapaNaLinha, string> = {
  concluida: 'bg-[var(--brand)]',
  atual: 'bg-[var(--brand)]',
  futura: 'bg-border-token',
  cancelada: 'bg-[var(--danger)]',
};

/**
 * Régua em colunas iguais (15/12), cada etapa com o seu trecho aceso e o
 * texto ALINHADO À ESQUERDA da coluna — as bolinhas centradas empurravam a
 * primeira etapa ~45px para dentro e nada do resto da tela alinhava com ela
 * ("torto", dono). No celular só a régua e, embaixo, a etapa da vez: a lista
 * vertical de seis bolinhas comia meia tela antes do cliente.
 */
export const LinhaDoTempoDoPedido: React.FC<LinhaDoTempoDoPedidoProps> = ({ pedido, soARegua = false, className }) => {
  const etapas = etapasDaLinhaDoTempo(pedido);

  const daVez = etapas.find((e) => e.estado === 'atual' || e.estado === 'cancelada')
    ?? [...etapas].reverse().find((e) => e.estado === 'concluida');

  return (
    <div className={className}>
      <ol aria-label="Andamento do pedido" className="flex flex-row gap-1.5 sm:gap-2">
        {etapas.map((etapa) => (
          <li
            key={etapa.chave}
            aria-current={etapa.estado === 'atual' ? 'step' : undefined}
            className="flex min-w-0 flex-1 flex-col gap-2"
          >
            <span aria-hidden="true" className={['h-1 w-full rounded-full', CLASSE_DA_REGUA[etapa.estado]].join(' ')} />
            {/* Celular: o nome da etapa fica só para leitor de tela; a da vez sai embaixo. */}
            <span className={soARegua ? 'sr-only' : 'sr-only flex min-w-0 flex-col sm:not-sr-only'}>
              <span className={['truncate text-caption leading-tight', CLASSE_DO_ROTULO[etapa.estado]].join(' ')}>
                {etapa.rotulo}
              </span>
              <span className="text-caption tabular-nums text-fg-muted-token">
                {etapa.hora ?? '\u00a0'}
                {etapa.hora && etapa.minutos !== null ? ` · ${duracaoLegivel(etapa.minutos)}` : null}
              </span>
            </span>
          </li>
        ))}
      </ol>
      {daVez && !soARegua && (
        <p aria-hidden="true" className="mt-2 text-caption sm:hidden">
          <span className={CLASSE_DO_ROTULO[daVez.estado]}>{daVez.rotulo}</span>
          {daVez.hora && (
            <span className="tabular-nums text-fg-muted-token">
              {' · '}{daVez.hora}{daVez.minutos !== null ? ` · ${duracaoLegivel(daVez.minutos)}` : ''}
            </span>
          )}
        </p>
      )}
    </div>
  );
};

export default LinhaDoTempoDoPedido;
