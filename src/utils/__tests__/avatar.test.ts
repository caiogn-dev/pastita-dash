import { CLASSE_DO_AVATAR, getInitials } from '../avatar';

describe('CLASSE_DO_AVATAR', () => {
  it('é cinza: nada de cor de marca nem de estado', () => {
    expect(CLASSE_DO_AVATAR).toBe('bg-surface-2 text-fg-muted-token');
  });
});

describe('getInitials', () => {
  it('extrai iniciais de nome completo', () => {
    expect(getInitials('João Silva')).toBe('JS');
  });
  it('limita a 2 caracteres', () => {
    expect(getInitials('Ana Paula Costa')).toBe('AP');
  });
  it('usa últimos 2 dígitos do telefone como fallback', () => {
    expect(getInitials(undefined, '11999990042')).toBe('42');
  });
  it('retorna ? quando sem nome e sem telefone', () => {
    expect(getInitials()).toBe('?');
  });
  it('funciona com nome de uma palavra', () => {
    expect(getInitials('Maria')).toBe('M');
  });
  it('retorna ? com telefone vazio', () => {
    expect(getInitials(undefined, '')).toBe('?');
  });
});
