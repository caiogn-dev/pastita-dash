/**
 * O botão que diz o que falta (cérebro do Novo pedido, 28/10): nunca cinza
 * sem motivo — diz a primeira pendência e leva até ela em vez de enviar.
 */
import React, { useRef, useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { BotaoQueDizOQueFalta } from '../BotaoQueDizOQueFalta';
import { emMinuscula, focarCampo, oQueFaltaEm } from '../../../hooks/useOQueFalta';

describe('oQueFaltaEm', () => {
  it('a primeira pendente, na ordem dada, vira a frase', () => {
    const r = oQueFaltaEm([
      { falta: false, rotulo: 'Escolha o cliente' },
      { falta: true, rotulo: 'Adicione pelo menos um item' },
      { falta: true, rotulo: 'Calcule o frete' },
    ]);
    expect(r.pronto).toBe(false);
    expect(r.frase).toBe('Falta: adicione pelo menos um item');
    expect(r.pendentes.map((p) => p.rotulo)).toEqual(['Adicione pelo menos um item', 'Calcule o frete']);
  });

  it('nada pendente = pronto, sem frase, e ir até não faz nada', () => {
    const r = oQueFaltaEm([{ falta: false, rotulo: 'Escolha o cliente' }]);
    expect(r).toMatchObject({ pronto: true, frase: null, primeira: null });
    expect(r.irAteOQueFalta()).toBe(false);
  });

  it('sigla no começo não vira minúscula', () => {
    expect(emMinuscula('CPF do cliente')).toBe('CPF do cliente');
    expect(emMinuscula('Escolha o cliente')).toBe('escolha o cliente');
  });
});

describe('BotaoQueDizOQueFalta', () => {
  it('falta algo: diz o quê, leva até lá e NÃO envia', () => {
    const enviar = jest.fn();
    const focar = jest.fn();
    render(
      <BotaoQueDizOQueFalta regras={[{ falta: true, rotulo: 'Escolha o cliente', focar }]} onClick={enviar}>
        Concluir pedido
      </BotaoQueDizOQueFalta>,
    );
    const botao = screen.getByRole('button', { name: 'Falta: escolha o cliente' });
    // Clicável de verdade: desabilitado esconderia a resposta do teclado.
    expect(botao).toBeEnabled();
    expect(botao).toHaveAttribute('data-falta', 'true');
    fireEvent.click(botao);
    expect(focar).toHaveBeenCalledTimes(1);
    expect(enviar).not.toHaveBeenCalled();
  });

  it('nada falta: rótulo normal e faz o que diz', () => {
    const enviar = jest.fn();
    render(
      <BotaoQueDizOQueFalta regras={[{ falta: false, rotulo: 'Escolha o cliente' }]} onClick={enviar}>
        Concluir pedido
      </BotaoQueDizOQueFalta>,
    );
    const botao = screen.getByRole('button', { name: 'Concluir pedido' });
    expect(botao).not.toHaveAttribute('data-falta');
    fireEvent.click(botao);
    expect(enviar).toHaveBeenCalledTimes(1);
  });

  it('o rótulo acompanha a pessoa resolvendo, regra por regra', () => {
    const Tela = () => {
      const [cliente, setCliente] = useState('');
      const campo = useRef<HTMLInputElement>(null);
      return (
        <>
          <input ref={campo} aria-label="Cliente" value={cliente} onChange={(e) => setCliente(e.target.value)} />
          <BotaoQueDizOQueFalta
            regras={[{ falta: !cliente, rotulo: 'Informe o cliente', focar: focarCampo(campo) }]}
            onClick={() => {}}
          >
            Salvar
          </BotaoQueDizOQueFalta>
        </>
      );
    };
    render(<Tela />);
    fireEvent.click(screen.getByRole('button', { name: 'Falta: informe o cliente' }));
    expect(screen.getByLabelText('Cliente')).toHaveFocus();
    fireEvent.change(screen.getByLabelText('Cliente'), { target: { value: 'Maria' } });
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeInTheDocument();
  });

  it('o atalho segue a mesma regra do clique (Ctrl+Enter de dentro do campo)', () => {
    const enviar = jest.fn();
    const focar = jest.fn();
    const { rerender } = render(
      <>
        <input aria-label="obs" />
        <BotaoQueDizOQueFalta regras={[{ falta: true, rotulo: 'Escolha o cliente', focar }]} onClick={enviar} atalho="mod+Enter">
          Concluir
        </BotaoQueDizOQueFalta>
      </>,
    );
    fireEvent.keyDown(screen.getByLabelText('obs'), { key: 'Enter', ctrlKey: true });
    expect(focar).toHaveBeenCalledTimes(1);
    expect(enviar).not.toHaveBeenCalled();

    rerender(
      <>
        <input aria-label="obs" />
        <BotaoQueDizOQueFalta regras={[{ falta: false, rotulo: 'Escolha o cliente', focar }]} onClick={enviar} atalho="mod+Enter">
          Concluir
        </BotaoQueDizOQueFalta>
      </>,
    );
    fireEvent.keyDown(screen.getByLabelText('obs'), { key: 'Enter', ctrlKey: true });
    expect(enviar).toHaveBeenCalledTimes(1);
  });

  it('enviando, nem clique nem atalho disparam de novo', () => {
    const enviar = jest.fn();
    render(
      <BotaoQueDizOQueFalta regras={[]} onClick={enviar} atalho="mod+Enter" isLoading>
        Concluir
      </BotaoQueDizOQueFalta>,
    );
    fireEvent.click(screen.getByRole('button', { name: /concluir/i }));
    fireEvent.keyDown(document.body, { key: 'Enter', ctrlKey: true });
    expect(enviar).not.toHaveBeenCalled();
  });
});
