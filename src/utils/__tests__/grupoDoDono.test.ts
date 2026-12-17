import { souDonoDe, temGrupo } from '../grupoDoDono';

const loja = (owner: number, status = 'active') => ({ owner, status } as { owner: number; status: 'active' | 'inactive' });

describe('grupo do dono', () => {
  it('é dono quando a loja é dele (id em texto ou número)', () => {
    expect(souDonoDe(loja(7), '7')).toBe(true);
    expect(souDonoDe(loja(7), 7)).toBe(true);
    expect(souDonoDe(loja(7), '8')).toBe(false);
    expect(souDonoDe(null, '7')).toBe(false);
    expect(souDonoDe(loja(7), null)).toBe(false);
  });

  it('tem grupo com 2 ou mais lojas ATIVAS dele — loja da equipe e loja desativada não contam', () => {
    expect(temGrupo([loja(7), loja(7)], '7')).toBe(true);
    expect(temGrupo([loja(7)], '7')).toBe(false);
    expect(temGrupo([loja(7), loja(9)], '7')).toBe(false);
    expect(temGrupo([loja(7), loja(7, 'inactive')], '7')).toBe(false);
  });

  it('vale o sou_dono do servidor: Dono pela equipe entra mesmo sem ser o owner do cadastro', () => {
    const daEquipe = { owner: 14, status: 'active' as const, sou_dono: true };
    expect(souDonoDe(daEquipe, '1')).toBe(true);
    expect(temGrupo([daEquipe, daEquipe], '1')).toBe(true);
  });

  it('sou_dono false manda mesmo quando o owner bate (servidor decide)', () => {
    expect(souDonoDe({ owner: 7, status: 'active', sou_dono: false }, '7')).toBe(false);
  });
});
