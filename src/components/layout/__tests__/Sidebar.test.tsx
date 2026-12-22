/**
 * Sidebar — nada some porque a janela encolheu.
 *
 * A navbar horizontal media a largura disponível e empurrava o que não coubesse
 * para um dropdown "Mais". Em telas menores, funções inteiras do painel
 * desapareciam atrás de um botão genérico — e quem nunca clicou nele não sabe
 * que a Fidelidade existe.
 *
 * A coluna lateral rola. Não tem overflow, não tem "Mais", não tem descoberta
 * por acidente.
 */
import { render, screen, fireEvent, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router-dom';

import { Sidebar } from '../Sidebar';
import { buildNavSections } from '../navSections';

const sections = buildNavSections({
  storeHref: (p) => `/stores/minha-loja/${p}`,
  automationEnabled: false,
});

function renderizar(pathname = '/') {
  return render(
    <MemoryRouter initialEntries={[pathname]}>
      <Sidebar sections={sections} />
    </MemoryRouter>
  );
}

describe('Sidebar', () => {
  // A largura da coluna virou preferência gravada (ver preferenciaDaColuna).
  // Sem limpar, o teste que recolhe deixa a escolha no disco e o SEGUINTE
  // nasce recolhido — falha que parece do componente e é do harness.
  beforeEach(() => localStorage.clear());

  it('todas as seções aparecem — nenhuma cai em menu "Mais"', () => {
    renderizar();
    const nav = screen.getByRole('navigation', { name: /principal/i });
    for (const s of sections) {
      expect(within(nav).getByText(s.label)).toBeInTheDocument();
    }
    expect(within(nav).queryByText('Mais')).not.toBeInTheDocument();
  });

  it('o grupo da página atual já vem aberto', () => {
    // Chegar numa página e ter que procurar onde ela está no menu é falha de
    // orientação — o menu deve confirmar onde você está, não esconder.
    renderizar('/stores/minha-loja/link-bio');
    expect(screen.getByRole('link', { name: /Link na Bio/ })).toBeInTheDocument();
  });

  it('clicar num grupo abre seus itens e o botão anuncia o estado', () => {
    renderizar();
    const botao = screen.getByRole('button', { name: /Cardápio/ });
    expect(botao).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(botao);
    expect(botao).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: /Combos/ })).toBeInTheDocument();
  });

  it('abrir um grupo fecha o outro — só um caminho aberto por vez', () => {
    renderizar();
    fireEvent.click(screen.getByRole('button', { name: /Cardápio/ }));
    expect(screen.getByRole('link', { name: /Combos/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Configurações/ }));
    expect(screen.queryByRole('link', { name: /Combos/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Entrega/ })).toBeInTheDocument();
  });

  it('o item atual é marcado com aria-current', () => {
    // O kanban saiu do menu (mora na navbar, em aba própria), então usamos
    // Início — o link direto que sobrou (Clientes virou seção em 26/10).
    renderizar('/');
    expect(screen.getByRole('link', { name: /^Início/ })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });

  it('recolhida, clicar num grupo mostra o grupo SEM mudar a largura', () => {
    // Antes este clique trocava a preferência e a página inteira pulava 184px
    // — por um gesto que pedia só para ver um submenu. Decisão do dono
    // (21/09): recolhida, a coluna fica recolhida; o submenu aparece por
    // cima, que é a mesma espiada do hover.
    renderizar();
    fireEvent.click(screen.getByRole('button', { name: /recolher menu/i }));

    fireEvent.click(screen.getByRole('button', { name: /Cardápio/ }));

    // O grupo abriu, com os filhos legíveis…
    expect(screen.getByRole('link', { name: /Combos/ })).toBeInTheDocument();
    // …e a preferência continua "recolhida": o invólucro segue estreito.
    expect(document.querySelector('.w-\\[72px\\]')).toBeTruthy();
  });

  it('recolhida, clicar de novo FECHA o grupo', () => {
    // Bug de 21/09: o clique com a coluna recolhida forçava "abrir" em vez de
    // alternar — o submenu descia e não voltava mais.
    renderizar();
    fireEvent.click(screen.getByRole('button', { name: /recolher menu/i }));
    const grupo = screen.getByRole('button', { name: /Cardápio/ });

    fireEvent.click(grupo);
    expect(screen.getByRole('link', { name: /Combos/ })).toBeInTheDocument();

    fireEvent.click(grupo);
    expect(screen.queryByRole('link', { name: /Combos/ })).not.toBeInTheDocument();
  });

  it('recolher a coluna fecha o grupo que estava aberto', () => {
    // Bug de 21/09: ao recolher, o submenu continuava desenhado por cima.
    renderizar();
    fireEvent.click(screen.getByRole('button', { name: /Cardápio/ }));
    expect(screen.getByRole('link', { name: /Combos/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /recolher menu/i }));

    expect(screen.queryByRole('link', { name: /Combos/ })).not.toBeInTheDocument();
  });

  it('recolhida, passar o mouse expande — sem precisar clicar', async () => {
    // Recolher e expandir por clique cobra dois cliques por consulta ao menu:
    // um para abrir, outro para fechar. O ponteiro já está lá; a coluna deve
    // responder à presença dele.
    renderizar();
    fireEvent.click(screen.getByRole('button', { name: /recolher menu/i }));
    expect(screen.queryByText('Cardapidex')).not.toBeInTheDocument();

    fireEvent.mouseEnter(screen.getByRole('navigation', { name: /principal/i }));
    // `find` e não `get`: o texto entra DEPOIS da largura, senão apareceria
    // espremido em 72px e o `truncate` cortaria a marca em "CA".
    expect(await screen.findByText('Cardapidex')).toBeInTheDocument();
  });

  it('tirar o mouse volta ao modo ícone — hover não vira preferência', () => {
    // O clique é a PREFERÊNCIA do usuário ("quero a coluna estreita"); o hover
    // é uma espiada. Espiar não pode reescrever a preferência, senão a coluna
    // fica larga para sempre depois do primeiro passar de mouse.
    renderizar();
    fireEvent.click(screen.getByRole('button', { name: /recolher menu/i }));
    const nav = screen.getByRole('navigation', { name: /principal/i });

    fireEvent.mouseEnter(nav);
    fireEvent.mouseLeave(nav);

    expect(screen.queryByText('Cardapidex')).not.toBeInTheDocument();
    // A preferência continua "recolhida": o botão de expandir segue lá.
    expect(screen.getByRole('button', { name: /expandir menu/i })).toBeInTheDocument();
  });

  it('foco pelo teclado expande igual ao mouse', async () => {
    // Quem navega por Tab não tem ponteiro. Sem isso, o teclado ficaria preso
    // numa fileira de ícones enquanto o mouse ganha a coluna inteira.
    renderizar();
    fireEvent.click(screen.getByRole('button', { name: /recolher menu/i }));

    fireEvent.focus(screen.getByRole('button', { name: /Cardápio/ }));
    expect(await screen.findByText('Cardapidex')).toBeInTheDocument();
  });

  it('expandida por clique, o mouse não muda nada', () => {
    // Só o modo recolhido reage ao ponteiro. Aberta, ela já está aberta.
    renderizar();
    const nav = screen.getByRole('navigation', { name: /principal/i });
    fireEvent.mouseEnter(nav);
    expect(screen.getByText('Cardapidex')).toBeInTheDocument();
    fireEvent.mouseLeave(nav);
    expect(screen.getByText('Cardapidex')).toBeInTheDocument();
  });

  it('mostra a marca no topo, e ela leva ao início', () => {
    // A coluna abria direto nos itens, sem nada dizendo de que produto é a
    // tela — e recolhida virava uma faixa de ícones órfã.
    renderizar();
    expect(screen.getByRole('link', { name: /Cardapidex/i })).toHaveAttribute('href', '/');
  });

  it('colapsar esconde os rótulos mas mantém os destinos alcançáveis', () => {
    // Modo ícone é para ganhar largura, não para perder navegação: o nome
    // continua no accessible name, senão leitor de tela vê só ícones mudos.
    renderizar('/stores/minha-loja/orders');
    fireEvent.click(screen.getByRole('button', { name: /recolher menu/i }));
    // Início é o link direto que sobrou (Pedidos e Clientes viraram seção).
    expect(screen.getByRole('link', { name: /Início/ })).toBeInTheDocument();
  });

  it('aberta, o Dex ocupa o espaço à direita do "cardapidex" (dono 22/12, com print)', () => {
    renderizar();
    const marca = screen.getByRole('link', { name: /Cardapidex — ir para o início/ });
    const imgs = [...marca.querySelectorAll('img')].map((i) => i.getAttribute('src') ?? '');
    expect(imgs.some((s) => s.endsWith('brand/wordmark-escuro.svg'))).toBe(true);
    const dex = marca.querySelector('img[src$="dex/cabeca.webp"]');
    expect(dex).not.toBeNull();
    expect(dex?.getAttribute('alt')).toBe('');
    // encostado à direita, não colado no nome
    expect(dex?.className).toMatch(/\bml-auto\b/);
  });
});
