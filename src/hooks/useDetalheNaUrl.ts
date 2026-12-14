/**
 * O item aberto ao lado mora na URL: `?abrir=<id>` (Clientes, 14/12 — agora
 * para toda tabela indexada).
 *
 * Por que na URL: o link da linha abre a ficha direto (mandar no WhatsApp,
 * abrir em outra aba), o F5 não fecha o que estava aberto, e o Voltar do
 * navegador fecha a gaveta em vez de sair da tela.
 *
 * História do navegador, de propósito:
 *   - `abrir` EMPILHA (o Voltar fecha);
 *   - `trocar` (J/K) SUBSTITUI — andar dez fichas não pode virar dez Voltar;
 *   - `fechar` VOLTA quando foi o painel que abriu (a história fica limpa) e
 *     substitui quando a pessoa chegou pelo link (voltar a sairia do painel).
 *
 * Os outros parâmetros (aba, busca, página) ficam como estavam.
 */
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

export interface DetalheNaUrl {
  /** O id aberto, ou `null`. */
  id: string | null;
  /** Abre (empilha na história: o Voltar fecha). */
  abrir: (id: string) => void;
  /** Troca o aberto sem empilhar (J/K). */
  trocar: (id: string) => void;
  /**
   * Fecha. Chamar duas vezes seguidas (Esc + clique) fecha uma vez só:
   * devolve `true` só na chamada que fechou.
   */
  fechar: () => boolean;
  /** Endereço que abre o item — para `<Link>` na linha (nova aba, copiar link). */
  hrefDe: (id: string) => string;
}

/** Marca, no estado da história, que foi o painel que abriu a gaveta. */
const ABERTA_PELO_PAINEL = '__abertaPeloPainel';

function abertaPeloPainel(state: unknown): boolean {
  return Boolean(state && typeof state === 'object' && (state as Record<string, unknown>)[ABERTA_PELO_PAINEL]);
}

export function useDetalheNaUrl(parametro = 'abrir'): DetalheNaUrl {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const id = params.get(parametro) || null;

  const estado = location.state;
  const mudar = useCallback(
    (valor: string | null, replace: boolean, state: unknown) => {
      setParams(
        (anterior) => {
          const proximo = new URLSearchParams(anterior);
          if (valor) proximo.set(parametro, valor);
          else proximo.delete(parametro);
          return proximo;
        },
        { replace, state },
      );
    },
    [parametro, setParams],
  );

  // Esc e clique no fundo podem chegar no mesmo instante: o segundo `fechar`
  // daria um Voltar a mais e tiraria a pessoa da tela.
  const fechando = useRef(false);
  useEffect(() => {
    fechando.current = false;
  }, [id]);

  const abrir = useCallback(
    (novo: string) => {
      // Já aberta (link de dentro da ficha): troca, não empilha outra.
      if (id) mudar(novo, true, estado);
      else mudar(novo, false, { ...(estado && typeof estado === 'object' ? estado : {}), [ABERTA_PELO_PAINEL]: true });
    },
    [id, estado, mudar],
  );

  const trocar = useCallback((novo: string) => mudar(novo, true, estado), [estado, mudar]);

  const fechar = useCallback(() => {
    if (!id || fechando.current) return false;
    fechando.current = true;
    window.setTimeout(() => {
      fechando.current = false;
    }, 1000);
    if (abertaPeloPainel(estado)) navigate(-1);
    else mudar(null, true, estado);
    return true;
  }, [id, estado, navigate, mudar]);

  const hrefDe = useCallback(
    (alvo: string) => {
      const p = new URLSearchParams(params);
      p.set(parametro, alvo);
      return `${location.pathname}?${p.toString()}`;
    },
    [params, parametro, location.pathname],
  );

  return useMemo(() => ({ id, abrir, trocar, fechar, hrefDe }), [id, abrir, trocar, fechar, hrefDe]);
}
