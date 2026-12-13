/**
 * Cores da roda da roleta, tiradas da Aparência da loja.
 *
 * A primária é a fatia 1. A vizinha é a secundária SE ela for bem diferente;
 * nas lojas reais quase nunca é (Pastita #740002/#7a0002, Cê #125419/#1d731c),
 * e alternar as duas daria uma roda de uma cor só. Aí a vizinha é a própria
 * primária clareada (marca escura) ou escurecida (marca clara). Com número
 * ímpar de fatias, a última ganha um terceiro tom, para a primeira e a última
 * não se encostarem iguais.
 *
 * O texto de cada fatia é branco ou quase preto, o que contrastar mais.
 */

export const COR_PADRAO = '#2d6a4f'; // a mesma da Aparência quando a loja não escolheu
const BRANCO = '#ffffff';
const QUASE_PRETO = '#111111';
const PRETO = '#000000';

/** Linha fina entre as fatias e o miolo da roda: branco, como no cardápio. */
export const SEPARADOR_DAS_FATIAS = 'rgba(255, 255, 255, 0.6)';
export const COR_DO_MIOLO = BRANCO;

/** Contraste mínimo entre duas fatias vizinhas para o olho separar. */
const VIZINHA_DISTINTA = 1.6;

export function normalizarHex(cor?: string | null): string | null {
  if (!cor) return null;
  const limpo = cor.trim().toLowerCase();
  const curto = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(limpo);
  if (curto) return `#${curto[1]}${curto[1]}${curto[2]}${curto[2]}${curto[3]}${curto[3]}`;
  return /^#[0-9a-f]{6}$/.test(limpo) ? limpo : null;
}

const canais = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

const paraHex = (rgb: number[]) =>
  `#${rgb.map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, '0')).join('')}`;

/** Luminância relativa (WCAG 2.x). */
export function luminancia(hex: string): number {
  const [r, g, b] = canais(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste (WCAG 2.x), de 1 a 21. */
export function contraste(a: string, b: string): number {
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (escuro + 0.05);
}

/** `t` = 0 devolve `a`, 1 devolve `b`. */
export function misturar(a: string, b: string, t: number): string {
  const ca = canais(a);
  const cb = canais(b);
  return paraHex(ca.map((c, i) => c + (cb[i] - c) * t));
}

/** O texto que mais contrasta com o fundo; abaixo do mínimo, preto puro. */
export function textoSobre(fundo: string, minimo = 4.5): string {
  const melhor = contraste(fundo, BRANCO) >= contraste(fundo, QUASE_PRETO) ? BRANCO : QUASE_PRETO;
  return contraste(fundo, melhor) >= minimo ? melhor : PRETO;
}

export interface CorDaFatia {
  fundo: string;
  texto: string;
}

export interface PaletaDaRoda {
  fatias: CorDaFatia[];
  /** Borda de fora da roda. */
  aro: string;
  ponteiro: string;
  /** O botão "Girar" da janela. */
  botao: CorDaFatia;
}

/** Escolhe, entre os candidatos, o que mais se separa de todos os vizinhos. */
function maisDistinta(candidatos: string[], vizinhas: string[]): string {
  let melhor = candidatos[0];
  let nota = -1;
  for (const c of candidatos) {
    const pior = Math.min(...vizinhas.map((v) => contraste(c, v)));
    if (pior > nota) {
      nota = pior;
      melhor = c;
    }
  }
  return melhor;
}

export function paletaDaRoda(quantidade: number, primaria?: string | null, secundaria?: string | null): PaletaDaRoda {
  const forte = normalizarHex(primaria) ?? COR_PADRAO;
  const segundaDaLoja = normalizarHex(secundaria);
  const escura = luminancia(forte) < 0.3;
  const tom = (t: number) => misturar(forte, escura ? BRANCO : PRETO, t);

  const vizinha = segundaDaLoja && contraste(forte, segundaDaLoja) >= VIZINHA_DISTINTA
    ? segundaDaLoja
    : maisDistinta([tom(0.85), tom(0.7), misturar(forte, escura ? PRETO : BRANCO, 0.6)], [forte]);

  const fundos = Array.from({ length: Math.max(0, quantidade) }, (_, i) => (i % 2 === 0 ? forte : vizinha));
  if (quantidade > 1 && quantidade % 2 === 1) {
    const candidatos = [0.25, 0.4, 0.55, 0.7].flatMap((t) => [
      misturar(forte, BRANCO, t), misturar(forte, PRETO, t), misturar(vizinha, BRANCO, t), misturar(vizinha, PRETO, t),
    ]);
    fundos[quantidade - 1] = maisDistinta([misturar(forte, vizinha, 0.5), ...candidatos], [forte, vizinha]);
  }

  return {
    // Texto curto em negrito: 3:1 é o mínimo de texto grande.
    fatias: fundos.map((fundo) => ({ fundo, texto: textoSobre(fundo, 3) })),
    aro: misturar(forte, PRETO, 0.25),
    ponteiro: segundaDaLoja ?? forte,
    botao: { fundo: forte, texto: textoSobre(forte, 4.5) },
  };
}
