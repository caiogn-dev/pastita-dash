// 15/12 "Comanda": avatar é cinza — iniciais em tinta 2 sobre o rebaixado.
// Cor na tela é estado (folha/âmbar/tomate/azul) ou "a vez" (ouro); um avatar
// colorido por nome competia com os dois e não dizia nada.
export const CLASSE_DO_AVATAR = 'bg-surface-2 text-fg-muted-token';

export function getInitials(name?: string, phone?: string): string {
  if (name) return name.split(' ').filter(Boolean).map(n => n[0]).join('').toUpperCase().slice(0, 2);
  return phone?.slice(-2) || '?';
}
