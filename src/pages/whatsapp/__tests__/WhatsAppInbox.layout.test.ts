/**
 * Regressão de layout do inbox: conversa longa não pode estourar o container.
 *
 * Sintoma relatado em produção: ao abrir uma conversa com muitas mensagens, o
 * feed crescia até a altura do histórico inteiro. O composer saía da tela e a
 * coluna de conversas ficava com uma faixa branca gigante embaixo. Conversas
 * curtas funcionavam — por isso demorou a aparecer.
 *
 * Causa: flex item nasce com `min-height: auto` e se recusa a encolher abaixo do
 * conteúdo. A cadeia .whatsapp-inbox → .chat-panel → .messages-container só
 * respeita a altura do pai se cada elo declarar `min-height: 0`.
 *
 * jsdom não faz layout, então o teste inspeciona o contrato no CSS: cada elo da
 * cadeia precisa do min-height: 0. É o que impede alguém de removê-lo por
 * parecer supérfluo.
 */
import * as fs from 'fs';
import * as path from 'path';

const css = fs.readFileSync(path.resolve(__dirname, '../WhatsAppInbox.css'), 'utf8');

/** Corpo da primeira regra do seletor, sem comentários. */
const regra = (seletor: string): string => {
  const escapado = seletor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`${escapado}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`seletor ${seletor} não encontrado no CSS`);
  return match[1].replace(/\/\*[\s\S]*?\*\//g, '');
};

const temMinHeightZero = (seletor: string): boolean =>
  /min-height:\s*0(?:px)?\s*;/.test(regra(seletor));

describe('cadeia de altura do inbox', () => {
  it.each(['.whatsapp-inbox', '.chat-panel', '.messages-container', '.conversations-panel'])(
    '%s declara min-height: 0 para não crescer com o conteúdo',
    (seletor) => {
      expect(temMinHeightZero(seletor)).toBe(true);
    },
  );

  it('o histórico rola dentro da própria caixa', () => {
    expect(regra('.messages-container')).toMatch(/overflow-y:\s*auto/);
  });

  it('a lista de conversas rola dentro da própria caixa', () => {
    expect(regra('.conversations-list')).toMatch(/overflow-y:\s*auto/);
  });

  it('o container raiz não deixa nada vazar para a página', () => {
    expect(regra('.whatsapp-inbox')).toMatch(/overflow:\s*hidden/);
  });
});

/** Corpo de todas as regras do seletor dentro do @media (max-width: 767px). */
const noCelular = (seletor: string): string => {
  const inicio = css.indexOf('@media (max-width: 767px)');
  const bloco = css.slice(inicio, css.indexOf('\n}\n', inicio));
  const escapado = seletor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return [...bloco.matchAll(new RegExp(`(?:^|\\n|\\})\\s*${escapado}\\s*\\{([^}]*)\\}`, 'g'))]
    .map((m) => m[1])
    .join(';');
};

describe('cabeçalho da conversa (22/12, P8)', () => {
  // Medido a 1280 com a barra lateral e a lista: o chat fica com ~700px e os
  // botões (modo + Resolver + Fechar + Criar pedido + Modelos + Ferramentas)
  // passavam por cima do nome e do telefone do cliente.
  it('quando não cabe, os botões descem de linha em vez de cobrir o nome', () => {
    expect(regra('.chat-header')).toMatch(/flex-wrap:\s*wrap/);
    expect(regra('.chat-actions')).toMatch(/flex-wrap:\s*wrap/);
  });

  it('nome do cliente numa linha só, com reticências', () => {
    const nome = regra('.chat-info h2');
    expect(nome).toMatch(/white-space:\s*nowrap/);
    expect(nome).toMatch(/text-overflow:\s*ellipsis/);
    expect(nome).toMatch(/overflow:\s*hidden/);
  });

  it('modo e botões com a mesma altura de controle denso (32)', () => {
    expect(regra('.tools-toggle-btn')).toMatch(/height:\s*2rem/);
    expect(regra('.mode-btn')).toMatch(/height:\s*1\.75rem/);
    expect(regra('.mode-selector')).toMatch(/padding:\s*0\.125rem/);
  });

  it('no celular o "Robô atende / Eu atendo" volta, só com ícone', () => {
    expect(noCelular('.mode-selector')).not.toMatch(/display:\s*none/);
    expect(noCelular('.mode-btn span')).toMatch(/display:\s*none/);
  });

  it('no celular o campo da mensagem tem 16px (abaixo disso o iPhone dá zoom ao tocar)', () => {
    expect(noCelular('.input-area input')).toMatch(/font-size:\s*1rem/);
  });
  // Medido a 1280 com a gaveta de Ferramentas aberta: a conversa fica com ~330px
  // e os botões com texto viravam 4 linhas, o cabeçalho comia as mensagens. A
  // regra é da LARGURA DA CONVERSA, não da tela: por isso container query.
  it('conversa estreita (gaveta aberta) mostra só os ícones, como no celular', () => {
    expect(regra('.chat-header')).toMatch(/container-type:\s*inline-size/);
    const m = css.match(/@container\s*\(max-width:\s*(\d+)px\)\s*\{([\s\S]*?)\n\}/);
    expect(m).not.toBeNull();
    const [, largura, bloco] = m as RegExpMatchArray;
    expect(Number(largura)).toBeGreaterThanOrEqual(480);
    expect(Number(largura)).toBeLessThan(704); // 1280 sem gaveta continua com texto
    expect(bloco).toMatch(/\.mode-btn span\s*\{[^}]*display:\s*none/);
    expect(bloco).toMatch(/\.tools-toggle-btn span\s*\{[^}]*display:\s*none/);
    expect(bloco).toMatch(/\.tools-toggle-btn\s*\{[^}]*width:\s*2rem/);
  });
});
