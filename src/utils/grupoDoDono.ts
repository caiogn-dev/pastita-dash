/**
 * Quem vê as telas do grupo (17/12).
 *
 * "Lojas juntas" e "Metas" só fazem sentido para quem é dono de duas ou mais
 * lojas ativas — o mesmo corte do servidor (`lojas_do_grupo`). "Marcas do
 * delivery" é do dono da loja aberta: a equipe recebe 403 lá.
 */
import type { Store } from '../services/storesApi';

type Id = string | number | null | undefined;

export const souDonoDe = (loja: Pick<Store, 'owner'> | null | undefined, usuarioId: Id): boolean =>
  !!loja && usuarioId !== null && usuarioId !== undefined && String(loja.owner) === String(usuarioId);

export const temGrupo = (lojas: Pick<Store, 'owner' | 'status'>[], usuarioId: Id): boolean =>
  lojas.filter((l) => l.status === 'active' && souDonoDe(l, usuarioId)).length >= 2;
