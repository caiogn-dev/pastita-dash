/**
 * Registro único de atalhos: a mesma regra de "estou digitando?" e "tem
 * diálogo por cima?" para todas as telas, e a lista que o `?` mostra.
 */
import React, { useRef, useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';

import {
  __quantosAtalhos,
  bateCom,
  estaDigitando,
  gruposDeAtalhos,
  lerTecla,
  teclasParaMostrar,
  useAtalho,
  useAtalhosRegistrados,
  type OpcoesDoAtalho,
} from '../useAtalho';

const Atalho: React.FC<{ tecla: string | string[]; acao: () => void } & Partial<OpcoesDoAtalho>> = ({
  tecla,
  acao,
  descricao = 'Fazer',
  ...resto
}) => {
  useAtalho(tecla, acao, { descricao, ...resto });
  return null;
};

const Lista: React.FC = () => {
  const atalhos = useAtalhosRegistrados();
  return (
    <ul aria-label="registrados">
      {atalhos.map((a) => <li key={a.id}>{a.descricao}</li>)}
    </ul>
  );
};

describe('notação da tecla', () => {
  it('lê modificadores e a tecla', () => {
    expect(lerTecla('mod+s')).toMatchObject({ tecla: 's', mod: true, shift: false });
    expect(lerTecla('shift+n')).toMatchObject({ tecla: 'n', shift: true });
    expect(lerTecla('mod++')).toMatchObject({ tecla: '+', mod: true });
  });

  it('mod aceita Ctrl e ⌘; tecla simples recusa modificador', () => {
    const salvar = lerTecla('mod+s');
    expect(bateCom(salvar, { key: 's', ctrlKey: true, metaKey: false, altKey: false, shiftKey: false })).toBe(true);
    expect(bateCom(salvar, { key: 's', ctrlKey: false, metaKey: true, altKey: false, shiftKey: false })).toBe(true);
    expect(bateCom(salvar, { key: 's', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false })).toBe(false);
    expect(bateCom(lerTecla('j'), { key: 'j', ctrlKey: true, metaKey: false, altKey: false, shiftKey: false })).toBe(false);
  });

  it('símbolo ignora o Shift; letra exige o Shift como escrito', () => {
    expect(bateCom(lerTecla('?'), { key: '?', ctrlKey: false, metaKey: false, altKey: false, shiftKey: true })).toBe(true);
    expect(bateCom(lerTecla('n'), { key: 'N', ctrlKey: false, metaKey: false, altKey: false, shiftKey: true })).toBe(false);
    expect(bateCom(lerTecla('shift+n'), { key: 'N', ctrlKey: false, metaKey: false, altKey: false, shiftKey: true })).toBe(true);
  });

  it('mostra a tecla como se lê', () => {
    expect(teclasParaMostrar('mod+s')).toEqual(['Ctrl', 'S']);
    expect(teclasParaMostrar('Escape')).toEqual(['Esc']);
    expect(teclasParaMostrar('ArrowDown')).toEqual(['↓']);
  });

  it('caixa de seleção não conta como digitar; campo de texto conta', () => {
    const texto = document.createElement('input');
    const caixa = document.createElement('input');
    caixa.type = 'checkbox';
    expect(estaDigitando(texto)).toBe(true);
    expect(estaDigitando(caixa)).toBe(false);
    expect(estaDigitando(document.createElement('textarea'))).toBe(true);
    expect(estaDigitando(document.body)).toBe(false);
  });
});

describe('useAtalho', () => {
  it('dispara a ação e impede o padrão do navegador', () => {
    const acao = jest.fn();
    render(<Atalho tecla="mod+s" acao={acao} />);
    const evento = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true });
    act(() => { document.body.dispatchEvent(evento); });
    expect(acao).toHaveBeenCalledTimes(1);
    expect(evento.defaultPrevented).toBe(true);
  });

  it('tecla simples não dispara com o cursor num campo; Ctrl+S sim', () => {
    const j = jest.fn();
    const salvar = jest.fn();
    render(
      <>
        <input aria-label="busca" />
        <Atalho tecla="j" acao={j} />
        <Atalho tecla="mod+s" acao={salvar} />
      </>,
    );
    const campo = screen.getByLabelText('busca');
    fireEvent.keyDown(campo, { key: 'j' });
    fireEvent.keyDown(campo, { key: 's', ctrlKey: true });
    expect(j).not.toHaveBeenCalled();
    expect(salvar).toHaveBeenCalledTimes(1);
  });

  it('atalho de página se cala com diálogo aberto; o `sempre` não', () => {
    const pagina = jest.fn();
    const ajuda = jest.fn();
    render(
      <>
        <Atalho tecla="j" acao={pagina} />
        <Atalho tecla="?" acao={ajuda} sempre />
        <div role="dialog" aria-modal="true"><button>ok</button></div>
      </>,
    );
    fireEvent.keyDown(screen.getByText('ok'), { key: 'j' });
    fireEvent.keyDown(screen.getByText('ok'), { key: '?', shiftKey: true });
    expect(pagina).not.toHaveBeenCalled();
    expect(ajuda).toHaveBeenCalledTimes(1);
  });

  it('com `camada`, dispara só quando aquele diálogo é o de cima', () => {
    const proximo = jest.fn();
    const Gaveta: React.FC<{ comModalPorCima: boolean }> = ({ comModalPorCima }) => {
      const ref = useRef<HTMLDivElement>(null);
      useAtalho('j', proximo, { descricao: 'Próximo', camada: ref });
      return (
        <>
          <div role="dialog" aria-modal="true"><div ref={ref}>ficha</div></div>
          {comModalPorCima && <div role="dialog" aria-modal="true">Excluir?</div>}
        </>
      );
    };
    const { rerender } = render(<Gaveta comModalPorCima={false} />);
    fireEvent.keyDown(document.body, { key: 'j' });
    expect(proximo).toHaveBeenCalledTimes(1);
    rerender(<Gaveta comModalPorCima />);
    fireEvent.keyDown(document.body, { key: 'j' });
    expect(proximo).toHaveBeenCalledTimes(1);
  });

  it('o mais novo ganha: a gaveta por cima da lista fica com a tecla', () => {
    const lista = jest.fn();
    const gaveta = jest.fn();
    render(
      <>
        <Atalho tecla="Escape" acao={lista} />
        <Atalho tecla="Escape" acao={gaveta} />
      </>,
    );
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(gaveta).toHaveBeenCalledTimes(1);
    expect(lista).not.toHaveBeenCalled();
  });

  it('`ativo: false` desliga sem desmontar e sai da lista do `?`', () => {
    const acao = jest.fn();
    const Host = () => {
      const [ativo, setAtivo] = useState(false);
      useAtalho('Escape', acao, { descricao: 'Limpar seleção', ativo });
      return <button onClick={() => setAtivo(true)}>ligar</button>;
    };
    render(<><Host /><Lista /></>);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(acao).not.toHaveBeenCalled();
    expect(screen.queryByText('Limpar seleção')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('ligar'));
    expect(screen.getByText('Limpar seleção')).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(acao).toHaveBeenCalledTimes(1);
  });

  it('desmontar tira o atalho do registro (e o ouvinte some com o último)', () => {
    const { unmount } = render(<><Atalho tecla="/" acao={jest.fn()} descricao="Buscar" /><Lista /></>);
    expect(screen.getByText('Buscar')).toBeInTheDocument();
    expect(__quantosAtalhos()).toBe(1);
    unmount();
    expect(__quantosAtalhos()).toBe(0);
  });

  it('a ação mais recente é a chamada, sem registrar de novo', () => {
    const primeira = jest.fn();
    const segunda = jest.fn();
    const { rerender } = render(<Atalho tecla="k" acao={primeira} />);
    rerender(<Atalho tecla="k" acao={segunda} />);
    fireEvent.keyDown(document.body, { key: 'k' });
    expect(primeira).not.toHaveBeenCalled();
    expect(segunda).toHaveBeenCalledTimes(1);
    expect(__quantosAtalhos()).toBe(1);
  });
});

describe('gruposDeAtalhos', () => {
  it('tira repetidos e põe o Painel por último', () => {
    const grupos = gruposDeAtalhos(
      [
        { teclas: ['?'], descricao: 'Ver atalhos', grupo: 'Painel' },
        { teclas: ['j'], descricao: 'Próximo', grupo: 'Ficha' },
        { teclas: ['/'], descricao: 'Buscar', grupo: 'Nesta tela' },
        { teclas: ['/'], descricao: 'Buscar', grupo: 'Nesta tela' },
      ],
      [{ teclas: ['mod+k'], descricao: 'Buscar no painel' }],
    );
    expect(grupos.map((g) => g.grupo)).toEqual(['Nesta tela', 'Ficha', 'Painel']);
    expect(grupos[0].atalhos).toHaveLength(1);
    expect(grupos[2].atalhos.map((a) => a.descricao)).toEqual(['Ver atalhos', 'Buscar no painel']);
  });
});
