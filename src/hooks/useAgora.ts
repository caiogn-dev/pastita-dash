/**
 * Relógio de tela: devolve o instante atual (ms) e renova a cada `intervaloMs`.
 * Passa pelo `usePolling`: com a aba escondida não re-renderiza a página
 * inteira à toa, e ao voltar atualiza na hora (o "há 12 min" não fica velho).
 * `ativo=false` desliga o relógio.
 */
import { useState } from 'react';
import { usePolling } from './usePolling';

export const useAgora = (intervaloMs: number, ativo = true): number => {
  const [agora, setAgora] = useState(() => Date.now());
  usePolling(() => setAgora(Date.now()), intervaloMs, ativo);
  return agora;
};
