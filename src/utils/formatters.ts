/**
 * Centralized formatting utilities
 * 
 * Use these functions throughout the dashboard for consistent formatting.
 */

import { STATUS_LABELS } from './rotulosDeEstado';

// ==================== Currency Formatting ====================

/** Aceita o que o backend e os formulários realmente mandam. */
export type ValorEmDinheiro = number | string | null | undefined;

export interface OpcoesDeDinheiro {
  /** Só o número, para quando o "R$" já está no cabeçalho da coluna. */
  semSimbolo?: boolean;
  /** Real inteiro ("R$ 14.852"): painel do grupo e metas, onde centavo é ruído. */
  semCentavos?: boolean;
}

/**
 * O número que vira dinheiro na tela, ou zero.
 *
 * Zero e não NaN: "R$ NaN" na tela é pior que um zero — o dono liga achando
 * que o sistema quebrou. Aceita a string do `DecimalField` do DRF ("1234.57")
 * e a do formulário brasileiro ("1234,57").
 */
const paraNumero = (valor: ValorEmDinheiro): number => {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0;
  if (typeof valor !== 'string') return 0;

  // "1.234,57" (brasileiro) e "1234.57" (do backend) precisam dar o mesmo
  // número. O ponto só é separador de milhar quando há vírgula depois.
  const limpo = valor.includes(',') ? valor.replace(/\./g, '').replace(',', '.') : valor;
  const n = Number(limpo);
  return Number.isFinite(n) ? n : 0;
};

/** O mesmo leitor, para quem recebe dinheiro digitado ou colado (CampoDeDinheiro). */
export const lerDinheiro = paraNumero;

/**
 * Dinheiro do painel. ESPECIFICAÇÃO em `__tests__/dinheiro.spec.ts`.
 *
 * Fonte única: antes disto havia dezoito formatadores privados espalhados
 * pelas telas e DOIS `formatCurrency` exportados com o mesmo nome de arquivos
 * diferentes. Eles discordavam em símbolo, casas decimais, valor ausente e
 * string do backend — cada discordância é um jeito de mostrar valor errado.
 */
export function formatCurrency(valor: ValorEmDinheiro, opcoes?: OpcoesDeDinheiro): string {
  const numero = paraNumero(valor);

  const casas = opcoes?.semCentavos ? 0 : 2;
  const texto = new Intl.NumberFormat('pt-BR', {
    style: opcoes?.semSimbolo ? 'decimal' : 'currency',
    currency: 'BRL',
    minimumFractionDigits: casas,
    // Sem o máximo, o Intl NÃO arredonda e R$ 1.234,567 chega à tela com três
    // casas. Qualquer divisão — ticket médio, comissão, rateio de frete —
    // produz esse número.
    maximumFractionDigits: casas,
  }).format(numero);

  // O Intl separa "R$" do número com U+00A0. Invisível na tela, sobrevive à
  // cópia: vai para o CSV do contador e para a mensagem colada no WhatsApp.
  return texto.replace(/\u00A0/g, ' ');
}

/** Mesma função, nome que metade do painel já usa. */
export const formatMoney = formatCurrency;

/**
 * Valor DENTRO DE FRASE na tela ("Falta R$ 10,00", "Gerar link de R$ 59,90").
 * Igual ao formatCurrency, mas com NBSP entre "R$" e o número: o "R$" não
 * fica sozinho no fim da linha (pente-fino 22/12). Não use em CSV, WhatsApp
 * nem comanda impressa — lá vale o formatCurrency, com espaço comum.
 */
export function dinheiroNaFrase(valor: ValorEmDinheiro, opcoes?: OpcoesDeDinheiro): string {
  return formatCurrency(valor, opcoes).replace('R$ ', 'R$\u00a0');
}

/**
 * Format as compact currency (e.g., R$ 1,5K, R$ 2,3M)
 */
export function formatCompactCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

/**
 * Rótulo monetário de EIXO de gráfico. Abrevia só quando não perde resolução:
 * `(v/1000).toFixed(0)` gerava eixos "R$ 1k, R$ 1k, R$ 0k, R$ 0k" para escalas
 * pequenas (ticks 0–2000 colapsavam todos em 0k/1k).
 */
export function formatAxisCurrency(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `R$ ${formatNumber(value / 1_000_000, { maximumFractionDigits: 1 })}M`;
  if (abs >= 10_000) return `R$ ${formatNumber(value / 1000, { maximumFractionDigits: 0 })}k`;
  if (abs >= 1_000) return `R$ ${formatNumber(value / 1000, { maximumFractionDigits: 1 })}k`;
  return `R$ ${formatNumber(value, { maximumFractionDigits: 0 })}`;
}

// ==================== Number Formatting ====================

/**
 * Format a number with Brazilian locale
 */
export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat('pt-BR', options).format(value);
}

/**
 * Format as compact number (e.g., 1.5K, 2.3M)
 */
export function formatCompactNumber(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

/**
 * Format as percentage
 */
export function formatPercent(value: number, decimals: number = 1): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'percent',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value / 100);
}

/**
 * Percentual que JÁ está em pontos (16.2 -> "16,2%"). Fonte única das telas:
 * `n.toFixed(1)` mostrava "16.2%" com ponto.
 */
export function formatPercentValue(value: number | null | undefined, decimals: number = 1): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)}%`;
}

/** Número decimal pt-BR com casas fixas (4.5 -> "4,5"). Substitui `n.toFixed(d)` nas telas. */
export function formatDecimal(value: number | null | undefined, decimals: number = 1): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/** Acima disto a base de comparação era tão pequena que o percentual engana. */
export const LIMITE_VARIACAO_BASE_PEQUENA = 1000;

/** "▲ 1800,0%" vindo de uma base de 1 pedido não informa nada: vira "novo". */
export function variacaoComBasePequena(pct: number | null | undefined): boolean {
  return typeof pct === 'number' && Number.isFinite(pct) && Math.abs(pct) >= LIMITE_VARIACAO_BASE_PEQUENA;
}

// ==================== Date/Time Formatting ====================

/**
 * Format a date string or Date object
 */
export function formatDate(
  date: string | Date | null | undefined,
  options?: Intl.DateTimeFormatOptions
): string {
  if (!date) return '-';
  
  const d = typeof date === 'string' ? new Date(date) : date;
  
  if (isNaN(d.getTime())) return '-';
  
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    ...options,
  }).format(d);
}

/**
 * Troca toda data ISO (aaaa-mm-dd) dentro de um texto por dd/mm/aaaa.
 * Serve a nomes gerados pelo servidor ("Promo 2026-11-06") e a legados.
 */
export function datasIsoParaBr(texto: string | null | undefined): string {
  if (!texto) return '';
  return texto.replace(/\b(\d{4})-(\d{2})-(\d{2})\b(?!T\d)/g, '$3/$2/$1');
}

/**
 * Format a date with time
 */
export function formatDateTime(
  date: string | Date | null | undefined,
  options?: Intl.DateTimeFormatOptions
): string {
  if (!date) return '-';
  
  const d = typeof date === 'string' ? new Date(date) : date;
  
  if (isNaN(d.getTime())) return '-';
  
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    ...options,
  }).format(d);
}

/**
 * Format time only
 */
export function formatTime(
  date: string | Date | null | undefined,
  options?: Intl.DateTimeFormatOptions
): string {
  if (!date) return '-';
  
  const d = typeof date === 'string' ? new Date(date) : date;
  
  if (isNaN(d.getTime())) return '-';
  
  return new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    ...options,
  }).format(d);
}

/**
 * Format as relative time (e.g., "há 2 minutos", "em 3 dias")
 */
export function formatRelativeTime(date: string | Date | null | undefined): string {
  if (!date) return '-';
  
  const d = typeof date === 'string' ? new Date(date) : date;
  
  if (isNaN(d.getTime())) return '-';
  
  const now = new Date();
  const diffMs = d.getTime() - now.getTime();
  const diffSecs = Math.round(diffMs / 1000);
  const diffMins = Math.round(diffSecs / 60);
  const diffHours = Math.round(diffMins / 60);
  const diffDays = Math.round(diffHours / 24);
  
  const rtf = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });
  
  if (Math.abs(diffSecs) < 60) {
    return rtf.format(diffSecs, 'second');
  } else if (Math.abs(diffMins) < 60) {
    return rtf.format(diffMins, 'minute');
  } else if (Math.abs(diffHours) < 24) {
    return rtf.format(diffHours, 'hour');
  } else if (Math.abs(diffDays) < 30) {
    return rtf.format(diffDays, 'day');
  } else {
    return formatDate(d);
  }
}

/**
 * Format as "short" relative time for chat (e.g., "Agora", "5m", "2h", "Ontem")
 */
export function formatChatTime(date: string | Date | null | undefined): string {
  if (!date) return '';
  
  const d = typeof date === 'string' ? new Date(date) : date;
  
  if (isNaN(d.getTime())) return '';
  
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);
  
  if (diffMins < 1) {
    return 'Agora';
  } else if (diffMins < 60) {
    return `${diffMins}m`;
  } else if (diffHours < 24) {
    return `${diffHours}h`;
  } else if (diffDays === 1) {
    return 'Ontem';
  } else if (diffDays < 7) {
    return `${diffDays}d`;
  } else {
    return formatDate(d, { day: '2-digit', month: 'short' });
  }
}

// ==================== Phone Formatting ====================

/**
 * True quando o número é um telefone BRASILEIRO sem o DDI (DDD + assinante).
 *
 * A terceira posição é o que separa um celular brasileiro de um número
 * estrangeiro completo do mesmo tamanho: `34647520824` (Espanha) e
 * `15554044637` (EUA) também têm 11 dígitos, mas não têm o 9.
 *
 * Espelha `_parece_brasileiro_local` do backend (`apps/core/utils.py`) —
 * mantenha as duas em sincronia.
 */
function pareceBrasileiroLocal(digits: string): boolean {
  if (digits.length !== 10 && digits.length !== 11) return false;
  const ddd = digits.slice(0, 2);
  if (ddd < '11' || ddd > '99') return false;
  if (digits.length === 11) return digits[2] === '9';
  return '2345'.includes(digits[2]);
}

/**
 * Format phone number for display.
 * Input: 5511999999999 → Output: +55 (11) 99999-9999
 *
 * Estrangeiro sai como `+34 647520824`, não `(34) 64752-0824`: exibir o DDI
 * de outro país na máscara de DDD faz o atendente ligar para Uberlândia.
 */
export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return '-';

  const digits = phone.replace(/\D/g, '');

  // Brazilian mobile with country code (13 digits)
  if (digits.length === 13 && digits.startsWith('55')) {
    return `+${digits.slice(0, 2)} (${digits.slice(2, 4)}) ${digits.slice(4, 9)}-${digits.slice(9)}`;
  }

  // Brazilian landline with country code (12 digits)
  if (digits.length === 12 && digits.startsWith('55')) {
    return `+${digits.slice(0, 2)} (${digits.slice(2, 4)}) ${digits.slice(4, 8)}-${digits.slice(8)}`;
  }

  if (pareceBrasileiroLocal(digits)) {
    return digits.length === 11
      ? `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
      : `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }

  // Estrangeiro: o DDI fica visível e nenhum grupo finge ser DDD.
  if (digits.length >= 8 && digits.length <= 15) {
    return `+${digits}`;
  }

  return phone;
}

/**
 * Format phone for WhatsApp link.
 *
 * A regra antiga era de tamanho ("sem 55 e até 11 dígitos → gruda 55"). Um
 * celular espanhol completo tem 11 dígitos: o botão de WhatsApp do painel
 * abria conversa com `5534647520824`, número que não existe.
 */
export function formatPhoneForWhatsApp(phone: string | null | undefined): string {
  if (!phone) return '';

  const digits = phone.replace(/\D/g, '');
  return pareceBrasileiroLocal(digits) ? '55' + digits : digits;
}

// ==================== Text Formatting ====================

/**
 * Truncate text with ellipsis
 */
export function truncate(text: string | null | undefined, maxLength: number): string {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
}

/**
 * Capitalize first letter
 */
export function capitalize(text: string | null | undefined): string {
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
}

/**
 * Convert to title case
 */
export function titleCase(text: string | null | undefined): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Format CPF
 * Input: 12345678901 → Output: 123.456.789-01
 */
export function formatCPF(cpf: string | null | undefined): string {
  if (!cpf) return '-';
  
  const digits = cpf.replace(/\D/g, '');
  
  if (digits.length !== 11) return cpf;
  
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

/**
 * Format CNPJ
 * Input: 12345678000190 → Output: 12.345.678/0001-90
 */
export function formatCNPJ(cnpj: string | null | undefined): string {
  if (!cnpj) return '-';
  
  const digits = cnpj.replace(/\D/g, '');
  
  if (digits.length !== 14) return cnpj;
  
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

/**
 * Format CEP
 * Input: 01310100 → Output: 01310-100
 */
export function formatCEP(cep: string | null | undefined): string {
  if (!cep) return '-';
  
  const digits = cep.replace(/\D/g, '');
  
  if (digits.length !== 8) return cep;
  
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

// ==================== File Size Formatting ====================

/**
 * Format file size in human-readable format
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const size = bytes / Math.pow(1024, i);
  
  return `${size.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

// ==================== Order Status Formatting ====================

/** Status do pedido em texto: a fonte é `rotulosDeEstado.STATUS_LABELS`
 *  (havia sete mapas e eles discordavam). Nome antigo mantido para quem importa. */
export const ORDER_STATUS_LABELS: Record<string, string> = STATUS_LABELS;

export function formatOrderStatus(status: string): string {
  return STATUS_LABELS[status] || status;
}

// Rótulo de estado de pagamento: utils/rotulosDeEstado.ts (fonte única).

// ==================== Message Status Formatting ====================

export const MESSAGE_STATUS_LABELS: Record<string, string> = {
  pending: 'Pendente',
  sent: 'Enviada',
  delivered: 'Entregue',
  read: 'Lida',
  seen: 'Visualizada',
  failed: 'Falhou',
};

export function formatMessageStatus(status: string): string {
  return MESSAGE_STATUS_LABELS[status] || status;
}
