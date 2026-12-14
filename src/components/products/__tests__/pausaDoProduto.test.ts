import { estaPausado, rotuloDaPausa } from '../pausaDoProduto';

// Datas no fuso local, como o lojista lê.
const agora = new Date(2026, 11, 14, 11, 30);

describe('estaPausado', () => {
  it('pausa no futuro está valendo', () => {
    expect(estaPausado({ is_paused: true, paused_until: new Date(2026, 11, 14, 13, 30).toISOString() }, agora)).toBe(true);
  });

  it('pausa vencida não vale, mesmo com is_paused velho do servidor', () => {
    expect(estaPausado({ is_paused: true, paused_until: new Date(2026, 11, 14, 10, 0).toISOString() }, agora)).toBe(false);
  });

  it('sem data, confia no is_paused', () => {
    expect(estaPausado({ is_paused: true, paused_until: null }, agora)).toBe(true);
    expect(estaPausado({ is_paused: false }, agora)).toBe(false);
    expect(estaPausado({}, agora)).toBe(false);
  });

  it('data ilegível não vira pausa eterna', () => {
    expect(estaPausado({ is_paused: false, paused_until: 'lixo' }, agora)).toBe(false);
  });
});

describe('rotuloDaPausa', () => {
  it('hoje: só a hora', () => {
    expect(rotuloDaPausa(new Date(2026, 11, 14, 13, 30).toISOString(), agora)).toBe('até 13:30');
  });

  it('meia-noite de amanhã (a opção "Até amanhã") vira "até amanhã"', () => {
    expect(rotuloDaPausa(new Date(2026, 11, 15, 0, 0).toISOString(), agora)).toBe('até amanhã');
  });

  it('amanhã com hora: diz a hora', () => {
    expect(rotuloDaPausa(new Date(2026, 11, 15, 2, 0).toISOString(), agora)).toBe('até amanhã 02:00');
  });

  it('mais longe: dia e hora', () => {
    expect(rotuloDaPausa(new Date(2026, 11, 18, 9, 5).toISOString(), agora)).toBe('até 18/12 09:05');
  });

  it('sem data ou data ilegível: nada', () => {
    expect(rotuloDaPausa(null, agora)).toBe('');
    expect(rotuloDaPausa('lixo', agora)).toBe('');
  });
});
