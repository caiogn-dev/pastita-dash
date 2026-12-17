/**
 * Quem vê as telas do grupo (17/12).
 *
 * "Lojas juntas" e "Metas" só fazem sentido para quem é dono de duas ou mais
 * lojas ativas — o mesmo corte do servidor (`lojas_do_grupo`). "Marcas do
 * delivery" é do dono da loja aberta: gerente e operador recebem 403 lá.
 */
import type { Store } from '../services/storesApi';

type Id = string | number | null | undefined;

type LojaDoDono = Pick<Store, 'owner'> & { sou_dono?: boolean };

/**
 * O servidor manda `sou_dono` (owner do cadastro OU Dono na equipe): é ele que
 * decide. A conta do dia a dia do dono está na equipe e não é o `owner`.
 * Sem o campo (servidor antigo), cai no `owner`.
 */
export const souDonoDe = (loja: LojaDoDono | null | undefined, usuarioId: Id): boolean => {
  if (!loja) return false;
  if (typeof loja.sou_dono === 'boolean') return loja.sou_dono;
  return usuarioId !== null && usuarioId !== undefined && String(loja.owner) === String(usuarioId);
};

export const temGrupo = (lojas: (LojaDoDono & Pick<Store, 'status'>)[], usuarioId: Id): boolean =>
  lojas.filter((l) => l.status === 'active' && souDonoDe(l, usuarioId)).length >= 2;
