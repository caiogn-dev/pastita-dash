/**
 * Atalhos de teclado do painel — um registro só (Onda 0 do redesign, 14/12).
 *
 * Antes cada tela que tinha atalho escrevia o próprio `addEventListener`
 * (Novo pedido: `/` e Ctrl+Enter; Clientes: J/K e `/`), cada uma com a sua
 * regra de "estou digitando?" e "tem diálogo aberto?" — e nenhuma aparecia
 * em lugar nenhum: atalho que ninguém sabe que existe não economiza nada.
 *
 * Aqui:
 *   - UM ouvinte de teclado para todos os atalhos (instalado no primeiro
 *     registro, removido no último);
 *   - a mesma regra para todos: tecla simples não vale com o cursor num campo,
 *     e atalho de página se cala quando há diálogo por cima;
 *   - o registro é LIDO pelo modal `?` (`ModalDeAtalhos`), que lista os
 *     atalhos da tela atual sem ninguém manter uma lista à mão.
 *
 * Notação da tecla: `j`, `/`, `?`, `Escape`, `Enter`, `mod+s`, `mod+Enter`,
 * `shift+n`, `alt+1`. `mod` = Ctrl no Windows/Linux, ⌘ no Mac (aceita os dois).
 *
 *   useAtalho('/', () => buscaRef.current?.focus(), { descricao: 'Buscar' });
 *   useAtalho(['j', 'ArrowDown'], proximo, { descricao: 'Próximo', camada: gavetaRef });
 *
 * Camadas: um atalho sem `camada` é da PÁGINA e só dispara sem diálogo
 * (`[aria-modal="true"]`) aberto. Com `camada` (ref de um elemento dentro de
 * uma gaveta/modal), dispara só quando aquele diálogo é o de cima. É o que
 * deixa J/K andarem na ficha aberta e calarem quando o "Excluir?" abre por cima.
 */
import { useEffect, useRef, useSyncExternalStore, type MutableRefObject, type RefObject } from 'react';

export interface OpcoesDoAtalho {
  /** O que o atalho faz, em poucas palavras: "Buscar", "Próximo cliente". Aparece no `?`. */
  descricao: string;
  /** Grupo no modal `?`: "Lista", "Ficha". Padrão: "Nesta tela". */
  grupo?: string;
  /** Desliga sem desmontar (ex.: "Limpar seleção" só com algo selecionado). Padrão: true. */
  ativo?: boolean;
  /**
   * Dispara mesmo com o cursor num campo de texto. Padrão: `true` quando a
   * tecla tem Ctrl/⌘/Alt (Ctrl+S dentro do campo é o caso comum) e `false`
   * para tecla simples (J dentro da busca é a letra J).
   */
  aoDigitar?: boolean;
  /** Elemento dentro do diálogo dono do atalho. Ver "Camadas" acima. */
  camada?: RefObject<HTMLElement | null>;
  /** Ignora diálogo aberto (o próprio `?`). Continua respeitando campo de texto. */
  sempre?: boolean;
  /** Não aparece no `?` (atalho alternativo de outro já listado). */
  oculto?: boolean;
}

/** Como o modal `?` vê um atalho registrado. */
export interface AtalhoListado {
  id: number;
  teclas: string[];
  descricao: string;
  grupo: string;
}

interface Combinacao {
  tecla: string;
  mod: boolean;
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
}

interface Registro {
  id: number;
  teclas: string[];
  combinacoes: Combinacao[];
  acao: MutableRefObject<(e: KeyboardEvent) => void>;
  opcoes: MutableRefObject<OpcoesDoAtalho>;
}

export const GRUPO_PADRAO = 'Nesta tela';
/** Grupo dos atalhos do painel inteiro (`?`, Ctrl+K): sempre por último no `?`. */
export const GRUPO_DO_PAINEL = 'Painel';

/** Atalho que existe mas não passa pelo registro (o Ctrl+K da casca). */
export interface AtalhoFixo {
  teclas: string[];
  descricao: string;
}

// ─── Notação ────────────────────────────────────────────────────────────────

/** `mod+shift+k` → combinação. O último pedaço é a tecla; o resto, modificadores. */
export function lerTecla(notacao: string): Combinacao {
  // `+` sozinho é a própria tecla; `mod++` é Ctrl e `+`.
  const partes = notacao === '+' ? ['+'] : notacao.endsWith('++') ? [...notacao.slice(0, -2).split('+'), '+'] : notacao.split('+');
  const tecla = partes.pop() ?? '';
  const mods = new Set(partes.map((p) => p.toLowerCase()));
  return {
    tecla,
    mod: mods.has('mod'),
    ctrl: mods.has('ctrl'),
    meta: mods.has('meta') || mods.has('cmd'),
    alt: mods.has('alt'),
    shift: mods.has('shift'),
  };
}

/**
 * A tecla apertada bate com a combinação?
 *
 * Símbolo (`?`, `/`) ignora o Shift: em cada teclado ele sai com ou sem Shift,
 * e quem escreve `?` quer dizer o caractere, não a posição. Letra e tecla com
 * nome (`Enter`) exigem o Shift exatamente como escrito.
 */
export function bateCom(c: Combinacao, e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>): boolean {
  if (!e.key || e.key.toLowerCase() !== c.tecla.toLowerCase()) return false;
  if (c.mod) {
    if (!e.ctrlKey && !e.metaKey) return false;
  } else if (e.ctrlKey !== c.ctrl || e.metaKey !== c.meta) {
    return false;
  }
  if (e.altKey !== c.alt) return false;
  const simbolo = c.tecla.length === 1 && !/[a-z0-9]/i.test(c.tecla);
  if (!simbolo && e.shiftKey !== c.shift) return false;
  return true;
}

const ehMac = () =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '');

const NOMES: Record<string, string> = {
  escape: 'Esc',
  enter: 'Enter',
  arrowup: '↑',
  arrowdown: '↓',
  arrowleft: '←',
  arrowright: '→',
  ' ': 'Espaço',
  backspace: 'Apagar',
  delete: 'Del',
  tab: 'Tab',
};

/** `mod+s` → `['Ctrl', 'S']` (ou `['⌘', 'S']` no Mac): uma `<kbd>` por pedaço. */
export function teclasParaMostrar(notacao: string): string[] {
  const c = lerTecla(notacao);
  const mac = ehMac();
  const pedacos: string[] = [];
  if (c.mod) pedacos.push(mac ? '⌘' : 'Ctrl');
  if (c.ctrl) pedacos.push('Ctrl');
  if (c.meta) pedacos.push(mac ? '⌘' : 'Meta');
  if (c.alt) pedacos.push(mac ? '⌥' : 'Alt');
  if (c.shift) pedacos.push(mac ? '⇧' : 'Shift');
  const nome = NOMES[c.tecla.toLowerCase()] ?? (c.tecla.length === 1 ? c.tecla.toUpperCase() : c.tecla);
  pedacos.push(nome);
  return pedacos;
}

// ─── Registro ───────────────────────────────────────────────────────────────

const registros = new Map<number, Registro>();
const assinantes = new Set<() => void>();
let proximoId = 1;
let retrato: AtalhoListado[] = [];

function avisar() {
  retrato = Array.from(registros.values())
    .filter((r) => !r.opcoes.current.oculto && r.opcoes.current.ativo !== false)
    .map((r) => ({
      id: r.id,
      teclas: r.teclas,
      descricao: r.opcoes.current.descricao,
      grupo: r.opcoes.current.grupo ?? GRUPO_PADRAO,
    }));
  assinantes.forEach((fn) => fn());
}

const TIPOS_QUE_NAO_SAO_TEXTO = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file', 'image']);

/** O cursor está num lugar onde a tecla vira texto? */
export function estaDigitando(alvo: EventTarget | null): boolean {
  const el = alvo as HTMLElement | null;
  if (!el || typeof el.closest !== 'function') return false;
  if (el.isContentEditable) return true;
  const campo = el.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]');
  if (!campo) return false;
  if (campo instanceof HTMLInputElement) return !TIPOS_QUE_NAO_SAO_TEXTO.has(campo.type);
  return true;
}

/** O diálogo de cima, se houver: o último `[aria-modal="true"]` do documento. */
function dialogoDeCima(): Element | null {
  const dialogos = document.querySelectorAll('[aria-modal="true"]');
  return dialogos.length ? dialogos[dialogos.length - 1] : null;
}

function camadaDe(ref: RefObject<HTMLElement | null> | undefined): Element | null {
  const el = ref?.current;
  if (!el) return null;
  return el.getAttribute('aria-modal') === 'true' ? el : el.closest('[aria-modal="true"]');
}

function aoTeclar(e: KeyboardEvent) {
  if (e.defaultPrevented || e.isComposing) return;
  const digitando = estaDigitando(e.target);
  const topo = dialogoDeCima();
  // O mais novo primeiro: a gaveta que abriu por cima da lista ganha a tecla.
  const lista = Array.from(registros.values()).reverse();
  for (const r of lista) {
    const op = r.opcoes.current;
    if (op.ativo === false) continue;
    const combinacao = r.combinacoes.find((c) => bateCom(c, e));
    if (!combinacao) continue;
    const comModificador = combinacao.mod || combinacao.ctrl || combinacao.meta || combinacao.alt;
    if (digitando && !(op.aoDigitar ?? comModificador)) continue;
    if (!op.sempre && topo !== camadaDe(op.camada)) continue;
    e.preventDefault();
    r.acao.current(e);
    return;
  }
}

function registrar(r: Registro) {
  if (registros.size === 0 && typeof document !== 'undefined') document.addEventListener('keydown', aoTeclar);
  registros.set(r.id, r);
  avisar();
}

function desregistrar(id: number) {
  registros.delete(id);
  if (registros.size === 0 && typeof document !== 'undefined') document.removeEventListener('keydown', aoTeclar);
  avisar();
}

function assinar(fn: () => void) {
  assinantes.add(fn);
  return () => {
    assinantes.delete(fn);
  };
}

const lerRetrato = () => retrato;

/**
 * Registra um atalho enquanto o componente estiver montado.
 *
 * @param tecla  uma notação (`'j'`, `'mod+s'`) ou várias para a mesma ação.
 *               Vazio = nada é registrado (atalho opcional de um componente).
 * @param acao   recebe o evento; o `preventDefault` já foi chamado.
 * @param opcoes `descricao` é obrigatória: atalho sem nome não entra no `?`.
 */
export function useAtalho(
  tecla: string | string[],
  acao: (e: KeyboardEvent) => void,
  opcoes: OpcoesDoAtalho,
): void {
  const acaoRef = useRef(acao);
  acaoRef.current = acao;
  const opcoesRef = useRef(opcoes);
  opcoesRef.current = opcoes;

  const teclas = (Array.isArray(tecla) ? tecla : [tecla]).filter(Boolean);
  const chave = teclas.join('\u0000');

  useEffect(() => {
    if (!chave) return undefined;
    const lista = chave.split('\u0000');
    const id = proximoId++;
    registrar({ id, teclas: lista, combinacoes: lista.map(lerTecla), acao: acaoRef, opcoes: opcoesRef });
    return () => desregistrar(id);
  }, [chave]);

  // Descrição, grupo e "ativo" mudam o que o `?` mostra.
  const { descricao, grupo, ativo, oculto } = opcoes;
  useEffect(() => {
    avisar();
  }, [descricao, grupo, ativo, oculto]);
}

/** Os atalhos que a tela registrou agora, na ordem em que montaram. Para o modal `?`. */
export function useAtalhosRegistrados(): AtalhoListado[] {
  return useSyncExternalStore(assinar, lerRetrato, lerRetrato);
}

/** Agrupa, tira repetidos (duas telas com o mesmo atalho) e põe o Painel por último. */
export function gruposDeAtalhos(
  registrados: Pick<AtalhoListado, 'teclas' | 'descricao' | 'grupo'>[],
  fixos: AtalhoFixo[] = [],
): { grupo: string; atalhos: { teclas: string[]; descricao: string }[] }[] {
  const grupos = new Map<string, { teclas: string[]; descricao: string }[]>();
  const vistos = new Set<string>();
  const todos = [...registrados, ...fixos.map((f) => ({ ...f, grupo: GRUPO_DO_PAINEL }))];
  for (const a of todos) {
    const chave = `${a.grupo}|${a.teclas.join(',')}|${a.descricao}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    if (!grupos.has(a.grupo)) grupos.set(a.grupo, []);
    grupos.get(a.grupo)!.push({ teclas: a.teclas, descricao: a.descricao });
  }
  const ordem = (g: string) => (g === GRUPO_DO_PAINEL ? 2 : g === GRUPO_PADRAO ? 0 : 1);
  return Array.from(grupos.entries())
    .sort(([a], [b]) => ordem(a) - ordem(b))
    .map(([grupo, atalhos]) => ({ grupo, atalhos }));
}

/** Só para teste: quantos atalhos estão vivos. */
export function __quantosAtalhos(): number {
  return registros.size;
}
