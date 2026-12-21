/**
 * PageShell — o cabeçalho de toda página do painel, em um lugar só.
 *
 * Cada tela montava o próprio topo: `text-2xl` aqui, `text-xl` ali, subtítulo
 * às vezes, botões ora à direita do título ora numa linha solta embaixo, e
 * zero trilha de navegação. O resultado é que o painel parece cinco produtos
 * diferentes, e mexer no padrão vira caçada arquivo por arquivo.
 *
 * A ORDEM DOS BLOCOS É O CONTRATO, e ela responde às perguntas do operador
 * na sequência em que ele as faz:
 *
 *   trilha    → "onde eu estou?" — e o último elo É o título ("o que é esta
 *               tela?"): "Relatórios › Operação", numa linha só (dono, 18/12:
 *               "tirar o título e deixar apenas o navegador… sem título
 *               embaixo, tire o espaçamento"). Antes o título repetia o último
 *               elo num h1 grande logo abaixo.
 *   ações     → "o que posso fazer aqui?" — na MESMA linha, à direita
 *   filtros   → "sobre quais dados?"
 *   conteúdo  → os dados
 *
 * A `descricao` não ocupa a tela (regra "botão fala, sem manual"): vira a
 * dica do título, para quem passar o mouse.
 *
 * Ações ficam ao lado do título (não embaixo dos filtros) porque são sobre a
 * PÁGINA; filtros ficam na faixa própria porque são sobre os DADOS. Misturar
 * os dois é o que faz o usuário clicar em "Exportar" achando que exporta o
 * filtro atual quando não exporta.
 *
 * DUAS DENSIDADES, UMA IDENTIDADE
 *
 * `documento` (padrão) é a página que se lê de cima para baixo: cardápio,
 * cupons, relatórios.
 *
 * `quadro` é a superfície que o dono deixa aberta o dia inteiro — Pedidos, KDS,
 * PDV. Elas ficaram de fora da padronização porque o cabeçalho de documento
 * comeria a altura do quadro, que é o que importa com o restaurante cheio; e
 * aí cada uma inventou o próprio topo (o de Pedidos é minúsculo, em caixa alta
 * com `tracking-[0.24em]`, e não parece nenhum outro título do painel).
 *
 * O que muda entre as duas é a DENSIDADE, não a identidade: mesmo título,
 * mesma trilha, ações no mesmo canto. O quadro só encolhe o título, dispensa a
 * descrição e entrega ao conteúdo a altura que sobra.
 */
import React, { useContext } from 'react';
import { Link } from 'react-router-dom';

import { cn } from '../../utils/cn';
import { TrilhaAutomatica } from './trilhaAutomatica';

export interface TrilhaItem {
  rotulo: string;
  /** Ausente = é a página atual; vira texto, não link. */
  href?: string;
}

export interface PageShellProps {
  titulo: string;
  /** Uma frase explicando o que a tela faz. Aparece sob o título. */
  descricao?: string;
  /**
   * O ESTADO daquilo que a página descreve — "Ativo", "Rascunho", "Suspensa".
   * Fica colado no título, e não no canto das ações: ação é o que dá para
   * fazer, selo é o que a coisa É.
   */
  selo?: React.ReactNode;
  /** Caminho até aqui. O último item deve vir SEM href. */
  trilha?: TrilhaItem[];
  /** Botões da página (o primário por último, à direita). */
  acoes?: React.ReactNode;
  /** Chips de período, buscas, toggles de escopo. */
  filtros?: React.ReactNode;
  /**
   * `documento` (padrão) para páginas que se lê; `quadro` para superfícies de
   * trabalho que ocupam a tela — Pedidos, KDS, PDV.
   */
  variante?: 'documento' | 'quadro';
  /**
   * Título só para leitor de tela: some o cabeçalho visível inteiro (trilha,
   * título, ações). Para a tela cujo conteúdo já diz onde se está — o Início
   * (dono 15/12: "tira esse cabeçalho… esse espaço em branco não gostei").
   */
  tituloOculto?: boolean;
  children: React.ReactNode;
  className?: string;
}

export const PageShell: React.FC<PageShellProps> = ({
  titulo,
  descricao,
  selo,
  trilha,
  acoes,
  filtros,
  children,
  className,
  variante = 'documento',
  tituloOculto = false,
}) => {
  // Sem trilha própria, vale a do menu (a casca entrega via contexto).
  const automatica = useContext(TrilhaAutomatica);
  if (!trilha?.length && automatica?.length) trilha = automatica;
  const temTrilha = Boolean(trilha && trilha.length > 0);
  const quadro = variante === 'quadro';

  // O título ocupa o lugar do último elo quando o elo é a própria página
  // (sem href). Elo-página com o mesmo nome do título também sai: o menu de
  // Pedidos devolve "Pedidos › Pedidos" (seção e item).
  const mesmo = (a: string) => a.trim().toLowerCase() === titulo.trim().toLowerCase();
  const elos = (trilha ?? []).filter((e, i, todos) => e.href || (i < todos.length - 1 && !mesmo(e.rotulo)));

  const tituloDaPagina = (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <h1
        title={descricao}
        className={cn(
          // `font-display` é a letra da comanda (Sofia Sans Condensed desde
          // 15/12, DESIGN.md). Peso 700, sem tracking negativo.
          'font-display font-bold leading-tight text-fg-token',
          quadro ? 'text-lg' : 'text-xl',
        )}
      >
        {titulo}
      </h1>
      {selo}
    </div>
  );

  return (
    // Sem padding externo: quem espaça é o <main> da casca. Duplicar aqui
    // dobraria a margem nas páginas que já usam o shell.
    <div
      className={cn(
        'flex flex-col',
        // O quadro precisa saber até onde pode crescer: sem `h-full` e
        // `min-h-0`, as colunas do kanban ficam com a altura do conteúdo e
        // aparece rolagem dupla, com o rodapé da coluna fora da tela.
        quadro ? 'h-full min-h-0 gap-2' : 'gap-3',
        className,
      )}
    >
      {tituloOculto ? (
        <h1 className="sr-only">{titulo}</h1>
      ) : (
        // UMA linha: trilha (com o título no fim) à esquerda, ações à direita.
        // `min-h-10` = altura do botão: a linha não pula quando a tela não
        // tem ação.
        <header className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {temTrilha && elos.length > 0 ? (
            <nav aria-label="Trilha de navegação" className="min-w-0">
              <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lead text-fg-muted-token">
                {elos.map((item, i) => (
                  <li key={`${item.rotulo}-${i}`} className="flex items-center gap-2">
                    {i > 0 && <span aria-hidden>›</span>}
                    {item.href ? (
                      <Link
                        to={item.href}
                        className="rounded hover:text-fg-token hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                      >
                        {item.rotulo}
                      </Link>
                    ) : (
                      <span>{item.rotulo}</span>
                    )}
                  </li>
                ))}
                <li aria-current="page" className="flex min-w-0 items-center gap-2">
                  <span aria-hidden>›</span>
                  {tituloDaPagina}
                </li>
              </ol>
            </nav>
          ) : (
            tituloDaPagina
          )}
          {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
        </header>
      )}

      {filtros && (
        <div className="flex flex-wrap items-center justify-between gap-3">{filtros}</div>
      )}

      <div className={cn('flex flex-col', quadro ? 'min-h-0 flex-1 gap-2' : 'gap-4')}>
        {children}
      </div>
    </div>
  );
};

PageShell.displayName = 'PageShell';

export default PageShell;
