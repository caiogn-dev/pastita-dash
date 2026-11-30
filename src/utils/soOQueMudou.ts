/**
 * Diferença entre o metadata que a tela abriu e o que ela quer gravar.
 *
 * O servidor MESCLA o PATCH de metadata por cima do banco (server2 30dae1d1)
 * e `null` apaga a chave. Mandar o objeto inteiro de uma cópia velha desfazia
 * o que outra tela tinha acabado de salvar.
 */
export function soOQueMudou(
  antes: Record<string, unknown> | null | undefined,
  depois: Record<string, unknown>,
): Record<string, unknown> {
  const a = antes || {};
  const saida: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(depois)) {
    if (v === undefined) {
      if (k in a) saida[k] = null;
    } else if (JSON.stringify(v) !== JSON.stringify(a[k])) {
      saida[k] = v;
    }
  }
  for (const k of Object.keys(a)) {
    if (!(k in depois)) saida[k] = null;
  }
  return saida;
}
