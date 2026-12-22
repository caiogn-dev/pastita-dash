/**
 * Sidebar — a navegação do painel numa coluna que rola.
 *
 * A navbar horizontal media a largura disponível e empurrava o excedente para
 * um dropdown "Mais". Duas consequências ruins:
 *
 *   1. A mesma função ficava em lugares diferentes dependendo do tamanho da
 *      janela. O usuário aprende por posição, e a posição mudava.
 *   2. Quem nunca clicou em "Mais" não sabe que a Fidelidade existe. Feature
 *      escondida atrás de um rótulo genérico é feature que não existe.
 *
 * Uma coluna vertical não tem esse problema: ela rola. Sempre cabe.
 *
 * ACORDEÃO COM UM GRUPO ABERTO POR VEZ. Vários grupos abertos transformam a
 * coluna numa lista de 40 itens onde a hierarquia some — e o objetivo da
 * hierarquia é justamente reduzir o que você lê de uma vez. O grupo da página
 * atual abre sozinho, então chegar numa tela já mostra onde ela mora.
 *
 * Este componente é DESKTOP. No celular quem manda é a MobileShell.
 */
import React, { Fragment, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDownIcon, ChevronDoubleLeftIcon } from '@heroicons/react/24/outline';

import { cn } from '../../utils/cn';
import { NavItem, NavSection } from './navSections';
import { publicarRecuo } from './larguraDaColuna';
import { lerPreferencia, gravarPreferencia } from './preferenciaDaColuna';
import { StoreSelector } from './StoreSelector';
import { caminhoPublico } from '../../utils/caminhoPublico';

export interface SidebarProps {
  sections: NavSection[];
  className?: string;
}

/**
 * Quanto o conteúdo espera antes de aparecer, em ms.
 *
 * Um pouco MENOS que os 300ms da animação de largura: no fim do trajeto a
 * coluna já tem quase toda a largura, e esperar o último frame faria o texto
 * chegar atrasado em vez de junto.
 */
const ESPERA_DA_LARGURA = 120;

/**
 * O rótulo entra JUNTO com a coluna (ver `.entra-com-a-coluna` no index.css).
 *
 * A espera sozinha trocava um defeito por outro: sem o corte, mas com um
 * degrau — a largura terminava e o texto aparecia inteiro no frame seguinte.
 * Com a espera curta e a entrada em 260ms os dois movimentos se sobrepõem e
 * leem como um só gesto.
 */
const ENTRADA = 'entra-com-a-coluna';

/**
 * O caminho casa com o destino, incluindo sub-rotas (`/orders/123`).
 *
 * `/stores` é caso à parte: além de ser a lista de lojas, é também o
 * FALLBACK de `storeHref` quando nenhuma loja está selecionada ainda (ver
 * `useNavSections.ts`). Nesse instante, vários itens de grupos diferentes
 * (Balcão, Cardápio, Etiquetas, Configurações…) compartilham o mesmo href
 * `/stores` — e com o prefixo de rota valendo para ele, QUALQUER página de
 * loja (`/stores/minha-loja/pdv`, `/stores/minha-loja/orders`…) casava como
 * "ativa" com TODOS eles ao mesmo tempo. Era esse falso positivo que
 * destacava "Venda no balcão" e "Caixa" como se fossem a página aberta,
 * e abria o grupo errado sozinho. `/stores` (como `/`) só casa exato.
 */
function ativo(pathname: string, href: string): boolean {
  if (href === '/' || href === '/stores') return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * O destino que a página atual É — o casamento mais longo, como na trilha.
 *
 * Prefixo sozinho marcava dois itens quando um destino é prefixo de outro:
 * em /marketing/whatsapp/templates, "Campanha WhatsApp" (/marketing/whatsapp)
 * e "Modelos de mensagem" ficavam ambos com `aria-current`.
 */
function destinoAtivo(pathname: string, sections: NavSection[]): string | null {
  let melhor: string | null = null;
  for (const s of sections) {
    for (const href of [s.href, ...s.items.map((i) => i.href)]) {
      if (href && ativo(pathname, href) && (!melhor || href.length > melhor.length)) melhor = href;
    }
  }
  return melhor;
}

function secaoAtiva(alvo: string | null, secao: NavSection): boolean {
  if (!alvo) return false;
  return secao.href === alvo || secao.items.some((i) => i.href === alvo);
}

/**
 * Um item do menu — e a decisão de abrir aqui ou em aba própria.
 *
 * Extraído porque o mesmo item aparece nos dois desenhos de seção (acordeão
 * puro e seção com destino próprio) — duplicar o markup fazia os dois
 * divergirem em foco e estado ativo.
 */
const ItemDeMenu: React.FC<{
  item: NavItem;
  ativo: boolean;
  Icone: React.ComponentType<{ className?: string }>;
  rotuloOculto?: boolean;
}> = ({ item, ativo: itemAtivo, Icone, rotuloOculto }) => {
  const classe = cn(
    'flex min-h-8 items-center gap-2 rounded-md px-3 py-1 text-body transition-colors duration-200',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
    itemAtivo
      ? 'bg-brand-soft font-semibold text-fg-token'
      : 'text-fg-muted-token hover:bg-bg-hover hover:text-fg-token'
  );

  // 15/12 "Comanda": onde você está = fundo rebaixado + texto em tinta + ÍCONE
  // em ouro. Texto dourado lia como link e brigava com o ouro da "vez" na tela.
  const miolo = (
    <>
      <Icone className={cn('h-4 w-4 shrink-0', itemAtivo && 'text-brand-ink')} />
      <span className={cn('truncate', rotuloOculto ? 'sr-only' : ENTRADA)}>{item.name}</span>
      {item.badge && !rotuloOculto && (
        <span className="ml-auto rounded-full bg-surface-2 px-1 py-0.5 text-badge font-bold text-fg-muted-token">
          {item.badge}
        </span>
      )}
    </>
  );

  return (
    <Link
      to={item.href}
      aria-current={itemAtivo ? 'page' : undefined}
      title={rotuloOculto ? item.name : undefined}
      className={classe}
    >
      {miolo}
    </Link>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({ sections, className }) => {
  const { pathname } = useLocation();
  const [aberto, setAberto] = useState<string | null>(null);
  // `useState(fn)` e não `useState(lerPreferencia())`: a segunda forma leria o
  // localStorage a CADA render, e só o primeiro valor seria usado.
  const [recolhido, setRecolhido] = useState(lerPreferencia);
  // Espiada por ponteiro/teclado. É SEPARADA de `recolhido` de propósito: o
  // clique é a preferência do usuário ("quero a coluna estreita"), o hover é
  // só uma consulta. Se o hover escrevesse na preferência, o primeiro passar
  // de mouse deixaria a coluna larga para sempre.
  const [espiando, setEspiando] = useState(false);

  /**
   * Trocar a preferência ZERA a espiada — e é isso que consertava a
   * sobreposição.
   *
   * O botão mora DENTRO da coluna, então para clicá-lo o ponteiro está
   * obrigatoriamente sobre ela: `espiando` é sempre true no instante do clique.
   * Sem zerar aqui, recolher caía direto em `espiada` (recolhido && espiando) e
   * a coluna continuava com 256px flutuando, enquanto o invólucro já tinha
   * devolvido o espaço para 72px — o conteúdo da página saltava 184px para a
   * esquerda e ia parar ATRÁS da coluna.
   *
   * `mouseenter` não redispara com o ponteiro parado, então a coluna fica
   * recolhida de verdade até o operador sair e voltar. É o gesto que ele pediu:
   * o clique manda, o hover só consulta.
   */
  const mudarPreferencia = (novo: boolean) => {
    setRecolhido(novo);
    setEspiando(false);
    // Recolher também FECHA o grupo aberto. Sem isto o submenu continuava
    // desenhado por cima de uma coluna de 72px — pior que antes de recolher.
    if (novo) setAberto(null);
    gravarPreferencia(novo);
  };

  // O grupo da rota atual abre sozinho a cada navegação. Sem isso, entrar em
  // /combos por link direto deixa o menu mostrando outra coisa.
  //
  // A dependência é o NOME do dono, não o array: `sections` é recriado a cada
  // mudança do contador de não lidas, e o efeito rodava de novo a cada
  // mensagem que chegava — fechando o grupo que o operador tinha acabado de
  // abrir e reabrindo o da página.
  const alvo = destinoAtivo(pathname, sections);
  const dono = sections.find((s) => s.items.length > 0 && secaoAtiva(alvo, s))?.label;
  useEffect(() => {
    if (dono) setAberto(dono);
  }, [pathname, dono]);

  // O modo ícone é a PREFERÊNCIA; `estreita` é o que a tela mostra agora.
  // Enquanto o ponteiro (ou o foco) está na coluna, ela mostra tudo.
  const estreita = recolhido && !espiando;
  const espiada = recolhido && espiando;

  /**
   * O item da página fica À VISTA dentro da lista que rola.
   *
   * Abrir o grupo sozinho não bastava: medido a 1280×720, em /colaboradores
   * o item ativo nascia em y=727 com a lista terminando em 665 — o menu dizia
   * "você está aqui" num lugar que ninguém via. Só rola quando o item está
   * fora, e só quando a página ou o grupo dela mudam: abrir OUTRO grupo não
   * puxa a lista de volta.
   */
  const listaRef = useRef<HTMLUListElement>(null);
  const grupoDaPaginaAberto = !!dono && aberto === dono;
  useEffect(() => {
    const lista = listaRef.current;
    const item = lista?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!lista || !item) return;
    const l = lista.getBoundingClientRect();
    const i = item.getBoundingClientRect();
    const folga = 8;
    if (i.bottom > l.bottom) lista.scrollTop += i.bottom - l.bottom + folga;
    else if (i.top < l.top) lista.scrollTop -= l.top - i.top + folga;
  }, [alvo, estreita, grupoDaPaginaAberto]);

  /**
   * O MIOLO espera a largura chegar. A coluna cresce em 300ms, mas os rótulos
   * entravam no DOM no primeiro frame: "CARDAPIDEX" tem 129px e o container
   * ainda tinha 7 — o `truncate` cortava e o dono lia "CA" a cada passar de
   * mouse, no logo e em todos os itens do menu.
   *
   * Só na abertura. Ao recolher o conteúdo volta ao modo ícone na hora, antes
   * de a largura encolher, pelo mesmo motivo: primeiro o texto sai, depois a
   * coluna aperta. Nunca há texto largo em coluna estreita.
   */
  const [larguraPronta, setLarguraPronta] = useState(!recolhido);
  useEffect(() => {
    if (estreita) {
      setLarguraPronta(false);
      return;
    }
    const id = setTimeout(() => setLarguraPronta(true), ESPERA_DA_LARGURA);
    return () => clearTimeout(id);
  }, [estreita]);

  /** O que o conteúdo mostra AGORA — atrás da largura, nunca à frente dela. */
  const miolo = estreita || !larguraPronta;

  // A navbar acompanha a coluna. Publicado como variável CSS, e não como
  // estado do React, porque hover não pode re-renderizar a árvore da página.
  useEffect(() => {
    publicarRecuo(espiada);
    return () => publicarRecuo(false);
  }, [espiada]);

  // 72px e não 64: com 64 o ícone ficava com 22px de folga de cada lado e o
  // alvo de clique encostava na borda da tela.
  const largura = estreita ? 'w-[72px]' : 'w-64';
  // TAMANHO ÚNICO. O ícone crescia para 24px ao recolher, com transição de
  // tamanho: no meio de uma coluna deslizando, o desenho também esticava — o
  // efeito de zoom que denuncia animação feita à mão. Ícone é sinal, não
  // decoração: mudando de tamanho conforme o estado, o olho lê como se fosse
  // outro ícone. O que anima é a LARGURA da coluna, e só ela.
  const tamIcone = 'h-5 w-5';

  return (
    // O invólucro segura o ESPAÇO da coluna na preferência do usuário. Sem ele,
    // a espiada empurraria o conteúdo da página 184px para o lado a cada passar
    // de mouse — a tela inteira tremendo por um gesto que não pediu nada. Aqui
    // a coluna expandida flutua POR CIMA e devolve o espaço intacto ao sair.
    <div
      // `h-full`: o invólucro acompanha a casca. Ele tinha a altura do
      // CONTEÚDO (695px) enquanto a página tinha 4490 — e `sticky` só gruda
      // enquanto o pai está em vista, então a navegação sumia ao rolar.
      //
      // A largura do invólucro ANIMA junto com a da coluna (mesma duração e
      // curva). Saltando de uma vez, recolher jogava a navbar e a página para
      // x=72 enquanto a coluna ainda levava 240ms encolhendo — elas pintavam
      // por cima dela; e fixar aberto pulava o conteúdo da barra 184px para
      // a direita antes de deslizar de volta.
      className={cn(
        'relative h-full shrink-0 transition-[width] duration-300 motion-reduce:transition-none',
        recolhido ? 'w-[72px]' : 'w-64',
        className,
      )}
      style={{ transitionTimingFunction: 'var(--desliza)' }}
      onMouseEnter={() => setEspiando(true)}
      onMouseLeave={() => setEspiando(false)}
      // Quem navega por Tab não tem ponteiro: sem isto o teclado ficaria preso
      // numa fileira de ícones enquanto o mouse ganha a coluna inteira.
      onFocusCapture={() => setEspiando(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setEspiando(false);
      }}
    >
    <nav
      aria-label="Navegação principal"
      className={cn(
        // `h-full` e não `h-screen`: dentro da app shell a coluna preenche a
        // casca, que já é a viewport. `h-screen` ignoraria uma casca menor.
        'coluna-lateral flex h-full flex-col border-r border-border-token bg-surface',
        // A largura anima com a MESMA curva elástica do indicador ativo:
        // recolher e expandir é movimento de matéria, não corte de frame.
        // Movimento reduzido: a largura troca sem deslizar, como o rótulo
        // (`.entra-com-a-coluna` já respeita a preferência no index.css).
        'transition-[width] duration-300 motion-reduce:transition-none',
        largura,
        // A coluna TRANSBORDA do invólucro de 72px (nada corta) e sobe de
        // camada. Continua `sticky`, não `absolute`: absoluto se ancoraria no
        // topo da PÁGINA, e a coluna precisa acompanhar a rolagem da janela.
        // A sombra é o que faz ela ler como camada de cima — sem ela o
        // conteúdo atrás encosta e as duas viram a mesma superfície.
        // z-50 e não z-40: a Navbar também é z-40 e vem DEPOIS no DOM
        // (MainLayout renderiza Sidebar antes de Navbar). Com z-index empatado
        // quem pinta por cima é o último — a coluna expandia e sumia atrás da
        // navbar, dando a impressão de que o hover não funcionava. Só clicando
        // a seta ela aparecia, porque aí o espaço entra no fluxo em vez de
        // flutuar. Precisa ser MAIOR, não igual.
        // `relative` junto do z-index, e não por estilo: sem posição o
        // navegador IGNORA o z-index, e a navbar (sticky de verdade) pintava
        // por cima dos 56px do topo da coluna — a marca virava "CA" e o resto
        // sumia atrás da barra.
        // A camada vale SEMPRE, não só na espiada: no quadro em que a espiada
        // termina (mouse sai, ou "Fixar aberto") a coluna ainda está larga e
        // encolhendo/assentando, e sem camada a navbar pintava por cima do
        // topo dela durante a animação. Overlays da página (z-50+) vêm depois
        // no DOM ou em portal, e continuam acima.
        'relative z-50',
        espiada && 'shadow-2xl'
      )}
      style={{ transitionTimingFunction: 'var(--desliza)' }}
    >
      {/* IDENTIDADE: de que produto é a tela, e de que LOJA.
          A marca ficava aqui e o seletor de loja na barra de cima, a 800px de
          distância — duas perguntas do mesmo tipo ("onde eu estou?") respondidas
          em cantos opostos. Juntas, viram um bloco de contexto só. */}
      <div className={cn('flex flex-col gap-2 py-3 transition-[padding] duration-300', miolo ? 'px-2' : 'px-3')}>
        <Link
          to="/"
          aria-label="Cardapidex — ir para o início"
          className={cn(
            'flex min-w-0 items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
            miolo && 'justify-center',
          )}
        >
          {/* 22/12 marca final: estreita mostra o rosto do Dex (o ícone "dex"
              sozinho ficava feio, disse o dono); aberta, o wordmark
              "cardapidex" (escuro no tema claro, claro no tema escuro) e o
              Dex no espaço que sobrava à direita (dono, com print). */}
          {miolo ? (
            <img
              src={caminhoPublico('dex/cabeca.webp')}
              alt=""
              width={128}
              height={123}
              className="h-9 w-9 shrink-0 object-contain"
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
          ) : (
            <span className={cn(ENTRADA, 'flex h-8 items-center px-1')}>
              <img src={caminhoPublico('brand/wordmark-escuro.svg')} alt="" width={111} height={24} className="h-6 w-auto dark:hidden" />
              <img src={caminhoPublico('brand/wordmark-claro.svg')} alt="" width={111} height={24} className="hidden h-6 w-auto dark:block" />
              <span className="sr-only">Cardapidex</span>
            </span>
          )}
          {!miolo && (
            <img
              src={caminhoPublico('dex/cabeca.webp')}
              alt=""
              width={128}
              height={123}
              className={cn(ENTRADA, 'ml-auto h-9 w-9 shrink-0 object-contain')}
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
          )}
        </Link>

        <StoreSelector variante="coluna" estreito={miolo} />
      </div>

      <ul ref={listaRef} className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
        {sections.map((secao, indice) => {
          const Icone = secao.icon;
          const temFilhos = secao.items.length > 0;
          const estaAtiva = secaoAtiva(alvo, secao);
          // Estreita, nenhum grupo se desenha aberto: os filhos viravam uma
          // pilha de ícones sem rótulo sob a seção, em toda página (o efeito
          // da rota reabre o grupo a cada navegação). `aberto` é preservado e
          // o grupo volta na espiada.
          const estaAberta = aberto === secao.label && !estreita;
          // Cabeçalho do bloco só na PRIMEIRA seção dele. Onze seções numa
          // lista corrida obrigam a ler tudo para achar uma; o bloco diz de
          // longe se aquilo é coisa de hoje, de catálogo, de crescer ou de
          // ajuste. Recolhida a coluna vira um traço: o texto não caberia, mas
          // a separação ainda vale.
          const primeiraDoGrupo = secao.grupo && sections[indice - 1]?.grupo !== secao.grupo;
          // O NOME do grupo saiu da coluna (decisão do dono, 21/09): texto que
          // não é destino ocupava quatro linhas e ninguém clicava. O traço
          // fino separa igual, e separa nos DOIS estados — recolhida, ele é a
          // única pista de que ali muda de assunto.
          // O respiro é PADDING do <li>, e o traço é um filho. Com `my-2` no
          // próprio <li>, o `space-y-0.5` da lista (seletor mais específico)
          // reescrevia as margens para 2px/0: o traço colava na seção de
          // cima e na de baixo — só o primeiro, sem irmão anterior, ficava
          // com os 8px pedidos.
          const cabecalhoDoGrupo = primeiraDoGrupo ? (
            <li aria-hidden className="py-2">
              {/* Fio na largura da coluna (14/12): o tracinho de 24px no meio lia como defeito. */}
              <div className={cn('h-px bg-border-token', miolo ? 'mx-auto w-6' : 'mx-3')} />
            </li>
          ) : null;

          // Seção sem filhos é um link direto — não vira botão de acordeão.
          if (!temFilhos && secao.href) {
            return (
              <Fragment key={secao.label}>
                {cabecalhoDoGrupo}
                <li>
                <Link
                  to={secao.href}
                  aria-current={estaAtiva ? 'page' : undefined}
                  title={miolo ? secao.label : undefined}
                  className={cn(
                    'relative flex items-center gap-2 rounded-md py-2 text-body font-medium',
                    miolo ? 'justify-center px-0' : 'px-3',
                    'transition-colors duration-200',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                    estaAtiva
                      ? 'bg-brand-soft text-fg-token'
                      : 'text-fg-muted-token hover:bg-bg-hover hover:text-fg-token'
                  )}
                >
                  {/* Barra da marca que ESTICA ao entrar.
                      O item ativo era só um fundo cinza — indistinguível do
                      hover, e sem nada da identidade. A barra dourada marca
                      onde você está com a cor da loja, e a curva elástica
                      (--mola) faz ela parecer matéria: estica na largada,
                      corre no meio, desacelera no fim. Retângulo que aparece
                      pronto lê como troca de tela; este lê como movimento. */}
                  <span
                    aria-hidden
                    className={cn(
                      'absolute left-0 top-1/2 w-[3px] -translate-y-1/2 rounded-pill bg-brand-ink',
                      'transition-[height,opacity] duration-300',
                      estaAtiva ? 'h-5 opacity-100' : 'h-0 opacity-0'
                    )}
                    style={{ transitionTimingFunction: 'var(--mola)' }}
                  />
                  <Icone className={cn(tamIcone, 'shrink-0', estaAtiva && 'text-brand-ink')} />
                  {/* Recolhido esconde o rótulo VISUALMENTE, nunca do leitor de
                      tela — senão a coluna vira uma fileira de ícones mudos. */}
                  <span className={cn('truncate', miolo ? 'sr-only' : ENTRADA)}>{secao.label}</span>
                  {secao.badge && !miolo && (
                    <span className="ml-auto rounded-full bg-brand px-1 py-0.5 text-badge font-bold text-on-brand">
                      {secao.badge}
                    </span>
                  )}
                </Link>
                </li>
              </Fragment>
            );
          }

          return (
            <Fragment key={secao.label}>
              {cabecalhoDoGrupo}
              <li>
              <button
                type="button"
                aria-expanded={estaAberta}
                onClick={() => {
                  // Recolhida, a coluna FICA recolhida. Antes este clique
                  // trocava a preferência e a página inteira pulava 184px —
                  // por um gesto que pedia só para ver um submenu. Agora o
                  // submenu aparece por cima, que é a mesma espiada do hover:
                  // mostra o grupo e devolve o espaço intacto ao sair.
                  //
                  // E ALTERNA, como no estado expandido: a primeira versão
                  // forçava "abrir", então o submenu descia e não voltava
                  // mais no segundo clique.
                  if (recolhido) {
                    if (estaAberta) {
                      setAberto(null);
                      return;
                    }
                    setEspiando(true);
                    setAberto(secao.label);
                    return;
                  }
                  setAberto(estaAberta ? null : secao.label);
                }}
                title={miolo ? secao.label : undefined}
                className={cn(
                  'relative flex w-full items-center gap-2 rounded-md py-2 text-body font-medium',
                  miolo ? 'justify-center px-0' : 'px-3',
                  'transition-colors duration-200',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                  // Seção com filhos aberta: quem acende é a FOLHA ativa lá dentro.
                  // Acender os dois (seção e item) era dourado em dobro. Recolhida,
                  // a seção é a única pista e continua acesa.
                  estaAtiva && (miolo || !estaAberta)
                    ? 'bg-brand-soft text-fg-token'
                    : estaAtiva
                      ? 'text-fg-token'
                      : 'text-fg-muted-token hover:bg-bg-hover hover:text-fg-token'
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    'absolute left-0 top-1/2 w-[3px] -translate-y-1/2 rounded-pill bg-brand-ink',
                    'transition-[height,opacity] duration-300',
                    estaAtiva ? 'h-5 opacity-100' : 'h-0 opacity-0'
                  )}
                  style={{ transitionTimingFunction: 'var(--mola)' }}
                />
                <Icone className={cn(tamIcone, 'shrink-0', estaAtiva && 'text-brand-ink')} />
                <span className={cn('truncate', miolo ? 'sr-only' : ENTRADA)}>{secao.label}</span>
                {!miolo && (
                  <ChevronDownIcon
                    className={cn(
                      'ml-auto h-4 w-4 shrink-0 transition-transform',
                      estaAberta && 'rotate-180'
                    )}
                    aria-hidden
                  />
                )}
              </button>

              {estaAberta && (
                <ul className={cn('mt-0.5 space-y-0.5', !miolo && 'ml-4 border-l border-border-token pl-2')}>
                  {secao.items.map((item) => {
                    const ItemIcone = item.icon;
                    const itemAtivo = item.href === alvo;
                    return (
                      // O nome, não o href: enquanto a loja ainda não
                      // carregou, `storeHref` devolve `/stores` para vários
                      // itens do mesmo grupo (Venda no balcão, Caixa, Cozinha)
                      // — chave repetida faz o React confundir a
                      // reconciliação desses irmãos quando o href de verdade
                      // chega. O nome é único dentro do grupo (garantido por
                      // teste em navSections.semDuplicata.test.ts).
                      <li key={item.name}>
                        <ItemDeMenu
                          item={item}
                          ativo={itemAtivo}
                          Icone={ItemIcone}
                          rotuloOculto={miolo}
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
              </li>
            </Fragment>
          );
        })}
      </ul>

      {/* RODAPÉ. O controle de largura não é navegação: misturado aos destinos
          ele competia com eles pela mesma leitura. Embaixo, atrás de uma linha,
          ele lê como o que é — ajuste da moldura, não um lugar para ir.
          `mt-auto` prende no fim mesmo quando a lista é curta demais para
          empurrá-lo até lá. */}
      <div className="mt-auto border-t border-border-token p-2">
        <button
          type="button"
          onClick={() => mudarPreferencia(!recolhido)}
          // Durante a espiada a coluna JÁ está larga: aqui o botão deixa de
          // significar "abrir" e passa a significar "deixar assim".
          aria-label={recolhido ? (espiada ? 'Fixar menu aberto' : 'Expandir menu') : 'Recolher menu'}
          aria-expanded={!recolhido}
          title={miolo ? 'Expandir menu' : undefined}
          className={cn(
            'flex w-full items-center gap-2 rounded-md py-2 text-body font-medium',
            miolo ? 'justify-center px-0' : 'px-3',
            'text-fg-muted-token transition-colors duration-200 hover:bg-bg-hover hover:text-fg-token',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
          )}
        >
          <ChevronDoubleLeftIcon
            className={cn(
              'h-5 w-5 shrink-0 transition-transform duration-300',
              recolhido && 'rotate-180',
            )}
            style={{ transitionTimingFunction: 'var(--mola)' }}
            aria-hidden
          />
          <span className={cn('truncate', miolo ? 'sr-only' : ENTRADA)}>
            {recolhido ? 'Fixar aberto' : 'Recolher'}
          </span>
        </button>
      </div>
    </nav>
    </div>
  );
};

Sidebar.displayName = 'Sidebar';

export default Sidebar;
