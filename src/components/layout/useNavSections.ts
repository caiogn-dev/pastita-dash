/**
 * A árvore de navegação, montada uma vez, consumida por todos.
 *
 * A Navbar montava as seções internamente. Quando a coluna lateral e a trilha
 * passaram a precisar da mesma árvore, a saída fácil seria copiar as quatro
 * linhas de `useMemo` para cada uma — e aí `automationEnabled` mudaria em um
 * lugar e não no outro, do jeito clássico.
 *
 * Um hook. Três consumidores.
 */
import { useMemo } from 'react';

import { useStore } from '../../hooks/useStore';
import { useTotalUnreadCount } from '../../stores/chatStore';
import { useAutomationEnabled } from '../../hooks/useAutomationEnabled';
import { lojaUsaCaixa } from '../../utils/lojaUsaCaixa';
import { souDonoDe, temGrupo } from '../../utils/grupoDoDono';
import { useAuthStore } from '../../stores/authStore';
import { buildNavSections, type NavSection } from './navSections';

export function useNavSections(): NavSection[] {
  const { store, stores } = useStore();
  const usuarioId = useAuthStore((s) => s.user?.id);
  const grupoEnabled = temGrupo(stores, usuarioId);
  const marcasEnabled = souDonoDe(store, usuarioId);
  const totalUnreadCount = useTotalUnreadCount();
  const automationEnabled = useAutomationEnabled();
  const caixaEnabled = lojaUsaCaixa(store);
  const planos = (store?.metadata as Record<string, unknown> | undefined)?.planos_de_saladas as
    { ativo?: boolean } | undefined;
  const planosEnabled = planos?.ativo === true;
  // O servidor diz o papel nesta loja; o menu esconde só o que ele recusaria.
  const papel = store?.meu_papel ?? null;

  const storeKey = store?.slug || store?.id || null;
  const storeHref = useMemo(
    () => (path: string) => (storeKey ? `/stores/${storeKey}/${path}` : '/stores'),
    [storeKey]
  );

  return useMemo(
    () =>
      buildNavSections({
        storeHref,
        unreadBadge:
          totalUnreadCount > 0
            ? String(totalUnreadCount > 99 ? '99+' : totalUnreadCount)
            : undefined,
        automationEnabled,
        caixaEnabled,
        planosEnabled,
        grupoEnabled,
        marcasEnabled,
        papel,
      }),
    [storeHref, totalUnreadCount, automationEnabled, caixaEnabled, planosEnabled, grupoEnabled, marcasEnabled, papel]
  );
}

export default useNavSections;
