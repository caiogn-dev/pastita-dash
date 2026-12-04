/**
 * O quadro de pedidos é do DIA.
 *
 * Encomenda de amanhã aparecia em "Confirmado" com botão "Preparar", no meio
 * do trabalho de hoje (Ivoneth, 04/12): a loja de encomenda tinha 13 pedidos
 * na coluna e 8 eram de outros dias. Aqui mora a separação — o que é de hoje
 * (ou está atrasado) fica no quadro; o que é de amanhã em diante e ainda não
 * começou vai para a coluna de agenda, agrupado por dia.
 *
 * Também mora aqui a ORDEM do quadro: o próximo a sair vem primeiro. Antes a
 * coluna ordenava pelo mais novo, e a encomenda das 11h ficava embaixo da
 * das 17h que chegou depois.
 */

import { FUSO_DE_NEGOCIO } from '../../utils/fusoDeNegocio';

interface PedidoAgendavel {
  id: string;
  status: string;
  created_at: string;
  scheduled_date?: string | null;
  scheduled_time?: string | null;
  customer_name?: string | null;
  total?: number | string | null;
}

/** Status que ainda não começaram: os únicos que podem esperar na agenda. */
const AINDA_NAO_COMECOU = new Set([
  'pending', 'processing', 'awaiting_payment', 'payment_pending',
  'confirmed', 'paid', 'payment_confirmed',
]);

/** "YYYY-MM-DD" de hoje no fuso do negócio. */
function hojeNoFuso(agora: Date): string {
  return agora.toLocaleDateString('en-CA', { timeZone: FUSO_DE_NEGOCIO, year: 'numeric', month: '2-digit', day: '2-digit' });
}

function horarios(pedido: Pick<PedidoAgendavel, 'scheduled_time'>): string[] {
  return (pedido.scheduled_time || '').match(/\d{1,2}:\d{2}/g) ?? [];
}

/** Minutos desde a meia-noite do início da janela; null sem horário. */
function minutoDeInicio(pedido: Pick<PedidoAgendavel, 'scheduled_time'>): number | null {
  const [h] = horarios(pedido);
  if (!h) return null;
  const [hh, mm] = h.split(':').map(Number);
  return hh * 60 + mm;
}

/** Instante usado para ordenar: início da janela agendada, ou a chegada. */
function instanteDoPedido(pedido: PedidoAgendavel): number {
  if (pedido.scheduled_date) {
    const [h] = horarios(pedido);
    const t = new Date(`${pedido.scheduled_date}T${(h || '00:00').padStart(5, '0')}:00-03:00`).getTime();
    if (Number.isFinite(t)) return t;
  }
  return new Date(pedido.created_at).getTime();
}

const valor = (total: PedidoAgendavel['total']): number => {
  const n = typeof total === 'string' ? Number(total) : total ?? 0;
  return Number.isFinite(n) ? (n as number) : 0;
};

/** O próximo a sair primeiro. Não muda a lista recebida. */
export function ordenarPorHorario<T extends PedidoAgendavel>(pedidos: T[]): T[] {
  return pedidos.slice().sort((a, b) => instanteDoPedido(a) - instanteDoPedido(b));
}

export interface DiaDaAgenda<T> {
  dia: string;
  pedidos: T[];
  soma: number;
}

export function separarAgenda<T extends PedidoAgendavel>(
  pedidos: T[],
  agora: Date = new Date(),
): { doDia: T[]; agenda: DiaDaAgenda<T>[] } {
  const hoje = hojeNoFuso(agora);
  const doDia: T[] = [];
  const porDia = new Map<string, T[]>();

  for (const pedido of pedidos) {
    const ehFuturo = !!pedido.scheduled_date && pedido.scheduled_date > hoje;
    if (ehFuturo && AINDA_NAO_COMECOU.has(pedido.status)) {
      const lista = porDia.get(pedido.scheduled_date as string) ?? [];
      lista.push(pedido);
      porDia.set(pedido.scheduled_date as string, lista);
    } else if (!(ehFuturo && pedido.status === 'cancelled')) {
      doDia.push(pedido);
    }
  }

  const agenda = [...porDia.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dia, lista]) => {
      const ordenados = ordenarPorHorario(lista);
      return { dia, pedidos: ordenados, soma: ordenados.reduce((s, x) => s + valor(x.total), 0) };
    });

  return { doDia, agenda };
}

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** "Amanhã · sex 05" para amanhã; "seg 08" para os demais. */
export function rotuloDoDiaDaAgenda(dia: string, agora: Date = new Date()): string {
  const [a, m, d] = dia.split('-').map(Number);
  const data = new Date(Date.UTC(a, m - 1, d, 12));
  const curto = `${SEMANA[data.getUTCDay()]} ${String(d).padStart(2, '0')}`;
  const hoje = hojeNoFuso(agora).split('-').map(Number);
  const amanha = new Date(Date.UTC(hoje[0], hoje[1] - 1, hoje[2] + 1, 12)).toISOString().slice(0, 10);
  return dia === amanha ? `Amanhã · ${curto}` : curto;
}

/** "11:00–12:00" para faixa, "14:30" para hora cheia, "" sem horário. */
export function janelaDoPedido(pedido: Pick<PedidoAgendavel, 'scheduled_time'>): string {
  return horarios(pedido).join('–');
}

/**
 * O número que o balcão fala. "IVO2612033615" vira "3615": o prefixo da loja
 * e a data não ajudam ninguém a achar o pedido na pilha.
 */
export function numeroCurto(numero: string | null | undefined): string {
  if (!numero) return '';
  return numero.length > 6 ? numero.slice(-4) : numero;
}

export interface FaixaDaLinha {
  hora: number;
  pedidos: { id: string; nome: string }[];
  rotulo: string;
}

export interface LinhaDoDia {
  de: number;
  ate: number;
  /** Posição de agora na régua, 0–100. */
  agoraPct: number;
  faixas: FaixaDaLinha[];
}

const primeiroNome = (nome: string | null | undefined) => (nome || 'Cliente').trim().split(/\s+/)[0];

/**
 * A régua do dia: cada agendado de hoje na sua hora. 8h–20h por padrão, e abre
 * para caber o pedido das 6h ou das 21h30.
 */
export function linhaDoDia<T extends PedidoAgendavel>(pedidos: T[], agora: Date = new Date()): LinhaDoDia {
  const hoje = hojeNoFuso(agora);
  const porHora = new Map<number, T[]>();
  for (const pedido of pedidos) {
    if (pedido.scheduled_date !== hoje || pedido.status === 'cancelled') continue;
    const inicio = minutoDeInicio(pedido);
    if (inicio === null) continue;
    const hora = Math.floor(inicio / 60);
    porHora.set(hora, [...(porHora.get(hora) ?? []), pedido]);
  }

  const horas = [...porHora.keys()];
  const de = Math.min(8, ...horas);
  const ate = Math.max(20, ...horas.map((h) => h + 1));

  const [hh, mm] = agora
    .toLocaleTimeString('en-GB', { timeZone: FUSO_DE_NEGOCIO, hour: '2-digit', minute: '2-digit', hour12: false })
    .split(':').map(Number);
  const agoraPct = Math.min(100, Math.max(0, ((hh + mm / 60) - de) / (ate - de) * 100));

  const faixas = horas.sort((a, b) => a - b).map((hora) => {
    const lista = porHora.get(hora) as T[];
    return {
      hora,
      pedidos: lista.map((x) => ({ id: x.id, nome: x.customer_name || 'Cliente' })),
      rotulo: lista.length === 1 ? primeiroNome(lista[0].customer_name) : `${lista.length} pedidos`,
    };
  });

  return { de, ate, agoraPct, faixas };
}
