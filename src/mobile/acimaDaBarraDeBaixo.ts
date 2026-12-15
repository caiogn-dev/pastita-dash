/**
 * Classe para barra fixa no rodapé que precisa ficar ACIMA da `BottomNav` do
 * `MobileShell` (abaixo de 768px, `useIsMobileViewport`).
 *
 * A `ColunaDeContexto` do kit vira barra fixa (`bottom-0`, z-30) abaixo de
 * lg; no celular a `BottomNav` (62px + área segura, z-50) cobria a barra
 * inteira — o botão principal do pedido sumia (vitrine, 14/12). Entre 768 e
 * 1024px não há `BottomNav`, e a barra fica no chão.
 *
 *   <ColunaDeContexto className={ACIMA_DA_BARRA_DE_BAIXO} … />
 *
 * Provisório: o lugar certo é a própria peça (ou uma variável CSS da altura
 * da barra no `MobileShell`) — anotado para a sessão da moldura.
 */
export const ACIMA_DA_BARRA_DE_BAIXO = 'max-md:bottom-[calc(62px+env(safe-area-inset-bottom))]';
