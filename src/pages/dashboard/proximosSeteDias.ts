/**
 * Os próximos 7 dias como sete barras — inclusive os dias sem nada.
 *
 * O agrupamento é o do quadro (`separarAgenda`): o que é "agenda" para o
 * quadro é o que aparece aqui, e os dois nunca discordam. O que esta função
 * acrescenta é a JANELA: exatamente amanhã + 6, no fuso da loja.
 *
 * Antes o recorte era `Date.now() + 7 dias` em UTC: das 21h à meia-noite
 * (já "amanhã" em UTC) entrava um oitavo dia na conta de "7 dias".
 */
import { separarAgenda, rotuloDoDiaDaAgenda } from '../orders/quadroDoDia';
import { diaNoFuso, type PedidoDoDia } from './seuDia';

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

export interface DiaDaSemana<T> {
  /** "YYYY-MM-DD". */
  dia: string;
  /** "Amanhã · sex 05" ou "seg 08" — o mesmo rótulo da agenda do quadro. */
  rotulo: string;
  /** "sex" — embaixo da barra. */
  semana: string;
  /** "05". */
  numero: string;
  pedidos: T[];
  soma: number;
}

function somarDias(dia: string, n: number): string {
  const [a, m, d] = dia.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + n, 12)).toISOString().slice(0, 10);
}

export function proximosSeteDias<T extends PedidoDoDia>(pedidos: T[], agora: Date = new Date()): DiaDaSemana<T>[] {
  const porDia = new Map(separarAgenda(pedidos, agora).agenda.map((d) => [d.dia, d]));
  const hoje = diaNoFuso(agora);
  return Array.from({ length: 7 }, (_, i) => {
    const dia = somarDias(hoje, i + 1);
    const [a, m, d] = dia.split('-').map(Number);
    const agendado = porDia.get(dia);
    return {
      dia,
      rotulo: rotuloDoDiaDaAgenda(dia, agora),
      semana: SEMANA[new Date(Date.UTC(a, m - 1, d, 12)).getUTCDay()],
      numero: String(d).padStart(2, '0'),
      pedidos: agendado?.pedidos ?? [],
      soma: agendado?.soma ?? 0,
    };
  });
}
