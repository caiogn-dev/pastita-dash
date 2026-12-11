/**
 * Ações de linha: um kebab, não quatro botões soltos.
 *
 * Hoje cada tabela resolve isso do seu jeito. Em Cupons são três ícones nus na
 * última coluna; em Clientes não há ação nenhuma e você precisa abrir o
 * detalhe. Três problemas nisso:
 *
 *   - Ícone sem rótulo é adivinhação. Lápis todo mundo lê; "duplicar" já não.
 *   - Cada ação a mais come largura da tabela, e é a tabela que carrega o dado.
 *   - Ação destrutiva (excluir) fica a um clique de distância, do lado das
 *     inofensivas, no lugar onde o dedo cai ao rolar no celular.
 *
 * O kebab resolve os três: rótulo em texto, largura fixa de uma coluna, e o
 * destrutivo separado por uma linha no fim do menu.
 *
 * `linhaClicavel` existe pelo motivo oposto: a linha inteira deve abrir o
 * detalhe, mas `onClick` num `<tr>` é invisível para o teclado. O helper
 * devolve foco, rótulo e Enter/Espaço — e deliberadamente NÃO troca o papel do
 * `<tr>` por "button", porque isso removeria a linha da estrutura da tabela.
 */
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

import { RowActions, linhaClicavel, posicaoDoMenu } from '../RowActions';

const abrir = jest.fn();
const excluir = jest.fn();

beforeEach(() => {
  abrir.mockClear();
  excluir.mockClear();
});

describe('RowActions', () => {
  it('as ações só aparecem depois de abrir o menu', () => {
    render(
      <RowActions
        rotulo="Ações do cupom BEMVINDO"
        acoes={[{ rotulo: 'Editar', onClick: abrir }]}
      />
    );
    expect(screen.queryByRole('menuitem', { name: 'Editar' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ações do cupom BEMVINDO' }));
    expect(screen.getByRole('menuitem', { name: 'Editar' })).toBeInTheDocument();
  });

  it('clicar numa ação executa e fecha o menu', () => {
    render(<RowActions rotulo="Ações" acoes={[{ rotulo: 'Editar', onClick: abrir }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ações' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Editar' }));

    expect(abrir).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menuitem', { name: 'Editar' })).not.toBeInTheDocument();
  });

  it('o menu não dispara o clique da linha', () => {
    // Sem stopPropagation, abrir o menu navegaria para o detalhe e o menu
    // sumiria junto com a página — a ação ficaria inalcançável.
    const cliqueDaLinha = jest.fn();
    render(
      <tr onClick={cliqueDaLinha}>
        <td>
          <RowActions rotulo="Ações" acoes={[{ rotulo: 'Editar', onClick: abrir }]} />
        </td>
      </tr>,
      { container: document.body.appendChild(document.createElement('tbody')) }
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ações' }));
    expect(cliqueDaLinha).not.toHaveBeenCalled();
  });

  it('Esc fecha sem executar nada', () => {
    render(<RowActions rotulo="Ações" acoes={[{ rotulo: 'Editar', onClick: abrir }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ações' }));
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.queryByRole('menuitem', { name: 'Editar' })).not.toBeInTheDocument();
    expect(abrir).not.toHaveBeenCalled();
  });

  it('a ação destrutiva fica visualmente separada das demais', () => {
    render(
      <RowActions
        rotulo="Ações"
        acoes={[
          { rotulo: 'Editar', onClick: abrir },
          { rotulo: 'Excluir', onClick: excluir, destrutiva: true },
        ]}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ações' }));
    const excluirItem = screen.getByRole('menuitem', { name: 'Excluir' });
    expect(excluirItem.className).toContain('danger');
  });

  it('ação desabilitada não executa', () => {
    render(
      <RowActions
        rotulo="Ações"
        acoes={[{ rotulo: 'Editar', onClick: abrir, desabilitada: true }]}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ações' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Editar' }));
    expect(abrir).not.toHaveBeenCalled();
  });

  // Teclado — o padrão ARIA de menu button exige que abrir o menu leve o foco
  // para dentro dele e que as setas naveguem entre os itens. Sem isso o menu
  // anuncia role="menu"/"menuitem" (prometendo navegação por seta ao leitor de
  // tela) mas não a entrega: quem usa teclado abre o menu e o foco fica preso
  // no gatilho.
  describe('navegação por teclado (WAI-ARIA menu button)', () => {
    const abrirMenu = () =>
      fireEvent.click(screen.getByRole('button', { name: 'Ações' }));

    it('ao abrir, o foco vai para o primeiro item', () => {
      render(
        <RowActions
          rotulo="Ações"
          acoes={[
            { rotulo: 'Editar', onClick: abrir },
            { rotulo: 'Duplicar', onClick: jest.fn() },
          ]}
        />
      );
      abrirMenu();
      expect(screen.getByRole('menuitem', { name: 'Editar' })).toHaveFocus();
    });

    it('seta para baixo avança e para cima retrocede, com volta ao início', () => {
      render(
        <RowActions
          rotulo="Ações"
          acoes={[
            { rotulo: 'Editar', onClick: abrir },
            { rotulo: 'Duplicar', onClick: jest.fn() },
          ]}
        />
      );
      abrirMenu();
      const menu = screen.getByRole('menu');
      const editar = screen.getByRole('menuitem', { name: 'Editar' });
      const duplicar = screen.getByRole('menuitem', { name: 'Duplicar' });

      fireEvent.keyDown(menu, { key: 'ArrowDown' });
      expect(duplicar).toHaveFocus();

      // Da última, ArrowDown volta ao começo (wraparound).
      fireEvent.keyDown(menu, { key: 'ArrowDown' });
      expect(editar).toHaveFocus();

      // Da primeira, ArrowUp vai para a última.
      fireEvent.keyDown(menu, { key: 'ArrowUp' });
      expect(duplicar).toHaveFocus();
    });

    it('Home vai para o primeiro item e End para o último', () => {
      render(
        <RowActions
          rotulo="Ações"
          acoes={[
            { rotulo: 'Editar', onClick: abrir },
            { rotulo: 'Duplicar', onClick: jest.fn() },
            { rotulo: 'Excluir', onClick: excluir, destrutiva: true },
          ]}
        />
      );
      abrirMenu();
      const menu = screen.getByRole('menu');

      fireEvent.keyDown(menu, { key: 'End' });
      expect(screen.getByRole('menuitem', { name: 'Excluir' })).toHaveFocus();

      fireEvent.keyDown(menu, { key: 'Home' });
      expect(screen.getByRole('menuitem', { name: 'Editar' })).toHaveFocus();
    });

    it('a navegação por seta pula itens desabilitados', () => {
      render(
        <RowActions
          rotulo="Ações"
          acoes={[
            { rotulo: 'Editar', onClick: abrir },
            { rotulo: 'Duplicar', onClick: jest.fn(), desabilitada: true },
            { rotulo: 'Arquivar', onClick: jest.fn() },
          ]}
        />
      );
      abrirMenu();
      const menu = screen.getByRole('menu');

      // De "Editar", ArrowDown pula "Duplicar" (desabilitada) e cai em "Arquivar".
      fireEvent.keyDown(menu, { key: 'ArrowDown' });
      expect(screen.getByRole('menuitem', { name: 'Arquivar' })).toHaveFocus();
    });

    it('seta para baixo no gatilho fechado abre com foco no primeiro item', () => {
      render(
        <RowActions
          rotulo="Ações"
          acoes={[
            { rotulo: 'Editar', onClick: abrir },
            { rotulo: 'Excluir', onClick: excluir, destrutiva: true },
          ]}
        />
      );
      fireEvent.keyDown(screen.getByRole('button', { name: 'Ações' }), { key: 'ArrowDown' });
      expect(screen.getByRole('menuitem', { name: 'Editar' })).toHaveFocus();
    });

    it('seta para cima no gatilho fechado abre com foco no último item', () => {
      // Padrão menu button: ArrowUp num gatilho fechado abre o menu focando o
      // ÚLTIMO item ativo, não o primeiro.
      render(
        <RowActions
          rotulo="Ações"
          acoes={[
            { rotulo: 'Editar', onClick: abrir },
            { rotulo: 'Excluir', onClick: excluir, destrutiva: true },
          ]}
        />
      );
      fireEvent.keyDown(screen.getByRole('button', { name: 'Ações' }), { key: 'ArrowUp' });
      expect(screen.getByRole('menuitem', { name: 'Excluir' })).toHaveFocus();
    });

    it('Escape fecha e devolve o foco ao gatilho', () => {
      render(<RowActions rotulo="Ações" acoes={[{ rotulo: 'Editar', onClick: abrir }]} />);
      const gatilho = screen.getByRole('button', { name: 'Ações' });
      fireEvent.click(gatilho);
      fireEvent.keyDown(document, { key: 'Escape' });

      expect(screen.queryByRole('menuitem', { name: 'Editar' })).not.toBeInTheDocument();
      expect(gatilho).toHaveFocus();
    });

    it('acionar um item pelo teclado devolve o foco ao gatilho', () => {
      render(<RowActions rotulo="Ações" acoes={[{ rotulo: 'Editar', onClick: abrir }]} />);
      const gatilho = screen.getByRole('button', { name: 'Ações' });
      fireEvent.click(gatilho);
      fireEvent.click(screen.getByRole('menuitem', { name: 'Editar' }));

      expect(abrir).toHaveBeenCalledTimes(1);
      expect(gatilho).toHaveFocus();
    });
  });
});

// O menu abria `absolute` DENTRO do cartão. Na fila de Entregas o cartão mora
// numa lista com rolagem e numa coluna `overflow-hidden`: o menu descia para
// fora da área visível e era cortado — o lojista não conseguia pôr o pedido
// numa rota (11/12). O menu agora mora no <body>, em posição fixa, e escolhe o
// lado onde cabe.
describe('menu nunca cortado pelo container', () => {
  const rect = (r: Partial<DOMRect>) => ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}), ...r }) as DOMRect;
  let restaurar: (() => void)[] = [];
  afterEach(() => { restaurar.forEach((f) => f()); restaurar = []; });

  const simularLayout = (gatilho: Partial<DOMRect>, menu: { largura: number; altura: number }) => {
    const rectOriginal = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function () {
      return this.getAttribute('aria-haspopup') === 'menu' ? rect(gatilho) : rect({});
    };
    const medidas = ['offsetWidth', 'scrollHeight'] as const;
    const originais = medidas.map((m) => Object.getOwnPropertyDescriptor(HTMLElement.prototype, m));
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true, get() { return this.getAttribute('role') === 'menu' ? menu.largura : 0; },
    });
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
      configurable: true, get() { return this.getAttribute('role') === 'menu' ? menu.altura : 0; },
    });
    restaurar.push(() => {
      HTMLElement.prototype.getBoundingClientRect = rectOriginal;
      medidas.forEach((m, i) => {
        if (originais[i]) Object.defineProperty(HTMLElement.prototype, m, originais[i] as PropertyDescriptor);
        else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[m];
      });
    });
  };

  it('o menu não fica dentro de um container que corta (overflow hidden)', () => {
    const { container } = render(
      <div style={{ overflow: 'hidden', height: 40 }}>
        <RowActions rotulo="Pôr o pedido 8634 numa rota" acoes={[{ rotulo: 'Nova rota', onClick: abrir }]} />
      </div>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Pôr o pedido 8634 numa rota' }));
    const menu = screen.getByRole('menu');
    expect(container.contains(menu)).toBe(false);
    expect(menu.style.position).toBe('fixed');
  });

  it('perto do pé da tela abre PARA CIMA, e no canto esquerdo abre para a direita', () => {
    // O kebab da fila de Entregas fica na borda ESQUERDA do cartão: alinhado
    // pela direita, o menu sairia da tela pela esquerda.
    simularLayout({ top: 700, bottom: 724, left: 20, right: 46 }, { largura: 176, altura: 120 });
    render(<RowActions rotulo="Ações" acoes={[{ rotulo: 'Rota 3 · Guilhermy', onClick: abrir }, { rotulo: 'Nova rota', onClick: abrir }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ações' }));
    const menu = screen.getByRole('menu');
    expect(menu.style.top).toBe(`${700 - 4 - 120}px`);
    expect(menu.style.left).toBe('20px');
  });

  it('apertar o mouse dentro do menu não o fecha antes do clique', () => {
    // O menu saiu da árvore DOM do gatilho: o "clicou fora" precisa saber
    // que o menu é dele, senão o mousedown fecha e o clique cai no vazio.
    render(<RowActions rotulo="Ações" acoes={[{ rotulo: 'Nova rota', onClick: abrir }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ações' }));
    const item = screen.getByRole('menuitem', { name: 'Nova rota' });
    fireEvent.mouseDown(item);
    fireEvent.click(item);
    expect(abrir).toHaveBeenCalledTimes(1);
  });

  it('clicar fora ainda fecha', () => {
    render(<div><button type="button">fora</button><RowActions rotulo="Ações" acoes={[{ rotulo: 'Nova rota', onClick: abrir }]} /></div>);
    fireEvent.click(screen.getByRole('button', { name: 'Ações' }));
    fireEvent.mouseDown(screen.getByRole('button', { name: 'fora' }));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('clicar numa ação não dispara o clique do cartão/linha', () => {
    const cliqueDaLinha = jest.fn();
    render(
      <div onClick={cliqueDaLinha}>
        <RowActions rotulo="Ações" acoes={[{ rotulo: 'Nova rota', onClick: abrir }]} />
      </div>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ações' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Nova rota' }));
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(cliqueDaLinha).not.toHaveBeenCalled();
  });
});

describe('posicaoDoMenu', () => {
  const janela = { largura: 1280, altura: 800 };
  const menu = { largura: 176, altura: 120 };

  it('com espaço, abre embaixo e alinhado pela direita do gatilho (como nas tabelas)', () => {
    expect(posicaoDoMenu({ top: 100, bottom: 124, left: 1000, right: 1026 }, menu, janela))
      .toEqual({ top: 128, left: 1026 - 176 });
  });

  it('sem espaço embaixo e com espaço em cima, abre em cima', () => {
    expect(posicaoDoMenu({ top: 760, bottom: 784, left: 1000, right: 1026 }, menu, janela))
      .toEqual({ top: 760 - 4 - 120, left: 850 });
  });

  it('não sai pela esquerda nem pela direita da tela', () => {
    expect(posicaoDoMenu({ top: 100, bottom: 124, left: 10, right: 36 }, menu, janela).left).toBe(10);
    expect(posicaoDoMenu({ top: 100, bottom: 124, left: 1270, right: 1296 }, menu, janela).left).toBe(1280 - 8 - 176);
  });

  it('não cabe nem em cima nem embaixo: usa o lado maior e limita a altura (rola dentro)', () => {
    const alto = { largura: 176, altura: 900 };
    expect(posicaoDoMenu({ top: 300, bottom: 324, left: 1000, right: 1026 }, alto, janela))
      .toEqual({ top: 328, left: 850, maxHeight: 800 - 8 - 328 });
    expect(posicaoDoMenu({ top: 600, bottom: 624, left: 1000, right: 1026 }, alto, janela))
      .toEqual({ top: 8, left: 850, maxHeight: 600 - 4 - 8 });
  });
});

describe('linhaClicavel', () => {
  it('a linha é alcançável e acionável pelo teclado', () => {
    const props = linhaClicavel(abrir, 'Abrir pedido #123');
    expect(props.tabIndex).toBe(0);
    expect(props['aria-label']).toBe('Abrir pedido #123');

    render(<div {...props} data-testid="linha">conteúdo</div>);
    const linha = screen.getByTestId('linha');

    fireEvent.keyDown(linha, { key: 'Enter' });
    expect(abrir).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(linha, { key: ' ' });
    expect(abrir).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(linha, { key: 'a' });
    expect(abrir).toHaveBeenCalledTimes(2);
  });

  it('NÃO troca o papel da linha por "button"', () => {
    // Trocar o papel de um <tr> o tira da estrutura da tabela: o leitor de
    // tela para de anunciar "linha 4 de 20" e de casar célula com cabeçalho.
    // Ganha-se um botão e perde-se a tabela — péssimo negócio, ainda mais
    // porque a mesma ação já existe como botão de verdade no RowActions.
    expect((linhaClicavel(abrir, 'x') as Record<string, unknown>).role).toBeUndefined();
  });
});
