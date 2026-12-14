/**
 * Exportar = a aba e a busca que estão na tela.
 *
 * As abas agora são por ritmo, e o servidor só sabe filtrar pela régua fixa
 * (`?segmento=`). Mandar o lojista exportar "Parando" e entregar a base
 * inteira seria a planilha mentindo; então a planilha sai das MESMAS linhas
 * que a tabela mostra, no formato que o Excel em português abre direto.
 */
import { planilhaDaLista } from '../planilhaDaLista';

const cliente = (extra: Record<string, unknown> = {}) => ({
  id: 'c1',
  user_name: 'Aline Nasche',
  user_email: 'aline@x.com',
  email: '',
  phone: '5511975373744',
  whatsapp: '',
  gasto_real: 1152.33,
  pedidos_reais: 3,
  dias_sem_comprar: 20,
  intervalo_de_costume: 7,
  accepts_marketing: true,
  default_address: { neighborhood: 'Plano Diretor Sul' },
  ...extra,
});

const linhas = (texto: string) => texto.replace(/^\uFEFF/, '').split('\r\n').filter(Boolean);

describe('planilha da lista', () => {
  it('começa com BOM e usa ponto e vírgula, como o Excel em português espera', () => {
    const csv = planilhaDaLista([{ cliente: cliente() as never, grupo: 'parando' }]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(linhas(csv)[0]).toBe(
      'Nome;Telefone;E-mail;Bairro;Ritmo;Dias sem comprar;Costuma pedir (dias);Pedidos;Total gasto;Ticket médio;Aceita marketing',
    );
  });

  it('dinheiro com vírgula e o ritmo escrito como na aba', () => {
    const [, linha] = linhas(planilhaDaLista([{ cliente: cliente() as never, grupo: 'parando' }]));
    expect(linha).toBe('Aline Nasche;5511975373744;aline@x.com;Plano Diretor Sul;Parando;20;7;3;1152,33;384,11;sim');
  });

  it('nunca comprou sai com dias em branco, não zero', () => {
    const [, linha] = linhas(planilhaDaLista([{
      cliente: cliente({ dias_sem_comprar: null, intervalo_de_costume: null, pedidos_reais: 0, gasto_real: 0 }) as never,
      grupo: 'nunca_compraram',
    }]));
    expect(linha.split(';').slice(4, 8)).toEqual(['Nunca compraram', '', '', '0']);
  });

  it('e-mail interno do sistema não vai para a planilha', () => {
    const [, linha] = linhas(planilhaDaLista([{
      cliente: cliente({ user_email: '5511975373744@pastita.local' }) as never, grupo: 'no_ritmo',
    }]));
    expect(linha.split(';')[2]).toBe('');
  });

  it('nome com ponto e vírgula ou aspas não quebra a coluna', () => {
    const [, linha] = linhas(planilhaDaLista([{ cliente: cliente({ user_name: 'Ana; "Paula"' }) as never, grupo: 'no_ritmo' }]));
    expect(linha.startsWith('"Ana; ""Paula""";')).toBe(true);
  });

  it('nome digitado no checkout não vira fórmula no Excel', () => {
    const [, linha] = linhas(planilhaDaLista([{ cliente: cliente({ user_name: '=HYPERLINK("x")' }) as never, grupo: 'no_ritmo' }]));
    expect(linha.startsWith('"\'=HYPERLINK(""x"")";')).toBe(true);
  });
});
