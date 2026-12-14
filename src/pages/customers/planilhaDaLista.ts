/**
 * A lista que está na tela (aba de ritmo + busca) como planilha CSV.
 *
 * Por que aqui e não no `/customers/exportar/` do servidor: o servidor filtra
 * pela régua fixa (`?segmento=`), não pelo ritmo. Exportar a aba "Parando" e
 * receber a base inteira seria a planilha contradizendo a tela. As colunas
 * são as do servidor, mais Ritmo e Costuma pedir; o formato também (`;`,
 * vírgula decimal, BOM), que é o que o Excel em português abre direto.
 */
import type { StoreCustomer } from '../../services/storesApi';
import { publicEmail } from '../../utils/internalEmail';
import { GRUPOS_DE_RITMO, type GrupoDeRitmo } from './ritmoDaBase';

const CABECALHO = [
  'Nome', 'Telefone', 'E-mail', 'Bairro', 'Ritmo', 'Dias sem comprar', 'Costuma pedir (dias)',
  'Pedidos', 'Total gasto', 'Ticket médio', 'Aceita marketing',
];

const ROTULO_DO_GRUPO = Object.fromEntries(GRUPOS_DE_RITMO.map((g) => [g.id, g.rotulo])) as Record<GrupoDeRitmo, string>;

const reais = (v: number) => (Number.isFinite(v) ? v : 0).toFixed(2).replace('.', ',');

/**
 * Texto livre (nome vem do checkout, digitado pelo cliente): começar com
 * `=`, `+`, `-` ou `@` faz o Excel executar como fórmula. O apóstrofo
 * desarma sem mudar o que a pessoa lê.
 */
const textoLivre = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

const celula = (v: string | number) => {
  const s = String(v);
  return /[;"\r\n]/.test(s) || /^'/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

type ClienteDaPlanilha = Pick<
  StoreCustomer,
  | 'user_name' | 'user_email' | 'email' | 'phone' | 'whatsapp' | 'gasto_real' | 'total_spent'
  | 'pedidos_reais' | 'total_orders' | 'dias_sem_comprar' | 'intervalo_de_costume'
  | 'accepts_marketing' | 'default_address' | 'address_list'
>;

function bairro(c: ClienteDaPlanilha): string {
  const padrao = c.address_list?.find((a) => a.is_default) ?? c.address_list?.[0];
  return String(c.default_address?.neighborhood ?? padrao?.neighborhood ?? '').trim();
}

export function planilhaDaLista(linhas: Array<{ cliente: ClienteDaPlanilha; grupo: GrupoDeRitmo }>): string {
  const corpo = linhas.map(({ cliente: c, grupo }) => {
    const pedidos = c.pedidos_reais ?? c.total_orders ?? 0;
    const gasto = Number(c.gasto_real ?? c.total_spent ?? 0);
    return [
      textoLivre(c.user_name || ''),
      c.phone || c.whatsapp || '',
      textoLivre(c.email || publicEmail(c.user_email) || ''),
      textoLivre(bairro(c)),
      ROTULO_DO_GRUPO[grupo],
      c.dias_sem_comprar ?? '',
      c.intervalo_de_costume ?? '',
      pedidos,
      reais(gasto),
      reais(pedidos ? gasto / pedidos : 0),
      c.accepts_marketing ? 'sim' : 'não',
    ].map(celula).join(';');
  });
  return `﻿${[CABECALHO.join(';'), ...corpo].join('\r\n')}\r\n`;
}
