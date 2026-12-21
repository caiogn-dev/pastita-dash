/**
 * O que cada papel da equipe pode fazer na loja (21/12).
 *
 * Espelho de `ROLE_PERMISSIONS` em server2/apps/stores/permissions.py — quem
 * recusa é o servidor; isto só evita mostrar no menu uma tela que ele recusaria.
 * O papel vem de `Store.meu_papel`, calculado lá com a mesma regra.
 */
export type PapelNaLoja = 'owner' | 'manager' | 'operator' | 'viewer';
export type AcaoNaLoja = 'catalog' | 'orders' | 'cancel_order' | 'reports' | 'team' | 'whatsapp' | 'config';

export const ACOES_DO_PAPEL: Record<PapelNaLoja, readonly AcaoNaLoja[]> = {
  owner:    ['catalog', 'orders', 'cancel_order', 'reports', 'team', 'whatsapp', 'config'],
  manager:  ['catalog', 'orders', 'cancel_order', 'reports', 'whatsapp'],
  operator: ['orders', 'reports'],
  viewer:   ['reports'],
};

/**
 * Na dúvida, mostra: sem ação exigida, sem papel (servidor antigo) ou papel que
 * este painel não conhece, o item aparece como sempre apareceu.
 */
export function papelPode(papel: PapelNaLoja | null | undefined, acao: AcaoNaLoja | undefined): boolean {
  if (!acao || !papel) return true;
  const acoes = ACOES_DO_PAPEL[papel];
  return acoes ? acoes.includes(acao) : true;
}
