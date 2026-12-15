/**
 * O que falta para o botão principal fazer o que diz — generalizado do Novo
 * pedido (`faltaNoPasso`/`oQueFalta`, 28/10).
 *
 * Botão cinza sem motivo é o defeito nº 4 do diagnóstico do redesign (PDV,
 * Caixa, Detalhe, Nova campanha…): a pessoa clica, nada acontece, e ela não
 * sabe por quê. Aqui a tela lista as regras NA ORDEM em que a pessoa as
 * resolve, e o botão diz a primeira que falta ("Falta: escolha o cliente") e
 * leva até ela.
 *
 *   const falta = useOQueFalta([
 *     { falta: !cliente, rotulo: 'Escolha o cliente', focar: () => irPara('cliente') },
 *     { falta: itens.length === 0, rotulo: 'Adicione um item', focar: focarCampo(buscaRef) },
 *   ]);
 *   falta.pronto        // nada falta
 *   falta.frase         // "Falta: escolha o cliente" | null
 *   falta.irAteOQueFalta()
 */
import type { RefObject } from 'react';

export interface RegraDoQueFalta {
  /** A regra está pendente? */
  falta: boolean;
  /** O que fazer, como ordem curta: "Escolha o cliente", "Informe o telefone". */
  rotulo: string;
  /** Leva até o lugar que resolve (troca de passo, foca o campo). Ver `focarCampo`. */
  focar?: () => void;
}

export interface OQueFalta {
  /** Nada falta: o botão faz o que diz. */
  pronto: boolean;
  /** A primeira regra pendente, na ordem dada. */
  primeira: RegraDoQueFalta | null;
  /** Todas as pendentes, na ordem dada (para marcar passos na trilha). */
  pendentes: RegraDoQueFalta[];
  /** "Falta: escolha o cliente" — ou `null` quando nada falta. */
  frase: string | null;
  /** Leva até a primeira pendência. Devolve `true` se havia algo a levar. */
  irAteOQueFalta: () => boolean;
}

/**
 * "Escolha o cliente" → "escolha o cliente" (vai depois de "Falta: ").
 * Sigla fica como está: "CPF do cliente" não vira "cPF do cliente".
 */
export function emMinuscula(rotulo: string): string {
  const [primeira, segunda] = rotulo;
  if (!primeira || (segunda && segunda !== segunda.toLowerCase())) return rotulo;
  return primeira.toLowerCase() + rotulo.slice(1);
}

/** Frase do botão: "Falta: escolha o cliente". */
export function fraseDoQueFalta(rotulo: string, prefixo = 'Falta'): string {
  return `${prefixo}: ${emMinuscula(rotulo)}`;
}

/** Versão pura do hook — para usar fora de componente (e em teste). */
export function oQueFaltaEm(regras: RegraDoQueFalta[], prefixo = 'Falta'): OQueFalta {
  const pendentes = regras.filter((r) => r.falta);
  const primeira = pendentes[0] ?? null;
  return {
    pronto: primeira === null,
    primeira,
    pendentes,
    frase: primeira ? fraseDoQueFalta(primeira.rotulo, prefixo) : null,
    irAteOQueFalta: () => {
      if (!primeira) return false;
      primeira.focar?.();
      return true;
    },
  };
}

/**
 * O que falta, a partir de regras ordenadas. Conta barata, sem memo: as regras
 * mudam a cada tecla do formulário, e a resposta precisa acompanhar.
 */
export function useOQueFalta(regras: RegraDoQueFalta[], prefixo = 'Falta'): OQueFalta {
  return oQueFaltaEm(regras, prefixo);
}

/**
 * `focar` pronto para um campo: rola até ele (no meio da tela, para o rótulo
 * aparecer) e põe o cursor. Sem rolagem suave quando a pessoa pediu menos
 * movimento no sistema.
 */
export function focarCampo(ref: RefObject<HTMLElement | null>): () => void {
  return () => {
    const el = ref.current;
    if (!el) return;
    const semMovimento = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView?.({ block: 'center', behavior: semMovimento ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
  };
}
