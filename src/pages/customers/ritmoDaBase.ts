/**
 * Ritmo da base de clientes — redesign de Clientes aprovado em 04/12.
 *
 * As abas da lista são grupos que viram ação, medidos pelo RITMO de cada um:
 * dias sem pedir ÷ intervalo de costume. Vinte dias sem pedir é normal para
 * quem pede todo mês e alarme para quem pede toda semana; a régua fixa de
 * "30 dias = em risco" tratava os dois igual.
 *
 * UMA CONTA, TRÊS LUGARES. A aba, a barra da linha e a linha de resumo leem
 * daqui. O dono pegou no ar "Ativos 39" no cartão e "Ativos 15" na aba — dois
 * números com o mesmo nome, vindos de contas diferentes (o cartão contava
 * cadastro habilitado; a aba, quem comprou em 30 dias). Com uma conta só, a
 * mesma palavra não pode ter dois números.
 *
 * POR QUE NO NAVEGADOR. O servidor devolve, por cliente, `dias_sem_comprar` e
 * `intervalo_de_costume`, mas só agrega a régua fixa (`stats.segmentos`). A
 * contagem por ritmo precisa da base inteira; ela vem em lotes (ver
 * `useBaseDeClientes`) e é repartida aqui. Quando o servidor agregar por
 * ritmo, esta função continua sendo a régua da barra da linha.
 *
 * PEDIDO EM ANDAMENTO. As contas do servidor só enxergam pedido PAGO
 * (`pedidos_de_receita`). A Flávia tinha R$ 612,50 em preparo, a pagar na
 * entrega, e aparecia como "Nunca comprou" — e entraria na campanha de
 * primeira compra com o pedido no forno. Quem tem pedido no quadro (em aberto
 * de qualquer dia ou entregue hoje) está pedindo agora: vai para "No ritmo".
 */
import { differenceInCalendarDays, subDays } from 'date-fns';

import type { StoreCustomer, StoreOrder } from '../../services/storesApi';

export type GrupoDeRitmo = 'no_ritmo' | 'hora_de_pedir' | 'parando' | 'sumidos' | 'nunca_compraram';
export type AbaDeClientes = 'todos' | GrupoDeRitmo;

/** Ordem das abas: de quem está bem a quem nunca começou. */
export const GRUPOS_DE_RITMO: ReadonlyArray<{ id: GrupoDeRitmo; rotulo: string }> = [
  { id: 'no_ritmo', rotulo: 'No ritmo' },
  { id: 'hora_de_pedir', rotulo: 'Hora de pedir' },
  { id: 'parando', rotulo: 'Parando' },
  { id: 'sumidos', rotulo: 'Sumidos' },
  { id: 'nunca_compraram', rotulo: 'Nunca compraram' },
];

export const ROTULO_DO_GRUPO = Object.fromEntries(
  GRUPOS_DE_RITMO.map((g) => [g.id, g.rotulo]),
) as Record<GrupoDeRitmo, string>;

/** O mesmo grupo dito de UMA pessoa (linha da tabela, ficha). */
export const ROTULO_DA_PESSOA: Record<GrupoDeRitmo, string> = {
  no_ritmo: 'No ritmo',
  hora_de_pedir: 'Hora de pedir',
  parando: 'Parando',
  sumidos: 'Sumiu',
  nunca_compraram: 'Nunca comprou',
};

/** Cor do selo do grupo: quem ainda dá para recuperar chama mais atenção. */
export const TOM_DO_GRUPO: Record<GrupoDeRitmo, 'success' | 'warning' | 'danger' | 'neutral'> = {
  no_ritmo: 'success',
  hora_de_pedir: 'warning',
  parando: 'danger',
  sumidos: 'danger',
  nunca_compraram: 'neutral',
};

/**
 * Costume de quem tem um pedido só: um mês. É o mesmo corte de "ativo" do
 * servidor (`DIAS_ATIVO`), então para essa pessoa "No ritmo" e "comprou nos
 * últimos 30 dias" dizem a mesma coisa.
 */
export const COSTUME_PADRAO = 30;

/** Onde cada grupo termina, em múltiplos do costume (o corte fica dentro). */
export const CORTES_DO_RITMO = { noRitmo: 1, horaDePedir: 1.5, parando: 3 } as const;

type ClienteDoRitmo = Pick<StoreCustomer, 'dias_sem_comprar' | 'intervalo_de_costume'>;

export function razaoDoRitmo(
  dias: number | null | undefined,
  costume: number | null | undefined,
): number | null {
  if (dias === null || dias === undefined) return null;
  return dias / (costume && costume > 0 ? costume : COSTUME_PADRAO);
}

export function grupoPelaRazao(razao: number): Exclude<GrupoDeRitmo, 'nunca_compraram'> {
  if (razao <= CORTES_DO_RITMO.noRitmo) return 'no_ritmo';
  if (razao <= CORTES_DO_RITMO.horaDePedir) return 'hora_de_pedir';
  if (razao <= CORTES_DO_RITMO.parando) return 'parando';
  return 'sumidos';
}

export function grupoDoCliente(c: ClienteDoRitmo, temPedidoEmAndamento = false): GrupoDeRitmo {
  if (temPedidoEmAndamento) return 'no_ritmo';
  const razao = razaoDoRitmo(c.dias_sem_comprar, c.intervalo_de_costume);
  return razao === null ? 'nunca_compraram' : grupoPelaRazao(razao);
}

// ─── Pedido em andamento ─────────────────────────────────────────────────────

export interface PedidoEmAndamento {
  id: string;
  numero: string;
  status: string;
  total: number;
  criadoEm: string;
}

type PedidoDoQuadro = Pick<StoreOrder, 'id' | 'order_number' | 'status' | 'total' | 'created_at' | 'customer_phone'> & {
  customer?: number | null;
};
type ClienteDoCasamento = Pick<StoreCustomer, 'id' | 'user' | 'phone' | 'whatsapp'>;

/** Mesmos status que o servidor tira da receita: não é compra. */
const STATUS_QUE_NAO_E_COMPRA = new Set(['cancelled', 'refunded', 'failed']);

/**
 * Últimos 8 dígitos: o que sobra depois de DDI, DDD e nono dígito. O pedido
 * do WhatsApp chega sem o nono dígito, o do checkout com ele; comparar a
 * string crua deixaria de fora justamente quem pede pelos dois.
 */
function chaveDoTelefone(telefone: string | null | undefined): string | null {
  const digitos = String(telefone ?? '').replace(/\D/g, '');
  return digitos.length >= 8 ? digitos.slice(-8) : null;
}

/**
 * Pedido mais recente do quadro de cada cliente.
 *
 * Casa primeiro pelo usuário do pedido (é como o servidor liga pedido e
 * cadastro em `_anotar_crm`); sem usuário — pedido de balcão, de WhatsApp —
 * pelo telefone. Telefone que serve a dois cadastros não casa com nenhum:
 * dizer que a pessoa errada está pedindo é pior que não dizer.
 */
export function pedidosEmAndamentoPorCliente(
  clientes: ClienteDoCasamento[],
  pedidos: PedidoDoQuadro[],
): Map<string, PedidoEmAndamento> {
  const porUsuario = new Map<number, string>();
  const porTelefone = new Map<string, string | null>();
  for (const c of clientes) {
    if (typeof c.user === 'number') porUsuario.set(c.user, c.id);
    const chaves = new Set([chaveDoTelefone(c.phone), chaveDoTelefone(c.whatsapp)]);
    for (const chave of chaves) {
      if (!chave) continue;
      const dono = porTelefone.get(chave);
      porTelefone.set(chave, dono === undefined || dono === c.id ? c.id : null);
    }
  }

  const resultado = new Map<string, PedidoEmAndamento>();
  for (const p of pedidos) {
    if (STATUS_QUE_NAO_E_COMPRA.has(p.status)) continue;
    const pelaConta = typeof p.customer === 'number' ? porUsuario.get(p.customer) : undefined;
    const chave = chaveDoTelefone(p.customer_phone);
    const peloTelefone = chave ? porTelefone.get(chave) ?? undefined : undefined;
    const clienteId = pelaConta ?? peloTelefone;
    if (!clienteId) continue;
    const atual = resultado.get(clienteId);
    if (atual && new Date(atual.criadoEm).getTime() >= new Date(p.created_at).getTime()) continue;
    resultado.set(clienteId, {
      id: String(p.id),
      numero: p.order_number,
      status: p.status,
      total: Number(p.total || 0),
      criadoEm: p.created_at,
    });
  }
  return resultado;
}

// ─── A base inteira ──────────────────────────────────────────────────────────

export type ContagemDaBase = Record<AbaDeClientes, number>;

export function ritmoDaBase(
  clientes: Array<ClienteDoRitmo & { id: string }>,
  emAndamento: Map<string, PedidoEmAndamento>,
): { grupoDe: Map<string, GrupoDeRitmo>; contagem: ContagemDaBase } {
  const contagem: ContagemDaBase = {
    todos: 0, no_ritmo: 0, hora_de_pedir: 0, parando: 0, sumidos: 0, nunca_compraram: 0,
  };
  const grupoDe = new Map<string, GrupoDeRitmo>();
  for (const c of clientes) {
    const grupo = grupoDoCliente(c, emAndamento.has(c.id));
    grupoDe.set(c.id, grupo);
    contagem[grupo] += 1;
    contagem.todos += 1;
  }
  return { grupoDe, contagem };
}

// ─── Como as colunas se escrevem ─────────────────────────────────────────────

function haQuanto(dias: number): string {
  if (dias <= 0) return 'Hoje';
  if (dias === 1) return 'Ontem';
  if (dias < 60) return `há ${dias} dias`;
  return `há ${Math.floor(dias / 30)} meses`;
}

/**
 * "Último pedido": o mais novo entre a última compra paga e o pedido do
 * quadro. `status` só vem quando quem manda é o pedido em andamento.
 */
export function ultimoPedido(
  c: Pick<StoreCustomer, 'dias_sem_comprar'>,
  emAndamento: PedidoEmAndamento | undefined,
  agora: Date,
): { texto: string; quando: Date | null; status?: string } {
  const pago = c.dias_sem_comprar === null || c.dias_sem_comprar === undefined
    ? null
    : subDays(agora, c.dias_sem_comprar);
  const aberto = emAndamento ? new Date(emAndamento.criadoEm) : null;
  const abertoValido = aberto && !Number.isNaN(aberto.getTime()) ? aberto : null;

  if (abertoValido && (!pago || differenceInCalendarDays(abertoValido, pago) >= 0)) {
    return {
      texto: haQuanto(Math.max(0, differenceInCalendarDays(agora, abertoValido))),
      quando: abertoValido,
      status: emAndamento!.status,
    };
  }
  if (pago) return { texto: haQuanto(c.dias_sem_comprar as number), quando: pago };
  return { texto: 'Nunca', quando: null };
}

/** "Costuma pedir": o intervalo como gente fala. */
export function rotuloDoCostume(costume: number | null | undefined, pedidos: number | null | undefined): string {
  if (costume && costume > 0) return costume === 1 ? 'todo dia' : `a cada ${costume} dias`;
  return pedidos === 1 ? '1 pedido' : '—';
}

// ─── Busca ───────────────────────────────────────────────────────────────────

type ClienteDaBusca = Pick<
  StoreCustomer,
  'user_name' | 'user_email' | 'email' | 'phone' | 'whatsapp' | 'documento' | 'razao_social' | 'nome_fantasia'
>;

export interface IndiceDeBusca { texto: string; digitos: string }

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * O texto onde a busca procura, montado UMA vez por cliente.
 *
 * Os mesmos campos da busca do servidor (nome, razão social, fantasia,
 * e-mails, telefones, documento), sem acento: "flavia" acha a Flávia.
 */
export function indiceDeBusca(c: ClienteDaBusca): IndiceDeBusca {
  const campos = [c.user_name, c.razao_social, c.nome_fantasia, c.email, c.user_email, c.phone, c.whatsapp];
  return {
    texto: semAcento(campos.filter(Boolean).join(' ')),
    digitos: [c.phone, c.whatsapp, c.documento].map((v) => String(v ?? '').replace(/\D/g, '')).join(' '),
  };
}

export function bateComBusca(indice: IndiceDeBusca, termo: string): boolean {
  const limpo = semAcento(termo.trim());
  if (!limpo) return true;
  if (indice.texto.includes(limpo)) return true;
  // Com 3+ dígitos, a máscara não importa: "(63) 99999" acha "5563999990000".
  const digitos = limpo.replace(/\D/g, '');
  return digitos.length >= 3 && indice.digitos.includes(digitos);
}

// ─── Endereço da tela ────────────────────────────────────────────────────────

const ABAS_VALIDAS = new Set<string>(['todos', ...GRUPOS_DE_RITMO.map((g) => g.id)]);

/** `?aba=`; valor desconhecido (link velho, digitado errado) cai em Todos. */
export function abaDaUrl(params: URLSearchParams): AbaDeClientes {
  const v = params.get('aba');
  return v && ABAS_VALIDAS.has(v) ? (v as AbaDeClientes) : 'todos';
}

/** `?abrir=<id>`; `?cliente=<id>` é o link antigo e continua abrindo. */
export function fichaDaUrl(params: URLSearchParams): string | null {
  return params.get('abrir') || params.get('cliente') || null;
}

// ─── A ação de cada grupo ────────────────────────────────────────────────────

const plural = (n: number, um: string, muitos: string) => (n === 1 ? um : muitos);

/**
 * Uma ação por grupo, sempre num fluxo que JÁ existe (cupom, campanha,
 * fidelidade). Nenhum envio novo nasce aqui.
 */
export function acaoDoGrupo(
  grupo: GrupoDeRitmo,
  n: number,
  loja: string,
): { frase: string; rotulo: string; destino: string } {
  const cupomNovo = `/stores/${loja}/coupons?cupom=novo`;
  const campanhaNova = '/marketing/whatsapp/new';
  switch (grupo) {
    case 'no_ritmo':
      return { frase: `${n} no ritmo`, rotulo: 'Cartão fidelidade', destino: `/stores/${loja}/fidelidade` };
    case 'hora_de_pedir':
      return { frase: `${n} na hora de pedir`, rotulo: 'Mandar lembrete', destino: campanhaNova };
    case 'parando':
      return { frase: `${n} parando de comprar`, rotulo: 'Mandar cupom', destino: cupomNovo };
    case 'sumidos':
      return { frase: `${n} ${plural(n, 'cliente sumido', 'clientes sumidos')}`, rotulo: 'Campanha de volta', destino: campanhaNova };
    case 'nunca_compraram':
    default:
      return { frase: `${n} ${plural(n, 'nunca comprou', 'nunca compraram')}`, rotulo: 'Cupom de 1ª compra', destino: cupomNovo };
  }
}

// ─── Teclado na ficha ────────────────────────────────────────────────────────

/** J/K na ficha: o próximo/anterior da lista que está na tela, sem dar a volta. */
export function vizinhoNaLista<T extends { id: string }>(lista: T[], id: string | null, passo: 1 | -1): T | null {
  if (!id) return null;
  const i = lista.findIndex((item) => item.id === id);
  if (i < 0) return null;
  return lista[i + passo] ?? null;
}
