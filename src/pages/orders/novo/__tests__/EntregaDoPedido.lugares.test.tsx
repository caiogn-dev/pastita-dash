/**
 * Endereços salvos no passo Entrega (Clara, Cê, 30/11): um cartão por
 * LUGAR, o mais recente primeiro, dizendo se tem pino. Com pino salvo e nada
 * escolhido, o mais recente com pino já vem marcado e cotado PELA COORDENADA —
 * "era pra ser o pino e não o texto" (dono).
 */
import { render, screen, within, fireEvent } from '@testing-library/react';
import { EntregaDoPedido } from '../EntregaDoPedido';
import type { NewOrderWizard } from '../../../../components/orders/newOrder/useNewOrderWizard';
import type { UserAddress } from '../../../../types/crm';

jest.mock('../../../../components/orders/agendamento/SeletorDeFaixa', () => ({ SeletorDeFaixa: () => null }));

const end = (id: string, extra: Partial<UserAddress> = {}): UserAddress => ({
  id, label: 'Plano Diretor Sul', street: 'Alameda 5', number: '12', neighborhood: 'Plano Diretor Sul',
  city: 'Palmas', state: 'TO', zip_code: '', lat: -10.2, lng: -48.33, is_default: false, ...extra,
});

const CINCO_IGUAIS = [1, 2, 3, 4, 5].map((n) => end(`a${n}`, { created_at: `2026-11-0${n}T10:00:00Z` }));

const wizCom = (extra: Partial<NewOrderWizard> = {}, addresses: UserAddress[] = CINCO_IGUAIS) => ({
  customer: { id: 'u9', name: 'Clara', phone_number: '5563990000001', total_orders: 7, total_spent: 0, addresses },
  deliveryMethod: 'delivery',
  setDeliveryMethod: jest.fn(),
  selectedAddress: null,
  escolherEnderecoSalvo: jest.fn(),
  handleCalculateRoute: jest.fn(),
  freeAddressText: '',
  setFreeAddressText: jest.fn(),
  routeQuote: null,
  calculatingRoute: false,
  customerHasPhone: true,
  handleUseSharedLocation: jest.fn(),
  pinDoWhatsapp: null,
  usarPinDoWhatsapp: jest.fn(),
  pinEmUso: false,
  enableScheduling: false,
  setEnableScheduling: jest.fn(),
  scheduledDate: '', setScheduledDate: jest.fn(), scheduledTime: '', setScheduledTime: jest.fn(),
  storeSlug: 'ce-saladas',
  ...extra,
}) as unknown as NewOrderWizard;

const cartoes = () => within(screen.getByRole('group', { name: 'Endereços do cliente' })).getAllByRole('button');

it('cinco cópias do mesmo lugar viram um cartão só', () => {
  render(<EntregaDoPedido wiz={wizCom({ selectedAddress: end('a5'), routeQuote: { fee: 5 } as never })} />);
  expect(cartoes()).toHaveLength(1);
});

it('mais recente primeiro e diz se tem pino ou só texto', () => {
  const addresses = [
    end('texto', { street: 'Quadra 104 Norte', number: '1', lat: null, lng: null, created_at: '2026-11-01T00:00:00Z' }),
    end('pino', { created_at: '2026-11-20T00:00:00Z' }),
  ];
  render(<EntregaDoPedido wiz={wizCom({ selectedAddress: end('pino'), routeQuote: { fee: 5 } as never }, addresses)} />);
  const [primeiro, segundo] = cartoes();
  expect(primeiro).toHaveTextContent('Alameda 5');
  expect(within(primeiro).getByTitle('Com pino no mapa')).toBeInTheDocument();
  expect(segundo).toHaveTextContent('Quadra 104 Norte');
  expect(within(segundo).getByTitle('Só texto, sem pino')).toBeInTheDocument();
});

it('com pino salvo e nada escolhido, marca o mais recente com pino e cota pela coordenada', () => {
  const escolher = jest.fn();
  const cotar = jest.fn();
  const addresses = [
    end('velho', { lat: -10.1, lng: -48.3, street: 'Quadra 104 Norte', created_at: '2026-10-01T00:00:00Z' }),
    end('so-texto', { street: 'Rua X', lat: null, lng: null, created_at: '2026-11-29T00:00:00Z' }),
    end('recente', { created_at: '2026-11-20T00:00:00Z' }),
  ];
  render(<EntregaDoPedido wiz={wizCom({ escolherEnderecoSalvo: escolher, handleCalculateRoute: cotar }, addresses)} />);
  expect(escolher).toHaveBeenCalledTimes(1);
  expect(escolher.mock.calls[0][0].id).toBe('recente');
  expect(cotar).toHaveBeenCalledWith('Alameda 5, 12 — Plano Diretor Sul, Palmas-TO', { lat: -10.2, lng: -48.33 });
});

it('texto do rascunho que bate com o lugar salvo: usa o pino', () => {
  const escolher = jest.fn();
  render(<EntregaDoPedido wiz={wizCom({ escolherEnderecoSalvo: escolher, freeAddressText: 'alameda 5 nº 12, plano diretor sul' })} />);
  expect(escolher).toHaveBeenCalled();
});

it('texto do rascunho que é OUTRO lugar: não troca pelo salvo', () => {
  const escolher = jest.fn();
  render(<EntregaDoPedido wiz={wizCom({ escolherEnderecoSalvo: escolher, freeAddressText: 'Quadra 1006 Sul, Alameda 20, 3' })} />);
  expect(escolher).not.toHaveBeenCalled();
});

it('já escolhido, já cotado ou retirada: não mexe', () => {
  const escolher = jest.fn();
  const { rerender } = render(<EntregaDoPedido wiz={wizCom({ escolherEnderecoSalvo: escolher, selectedAddress: end('a1') })} />);
  rerender(<EntregaDoPedido wiz={wizCom({ escolherEnderecoSalvo: escolher, routeQuote: { fee: 5 } as never })} />);
  rerender(<EntregaDoPedido wiz={wizCom({ escolherEnderecoSalvo: escolher, deliveryMethod: 'pickup' })} />);
  expect(escolher).not.toHaveBeenCalled();
});

it('sem pino salvo: não pré-seleciona', () => {
  const escolher = jest.fn();
  render(<EntregaDoPedido wiz={wizCom({ escolherEnderecoSalvo: escolher }, [end('t', { lat: null, lng: null })])} />);
  expect(escolher).not.toHaveBeenCalled();
});

it('clicar num cartão escolhe e cota pela coordenada dele', () => {
  const escolher = jest.fn();
  const cotar = jest.fn();
  render(<EntregaDoPedido wiz={wizCom({ escolherEnderecoSalvo: escolher, handleCalculateRoute: cotar, selectedAddress: end('outro', { street: 'Z' }), routeQuote: { fee: 1 } as never })} />);
  fireEvent.click(cartoes()[0]);
  expect(escolher.mock.calls[0][0].id).toBe('a5');
  expect(cotar).toHaveBeenCalledWith(expect.any(String), { lat: -10.2, lng: -48.33 });
});

it('cartão do lugar fica marcado quando qualquer cópia dele está escolhida', () => {
  render(<EntregaDoPedido wiz={wizCom({ selectedAddress: end('a2'), routeQuote: { fee: 5 } as never })} />);
  expect(cartoes()[0]).toHaveAttribute('aria-pressed', 'true');
});

it('com pin do WhatsApp na tela, não pré-seleciona o salvo', () => {
  const escolher = jest.fn();
  render(<EntregaDoPedido wiz={wizCom({ escolherEnderecoSalvo: escolher, pinDoWhatsapp: { lat: -10.18, lng: -48.33 } })} />);
  expect(escolher).not.toHaveBeenCalled();
});
