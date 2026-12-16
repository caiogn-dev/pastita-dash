/**
 * Caminho de um arquivo da pasta `public/` respeitando a base do vite.
 * Em produção a base é '/', e isto devolve o mesmo '/brand/x.png' de antes;
 * na prévia pelo code-server (/absproxy/5193/) o '/brand/x.png' cru apontava
 * para a raiz do VS Code e a imagem sumia.
 */
export function caminhoPublico(arquivo: string): string {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
  return `${base}/${arquivo.replace(/^\/+/, '')}`;
}
