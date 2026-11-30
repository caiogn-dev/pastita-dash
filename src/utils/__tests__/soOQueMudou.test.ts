import { soOQueMudou } from '../soOQueMudou';

describe('soOQueMudou (PATCH de metadata só com o que a tela mexeu)', () => {
  it('manda só a chave alterada', () => {
    expect(soOQueMudou({ a: 1, b: { x: 1 } }, { a: 1, b: { x: 2 } })).toEqual({ b: { x: 2 } });
  });
  it('chave nova entra', () => {
    expect(soOQueMudou({ a: 1 }, { a: 1, c: true })).toEqual({ c: true });
  });
  it('chave removida ou undefined vira null (o servidor apaga)', () => {
    expect(soOQueMudou({ a: 1, b: 2 }, { a: 1, b: undefined })).toEqual({ b: null });
    expect(soOQueMudou({ a: 1, b: 2 }, { a: 1 })).toEqual({ b: null });
  });
  it('nada mudou → objeto vazio', () => {
    expect(soOQueMudou({ a: [1, 2] }, { a: [1, 2] })).toEqual({});
  });
});
