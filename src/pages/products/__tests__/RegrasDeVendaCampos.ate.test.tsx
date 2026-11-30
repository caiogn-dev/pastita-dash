import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { RegrasDeVendaCampos } from '../RegrasDeVendaCampos';

describe('RegrasDeVendaCampos — disponível até', () => {
  it('edita a data e o aviso', () => {
    const onChange = jest.fn();
    render(<RegrasDeVendaCampos valor={{}} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('No cardápio até'), { target: { value: '2026-12-24' } });
    expect(onChange).toHaveBeenLastCalledWith({ ate_dia: '2026-12-24' });
    fireEvent.change(screen.getByLabelText('Aviso no produto'), { target: { value: 'Só até domingo!' } });
    expect(onChange).toHaveBeenLastCalledWith({ aviso: 'Só até domingo!' });
  });
});
