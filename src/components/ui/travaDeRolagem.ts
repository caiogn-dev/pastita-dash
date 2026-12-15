/**
 * Trava a rolagem do body enquanto houver modal ou gaveta aberta.
 *
 * Contada, não booleana: modais aninhados (a gaveta do pedido + o "Cancelar?"
 * dentro dela) seguram a trava cada um, e o body só volta a rolar quando o
 * ÚLTIMO fecha. Sem a contagem, fechar o de dentro resetava overflow='' e o
 * fundo passava a rolar atrás do de fora.
 *
 * Um contador só para Modal e Gaveta: com dois, um destravava o outro.
 */
let travas = 0;

/** Trava; devolve o destravar (serve direto de cleanup de efeito). */
export function travarRolagemDoBody(): () => void {
  travas += 1;
  document.body.style.overflow = 'hidden';
  let soltou = false;
  return () => {
    if (soltou) return;
    soltou = true;
    travas = Math.max(0, travas - 1);
    if (travas === 0) document.body.style.overflow = '';
  };
}
