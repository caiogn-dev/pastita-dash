/**
 * Coluna de contexto (aside do Novo pedido, generalizado): o objeto como está,
 * linhas que levam aonde se decide, e o botão principal sempre à vista —
 * grudado na coluna no desktop, barra fixa no celular.
 */
import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';

import { ColunaDeContexto } from '../ColunaDeContexto';
import { Propriedade } from '../Propriedade';

describe('Propriedade', () => {
  it('com controle: rótulo em cima, controle embaixo (painel de propriedades, como antes)', () => {
    render(
      <Propriedade rotulo="Cor do topo" valor="Ouro" mudou>
        <input aria-label="cor" />
      </Propriedade>,
    );
    expect(screen.getByText('Cor do topo')).toBeInTheDocument();
    expect(screen.getByLabelText('Alterado, ainda não salvo')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('sem controle e com onClick: a linha inteira é um botão rótulo · valor', () => {
    const ir = jest.fn();
    render(<Propriedade rotulo="Cliente" valor="Maria Silva" onClick={ir} dica="Ir para Cliente" />);
    const linha = screen.getByRole('button', { name: /cliente.*maria silva/i });
    expect(linha).toHaveAttribute('title', 'Ir para Cliente');
    fireEvent.click(linha);
    expect(ir).toHaveBeenCalledTimes(1);
  });

  it('valor vazio sai em tinta 2', () => {
    render(<Propriedade rotulo="Cliente" valor="Sem cliente" vazio />);
    expect(screen.getByText('Sem cliente')).toHaveClass('text-fg-muted-token');
  });
});

describe('ColunaDeContexto', () => {
  const montar = (props: Partial<React.ComponentProps<typeof ColunaDeContexto>> = {}) =>
    render(
      <ColunaDeContexto
        titulo="Pedido"
        selo={<span>3 itens</span>}
        linhas={[
          { rotulo: 'Cliente', valor: 'Maria Silva', onClick: props.linhas ? undefined : jest.fn() },
          { rotulo: 'Entrega', valor: 'Sem endereço', vazio: true },
        ]}
        resumo="Total R$ 54,00"
        acao={<button type="button">Concluir</button>}
        {...props}
      >
        <p>Itens do pedido</p>
      </ColunaDeContexto>,
    );

  it('é uma região com o nome do objeto, selo, linhas, corpo e o botão', () => {
    montar();
    const coluna = screen.getByRole('complementary', { name: 'Pedido' });
    expect(within(coluna).getByRole('heading', { name: 'Pedido' })).toBeInTheDocument();
    expect(within(coluna).getByText('3 itens')).toBeInTheDocument();
    expect(within(coluna).getByRole('list', { name: 'Dados: Pedido' })).toBeInTheDocument();
    expect(within(coluna).getByText('Itens do pedido')).toBeInTheDocument();
    expect(within(coluna).getByRole('button', { name: 'Concluir' })).toBeInTheDocument();
  });

  it('linha clicável leva aonde o valor se decide', () => {
    const irParaCliente = jest.fn();
    render(
      <ColunaDeContexto titulo="Pedido" linhas={[{ rotulo: 'Cliente', valor: 'Maria', onClick: irParaCliente }]} />,
    );
    fireEvent.click(screen.getByRole('button', { name: /cliente.*maria/i }));
    expect(irParaCliente).toHaveBeenCalledTimes(1);
  });

  it('gruda no topo no desktop e vira barra fixa no celular', () => {
    montar();
    const coluna = screen.getByRole('complementary', { name: 'Pedido' });
    expect(coluna.className).toMatch(/lg:sticky/);
    expect(coluna.className).toMatch(/lg:top-4/);
    expect(coluna.className).toMatch(/max-lg:fixed/);
    expect(coluna.className).toMatch(/max-lg:bottom-0/);
  });

  it('no celular, o resumo abre e fecha o resto da coluna', () => {
    montar();
    const corpo = screen.getByTestId('coluna-de-contexto-corpo');
    const alternar = screen.getByRole('button', { name: /ver pedido: total r\$ 54,00/i });
    expect(alternar).toHaveAttribute('aria-expanded', 'false');
    expect(alternar).toHaveAttribute('aria-controls', corpo.id);
    expect(corpo.className).toMatch(/max-lg:hidden/);

    fireEvent.click(alternar);
    expect(screen.getByRole('button', { name: /esconder pedido/i })).toHaveAttribute('aria-expanded', 'true');
    expect(corpo.className).not.toMatch(/max-lg:hidden/);
  });

  it('sem botão principal, a barra de baixo existe só no celular', () => {
    render(<ColunaDeContexto titulo="Cupom" linhas={[{ rotulo: 'Código', valor: 'BEMVINDO10' }]} />);
    const alternar = screen.getByRole('button', { name: /ver cupom/i });
    expect(alternar.parentElement?.className).toMatch(/lg:hidden/);
  });

  it('dentro de modal (grudada): gruda no fim da área que rola, sem espaçador', () => {
    const { container } = render(
      <ColunaDeContexto titulo="Pedido" noCelular="grudada" acao={<button type="button">Avançar</button>} />,
    );
    const coluna = screen.getByRole('complementary', { name: 'Pedido' });
    expect(coluna.className).toMatch(/max-lg:sticky/);
    expect(coluna.className).not.toMatch(/max-lg:fixed/);
    expect(container.querySelector('div[aria-hidden].h-24')).toBeNull();
  });

  it('na página (padrão): barra fixa na tela, com espaçador atrás', () => {
    const { container } = render(<ColunaDeContexto titulo="Pedido" acao={<button type="button">Avançar</button>} />);
    expect(screen.getByRole('complementary', { name: 'Pedido' }).className).toMatch(/max-lg:fixed/);
    expect(container.querySelector('div[aria-hidden].h-24')).not.toBeNull();
  });
});
