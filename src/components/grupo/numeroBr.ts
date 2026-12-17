/**
 * Número digitado do jeito que o dono fala (17/12): "25.000", "25 mil",
 * "25k", "1,5 mil", "R$ 25.000,50". Vazio é null (apaga a meta); o que não
 * for número é NaN — a tela treme o campo em vez de salvar zero.
 */
export function lerNumeroBr(texto: string): number | null {
  let t = String(texto ?? '').trim().toLowerCase().replace(/r\$/g, '').replace(/\s+/g, '');
  if (!t) return null;
  let vezes = 1;
  if (t.endsWith('mil')) {
    vezes = 1000;
    t = t.slice(0, -3);
  } else if (t.endsWith('k')) {
    vezes = 1000;
    t = t.slice(0, -1);
  }
  if (!/^\d[\d.,]*$/.test(t)) return NaN;
  if ((t.match(/,/g) || []).length > 1) return NaN;
  let limpo: string;
  if (t.includes(',')) limpo = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) limpo = t.replace(/\./g, '');
  else limpo = t;
  const n = Number(limpo);
  return Number.isFinite(n) ? Math.round(n * vezes * 100) / 100 : NaN;
}
