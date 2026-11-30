/**
 * Endereços salvos viram LUGARES: a Clara tinha a mesma rua 5x, todas com
 * o rótulo "Plano Diretor Sul" — cinco cartões iguais e nenhum dizia qual usar.
 */
import { lugaresDoCliente, temPino } from '../lugaresDoCliente';
import type { UserAddress } from '../../../../types/crm';

const end = (id: string, extra: Partial<UserAddress> = {}): UserAddress => ({
  id, label: 'Plano Diretor Sul', street: 'Alameda 5', number: '12', neighborhood: 'Plano Diretor Sul',
  city: 'Palmas', state: 'TO', zip_code: '', lat: null, lng: null, is_default: false, ...extra,
});

it('o mesmo pino (arredondado a 4 casas) vira um lugar só', () => {
  const lugares = lugaresDoCliente([
    end('a', { lat: -10.200011, lng: -48.330012, created_at: '2026-11-01T10:00:00Z' }),
    end('b', { lat: -10.200014, lng: -48.330009, created_at: '2026-11-20T10:00:00Z' }),
  ]);
  expect(lugares).toHaveLength(1);
  expect(lugares[0].endereco.id).toBe('b');
  expect(lugares[0].vezes).toBe(2);
});

it('sem pino, junta pela rua + número + bairro', () => {
  const lugares = lugaresDoCliente([end('a'), end('b', { street: ' alameda 5 ' }), end('c', { number: '14' })]);
  expect(lugares.map((l) => l.endereco.id)).toEqual(['a', 'c']);
});

it('mesma rua e número com pinos um pouco diferentes também é um lugar só', () => {
  const lugares = lugaresDoCliente([
    end('a', { lat: -10.2, lng: -48.33 }),
    end('b', { lat: -10.2003, lng: -48.3302 }),
  ]);
  expect(lugares).toHaveLength(1);
});

it('quando o mesmo lugar tem versão com pino e só texto, fica a com pino', () => {
  const lugares = lugaresDoCliente([
    end('texto', { updated_at: '2026-11-29T10:00:00Z' }),
    end('pino', { lat: -10.2, lng: -48.33, updated_at: '2026-11-01T10:00:00Z' }),
  ]);
  expect(lugares).toHaveLength(1);
  expect(lugares[0].endereco.id).toBe('pino');
  // A posição é a do uso mais recente do lugar.
  expect(lugares[0].vezes).toBe(2);
});

it('mais recente primeiro (updated_at, senão created_at); sem data mantém a ordem', () => {
  const lugares = lugaresDoCliente([
    end('velho', { number: '1', created_at: '2026-01-01T00:00:00Z' }),
    end('novo', { number: '2', updated_at: '2026-11-29T00:00:00Z', created_at: '2026-01-01T00:00:00Z' }),
    end('meio', { number: '3', created_at: '2026-06-01T00:00:00Z' }),
    end('semdata1', { number: '4' }),
    end('semdata2', { number: '5' }),
  ]);
  expect(lugares.map((l) => l.endereco.id)).toEqual(['novo', 'meio', 'velho', 'semdata1', 'semdata2']);
});

it('lugares diferentes continuam separados', () => {
  const lugares = lugaresDoCliente([
    end('casa', { lat: -10.2, lng: -48.33 }),
    end('trabalho', { street: 'Quadra 104 Norte', number: '1', lat: -10.17, lng: -48.33 }),
  ]);
  expect(lugares).toHaveLength(2);
});

it('lista vazia ou ausente', () => {
  expect(lugaresDoCliente([])).toEqual([]);
  expect(lugaresDoCliente(undefined)).toEqual([]);
});

it('temPino', () => {
  expect(temPino(end('a', { lat: -10, lng: -48 }))).toBe(true);
  expect(temPino(end('a', { lat: null, lng: -48 }))).toBe(false);
  expect(temPino(end('a', { lat: 0, lng: 0 }))).toBe(false);
});
