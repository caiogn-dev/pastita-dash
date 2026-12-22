/**
 * Estado = ponto + palavra (DESIGN.md). O kit tem dois desenhos desse par, a
 * etiqueta de tom (Badge) e o SeloDeEstado, e os dois aparecem lado a lado na
 * mesma tabela: se um põe o ponto a 6px da palavra e o outro a 8, a coluna de
 * estado fica torta. Texto de 12–13px pede 4 entre ícone e texto
 * (planejamento 21/12, doc 03 §4.5).
 */
import { render, screen } from '@testing-library/react';

import { Badge } from '../Badge';
import { SeloDeEstado } from '../SeloDeEstado';

function distanciaDoPonto(classe: string, prefixo: string): string | undefined {
  return classe.split(/\s+/).find((c) => c.startsWith(prefixo))?.slice(prefixo.length);
}

describe('ponto + palavra', () => {
  it('etiqueta e selo põem o ponto a 4px da palavra', () => {
    render(
      <>
        <Badge tone="success">Ativa</Badge>
        <SeloDeEstado tone="success">Pago</SeloDeEstado>
      </>,
    );
    expect(distanciaDoPonto(screen.getByText('Ativa').className, 'before:mr-')).toBe('1');
    expect(distanciaDoPonto(screen.getByText('Pago').className, 'gap-')).toBe('1');
  });

  it('a etiqueta pequena é menor que a média', () => {
    render(
      <>
        <Badge tone="neutral" size="sm">pequena</Badge>
        <Badge tone="neutral" size="md">media</Badge>
      </>,
    );
    expect(screen.getByText('pequena').className).not.toBe(screen.getByText('media').className);
  });
});
