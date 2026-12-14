/**
 * Molde M3 numa peça: abas com contagem → barra (busca, filtros, densidade) →
 * tabela plana de 44px → ações em massa → linha que abre.
 */
import React, { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';

import { TabelaIndexada, type TabelaIndexadaProps } from '../TabelaIndexada';
import { Tabela } from '../Tabela';

interface Cliente {
  id: string;
  nome: string;
  gasto: number;
}

const CLIENTES: Cliente[] = [
  { id: '1', nome: 'Ana', gasto: 120 },
  { id: '2', nome: 'Bruno', gasto: 80 },
  { id: '3', nome: 'Carla', gasto: 45 },
  { id: '4', nome: 'Davi', gasto: 300 },
];

type Props = Partial<TabelaIndexadaProps<Cliente, 'todos' | 'parando'>>;

const Tela: React.FC<Props> = (props) => {
  const [aba, setAba] = useState<'todos' | 'parando'>('todos');
  const [busca, setBusca] = useState('');
  const itens = CLIENTES.filter((c) => (aba === 'parando' ? c.gasto < 100 : true)).filter((c) =>
    c.nome.toLowerCase().includes(busca.toLowerCase()),
  );
  return (
    <TabelaIndexada<Cliente, 'todos' | 'parando'>
      rotulo="Clientes"
      abas={[
        { id: 'todos', rotulo: 'Todos', contagem: 4 },
        { id: 'parando', rotulo: 'Parando', contagem: 2, tom: 'atencao' },
      ]}
      abaAtiva={aba}
      onMudarAba={setAba}
      busca={busca}
      onBuscar={setBusca}
      itens={itens}
      chave={(c) => c.id}
      rotuloDaLinha={(c) => `Abrir ${c.nome}`}
      colunas={[
        { chave: 'nome', cabecalho: 'Nome', render: (c) => c.nome },
        { chave: 'gasto', cabecalho: 'Gasto total', numero: true, render: (c) => `R$ ${c.gasto}` },
      ]}
      vazio={{ titulo: 'Nenhum cliente ainda' }}
      {...props}
    />
  );
};

const linha = (nome: string) => screen.getByRole('row', { name: `Abrir ${nome}` });

describe('TabelaIndexada', () => {
  it('abas com contagem, busca e tabela numa região com o nome da lista', () => {
    render(<Tela />);
    const regiao = screen.getByRole('region', { name: 'Clientes' });
    expect(within(regiao).getByRole('tablist', { name: 'Visões de Clientes' })).toBeInTheDocument();
    expect(within(regiao).getByRole('tab', { name: /Parando\s*2/ })).toBeInTheDocument();
    expect(within(regiao).getByRole('searchbox', { name: 'Buscar em Clientes' })).toBeInTheDocument();
    expect(within(regiao).getByRole('tabpanel', { name: 'Todos' })).toBeInTheDocument();
  });

  it('cabeçalho em frase (sem caixa alta), linha de 44px, número tabular à direita', () => {
    render(<Tela />);
    const th = screen.getByRole('columnheader', { name: 'Gasto total' });
    expect(th.className).not.toMatch(/uppercase|tracking/);
    expect(th).toHaveClass('text-right');
    expect(linha('Ana')).toHaveClass('h-11');
    const celula = within(linha('Ana')).getByText('R$ 120');
    expect(celula).toHaveClass('tabular-nums');
    expect(celula).toHaveClass('text-right');
  });

  it('trocar de aba recorta a lista', () => {
    render(<Tela />);
    fireEvent.click(screen.getByRole('tab', { name: /Parando/ }));
    expect(screen.queryByRole('row', { name: 'Abrir Ana' })).not.toBeInTheDocument();
    expect(linha('Bruno')).toBeInTheDocument();
  });

  it('/ leva à busca; busca sem resultado diz o que buscou e desfaz', () => {
    render(<Tela />);
    fireEvent.keyDown(document.body, { key: '/' });
    const campo = screen.getByRole('searchbox', { name: 'Buscar em Clientes' });
    expect(campo).toHaveFocus();
    fireEvent.change(campo, { target: { value: 'zé' } });
    expect(screen.getByText('Nada encontrado para "zé"')).toBeInTheDocument();
    expect(screen.queryByText('Nenhum cliente ainda')).not.toBeInTheDocument();
    // O X do campo e o botão do vazio fazem o mesmo — o do vazio é o alvo grande.
    const limpar = screen.getAllByRole('button', { name: 'Limpar busca' });
    expect(limpar).toHaveLength(2);
    fireEvent.click(limpar[1]);
    expect(linha('Ana')).toBeInTheDocument();
  });

  it('clique na linha abre; clique na caixa só seleciona', () => {
    const onAbrir = jest.fn();
    render(<Tela onAbrir={onAbrir} acoesEmMassa={() => <button type="button">Mandar cupom</button>} />);
    fireEvent.click(linha('Ana'));
    expect(onAbrir).toHaveBeenCalledWith(CLIENTES[0]);
    fireEvent.click(within(linha('Bruno')).getByRole('checkbox'));
    expect(onAbrir).toHaveBeenCalledTimes(1);
  });

  it('barra de ações em massa aparece com ≥1 marcada e recebe os itens', () => {
    const acao = jest.fn();
    render(
      <Tela
        acoesEmMassa={(marcados, limpar) => (
          <button type="button" onClick={() => { acao(marcados.map((c) => c.nome)); limpar(); }}>
            Mandar cupom
          </button>
        )}
      />,
    );
    expect(screen.queryByRole('region', { name: 'Ações em massa' })).not.toBeInTheDocument();
    fireEvent.click(within(linha('Ana')).getByRole('checkbox'));
    fireEvent.click(within(linha('Carla')).getByRole('checkbox'));
    const barra = screen.getByRole('region', { name: 'Ações em massa' });
    expect(barra).toHaveTextContent('2 selecionados');
    expect(linha('Ana')).toHaveClass('bg-brand-soft');
    fireEvent.click(within(barra).getByRole('button', { name: 'Mandar cupom' }));
    expect(acao).toHaveBeenCalledWith(['Ana', 'Carla']);
    expect(screen.queryByRole('region', { name: 'Ações em massa' })).not.toBeInTheDocument();
  });

  it('selecionar todas (com estado parcial), Shift+clique em intervalo, Esc limpa', () => {
    render(<Tela acoesEmMassa={() => null} />);
    const todas = screen.getByRole('checkbox', { name: 'Selecionar todas' }) as HTMLInputElement;
    fireEvent.click(within(linha('Ana')).getByRole('checkbox'));
    expect(todas.indeterminate).toBe(true);
    fireEvent.click(within(linha('Carla')).getByRole('checkbox'), { shiftKey: true });
    expect(screen.getByRole('region', { name: 'Ações em massa' })).toHaveTextContent('3 selecionados');
    fireEvent.click(todas);
    expect(screen.getByRole('region', { name: 'Ações em massa' })).toHaveTextContent('4 selecionados');
    expect(screen.getByRole('checkbox', { name: 'Desmarcar todas' })).toBeChecked();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('region', { name: 'Ações em massa' })).not.toBeInTheDocument();
  });

  it('o que sai da tela sai da seleção (ação em massa não age sobre o invisível)', () => {
    const acao = jest.fn();
    render(<Tela acoesEmMassa={(m) => <button type="button" onClick={() => acao(m.length)}>Agir</button>} />);
    fireEvent.click(within(linha('Ana')).getByRole('checkbox'));
    fireEvent.click(within(linha('Bruno')).getByRole('checkbox'));
    fireEvent.click(screen.getByRole('tab', { name: /Parando/ }));
    const barra = screen.getByRole('region', { name: 'Ações em massa' });
    expect(barra).toHaveTextContent('1 selecionado');
    fireEvent.click(within(barra).getByRole('button', { name: 'Agir' }));
    expect(acao).toHaveBeenCalledWith(1);
  });

  it('densidade compacta encolhe a linha e fica guardada no aparelho', () => {
    window.localStorage.clear();
    const { unmount } = render(<Tela chaveDaDensidade="clientes" />);
    fireEvent.click(screen.getByRole('radio', { name: 'Compacta' }));
    expect(linha('Ana')).toHaveClass('h-9');
    unmount();
    render(<Tela chaveDaDensidade="clientes" />);
    expect(screen.getByRole('radio', { name: 'Compacta' })).toHaveAttribute('aria-checked', 'true');
    expect(linha('Ana')).toHaveClass('h-9');
  });

  it('carregando sem dados: esqueleto de linhas, com abas e busca de pé', () => {
    render(<Tela itens={[]} carregando />);
    expect(screen.getByRole('status', { name: 'Carregando clientes' })).toBeInTheDocument();
    expect(screen.getByRole('tablist')).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
    expect(screen.queryByText('Nenhum cliente ainda')).not.toBeInTheDocument();
  });

  it('falhou sem dados: erro com tentar de novo, nunca o vazio enganoso', () => {
    const tentar = jest.fn();
    render(<Tela itens={[]} falhou onTentarDeNovo={tentar} />);
    expect(screen.queryByText('Nenhum cliente ainda')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /tentar novamente/i }));
    expect(tentar).toHaveBeenCalledTimes(1);
  });

  it('a linha da ficha aberta fica marcada', () => {
    render(<Tela onAbrir={() => {}} idAberto="2" />);
    expect(linha('Bruno')).toHaveAttribute('aria-current', 'true');
    expect(linha('Ana')).not.toHaveAttribute('aria-current');
  });
});

describe('Tabela (o que a TabelaIndexada usa)', () => {
  it('sem seleção, nenhuma caixa; moldura continua o padrão', () => {
    const { container } = render(
      <Tabela itens={CLIENTES} chave={(c) => c.id} rotuloDaLinha={(c) => c.nome} colunas={[{ chave: 'n', cabecalho: 'Nome', render: (c) => c.nome }]} />,
    );
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(container.querySelector('table')?.parentElement?.className).toMatch(/rounded-xl border/);
  });
});
