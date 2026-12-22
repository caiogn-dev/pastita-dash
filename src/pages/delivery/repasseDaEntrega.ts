/**
 * O que o entregador da casa recebe por entrega, ao lado do que o cliente paga.
 *
 * 22/12: a Cê cobrava base R$ 7 do cliente e pagava base R$ 8 ao entregador.
 * R$ 1 de prejuízo em toda entrega, sem aparecer em lugar nenhum: o preço
 * morava nesta tela e o repasse só no servidor (`apps/entregas`).
 */
import { precoParaDistancia, type FormulaDeEntrega } from './precoDaEntrega';

/** Regra do repasse por parada: base até `kmIncluidos`, depois `porKm`. */
export interface RegraDoRepasse {
  base: number;
  porKm: number;
  kmIncluidos: number;
}

/** O que `GET /stores/{slug}/entregas/repasse/` devolve em `repasse`. */
export interface RepasseDoServidor {
  base: string;
  por_km: string;
  km_incluidos: string;
}

export interface PrejuizoDoRepasse {
  /** A maior diferença entre o repasse e o preço, em reais. */
  perdaMaxima: number;
  /** Primeira e última distância (km) em que o entregador recebe mais. */
  deKm: number;
  ateKm: number;
  /** Perde em toda distância que a loja atende. */
  sempre: boolean;
}

const centavos = (v: number) => Math.round(v * 100) / 100;

export function lerRepasse(r: RepasseDoServidor | null | undefined): RegraDoRepasse | null {
  if (!r) return null;
  const regra = { base: Number(r.base), porKm: Number(r.por_km), kmIncluidos: Number(r.km_incluidos) };
  return Object.values(regra).every(Number.isFinite) ? regra : null;
}

export function repasseParaDistancia(r: RegraDoRepasse, km: number): number {
  return centavos(r.base + r.porKm * Math.max(0, km - r.kmIncluidos));
}

/**
 * Varre de 0 até o raio máximo, de 100 em 100 m, e devolve onde o entregador
 * recebe mais do que o cliente paga. `null` = a conta fecha em toda distância.
 */
export function prejuizoDoRepasse(f: FormulaDeEntrega, r: RegraDoRepasse): PrejuizoDoRepasse | null {
  const limite = Math.max(Number(f.raioMaximoKm) || 0, Number(f.raioPlanoKm) || 0) || 15;
  let perdaMaxima = 0;
  let deKm: number | null = null;
  let ateKm = 0;
  let atendidas = 0;
  let comPerda = 0;

  for (let decimos = 0; decimos <= Math.round(limite * 10); decimos += 1) {
    const km = decimos / 10;
    const preco = precoParaDistancia(f, km);
    if (preco.tipo !== 'cobrado') continue;
    atendidas += 1;
    const perda = centavos(repasseParaDistancia(r, km) - preco.valor);
    if (perda <= 0) continue;
    comPerda += 1;
    perdaMaxima = Math.max(perdaMaxima, perda);
    if (deKm === null) deKm = km;
    ateKm = km;
  }

  if (deKm === null) return null;
  return { perdaMaxima, deKm, ateKm, sempre: comPerda === atendidas };
}
