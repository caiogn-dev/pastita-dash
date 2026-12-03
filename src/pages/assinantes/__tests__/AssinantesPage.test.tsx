/**
 * Assinantes do plano de saladas: quem assinou, quanto falta, quando vence —
 * e as ações que antes eram feitas no shell (estender, creditar, cancelar).
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

jest.mock('../../../hooks/useStore', () => ({
  useStore: () => ({ storeSlug: 'ce-saladas', storeId: '1', storeName: 'Cê' }),
}));
// A busca da base é a do criador de pedidos; aqui só importa o que ela devolve.
jest.mock('../../../components/crm/CustomerSearchInput', () => ({
  CustomerSearchInput: ({ onSelect, selectedCustomer }: {
    onSelect: (c: unknown) => void; selectedCustomer: { name: string } | null;
  }) => (selectedCustomer
    ? <p>{selectedCustomer.name}</p>
    : (
      <button
        type="button"
        onClick={() => onSelect({
          id: 'c1', name: 'Carla Base', phone_number: '5563999991234', total_orders: 3, total_spent: 120, addresses: [],
        })}
      >
        Carla da base
      </button>
    )),
}));
jest.mock('../../../services/planos', () => ({
  planosService: { assinantes: jest.fn(), ajustar: jest.fn(), excluir: jest.fn(), lancar: jest.fn(), vitrine: jest.fn() },
}));

import { planosService } from '../../../services/planos';
import AssinantesPage from '../AssinantesPage';

const ana = {
  id: 'p1', nome: 'Ana Souza', phone: '5563999990001', plano: 'Mensal Clássico',
  saladas: 15, restantes: 12, entregas: 10, entregas_restantes: 7, valor: '508.50',
  status: 'ativo', pago_em: '2026-11-28T12:00:00Z', vence_em: '2026-12-28T12:00:00Z',
  usos: [{ pedido: 'CE-1', pedido_id: 'o1', quantidade: 3, devolvido: false, em: '2026-11-29T12:00:00Z' }],
  ajustes: [],
};
const lista = {
  resumo: { ativos: 1, saladas_a_entregar: 12, vencendo: 0, vendido_no_mes: '508.50' },
  assinantes: [ana],
};

const abrir = () => render(<MemoryRouter><AssinantesPage /></MemoryRouter>);

beforeEach(() => {
  (planosService.assinantes as jest.Mock).mockReset().mockResolvedValue(lista);
  (planosService.ajustar as jest.Mock).mockReset().mockResolvedValue({ ...ana, restantes: 14 });
});

it('lista quem assinou com o que falta e quando vence', async () => {
  abrir();
  expect(await screen.findByText('Ana Souza')).toBeInTheDocument();
  expect(screen.getByText('Mensal Clássico')).toBeInTheDocument();
  expect(screen.getByText('12 de 15')).toBeInTheDocument();
  expect(screen.getByText(/28\/12/)).toBeInTheDocument();
  expect(planosService.assinantes).toHaveBeenCalledWith('ce-saladas', 'ativos');
});

it('troca o filtro', async () => {
  abrir();
  await screen.findByText('Ana Souza');
  fireEvent.click(screen.getByRole('radio', { name: /vencendo/i }));
  await waitFor(() => expect(planosService.assinantes).toHaveBeenLastCalledWith('ce-saladas', 'vencendo'));
});

it('creditar pede motivo e manda a quantidade', async () => {
  abrir();
  fireEvent.click(await screen.findByText('Ana Souza'));
  fireEvent.click(await screen.findByRole('button', { name: /creditar/i }));
  fireEvent.change(screen.getByLabelText('Saladas'), { target: { value: '2' } });
  const confirmar = screen.getByRole('button', { name: /confirmar/i });
  expect(confirmar).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/motivo/i), { target: { value: 'salada errada' } });
  fireEvent.click(confirmar);
  await waitFor(() => expect(planosService.ajustar).toHaveBeenCalledWith(
    'ce-saladas', 'p1', { acao: 'creditar', saladas: 2, motivo: 'salada errada' },
  ));
});

it('mostra os pedidos que usaram o plano', async () => {
  abrir();
  fireEvent.click(await screen.findByText('Ana Souza'));
  expect(await screen.findByText(/CE-1/)).toBeInTheDocument();
});

it('lista vazia', async () => {
  (planosService.assinantes as jest.Mock).mockResolvedValue({ ...lista, assinantes: [] });
  abrir();
  expect(await screen.findByText(/nenhum assinante/i)).toBeInTheDocument();
});

it('plano da maquininha: mostra a bandeira e confirma o pagamento com um toque', async () => {
  const yuri = {
    ...ana, id: 'p2', nome: 'Yuri', status: 'pendente', restantes: 0, pago_em: null, vence_em: null,
    usos: [], forma_pagamento: 'maquininha', bandeira: 'LeCard',
  };
  (planosService.assinantes as jest.Mock).mockResolvedValue({ ...lista, assinantes: [yuri] });
  (planosService.ajustar as jest.Mock).mockResolvedValue({ ...yuri, status: 'ativo', restantes: 15 });
  abrir();
  expect(await screen.findByText(/maquininha · LeCard/i)).toBeInTheDocument();
  fireEvent.click(screen.getByText('Yuri'));
  fireEvent.click(await screen.findByRole('button', { name: /confirmar pagamento/i }));
  await waitFor(() => expect(planosService.ajustar).toHaveBeenCalledWith(
    'ce-saladas', 'p2', { acao: 'confirmar_pagamento' },
  ));
});

it('pendente no Pix não tem botão de confirmar', async () => {
  const pix = { ...ana, id: 'p3', nome: 'Bia', status: 'pendente', forma_pagamento: 'pix', bandeira: '' };
  (planosService.assinantes as jest.Mock).mockResolvedValue({ ...lista, assinantes: [pix] });
  abrir();
  fireEvent.click(await screen.findByText('Bia'));
  await screen.findByRole('button', { name: /fechar/i });
  expect(screen.queryByRole('button', { name: /confirmar pagamento/i })).toBeNull();
});

it('cartão pendente aparece como em análise, não como Pix', async () => {
  const cartao = { ...ana, id: 'p4', nome: 'Caio', status: 'pendente', forma_pagamento: 'cartao', bandeira: 'visa' };
  (planosService.assinantes as jest.Mock).mockResolvedValue({ ...lista, assinantes: [cartao] });
  abrir();
  expect(await screen.findByText('Cartão em análise')).toBeInTheDocument();
  expect(screen.queryByText('Pix pendente')).toBeNull();
});


describe('pendentes: cancelar e excluir', () => {
  const pendente = {
    ...ana, id: 'p9', nome: 'Wanny', status: 'pendente', forma_pagamento: 'pix',
    pago_em: null, vence_em: null, restantes: 0, usos: [],
  };
  beforeEach(() => {
    (planosService.assinantes as jest.Mock).mockResolvedValue({ ...lista, assinantes: [pendente] });
    (planosService.excluir as jest.Mock).mockReset().mockResolvedValue(undefined);
  });

  it('cancela pendente sem pedir motivo', async () => {
    (planosService.ajustar as jest.Mock).mockResolvedValue({ ...pendente, status: 'cancelado' });
    abrir();
    fireEvent.click(await screen.findByText('Wanny'));
    fireEvent.click(await screen.findByRole('button', { name: /^cancelar$/i }));
    await waitFor(() => expect(planosService.ajustar).toHaveBeenCalledWith('ce-saladas', 'p9', { acao: 'cancelar' }));
  });

  it('exclui pendente com confirmação e tira da lista', async () => {
    abrir();
    fireEvent.click(await screen.findByText('Wanny'));
    fireEvent.click(await screen.findByRole('button', { name: /^excluir$/i }));
    expect(planosService.excluir).not.toHaveBeenCalled();
    (planosService.assinantes as jest.Mock).mockResolvedValue({ ...lista, assinantes: [] });
    fireEvent.click(screen.getByRole('button', { name: /excluir de vez/i }));
    await waitFor(() => expect(planosService.excluir).toHaveBeenCalledWith('ce-saladas', 'p9'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('cancelado nunca pago também se exclui; plano pago não', async () => {
    const cancelado = { ...pendente, status: 'cancelado' };
    const pagoCancelado = { ...ana, id: 'p8', nome: 'Pago', status: 'cancelado' };
    (planosService.assinantes as jest.Mock).mockResolvedValue({ ...lista, assinantes: [cancelado, pagoCancelado] });
    abrir();
    fireEvent.click(await screen.findByText('Wanny'));
    expect(await screen.findByRole('button', { name: /^excluir$/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /fechar/i }));
    fireEvent.click(await screen.findByText('Pago'));
    await screen.findByRole('dialog');
    expect(screen.queryByRole('button', { name: /^excluir$/i })).toBeNull();
  });
});


describe('plano vendido ou usado fora do site (dono 02/12)', () => {
  it('dá baixa em salada com motivo de um toque', async () => {
    abrir();
    fireEvent.click(await screen.findByText('Ana Souza'));
    fireEvent.click(await screen.findByRole('button', { name: /baixa em saladas/i }));
    expect(screen.getByLabelText('Saladas')).toHaveValue(1);
    fireEvent.click(screen.getByRole('button', { name: 'Loja física' }));
    fireEvent.click(screen.getByRole('button', { name: /confirmar/i }));
    await waitFor(() => expect(planosService.ajustar).toHaveBeenCalledWith(
      'ce-saladas', 'p1', { acao: 'baixar_saladas', saladas: 1, motivo: 'Loja física' },
    ));
  });

  it('dá baixa em entrega', async () => {
    abrir();
    fireEvent.click(await screen.findByText('Ana Souza'));
    fireEvent.click(await screen.findByRole('button', { name: /baixa em entrega/i }));
    fireEvent.click(screen.getByRole('button', { name: 'WhatsApp' }));
    fireEvent.click(screen.getByRole('button', { name: /confirmar/i }));
    await waitFor(() => expect(planosService.ajustar).toHaveBeenCalledWith(
      'ce-saladas', 'p1', { acao: 'baixar_entregas', entregas: 1, motivo: 'WhatsApp' },
    ));
  });

  it('busca pelo telefone', async () => {
    abrir();
    await screen.findByText('Ana Souza');
    fireEvent.change(screen.getByLabelText('Buscar assinante'), { target: { value: '99999' } });
    await waitFor(() => expect(planosService.assinantes).toHaveBeenLastCalledWith('ce-saladas', 'ativos', '99999'));
  });

  it('lança plano vendido no balcão', async () => {
    (planosService.vitrine as jest.Mock).mockResolvedValue({
      ativo: true,
      tamanhos: [{ id: 'semanal', nome: 'Combo 5', saladas: 5, entregas: 3, dias: 7 }],
      faixas: [{
        id: 'classico', nome: 'Clássico', precos: { 1: '33.90', 2: '34.90' },
        produtos: [{ id: 'f', nome: 'Especial Filé de Frango', premium: false }],
      }],
    });
    (planosService.lancar as jest.Mock).mockResolvedValue({ ...ana, id: 'p9', nome: 'Carla' });
    abrir();
    await screen.findByText('Ana Souza');
    fireEvent.click(screen.getByRole('button', { name: /lançar plano/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'Carla da base' }));
    expect(screen.queryByLabelText(/celular/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Especial Filé de Frango' }));
    expect(screen.getByText(/169,50/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Dinheiro' }));
    fireEvent.click(screen.getByRole('button', { name: /^lançar$/i }));
    await waitFor(() => expect(planosService.lancar).toHaveBeenCalledWith('ce-saladas', expect.objectContaining({
      phone: '5563999991234', nome: 'Carla Base',
      tamanho: 'semanal', faixa: 'classico', sabores: ['f'], pagamento: 'cash',
    })));
  });

  it('lança na escada nova: abre no combo em destaque e cobra pelo sabor mais caro', async () => {
    (planosService.vitrine as jest.Mock).mockResolvedValue({
      ativo: true,
      tamanhos: [
        { id: 'semanal', nome: 'Combo 5', saladas: 5, entregas: 2, dias: 7 },
        { id: 'mensal', nome: 'Combo 15', saladas: 15, entregas: 10, dias: 30, bonus: 1, destaque: true },
      ],
      faixas: [{
        id: 'classico', nome: 'Clássico', precos: {}, max_sabores: 3,
        precos_por_tamanho: { semanal: '35.90', mensal: '31.90' },
        produtos: [
          { id: 'q', nome: 'Queridinha', premium: false, acrescimo: '0' },
          { id: 'f', nome: 'Especial Filé de Frango', premium: false, acrescimo: '2.00' },
        ],
      }],
    });
    abrir();
    await screen.findByText('Ana Souza');
    fireEvent.click(screen.getByRole('button', { name: /lançar plano/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'Carla da base' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Queridinha' }));
    expect(screen.getByText(/478,50/)).toBeInTheDocument();
    expect(screen.getByText(/16 saladas \(1 de presente\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Especial Filé de Frango' }));
    // 508,50 também é o "vendido no mês" do topo; o que importa é sair do 478,50.
    expect(screen.queryByText(/478,50/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/508,50/)).toHaveLength(2);
  });
});
