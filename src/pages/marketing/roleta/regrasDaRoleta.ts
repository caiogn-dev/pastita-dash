/**
 * Regras da tela da roleta de descontos, sem React.
 *
 * A validação espelha a do servidor (server2 apps/stores/services/
 * roleta_config.py), com as mesmas frases: o lojista vê o erro no campo antes
 * de salvar, e o erro que ainda assim vier do servidor (`error.details`) cai
 * no mesmo campo com o mesmo texto.
 */
import type {
  ConfigDaRoleta, PremioDaRoleta, PremioParaEnviar, PublicoDaRoleta, TipoDePremio,
} from '../../../services/roleta';
import { formatCurrency, formatNumber } from '../../../utils/formatters';

// ── Limites do servidor ─────────────────────────────────────────────────────

export const TEXTO_DA_FATIA_MAX = 16;
export const TITULO_MAX = 60;
export const TEXTO_MAX = 140;
/**
 * Teto da tela, não do servidor: com mais de 12 fatias o texto da roda deixa
 * de caber no celular do cliente.
 */
export const MAXIMO_DE_PREMIOS = 12;

/** O que o servidor grava quando o título ou o texto vão vazios. */
export const TITULO_PADRAO = 'Gire e ganhe um desconto';
export const TEXTO_PADRAO = 'Todo giro pode valer um prêmio. Boa sorte!';

// ── Opções das listas ───────────────────────────────────────────────────────

export const TIPOS_DE_PREMIO: { valor: TipoDePremio; rotulo: string }[] = [
  { valor: 'percentual', rotulo: 'Desconto em %' },
  { valor: 'valor', rotulo: 'Desconto em R$' },
  { valor: 'frete', rotulo: 'Frete grátis' },
  { valor: 'nada', rotulo: 'Sem prêmio' },
];

export const PUBLICOS: { valor: PublicoDaRoleta; rotulo: string }[] = [
  { valor: 'todos', rotulo: 'Todos os visitantes' },
  { valor: 'sem_conta', rotulo: 'Só quem não entrou na conta' },
  { valor: 'sem_pedido', rotulo: 'Só quem ainda não pediu' },
];

/** Os períodos que o servidor aceita (PERIODOS em roleta_config.py). */
export const GIRAR_DE_NOVO: { valor: number; rotulo: string }[] = [
  { valor: 0, rotulo: 'Uma vez só' },
  { valor: 1, rotulo: 'Todo dia' },
  ...[7, 15, 30, 60, 90].map((n) => ({ valor: n, rotulo: `A cada ${n} dias` })),
];

export const ABRIR_DEPOIS_MIN = [0, 1, 2, 3, 5, 10, 15, 30];
export const VALIDADE_DO_CUPOM_DIAS = [1, 2, 3, 5, 7, 15, 30];

export const rotuloDoAbrirDepois = (min: number) =>
  min === 0 ? 'Ao abrir o cardápio' : `Depois de ${min} min`;
export const rotuloDaValidade = (dias: number) => (dias === 1 ? '1 dia' : `${dias} dias`);

/**
 * A lista fixa mais o valor salvo, se ele estiver fora dela: o servidor aceita
 * qualquer inteiro na faixa, e um valor gravado por outro caminho não pode
 * sumir do campo (o select mostraria a primeira opção, e salvar a trocaria).
 */
export function opcoesComOAtual(opcoes: number[], atual: number): number[] {
  return opcoes.includes(atual) ? opcoes : [...opcoes, atual].sort((a, b) => a - b);
}

/**
 * As 6 sugestões prontas, para o lojista ver o que vai ganhar antes de clicar.
 * Quem GRAVA é o servidor (POST roleta/sugestoes/, SUGESTOES em
 * roleta_config.py): esta cópia só desenha a lista.
 */
export const SUGESTOES_DA_ROLETA: Omit<PremioDaRoleta, 'id' | 'ativo'>[] = [
  { tipo: 'percentual', valor: 5, texto_fatia: '5% OFF', pedido_minimo: null, desconto_maximo: null, peso: 30 },
  { tipo: 'frete', valor: 0, texto_fatia: 'Frete grátis', pedido_minimo: 40, desconto_maximo: null, peso: 15 },
  { tipo: 'valor', valor: 5, texto_fatia: 'R$ 5 OFF', pedido_minimo: 40, desconto_maximo: null, peso: 20 },
  { tipo: 'percentual', valor: 10, texto_fatia: '10% OFF', pedido_minimo: 40, desconto_maximo: null, peso: 15 },
  { tipo: 'nada', valor: 0, texto_fatia: 'Quase!', pedido_minimo: null, desconto_maximo: null, peso: 15 },
  { tipo: 'percentual', valor: 15, texto_fatia: '15% OFF', pedido_minimo: 60, desconto_maximo: 20, peso: 5 },
];

// ── Chance ──────────────────────────────────────────────────────────────────

/** Chance de cada prêmio, em %, na ordem da lista. `null` = desligado. */
export function chancesDosPremios(premios: Pick<PremioDaRoleta, 'peso' | 'ativo'>[]): (number | null)[] {
  const pesoValido = (p: Pick<PremioDaRoleta, 'peso' | 'ativo'>) =>
    p.ativo && Number.isFinite(p.peso) && p.peso > 0 ? p.peso : 0;
  const total = premios.reduce((soma, p) => soma + pesoValido(p), 0);
  // Multiplica antes de dividir: 15 / 100 * 100 dá 15,000000000000002.
  return premios.map((p) => (total > 0 && pesoValido(p) > 0 ? (pesoValido(p) * 100) / total : null));
}

export function formatarChance(chance: number | null): string {
  if (chance === null || !Number.isFinite(chance)) return '—';
  return `${formatNumber(chance, { maximumFractionDigits: 1 })}%`;
}

// ── Texto ───────────────────────────────────────────────────────────────────

const numero = (n: number) => formatNumber(n, { maximumFractionDigits: 2 });

export function descreverPremio(p: Pick<PremioDaRoleta, 'tipo' | 'valor' | 'pedido_minimo' | 'desconto_maximo'>): string {
  let texto: string;
  switch (p.tipo) {
    case 'percentual':
      texto = `${numero(p.valor)}% de desconto`;
      if (p.desconto_maximo) texto += ` até ${formatCurrency(p.desconto_maximo)}`;
      break;
    case 'valor':
      texto = `${formatCurrency(p.valor)} de desconto`;
      break;
    case 'frete':
      texto = 'Frete grátis';
      break;
    default:
      return 'Sem prêmio';
  }
  return p.pedido_minimo ? `${texto} · pedido a partir de ${formatCurrency(p.pedido_minimo)}` : texto;
}

/** O texto que a fatia ganha sozinha enquanto o lojista não escreve o dele. */
export function textoSugerido(tipo: TipoDePremio, valor: number | null): string {
  let texto = '';
  if (tipo === 'frete') texto = 'Frete grátis';
  else if (tipo === 'nada') texto = 'Quase!';
  else if (valor !== null && Number.isFinite(valor) && valor > 0) {
    texto = tipo === 'percentual'
      ? `${numero(valor)}% OFF`
      : `R$ ${Number.isInteger(valor) ? numero(valor) : formatCurrency(valor, { semSimbolo: true })} OFF`;
  }
  return texto.slice(0, TEXTO_DA_FATIA_MAX);
}

/** Linhas da fatia: a última palavra vai para a linha de baixo (como no cardápio). */
export function linhasDaFatia(texto: string): string[] {
  const palavras = texto.trim().split(/\s+/).filter(Boolean);
  if (palavras.length <= 1) return palavras;
  return [palavras.slice(0, -1).join(' '), palavras[palavras.length - 1]];
}

// ── Rascunhos ───────────────────────────────────────────────────────────────

export type RascunhoDaConfig = Omit<ConfigDaRoleta, 'premios'>;

export const CAMPOS_DA_CONFIG: (keyof RascunhoDaConfig)[] = [
  'ativo', 'abrir_depois_min', 'cupom_dias', 'girar_de_novo_dias', 'publico', 'titulo', 'texto',
];

export function rascunhoDaConfig(config: ConfigDaRoleta): RascunhoDaConfig {
  return {
    ativo: config.ativo,
    abrir_depois_min: config.abrir_depois_min,
    cupom_dias: config.cupom_dias,
    girar_de_novo_dias: config.girar_de_novo_dias,
    publico: config.publico,
    titulo: config.titulo,
    texto: config.texto,
  };
}

/** Prêmio em edição: número vazio é `null` (campo apagado), não zero. */
export interface RascunhoDoPremio {
  id?: string;
  tipo: TipoDePremio;
  valor: number | null;
  texto_fatia: string;
  pedido_minimo: number | null;
  desconto_maximo: number | null;
  peso: number | null;
  ativo: boolean;
}

export function rascunhoDoPremio(premio?: PremioDaRoleta): RascunhoDoPremio {
  if (!premio) {
    return {
      tipo: 'percentual', valor: 10, texto_fatia: textoSugerido('percentual', 10),
      pedido_minimo: null, desconto_maximo: null, peso: 10, ativo: true,
    };
  }
  return { ...premio };
}

/**
 * Aplica uma mudança no prêmio em edição. O texto da fatia acompanha o tipo e
 * o valor ENQUANTO for o sugerido; escreveu o próprio, ele fica.
 */
export function mudarPremio(atual: RascunhoDoPremio, mudanca: Partial<RascunhoDoPremio>): RascunhoDoPremio {
  const novo = { ...atual, ...mudanca };
  const mudouOPremio = 'tipo' in mudanca || 'valor' in mudanca;
  const textoEraOSugerido = !atual.texto_fatia.trim() || atual.texto_fatia === textoSugerido(atual.tipo, atual.valor);
  if (mudouOPremio && !('texto_fatia' in mudanca) && textoEraOSugerido) {
    novo.texto_fatia = textoSugerido(novo.tipo, novo.valor);
  }
  return novo;
}

export function premioParaEnviar(r: RascunhoDoPremio): PremioParaEnviar {
  const semValor = r.tipo === 'frete' || r.tipo === 'nada';
  const premio: PremioParaEnviar = {
    tipo: r.tipo,
    valor: semValor ? 0 : r.valor ?? 0,
    texto_fatia: r.texto_fatia.trim(),
    pedido_minimo: r.tipo === 'nada' ? null : r.pedido_minimo || null,
    desconto_maximo: r.tipo === 'percentual' ? r.desconto_maximo : null,
    peso: r.peso ?? 0,
    ativo: r.ativo,
  };
  return r.id ? { id: r.id, ...premio } : premio;
}

// ── Validação (as frases do servidor) ───────────────────────────────────────

export type ErrosDoPremio = Partial<Record<'tipo' | 'valor' | 'texto_fatia' | 'pedido_minimo' | 'desconto_maximo' | 'peso', string>>;
export type ErrosDaConfig = Partial<Record<keyof RascunhoDaConfig, string>>;

export function validarPremio(r: RascunhoDoPremio): ErrosDoPremio {
  const erros: ErrosDoPremio = {};
  const texto = r.texto_fatia.trim();
  if (!texto) erros.texto_fatia = 'Escreva o texto da fatia';
  else if (texto.length > TEXTO_DA_FATIA_MAX) erros.texto_fatia = `Até ${TEXTO_DA_FATIA_MAX} letras`;

  if (r.peso !== null && Number.isFinite(r.peso) && !Number.isInteger(r.peso)) erros.peso = 'Use um número inteiro';
  else if (r.peso === null || !(r.peso > 0)) erros.peso = 'Peso maior que zero';

  const valor = r.valor ?? 0;
  if (r.tipo === 'percentual' && !(valor > 0 && valor <= 100)) erros.valor = 'Entre 1% e 100%';
  if (r.tipo === 'valor' && !(valor > 0)) erros.valor = 'Valor maior que zero';

  if (r.tipo !== 'nada' && r.pedido_minimo !== null && r.pedido_minimo < 0) erros.pedido_minimo = 'Não pode ser negativo';
  if (r.tipo === 'percentual' && r.desconto_maximo !== null && !(r.desconto_maximo > 0)) {
    erros.desconto_maximo = 'Maior que zero ou vazio';
  }
  return erros;
}

export function validarConfig(
  c: RascunhoDaConfig,
  contexto: { ligando: boolean; premiosAtivos: number },
): ErrosDaConfig {
  const erros: ErrosDaConfig = {};
  const naFaixa = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max;
  if (!naFaixa(c.abrir_depois_min, 0, 60)) erros.abrir_depois_min = 'Entre 0 e 60';
  if (!naFaixa(c.cupom_dias, 1, 30)) erros.cupom_dias = 'Entre 1 e 30';
  if (!GIRAR_DE_NOVO.some((o) => o.valor === c.girar_de_novo_dias)) erros.girar_de_novo_dias = 'Período inválido';
  if (!PUBLICOS.some((o) => o.valor === c.publico)) erros.publico = 'Público inválido';
  if (c.titulo.trim().length > TITULO_MAX) erros.titulo = `Até ${TITULO_MAX} letras`;
  if (c.texto.trim().length > TEXTO_MAX) erros.texto = `Até ${TEXTO_MAX} letras`;
  // O servidor aceitaria, mas a vitrine não mostra roleta sem fatia ativa:
  // "ligada" seria uma promessa que o cliente nunca vê.
  if (contexto.ligando && contexto.premiosAtivos === 0) erros.ativo = 'Ative ao menos um prêmio para ligar a roleta';
  return erros;
}

// ── Erro do servidor ────────────────────────────────────────────────────────

const primeiraFrase = (v: unknown): string | null => {
  if (typeof v === 'string') return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return null;
};

const CAMPOS_DO_PREMIO: (keyof ErrosDoPremio)[] = ['tipo', 'valor', 'texto_fatia', 'pedido_minimo', 'desconto_maximo', 'peso'];

/**
 * Erros por campo de um 400 do servidor (`error.details`), separados entre a
 * configuração e cada prêmio. `null` quando não há erro de campo: aí a
 * mensagem é a de `getErrorMessage` (queda, 500, permissão).
 */
export function errosDoServidor(erro: unknown): { config: ErrosDaConfig; premios: ErrosDoPremio[] } | null {
  const details = (erro as { response?: { data?: { error?: { details?: unknown } } } })?.response?.data?.error?.details;
  if (!details || typeof details !== 'object' || Array.isArray(details)) return null;
  const d = details as Record<string, unknown>;

  const config: ErrosDaConfig = {};
  for (const campo of CAMPOS_DA_CONFIG) {
    const frase = primeiraFrase(d[campo]);
    if (frase) config[campo] = frase;
  }
  const premios: ErrosDoPremio[] = Array.isArray(d.premios)
    ? d.premios.map((p) => {
        const erros: ErrosDoPremio = {};
        if (p && typeof p === 'object') {
          for (const campo of CAMPOS_DO_PREMIO) {
            const frase = primeiraFrase((p as Record<string, unknown>)[campo]);
            if (frase) erros[campo] = frase;
          }
        }
        return erros;
      })
    : [];

  const temAlgum = Object.keys(config).length > 0 || premios.some((p) => Object.keys(p).length > 0);
  return temAlgum ? { config, premios } : null;
}
