/**
 * Como as duas colunas de CRM se escrevem na tela.
 *
 * Separado do componente porque é REGRA, não layout: "null vira Nunca comprou"
 * e "31 dias vira atenção" são decisões de produto que precisam de teste, e um
 * `.tsx` de 700 linhas esconde regra dentro de JSX.
 *
 * As réguas repetem os cortes do backend (`StoreCustomerViewSet.DIAS_ATIVO` /
 * `DIAS_RISCO`). Duplicação consciente: o backend decide QUEM está em risco
 * para o agregado; aqui é só a cor da célula. Se divergirem, o pior caso é uma
 * célula amarela um dia antes — não um número errado.
 */
import { ROTULO_DA_PESSOA, grupoPelaRazao, razaoDoRitmo } from './ritmoDaBase';

export type TomDeCrm = 'neutro' | 'atencao' | 'perigo';

/** Mesmo corte do backend: um mês sem aparecer já é sinal num delivery. */
const DIAS_ATENCAO = 30;
/** Passado isso, quem sumiu raramente volta sozinho — vira campanha. */
const DIAS_PERIGO = 45;

export function rotuloDeDias(dias: number | null | undefined): {
  texto: string;
  tom: TomDeCrm;
} {
  // `null` é "nunca comprou", não "comprou hoje". A diferença decide se a
  // pessoa recebe "sentimos sua falta" ou "cupom de primeira compra".
  if (dias === null || dias === undefined) {
    return { texto: 'Nunca comprou', tom: 'neutro' };
  }
  const texto = dias === 0 ? 'Hoje' : dias === 1 ? 'Ontem' : `${dias} dias`;
  const tom: TomDeCrm =
    dias > DIAS_PERIGO ? 'perigo' : dias > DIAS_ATENCAO ? 'atencao' : 'neutro';
  return { texto, tom };
}

export type PerfilDeCliente = 'novo' | 'ocasional' | 'vip';

const PERFIS: Record<PerfilDeCliente, { texto: string; definicao: string }> = {
  novo: { texto: 'Novo', definicao: 'até 1 pedido (primeira compra)' },
  ocasional: { texto: 'Ocasional', definicao: 'de 2 a 4 pedidos' },
  vip: { texto: 'VIP', definicao: '5 pedidos ou mais' },
};

export function rotuloDePerfil(perfil: PerfilDeCliente | null | undefined): {
  texto: string;
  definicao: string;
} {
  // Backend novo com front antigo não pode quebrar a linha inteira da tabela.
  return PERFIS[perfil as PerfilDeCliente] ?? { texto: '—', definicao: '' };
}

const RITMO_NA_LINHA: Record<ReturnType<typeof grupoPelaRazao>, { rotulo: string; tom: TomDeCrm | 'bom' }> = {
  no_ritmo: { rotulo: ROTULO_DA_PESSOA.no_ritmo, tom: 'bom' },
  hora_de_pedir: { rotulo: ROTULO_DA_PESSOA.hora_de_pedir, tom: 'atencao' },
  parando: { rotulo: ROTULO_DA_PESSOA.parando, tom: 'perigo' },
  sumidos: { rotulo: ROTULO_DA_PESSOA.sumidos, tom: 'perigo' },
};

/**
 * Ritmo (redesign 04/12): dias sem pedir ÷ intervalo de costume. 20 dias é
 * normal para quem pede todo mês e alarme para quem pede toda semana.
 *
 * Os cortes são os das ABAS (`ritmoDaBase`): a barra da linha dizia "45 dias"
 * em amarelo para quem tinha um pedido só, enquanto a aba o punha em outro
 * grupo. Sem costume, mede contra um mês, como a aba.
 */
export function ritmoDoCliente(dias: number | null | undefined, costume: number | null | undefined): {
  rotulo: string;
  tom: TomDeCrm | 'bom';
  /** 0–100, posição na barra; 50 = o dia em que costuma pedir. */
  pct: number;
} | null {
  const razao = razaoDoRitmo(dias, costume);
  if (razao === null) return null;
  return { ...RITMO_NA_LINHA[grupoPelaRazao(razao)], pct: Math.max(4, Math.min(100, razao * 50)) };
}
