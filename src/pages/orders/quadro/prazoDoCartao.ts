/**
 * O relógio do cartão: "para quando" e se já passou.
 *
 * Regra do dono (04/12): VERMELHO SÓ QUANDO PASSOU DA FAIXA. Às 10h26 o
 * quadro pintava "1h 6min" de vermelho numa encomenda das 13h — o tempo que
 * o pedido estava no quadro, não o quanto faltava. Falso alarme ensina o
 * operador a ignorar o vermelho, e aí o atraso de verdade passa.
 *
 *   encomenda (tem dia):  a FAIXA manda, em qualquer etapa até sair. Amarelo a
 *                         45 min do começo e dentro dela; vermelho depois do fim.
 *                         Dia sem hora (ou hora ilegível) = o dia todo.
 *   para agora, em preparo com previsão: vermelho depois da previsão.
 *   para agora, sem previsão: conta da etapa atual — 20 min atenção, 40 atraso.
 *
 * Função pura: o cartão e a contagem de "Atrasados" usam a mesma, e não têm
 * como divergir.
 */
import { horaNoFuso } from '../../../utils/fusoDeNegocio';
import { getStageStart, situacaoDoPreparo } from '../orderSla';

export type Urgencia = 'ok' | 'warning' | 'critical';

export interface PrazoDoCartao {
  urgencia: Urgencia;
  /** "em 2h34", "atrasado 26 min", "pronto às 10:50", "há 12 min" ou "". */
  quanto: string;
}

interface PedidoComPrazo {
  status: string;
  created_at: string;
  confirmed_at?: string | null;
  preparing_at?: string | null;
  ready_at?: string | null;
  prep_due_at?: string | null;
  scheduled_date?: string | null;
  scheduled_time?: string | null;
}

const ENCERRADO = new Set(['delivered', 'completed', 'cancelled', 'refunded', 'failed']);
const AVISO_ANTES_DA_FAIXA_MIN = 45;
const ETAPA_ATENCAO_MIN = 20;
const ETAPA_ATRASO_MIN = 40;
const PREPARO_ATENCAO_MIN = 5;

export const tempoCurto = (min: number): string => {
  if (min < 1) return 'agora';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h >= 48) return `${Math.floor(h / 24)} dias`;
  return m > 0 ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
};

const instante = (dia: string, hhmm: string) =>
  new Date(`${dia}T${hhmm.padStart(5, '0')}:00-03:00`).getTime();

/** Início e fim da faixa agendada; `diaTodo` quando só há a data. */
function faixaAgendada(p: PedidoComPrazo): { inicio: number; fim: number; diaTodo: boolean } | null {
  if (!p.scheduled_date) return null;
  // O banco guarda "14:00:00" OU a faixa "10:00-12:00".
  const horas = (p.scheduled_time || '').match(/\d{1,2}:\d{2}/g);
  if (horas) {
    const inicio = instante(p.scheduled_date, horas[0]);
    const fim = instante(p.scheduled_date, horas[horas.length - 1]);
    if (Number.isFinite(inicio) && Number.isFinite(fim)) return { inicio, fim, diaTodo: false };
  }
  const inicio = instante(p.scheduled_date, '00:00');
  if (!Number.isFinite(inicio)) return null;
  return { inicio, fim: inicio + 24 * 60 * 60000 - 1, diaTodo: true };
}

export function prazoDoCartao(p: PedidoComPrazo, agora: Date = new Date()): PrazoDoCartao {
  const status = (p.status || '').toLowerCase();
  if (ENCERRADO.has(status)) return { urgencia: 'ok', quanto: '' };
  const t = agora.getTime();

  const faixa = faixaAgendada(p);
  if (faixa) {
    if (t > faixa.fim) {
      const min = Math.max(1, Math.floor((t - faixa.fim) / 60000));
      return { urgencia: 'critical', quanto: `atrasado ${tempoCurto(min)}` };
    }
    if (faixa.diaTodo) return { urgencia: 'ok', quanto: t < faixa.inicio ? `em ${tempoCurto(Math.ceil((faixa.inicio - t) / 60000))}` : '' };
    if (t < faixa.inicio) {
      const faltam = Math.round((faixa.inicio - t) / 60000);
      return { urgencia: faltam <= AVISO_ANTES_DA_FAIXA_MIN ? 'warning' : 'ok', quanto: `em ${tempoCurto(faltam)}` };
    }
    return { urgencia: 'warning', quanto: 'na janela agora' };
  }

  const preparo = situacaoDoPreparo({ status, prep_due_at: p.prep_due_at }, t);
  if (preparo) {
    if (preparo.atrasadoMin > 0) return { urgencia: 'critical', quanto: `atrasado ${tempoCurto(preparo.atrasadoMin)}` };
    return {
      urgencia: preparo.faltamMin <= PREPARO_ATENCAO_MIN ? 'warning' : 'ok',
      quanto: `pronto às ${horaNoFuso(new Date(preparo.previstoPara))}`,
    };
  }

  const desde = Math.max(0, Math.floor((t - new Date(getStageStart({ ...p, status }) || p.created_at).getTime()) / 60000));
  return {
    urgencia: desde >= ETAPA_ATRASO_MIN ? 'critical' : desde >= ETAPA_ATENCAO_MIN ? 'warning' : 'ok',
    quanto: `há ${tempoCurto(desde)}`,
  };
}
