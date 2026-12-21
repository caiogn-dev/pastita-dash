import { ACOES_DO_PAPEL, papelPode } from '../papelNaLoja';

/**
 * Cópia literal de `ROLE_PERMISSIONS` em server2/apps/stores/permissions.py.
 * Se o servidor mudar, este teste é o lembrete de mudar o espelho junto.
 */
const ROLE_PERMISSIONS_DO_SERVIDOR = {
  owner:    ['catalog', 'orders', 'cancel_order', 'reports', 'team', 'whatsapp', 'config'],
  manager:  ['catalog', 'orders', 'cancel_order', 'reports', 'whatsapp'],
  operator: ['orders', 'reports'],
  viewer:   ['reports'],
};

describe('papel na loja (espelho do servidor)', () => {
  it('é o mesmo mapa de ROLE_PERMISSIONS', () => {
    const espelho = Object.fromEntries(
      Object.entries(ACOES_DO_PAPEL).map(([papel, acoes]) => [papel, [...acoes].sort()]),
    );
    const servidor = Object.fromEntries(
      Object.entries(ROLE_PERMISSIONS_DO_SERVIDOR).map(([papel, acoes]) => [papel, [...acoes].sort()]),
    );
    expect(espelho).toEqual(servidor);
  });

  it('dono pode tudo', () => {
    for (const acao of ROLE_PERMISSIONS_DO_SERVIDOR.owner) expect(papelPode('owner', acao as never)).toBe(true);
  });

  it('visualizador não lança pedido; operador lança mas não mexe no cardápio', () => {
    expect(papelPode('viewer', 'orders')).toBe(false);
    expect(papelPode('viewer', 'reports')).toBe(true);
    expect(papelPode('operator', 'orders')).toBe(true);
    expect(papelPode('operator', 'catalog')).toBe(false);
    expect(papelPode('manager', 'team')).toBe(false);
  });

  it('item sem ação exigida aparece para qualquer papel', () => {
    expect(papelPode('viewer', undefined)).toBe(true);
  });

  it('sem papel (servidor antigo) ou papel desconhecido: mostra tudo, como antes', () => {
    expect(papelPode(null, 'orders')).toBe(true);
    expect(papelPode(undefined, 'team')).toBe(true);
    expect(papelPode('papel-novo' as never, 'team')).toBe(true);
  });
});
