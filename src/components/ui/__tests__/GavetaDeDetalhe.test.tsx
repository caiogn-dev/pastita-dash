/**
 * A ficha ao lado da tabela: URL própria (`?abrir=<id>`), J/K pela lista da
 * tela, Esc fecha — e a história do navegador fica limpa.
 */
import React from 'react';
import { MemoryRouter, useLocation, useNavigationType } from 'react-router-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';

import { GavetaDeDetalhe, type GavetaDeDetalheProps } from '../GavetaDeDetalhe';
import { Modal } from '../modal';
import { useDetalheNaUrl } from '../../../hooks/useDetalheNaUrl';

const CLIENTES = [
  { id: '1', nome: 'Ana' },
  { id: '2', nome: 'Bruno' },
  { id: '3', nome: 'Carla' },
];

const Url: React.FC = () => {
  const { pathname, search } = useLocation();
  const tipo = useNavigationType();
  return <output data-testid="url" data-tipo={tipo}>{`${pathname}${search}`}</output>;
};

const Tela: React.FC<Partial<GavetaDeDetalheProps> & { comCampo?: boolean; comModal?: boolean }> = ({
  comCampo,
  comModal,
  ...props
}) => {
  const detalhe = useDetalheNaUrl();
  const aberto = CLIENTES.find((c) => c.id === detalhe.id);
  return (
    <>
      {CLIENTES.map((c) => (
        <button key={c.id} type="button" onClick={() => detalhe.abrir(c.id)}>
          Abrir {c.nome}
        </button>
      ))}
      <GavetaDeDetalhe ids={CLIENTES.map((c) => c.id)} titulo={aberto?.nome ?? 'Cliente'} {...props}>
        {(id) => (
          <>
            <p>Ficha {id}</p>
            {comCampo && <input aria-label="Observação" />}
          </>
        )}
      </GavetaDeDetalhe>
      {comModal && <Modal open onClose={() => {}} title="Excluir?"><button>Confirmar</button></Modal>}
      <Url />
    </>
  );
};

const montar = (inicio = '/clientes?aba=todos', props: React.ComponentProps<typeof Tela> = {}) =>
  render(
    <MemoryRouter initialEntries={[inicio]}>
      <Tela {...props} />
    </MemoryRouter>,
  );

const url = () => screen.getByTestId('url');

describe('GavetaDeDetalhe', () => {
  it('fechada enquanto a URL não pede', () => {
    montar();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('link direto abre a ficha, com largura de trabalho', () => {
    montar('/clientes?abrir=2');
    const gaveta = screen.getByRole('dialog', { name: 'Bruno' });
    expect(gaveta.className).toContain('max-w-[clamp(30rem,36vw,35rem)]');
    expect(screen.getByText('Ficha 2')).toBeInTheDocument();
  });

  it('abrir pela linha põe ?abrir= na URL e mantém os outros parâmetros', () => {
    montar();
    fireEvent.click(screen.getByText('Abrir Ana'));
    expect(url()).toHaveTextContent('/clientes?aba=todos&abrir=1');
    expect(url()).toHaveAttribute('data-tipo', 'PUSH');
    expect(screen.getByRole('dialog', { name: 'Ana' })).toBeInTheDocument();
  });

  it('J/K andam pela lista sem empilhar história; param nas pontas', () => {
    montar('/clientes?abrir=1');
    expect(screen.getByRole('button', { name: 'Anterior da lista' })).toBeDisabled();
    fireEvent.keyDown(document.body, { key: 'j' });
    expect(url()).toHaveTextContent('abrir=2');
    expect(url()).toHaveAttribute('data-tipo', 'REPLACE');
    fireEvent.keyDown(document.body, { key: 'j' });
    expect(screen.getByRole('dialog', { name: 'Carla' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Próximo da lista' })).toBeDisabled();
    fireEvent.keyDown(document.body, { key: 'j' });
    expect(url()).toHaveTextContent('abrir=3');
    fireEvent.keyDown(document.body, { key: 'k' });
    expect(url()).toHaveTextContent('abrir=2');
    fireEvent.click(screen.getByRole('button', { name: 'Anterior da lista' }));
    expect(url()).toHaveTextContent('abrir=1');
  });

  it('J não anda com o cursor num campo da ficha', () => {
    montar('/clientes?abrir=1', { comCampo: true });
    fireEvent.keyDown(screen.getByLabelText('Observação'), { key: 'j' });
    expect(url()).toHaveTextContent('abrir=1');
  });

  it('J não anda com um modal por cima da gaveta', () => {
    montar('/clientes?abrir=1', { comModal: true });
    fireEvent.keyDown(screen.getByText('Confirmar'), { key: 'j' });
    expect(url()).toHaveTextContent('abrir=1');
  });

  it('Esc fecha UMA vez e volta na história quando foi o painel que abriu', () => {
    const onFechar = jest.fn();
    montar('/clientes?aba=todos', { onFechar });
    fireEvent.click(screen.getByText('Abrir Bruno'));
    act(() => { fireEvent.keyDown(document.body, { key: 'Escape' }); });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(url()).toHaveTextContent('/clientes?aba=todos');
    expect(url()).toHaveAttribute('data-tipo', 'POP');
    // Gaveta e registro escutam o mesmo Esc: o fechar conta uma vez.
    expect(onFechar).toHaveBeenCalledTimes(1);
  });

  it('chegou pelo link: fechar substitui (voltar sairia do painel)', () => {
    montar('/clientes?aba=todos&abrir=3');
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(url()).toHaveTextContent('/clientes?aba=todos');
    expect(url()).not.toHaveTextContent('abrir');
    expect(url()).toHaveAttribute('data-tipo', 'REPLACE');
  });

  it('id fora da lista da tela (link velho): abre, sem setas', () => {
    montar('/clientes?abrir=99');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Próximo da lista' })).not.toBeInTheDocument();
  });

  it('carregando mostra o esqueleto; falhou mostra o erro com tentar de novo', () => {
    const tentar = jest.fn();
    const { unmount } = montar('/clientes?abrir=1', { carregando: true, rodape: <button>Editar</button> });
    expect(screen.getByRole('status', { name: /carregando/i })).toBeInTheDocument();
    expect(screen.queryByText('Editar')).not.toBeInTheDocument();
    unmount();
    montar('/clientes?abrir=1', { falhou: true, onTentarDeNovo: tentar });
    fireEvent.click(screen.getByRole('button', { name: /tentar novamente/i }));
    expect(tentar).toHaveBeenCalledTimes(1);
  });
});
