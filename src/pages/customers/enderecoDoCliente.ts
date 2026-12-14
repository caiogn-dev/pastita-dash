/**
 * Endereço do cliente como a comanda escreve — compartilhado pelo formulário
 * e pela ficha (antes viviam no meio do CustomersPage.tsx).
 */
import type { StoreCustomerAddress } from '../../services/storesApi';

export const ENDERECO_VAZIO: StoreCustomerAddress = {
  street: '', number: '', complement: '', neighborhood: '', city: '', state: '', zip_code: '', is_default: false,
};

export function enderecoPreenchido(a: StoreCustomerAddress): boolean {
  return Boolean((a.street ?? '').trim() || (a.number ?? '').trim() || (a.neighborhood ?? '').trim()
    || (a.city ?? '').trim() || (a.zip_code ?? '').trim());
}

/** "Rua X, nº 9" — como a comanda escreve. */
export function linhaDoEndereco(a: StoreCustomerAddress): string {
  return [a.street?.trim(), a.number?.trim() ? `nº ${a.number.trim()}` : ''].filter(Boolean).join(', ');
}

/** Link do Google Maps para o endereço — o entregador abre direto no celular. */
export function mapaDoEndereco(a: StoreCustomerAddress): string {
  const texto = [linhaDoEndereco(a).replace('nº ', ''), a.neighborhood, a.city, a.state, a.zip_code]
    .map((v) => (v ?? '').trim()).filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(texto)}`;
}

/** "Recepção · Centro · Palmas-TO" */
export function complementoDoEndereco(a: StoreCustomerAddress): string {
  const cidade = [a.city?.trim(), a.state?.trim()].filter(Boolean).join('-');
  return [a.complement?.trim(), a.neighborhood?.trim(), cidade].filter(Boolean).join(' · ');
}
