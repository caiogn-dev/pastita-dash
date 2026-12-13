/**
 * Regras da tela da roleta de descontos que não dependem de tela.
 *
 * A validação ESPELHA a do servidor (server2 apps/stores/services/
 * roleta_config.py): o lojista vê o erro no campo antes de salvar, com a
 * mesma frase que o servidor devolveria em `error.details`.
 */
import type { PremioDaRoleta } from '../../../../services/roleta';
import {
  SUGESTOES_DA_ROLETA,
  chancesDosPremios,
  descreverPremio,
  errosDoServidor,
  formatarChance,
  linhasDaFatia,
  mudarPremio,
  opcoesComOAtual,
  premioParaEnviar,
  rascunhoDoPremio,
  textoSugerido,
  validarConfig,
  validarPremio,
  type RascunhoDaConfig,
} from '../regrasDaRoleta';

const premio = (extra: Partial<PremioDaRoleta> = {}): PremioDaRoleta => ({
  id: 'p', tipo: 'percentual', valor: 10, texto_fatia: '10% OFF', pedido_minimo: null,
  desconto_maximo: null, peso: 10, ativo: true, ...extra,
});

const CONFIG: RascunhoDaConfig = {
  ativo: false, abrir_depois_min: 2, cupom_dias: 1, girar_de_novo_dias: 7, publico: 'todos',
  titulo: 'Gire e ganhe um desconto', texto: 'Todo giro pode valer um prêmio. Boa sorte!',
};

describe('chance de cada prêmio', () => {
  it('é o peso sobre a soma dos pesos dos prêmios ATIVOS', () => {
    const lista = [premio({ peso: 30 }), premio({ peso: 10 }), premio({ peso: 60, ativo: false })];
    expect(chancesDosPremios(lista)).toEqual([75, 25, null]);
  });

  it('as sugestões do Prefiro somam 100%', () => {
    const chances = chancesDosPremios(SUGESTOES_DA_ROLETA.map((s) => ({ ...s, ativo: true })));
    expect(chances).toEqual([30, 15, 20, 15, 15, 5]);
  });

  it('sem prêmio ativo, ninguém tem chance', () => {
    expect(chancesDosPremios([premio({ ativo: false })])).toEqual([null]);
    expect(chancesDosPremios([])).toEqual([]);
  });

  it('escreve sem casa decimal quando é inteiro e com vírgula quando não é', () => {
    expect(formatarChance(30)).toBe('30%');
    expect(formatarChance(100 / 6)).toBe('16,7%');
    expect(formatarChance(null)).toBe('—');
  });
});

describe('descrição do prêmio', () => {
  it('diz o que o cliente ganha e a regra, em reais', () => {
    expect(descreverPremio(premio({ valor: 5 }))).toBe('5% de desconto');
    expect(descreverPremio(premio({ valor: 15, pedido_minimo: 60, desconto_maximo: 20 })))
      .toBe('15% de desconto até R$ 20,00 · pedido a partir de R$ 60,00');
    expect(descreverPremio(premio({ tipo: 'valor', valor: 5, pedido_minimo: 40 })))
      .toBe('R$ 5,00 de desconto · pedido a partir de R$ 40,00');
    expect(descreverPremio(premio({ tipo: 'frete', valor: 0, pedido_minimo: 40 })))
      .toBe('Frete grátis · pedido a partir de R$ 40,00');
    expect(descreverPremio(premio({ tipo: 'nada', valor: 0 }))).toBe('Sem prêmio');
  });

  it('percentual quebrado sai com vírgula', () => {
    expect(descreverPremio(premio({ valor: 7.5 }))).toBe('7,5% de desconto');
  });
});

describe('texto da fatia', () => {
  it('a última palavra vai para a linha de baixo', () => {
    expect(linhasDaFatia('10% OFF')).toEqual(['10%', 'OFF']);
    expect(linhasDaFatia('Frete grátis')).toEqual(['Frete', 'grátis']);
    expect(linhasDaFatia('15% OFF até R$20')).toEqual(['15% OFF até', 'R$20']);
    expect(linhasDaFatia('Quase!')).toEqual(['Quase!']);
    expect(linhasDaFatia('  ')).toEqual([]);
  });

  it('sugere o texto pelo prêmio, sem passar de 16 letras', () => {
    expect(textoSugerido('percentual', 10)).toBe('10% OFF');
    expect(textoSugerido('valor', 5)).toBe('R$ 5 OFF');
    expect(textoSugerido('valor', 7.5)).toBe('R$ 7,50 OFF');
    expect(textoSugerido('frete', 0)).toBe('Frete grátis');
    expect(textoSugerido('nada', 0)).toBe('Quase!');
    expect(textoSugerido('percentual', null)).toBe('');
    expect(textoSugerido('valor', 1234567).length).toBeLessThanOrEqual(16);
  });

  it('o texto acompanha o prêmio enquanto o lojista não escreveu o dele', () => {
    const novo = rascunhoDoPremio();
    const doze = mudarPremio(novo, { valor: 12 });
    expect(doze.texto_fatia).toBe('12% OFF');
    const frete = mudarPremio(doze, { tipo: 'frete' });
    expect(frete.texto_fatia).toBe('Frete grátis');

    const proprio = mudarPremio(doze, { texto_fatia: 'Dozão!' });
    expect(mudarPremio(proprio, { valor: 20 }).texto_fatia).toBe('Dozão!');
  });
});

describe('validação do prêmio (a mesma do servidor)', () => {
  const valido = rascunhoDoPremio();

  it('o prêmio novo já nasce válido', () => {
    expect(validarPremio(valido)).toEqual({});
  });

  it('texto da fatia: obrigatório e até 16 letras', () => {
    expect(validarPremio({ ...valido, texto_fatia: '  ' }).texto_fatia).toBe('Escreva o texto da fatia');
    expect(validarPremio({ ...valido, texto_fatia: 'x'.repeat(17) }).texto_fatia).toBe('Até 16 letras');
    expect(validarPremio({ ...valido, texto_fatia: 'x'.repeat(16) }).texto_fatia).toBeUndefined();
  });

  it('peso: inteiro maior que zero', () => {
    expect(validarPremio({ ...valido, peso: 0 }).peso).toBe('Peso maior que zero');
    expect(validarPremio({ ...valido, peso: null }).peso).toBe('Peso maior que zero');
    expect(validarPremio({ ...valido, peso: 1.5 }).peso).toBe('Use um número inteiro');
  });

  it('valor coerente com o tipo', () => {
    expect(validarPremio({ ...valido, valor: 0 }).valor).toBe('Entre 1% e 100%');
    expect(validarPremio({ ...valido, valor: 101 }).valor).toBe('Entre 1% e 100%');
    expect(validarPremio({ ...valido, tipo: 'valor', valor: null }).valor).toBe('Valor maior que zero');
    // Frete e "sem prêmio" não têm valor: o servidor grava 0.
    expect(validarPremio({ ...valido, tipo: 'frete', valor: null })).toEqual({});
    expect(validarPremio({ ...valido, tipo: 'nada', valor: null, texto_fatia: 'Quase!' })).toEqual({});
  });

  it('desconto máximo só conta no percentual', () => {
    expect(validarPremio({ ...valido, desconto_maximo: 0 }).desconto_maximo).toBe('Maior que zero ou vazio');
    expect(validarPremio({ ...valido, tipo: 'valor', valor: 5, desconto_maximo: 0 })).toEqual({});
  });
});

describe('o que vai para o servidor', () => {
  it('frete e "sem prêmio" vão com valor 0; desconto máximo só no percentual; mínimo some no "sem prêmio"', () => {
    const r = { ...rascunhoDoPremio(), tipo: 'frete' as const, valor: null, pedido_minimo: 40, desconto_maximo: 9 };
    expect(premioParaEnviar(r)).toEqual({
      tipo: 'frete', valor: 0, texto_fatia: '10% OFF', pedido_minimo: 40, desconto_maximo: null, peso: 10, ativo: true,
    });
    const nada = premioParaEnviar({ ...r, tipo: 'nada', texto_fatia: ' Quase! ' });
    expect(nada).toMatchObject({ valor: 0, pedido_minimo: null, texto_fatia: 'Quase!' });
  });

  it('prêmio que já existe vai com o id; o novo vai sem (o servidor cria)', () => {
    expect(premioParaEnviar(rascunhoDoPremio(premio({ id: 'abc' })))).toHaveProperty('id', 'abc');
    expect(premioParaEnviar(rascunhoDoPremio())).not.toHaveProperty('id');
  });
});

describe('validação da configuração', () => {
  it('a padrão é válida', () => {
    expect(validarConfig(CONFIG, { ligando: false, premiosAtivos: 0 })).toEqual({});
  });

  it('título até 60 letras e texto até 140', () => {
    const erros = validarConfig({ ...CONFIG, titulo: 'x'.repeat(61), texto: 'y'.repeat(141) }, { ligando: false, premiosAtivos: 1 });
    expect(erros).toEqual({ titulo: 'Até 60 letras', texto: 'Até 140 letras' });
  });

  it('não liga sem prêmio ativo — a roleta não apareceria no cardápio', () => {
    expect(validarConfig({ ...CONFIG, ativo: true }, { ligando: true, premiosAtivos: 0 }).ativo)
      .toBe('Ative ao menos um prêmio para ligar a roleta');
    expect(validarConfig({ ...CONFIG, ativo: true }, { ligando: true, premiosAtivos: 2 })).toEqual({});
  });

  it('faixas do servidor: abrir de 0 a 60 min, cupom de 1 a 30 dias', () => {
    const erros = validarConfig({ ...CONFIG, abrir_depois_min: 61, cupom_dias: 0 }, { ligando: false, premiosAtivos: 1 });
    expect(erros).toEqual({ abrir_depois_min: 'Entre 0 e 60', cupom_dias: 'Entre 1 e 30' });
  });
});

describe('erros que o servidor devolve em error.details', () => {
  const falha = (details: unknown) => ({ isAxiosError: true, response: { status: 400, data: { error: { code: 'validation_error', message: 'Invalid data provided.', details } } } });

  it('separa os campos da configuração e os de cada prêmio', () => {
    expect(errosDoServidor(falha({
      abrir_depois_min: 'Entre 0 e 60',
      premios: [{}, { texto_fatia: 'Até 16 letras', peso: ['Peso maior que zero'] }],
    }))).toEqual({
      config: { abrir_depois_min: 'Entre 0 e 60' },
      premios: [{}, { texto_fatia: 'Até 16 letras', peso: 'Peso maior que zero' }],
    });
  });

  it('sem erro de campo (queda, 500, 404) não inventa erro de campo', () => {
    expect(errosDoServidor(falha({}))).toBeNull();
    expect(errosDoServidor(new Error('rede'))).toBeNull();
    expect(errosDoServidor({ response: { status: 500, data: '<html>' } })).toBeNull();
  });
});

describe('opções das listas', () => {
  it('um valor salvo fora da lista continua aparecendo, na ordem', () => {
    expect(opcoesComOAtual([0, 1, 2, 5], 4)).toEqual([0, 1, 2, 4, 5]);
    expect(opcoesComOAtual([0, 1, 2], 2)).toEqual([0, 1, 2]);
  });
});
