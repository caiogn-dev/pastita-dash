import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ProductFormModal } from '../ProductFormModal';
import storesApi from '../../../services/storesApi';

jest.mock('../../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
  getErrorMessage: (e: { response?: { data?: { error?: string } } }) => e?.response?.data?.error ?? String(e),
}));
// Mock heavy deps
jest.mock('../../../services/storesApi', () => ({
  __esModule: true,
  default: {
    updateProduct: jest.fn(),
    createProduct: jest.fn(),
  },
}));

jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: { success: jest.fn(), error: jest.fn() },
  success: jest.fn(),
  error: jest.fn(),
}));

jest.mock('../../../services/logger', () => ({
  __esModule: true,
  default: { error: jest.fn(), info: jest.fn() },
}));

jest.mock('../../../components/products/VariantsManager', () => ({
  __esModule: true,
  default: () => <div data-testid="variants-manager" />,
}));

// Mock Modal to render children directly (avoids portal issues)
jest.mock('../../../components/common', () => ({
  Modal: ({ isOpen, children }: { isOpen: boolean; children: React.ReactNode }) =>
    isOpen ? <div data-testid="modal">{children}</div> : null,
  Loading: () => <div />,
}));

/**
 * Stub apenas do que este teste precisa controlar — o RESTO vem de verdade.
 *
 * Antes o mock substituía o barrel inteiro por um punhado de componentes, e
 * cada componente novo que o modal passasse a usar quebrava os quatro testes
 * daqui com "Element type is invalid: got undefined" — mensagem que não diz
 * qual componente falta. Já aconteceu duas vezes seguidas (FormChecklist,
 * depois FormSummary e ChoiceCards).
 *
 * Com `requireActual` espalhado antes, o mock deixa de ser uma lista que
 * precisa ser mantida em sincronia com os imports de outro arquivo.
 */
jest.mock('../../../components/ui', () => ({
  ...jest.requireActual('../../../components/ui'),
  Card: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
  Button: ({
    children,
    type,
    onClick,
    disabled,
  }: {
    children: React.ReactNode;
    type?: string;
    onClick?: () => void;
    disabled?: boolean;
  }) => (
    <button type={(type as 'button' | 'submit' | 'reset') || 'button'} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
}));

const makeProduct = (id: string, name: string) =>
  ({
    id,
    name,
    sku: `SKU-${id}`,
    price: 10,
    store: 'store1',
    description: '',
    short_description: '',
    barcode: '',
    category: null,
    category_name: null,
    product_type: null,
    product_type_name: null,
    type_attributes: {},
    track_stock: true,
    stock_quantity: 0,
    low_stock_threshold: 5,
    allow_backorder: false,
    status: 'active',
    featured: false,
    tags: [],
    meta_title: '',
    meta_description: '',
    main_image: null,
    main_image_url: null,
    compare_at_price: undefined,
    cost_price: undefined,
    is_on_sale: false,
    discount_percentage: null,
    is_paused: false,
    paused_until: null,
    created_at: '',
    updated_at: '',
  } as any);

const flat = [makeProduct('p1', 'Arroz'), makeProduct('p2', 'Feijão')];

describe('ProductFormModal', () => {
  it('seta › navega pro próximo produto', () => {
    render(
      <ProductFormModal
        isOpen
        product={flat[0]}
        categories={[]}
        flatProducts={flat}
        onClose={jest.fn()}
        onSaved={jest.fn()}
        storeId="store1"
      />
    );

    expect(screen.getByDisplayValue('Arroz')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(/Próximo produto/i));

    expect(screen.getByDisplayValue('Feijão')).toBeInTheDocument();
  });

  it('seta ‹ navega pro produto anterior', () => {
    render(
      <ProductFormModal
        isOpen
        product={flat[1]}
        categories={[]}
        flatProducts={flat}
        onClose={jest.fn()}
        onSaved={jest.fn()}
        storeId="store1"
      />
    );

    expect(screen.getByDisplayValue('Feijão')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(/Produto anterior/i));

    expect(screen.getByDisplayValue('Arroz')).toBeInTheDocument();
  });

  it('botão anterior desabilitado no primeiro produto', () => {
    render(
      <ProductFormModal
        isOpen
        product={flat[0]}
        categories={[]}
        flatProducts={flat}
        onClose={jest.fn()}
        onSaved={jest.fn()}
        storeId="store1"
      />
    );

    expect(screen.getByLabelText(/Produto anterior/i)).toBeDisabled();
    expect(screen.getByLabelText(/Próximo produto/i)).not.toBeDisabled();
  });

  it('botão próximo desabilitado no último produto', () => {
    render(
      <ProductFormModal
        isOpen
        product={flat[1]}
        categories={[]}
        flatProducts={flat}
        onClose={jest.fn()}
        onSaved={jest.fn()}
        storeId="store1"
      />
    );

    expect(screen.getByLabelText(/Próximo produto/i)).toBeDisabled();
    expect(screen.getByLabelText(/Produto anterior/i)).not.toBeDisabled();
  });

  it('não renderiza nada quando isOpen=false', () => {
    render(
      <ProductFormModal
        isOpen={false}
        product={flat[0]}
        categories={[]}
        flatProducts={flat}
        onClose={jest.fn()}
        onSaved={jest.fn()}
        storeId="store1"
      />
    );

    expect(screen.queryByTestId('modal')).not.toBeInTheDocument();
  });
});

describe('promoção semanal', () => {
  /**
   * Caso do dono: "quarta é quarta da almôndega", "30,75 é o preço da quarta...
   * e tem outras, é um dia da semana para cada salada".
   *
   * Os campos existiam no model e no cálculo de preço desde 14/ago e não
   * apareciam em tela nenhuma — recurso pronto, desligado e silencioso, igual
   * ao classificador que nunca foi injetado.
   *
   * O aviso de preço maior importa mais do que parece: promoção cadastrada
   * ACIMA do preço normal é ignorada pelo backend, de propósito, para cadastro
   * errado não aumentar o preço do cliente. Sem o aviso a dona cadastra, não vê
   * efeito nenhum e conclui que a função está quebrada.
   */
  /** Abre o modal já na aba de Preços, que é onde a promoção mora. */
  const abrir = (produto = flat[0]) => {
    const r = render(
      <ProductFormModal
        isOpen
        product={produto}
        categories={[]}
        flatProducts={flat}
        onClose={jest.fn()}
        onSaved={jest.fn()}
        storeId="store1"
      />
    );
    fireEvent.click(screen.getByText('Preços'));
    return r;
  };

  it('oferece preço do dia e dia da semana', () => {
    abrir();

    expect(screen.getByLabelText(/preço no dia/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/dia da semana/i)).toBeInTheDocument();
  });

  it('tem os sete dias mais "sem promoção"', () => {
    abrir();

    expect(screen.getByLabelText(/dia da semana/i).querySelectorAll('option')).toHaveLength(8);
  });

  it('avisa quando falta o dia — sem dia a promoção não vale nunca', () => {
    abrir();

    fireEvent.change(screen.getByLabelText(/preço no dia/i), { target: { value: '30.75' } });

    expect(screen.getByText(/não vale nunca/i)).toBeInTheDocument();
  });

  it('avisa quando o preço da promo não é menor — o backend ignora', () => {
    abrir();

    fireEvent.change(screen.getByLabelText(/preço no dia/i), { target: { value: '9999' } });

    expect(screen.getByText(/precisa ser menor/i)).toBeInTheDocument();
  });

  it('produto sem promoção não mostra aviso nenhum', () => {
    abrir();

    expect(screen.queryByText(/não vale nunca/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/precisa ser menor/i)).not.toBeInTheDocument();
  });

  it('tirar a promoção e salvar MANDA null — senão o servidor mantém preço e dia (26/11)', async () => {
    const comPromo = { ...flat[0], promo_price: 30.75, promo_weekday: 2 } as typeof flat[0];
    const { container } = render(
      <ProductFormModal isOpen product={comPromo} categories={[]} flatProducts={[comPromo, ...flat.slice(1)]}
        onClose={jest.fn()} onSaved={jest.fn()} storeId="store1" />,
    );
    fireEvent.click(screen.getByText('Preços'));

    fireEvent.change(screen.getByLabelText(/preço no dia/i), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/dia da semana/i), { target: { value: '' } });
    fireEvent.submit(container.querySelector('form')!);

    await waitFor(() => expect(storesApi.updateProduct).toHaveBeenCalled());
    const dados = (storesApi.updateProduct as jest.Mock).mock.calls.at(-1)[1];
    expect(dados.promo_price).toBeNull();
    expect(dados.promo_weekday).toBeNull();
  });
});

describe('regras de venda (do Prefiro)', () => {
  const abrir = (produto = flat[0]) => {
    render(
      <ProductFormModal
        isOpen
        product={produto}
        categories={[]}
        flatProducts={flat}
        onClose={jest.fn()}
        onSaved={jest.fn()}
        storeId="store1"
      />
    );
    fireEvent.click(screen.getByText('Estoque'));
  };

  it('almoço de segunda a sexta, 11h–15h, mínimo 2: grava só o que tem efeito', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const api = require('../../../services/storesApi').default;
    api.updateProduct.mockResolvedValue({});
    abrir();
    fireEvent.click(screen.getByRole('button', { name: 'Sáb' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dom' }));
    fireEvent.change(screen.getByLabelText('Vende das'), { target: { value: '11:00' } });
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '15:00' } });
    fireEvent.change(screen.getByLabelText('Mínimo por pedido'), { target: { value: '2' } });
    fireEvent.submit(document.querySelector('form')!);
    await new Promise((r) => setTimeout(r, 0));
    expect(api.updateProduct).toHaveBeenCalledWith('p1', expect.objectContaining({
      regras_de_venda: { dias: [0, 1, 2, 3, 4], de: '11:00', ate: '15:00', minimo: 2 },
    }));
  });

  it('horário pela metade não salva', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const api = require('../../../services/storesApi').default;
    api.updateProduct.mockClear();
    abrir();
    fireEvent.change(screen.getByLabelText('Vende das'), { target: { value: '11:00' } });
    fireEvent.submit(document.querySelector('form')!);
    expect(api.updateProduct).not.toHaveBeenCalled();
  });
});

describe('ProductFormModal — rascunho', () => {
  it('Salvar rascunho grava só com o nome, como draft e sem preço', async () => {
    const api = storesApi as unknown as Record<string, jest.Mock>;
    api.createProduct.mockClear();
    api.createProduct.mockResolvedValue({});
    render(
      <ProductFormModal isOpen product={null} categories={[]} flatProducts={[]}
        onClose={jest.fn()} onSaved={jest.fn()} storeId="store1" />
    );
    fireEvent.change(screen.getByPlaceholderText('Ex: Rondelli 4 Queijos'), { target: { value: 'Prato novo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await new Promise((r) => setTimeout(r, 0));
    expect(api.createProduct).toHaveBeenCalledWith(expect.objectContaining({ name: 'Prato novo', status: 'draft' }));
  });

  // Varredura 30/11: produto novo nascia controlando estoque com 0 → esgotado.
  it('produto novo nasce SEM controlar estoque (não nasce esgotado)', async () => {
    const api = storesApi as unknown as Record<string, jest.Mock>;
    api.createProduct.mockClear();
    api.createProduct.mockResolvedValue({});
    render(
      <ProductFormModal isOpen product={null} categories={[]} flatProducts={[]}
        onClose={jest.fn()} onSaved={jest.fn()} storeId="store1" />
    );
    fireEvent.change(screen.getByPlaceholderText('Ex: Rondelli 4 Queijos'), { target: { value: 'Prato novo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await new Promise((r) => setTimeout(r, 0));
    expect(api.createProduct).toHaveBeenCalledWith(expect.objectContaining({ track_stock: false }));
  });
});

// 13/11: "Brinde" era interruptor; "Produto em destaque", "Controlar estoque"
// e "Permitir venda sem estoque" eram caixinhas nativas azuis, do navegador.
// Liga/desliga no painel é um controle só.
describe('ProductFormModal — liga/desliga é sempre interruptor', () => {
  const abrirEm = (aba?: string) => {
    render(
      <ProductFormModal
        isOpen
        product={makeProduct('p1', 'Arroz')}
        categories={[]}
        flatProducts={flat}
        onClose={jest.fn()}
        onSaved={jest.fn()}
        storeId="store1"
      />
    );
    if (aba) fireEvent.click(screen.getByText(aba));
  };

  it('Básico: destaque é interruptor', () => {
    abrirEm();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    const destaque = screen.getByRole('switch', { name: 'Produto em destaque' });
    fireEvent.click(destaque);
    expect(destaque).toHaveAttribute('aria-checked', 'true');
  });

  it('Estoque: controlar estoque e vender sem estoque são interruptores', () => {
    abrirEm('Estoque');
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.getByRole('switch', { name: 'Controlar estoque' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('switch', { name: 'Permitir venda sem estoque' })).toBeInTheDocument();
  });
});


describe('ProductFormModal — dinheiro em R$ (padrão do painel)', () => {
  const abrirPrecos = () => {
    render(
      <ProductFormModal
        isOpen
        product={makeProduct('p1', 'Arroz')}
        categories={[]}
        flatProducts={flat}
        onClose={jest.fn()}
        onSaved={jest.fn()}
        storeId="store1"
      />
    );
    fireEvent.click(screen.getByText('Preços'));
  };

  it('preço aparece como 10,00 e não 10; nenhum campo numérico cru', () => {
    abrirPrecos();
    expect(screen.getByLabelText(/Preço de venda/i)).toHaveValue('10,00');
    expect(screen.queryAllByRole('spinbutton')).toHaveLength(0);
  });

  it('digitar enche pelos centavos, como na maquininha', () => {
    abrirPrecos();
    fireEvent.change(screen.getByLabelText(/Preço antes/i), { target: { value: '4990' } });
    expect(screen.getByLabelText(/Preço antes/i)).toHaveValue('49,90');
    fireEvent.change(screen.getByLabelText(/^Custo/i), { target: { value: '1250' } });
    expect(screen.getByLabelText(/^Custo/i)).toHaveValue('12,50');
  });
});

// 01/12: toda gravação agora rebusca a lista de produtos. Com o modal aberto,
// gravar variante/receita trazia uma lista nova e o formulário era recarregado
// — o que o lojista digitou e ainda não salvou sumia.
it('lista rebuscada com o modal aberto não apaga o que foi digitado', () => {
  const props = {
    isOpen: true, product: flat[0], categories: [], onClose: jest.fn(), onSaved: jest.fn(), storeId: 'store1',
  };
  const { rerender } = render(<ProductFormModal {...props} flatProducts={flat} />);
  fireEvent.change(screen.getByDisplayValue('Arroz'), { target: { value: 'Arroz integral' } });
  const rebuscada = [makeProduct('p1', 'Arroz'), makeProduct('p2', 'Feijão')];
  rerender(<ProductFormModal {...props} flatProducts={rebuscada} />);
  expect(screen.getByDisplayValue('Arroz integral')).toBeInTheDocument();
});
