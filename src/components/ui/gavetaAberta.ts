/**
 * Há uma gaveta aberta? Quem flutua no canto direito (a bolinha do WhatsApp)
 * precisa saber: o rodapé da gaveta (o botão principal do pedido) mora
 * exatamente ali, e a bolinha, por cima de tudo, cobria o "Saiu p/ entrega"
 * (vitrine, 15/12).
 *
 * Contador, não booleano: uma gaveta pode abrir sobre outra.
 */
import { useSyncExternalStore } from 'react';

let abertas = 0;
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((ouvinte) => ouvinte());

/** Marca uma gaveta aberta; devolve o "fechou" (serve direto de cleanup de efeito). */
export function marcarGavetaAberta(): () => void {
  abertas += 1;
  avisar();
  let fechou = false;
  return () => {
    if (fechou) return;
    fechou = true;
    abertas = Math.max(0, abertas - 1);
    avisar();
  };
}

export function useGavetaAberta(): boolean {
  return useSyncExternalStore(
    (ouvinte) => {
      ouvintes.add(ouvinte);
      return () => { ouvintes.delete(ouvinte); };
    },
    () => abertas > 0,
    () => false,
  );
}
