/**
 * Peças do quadro em volta dos cartões.
 *
 * 14/12: a agenda virou o período Amanhã/7 dias (`AgendaDoQuadro`), a fila de
 * "Próximos" saiu da barra (as colunas já vêm na ordem do próximo a sair) e a
 * faixa recolhida, sem uso desde 04/12, foi embora. Sobrou a preferência.
 */
import { useCallback, useState } from 'react';

/** Aberto/fechado que sobrevive ao F5: cada loja abre o quadro do seu jeito. */
export function usePreferencia(chave: string, padrao: boolean): [boolean, () => void] {
  const [valor, setValor] = useState<boolean>(() => {
    try {
      const salvo = localStorage.getItem(chave);
      return salvo === null ? padrao : salvo === '1';
    } catch { return padrao; }
  });
  const alternar = useCallback(() => {
    setValor((v) => {
      try { localStorage.setItem(chave, v ? '0' : '1'); } catch { /* modo privado */ }
      return !v;
    });
  }, [chave]);
  return [valor, alternar];
}
