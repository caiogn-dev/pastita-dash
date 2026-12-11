import { copyToClipboard } from '../../../utils/clipboard';
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ordersService } from '../../../services/orders';
import { crmApi } from '../../../services/crmApi';
import { getErrorMessage } from '../../../services/api';
import type { Product } from '../../../services/products';
import type { CustomerSearchResult, UserAddress, DiscountType, RouteQuote } from '../../../types/crm';
import type { CartItem, PaymentMethod, Customer, CupomValidado } from './types';
import { ULTIMO_PASSO } from './types';
import { parseCoords, type Coords } from './parseCoords';
import { enderecoParaOPedido, rotuloDoEndereco, eSoUmPontoNoMapa } from './enderecoDoPedido';
import { precoVigenteDoProduto } from '../../../utils/precoVigente';
import { itemDoPedido } from '../../../pages/orders/novo/variantesDoPedido';
import type { RascunhoDePedido } from './rascunhoDaConversa';

export interface PinDoWhatsapp { lat: number; lng: number; name?: string; address?: string; shared_at?: string }

export interface UseNewOrderWizardOpts {
  storeSlug: string;
  storeId?: string;
  initialCustomer?: CustomerSearchResult | null;
  onCreated?: () => void;
}

export interface NewOrderWizard {
  step: number; setStep: (n: number) => void; next: () => void; back: () => void; canProceed: () => boolean;
  customer: Customer | null; setCustomer: (c: Customer | null) => void;
  deliveryMethod: 'delivery' | 'pickup'; setDeliveryMethod: (m: 'delivery' | 'pickup') => void;
  selectedAddress: UserAddress | null; setSelectedAddress: (a: UserAddress | null) => void;
  escolherEnderecoSalvo: (a: UserAddress) => void;
  freeAddressText: string; setFreeAddressText: (v: string) => void;
  routeQuote: RouteQuote | null; calculatingRoute: boolean; handleCalculateRoute: (address: string, coords?: Coords | null) => Promise<void>;
  handleUseSharedLocation: () => Promise<void>; customerHasPhone: boolean;
  /** Último pin que o cliente mandou no WhatsApp; buscado ao escolher o cliente. */
  pinDoWhatsapp: PinDoWhatsapp | null; usarPinDoWhatsapp: () => Promise<void>; pinEmUso: boolean;
  cart: CartItem[]; addToCart: (p: Product) => void; addComboToCart: (linha: CartItem) => void; changeQty: (id: string, qty: number) => void; removeFromCart: (id: string) => void;
  discountType: DiscountType; setDiscountType: (v: DiscountType) => void;
  discountValue: string; setDiscountValue: (v: string) => void; discountReason: string; setDiscountReason: (v: string) => void;
  surchargeValue: string; setSurchargeValue: (v: string) => void; surchargeReason: string; setSurchargeReason: (v: string) => void;
  paymentMethod: PaymentMethod; setPaymentMethod: (m: PaymentMethod) => void; submitting: boolean; handleSubmit: () => Promise<void>;
  enableScheduling: boolean; setEnableScheduling: (v: boolean) => void;
  scheduledDate: string; setScheduledDate: (v: string) => void;
  scheduledTime: string; setScheduledTime: (v: string) => void;
  suppressNotifications: boolean; setSuppressNotifications: (v: boolean) => void;
  observacoes: string; setObservacoes: (v: string) => void;
  cupom: CupomValidado | null; setCupom: (c: CupomValidado | null) => void;
  trocoPara: number | null; setTrocoPara: (v: number | null) => void;
  bandeiraDoVale: string; setBandeiraDoVale: (v: string) => void;
  aplicarRascunho: (r: RascunhoDePedido) => void;
  reset: () => void; productStoreKey: string; storeSlug: string;
}

/** Mesmo número com ou sem o 55 (DDI): compara os últimos 10 dígitos (DDD + 8). */
export function mesmoTelefone(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = (a || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  const y = (b || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  return x.length >= 10 && x === y;
}

export function useNewOrderWizard(opts: UseNewOrderWizardOpts): NewOrderWizard {
  const { storeSlug, storeId, initialCustomer = null, onCreated } = opts;
  const productStoreKey = storeId || storeSlug;

  const [step, setStep] = useState(0);
  const [customer, setCustomer] = useState<Customer | null>(initialCustomer as Customer | null);
  const [deliveryMethod, setDeliveryMethod] = useState<'delivery' | 'pickup'>('delivery');
  const [selectedAddress, setSelectedAddress] = useState<UserAddress | null>(null);
  const [freeAddressText, setFreeAddressText] = useState('');
  const [routeQuote, setRouteQuote] = useState<RouteQuote | null>(null);
  const [routeCoords, setRouteCoords] = useState<Coords | null>(null);
  const [calculatingRoute, setCalculatingRoute] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountType, setDiscountType] = useState<DiscountType>('percent');
  const [discountValue, setDiscountValue] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [surchargeValue, setSurchargeValue] = useState('');
  const [surchargeReason, setSurchargeReason] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [submitting, setSubmitting] = useState(false);
  const [enableScheduling, setEnableScheduling] = useState(false);
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [suppressNotifications, setSuppressNotifications] = useState(false);
  const [observacoes, setObservacoes] = useState('');
  const [cupom, setCupom] = useState<CupomValidado | null>(null);
  const [trocoPara, setTrocoPara] = useState<number | null>(null);
  const [bandeiraDoVale, setBandeiraDoVale] = useState('');
  const [pinDoWhatsapp, setPinDoWhatsapp] = useState<PinDoWhatsapp | null>(null);

  // O pin vem junto com o cliente: atrás de um botão só com ícone ninguém o
  // achava, e o operador colava o link do Maps (Cê, 26/11 — o pedido saiu
  // sem rua nem coordenada). Falhar aqui não trava nada: só não mostra o cartão.
  const telefoneDoCliente = (customer?.phone_number_edited || customer?.phone_number || '').replace(/\D/g, '');
  useEffect(() => {
    setPinDoWhatsapp(null);
    if (!telefoneDoCliente || !storeSlug) return;
    let vale = true;
    (async () => {
      try {
        const loc = await ordersService.getSharedLocation(storeSlug, { phone: telefoneDoCliente });
        if (vale) setPinDoWhatsapp(loc ?? null);
      } catch {
        // Sem pin na tela; o botão do mapa continua lá.
      }
    })();
    return () => { vale = false; };
  }, [telefoneDoCliente, storeSlug]);

  const reset = () => {
    rascunhoAtual.current = null;
    setStep(0); setCustomer(null); setDeliveryMethod('delivery'); setSelectedAddress(null);
    setFreeAddressText(''); setRouteQuote(null); setRouteCoords(null); setCart([]); setDiscountType('percent');
    setDiscountValue(''); setDiscountReason(''); setSurchargeValue(''); setSurchargeReason('');
    setPaymentMethod('pix'); setSubmitting(false);
    setEnableScheduling(false); setScheduledDate(''); setScheduledTime('');
    setSuppressNotifications(false);
    setObservacoes('');
    setCupom(null); setTrocoPara(null); setBandeiraDoVale('');
  };

  // Cada rascunho aplicado ganha um número: a busca do cadastro só vale se,
  // quando voltar, o cliente na tela ainda for o do rascunho.
  const rascunhoAtual = useRef<Customer | null>(null);
  const escolherCliente = (c: Customer | null) => {
    rascunhoAtual.current = null;
    setCustomer(c);
  };

  // "Criar pedido desta conversa": o que o bot já juntou vira o estado
  // inicial. O frete NÃO vem pronto — o atendente calcula, como sempre.
  const aplicarRascunho = (r: RascunhoDePedido) => {
    setStep(0);
    const doRascunho: Customer = {
      id: '', name: r.cliente.nome, phone_number: r.cliente.telefone, phone_number_edited: r.cliente.telefone,
      total_orders: 0, total_spent: 0, addresses: [],
    };
    rascunhoAtual.current = doRascunho;
    setCustomer(doRascunho);
    void buscarCadastroDoRascunho(doRascunho);
    setDeliveryMethod(r.entrega);
    setSelectedAddress(null);
    setFreeAddressText(r.endereco);
    setRouteQuote(null);
    setRouteCoords(null);
    setCart(r.itens);
    setObservacoes(r.observacoes);
  };

  // O rascunho montava o cliente na mão (`id: ''`, sem endereços): a Clara
  // (Cê, 30/11) tinha 5 endereços com pino e a atendente não viu nenhum — o
  // pedido saiu sem coordenada. A mesma busca do passo Cliente, pelo telefone;
  // achou, vale o cadastro inteiro. Não achou ou falhou: fica o rascunho.
  const buscarCadastroDoRascunho = async (doRascunho: Customer) => {
    const digitos = (doRascunho.phone_number || '').replace(/\D/g, '');
    if (digitos.length < 8 || !storeSlug) return;
    try {
      const { data } = await crmApi.searchCustomers(storeSlug, digitos);
      const achado = (Array.isArray(data) ? data : []).find((c) => mesmoTelefone(c.phone_number, digitos));
      if (!achado || rascunhoAtual.current !== doRascunho) return;
      rascunhoAtual.current = null;
      setCustomer({ ...achado, addresses: achado.addresses ?? [] });
    } catch {
      // Sem cadastro: segue com o cliente do rascunho.
    }
  };

  const next = () => setStep((s) => Math.min(ULTIMO_PASSO, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  // Link e coordenada não são endereço para quem lê a comanda. Troca o texto
  // pelo nome do lugar — e só isso: a cotação já rodou e não depende disto, por
  // isso a falha aqui é engolida. Texto original é melhor que campo vazio.
  const nomearSeForPonto = async (texto: string, coords: Coords | null) => {
    if (!coords || !eSoUmPontoNoMapa(texto)) return;
    try {
      const nome = await ordersService.nomeDoLugar(coords.lat, coords.lng);
      if (nome) setFreeAddressText(nome);
    } catch {
      // Sem nome, fica o que o operador colou.
    }
  };

  const handleCalculateRoute = async (address: string, coordsOverride?: Coords | null) => {
    if (!address.trim() || !storeSlug) return;
    // Coords explícitas (endereço salvo com lat/lng) têm prioridade; senão tenta
    // extrair de um link do Maps / "lat,lng" colado; senão geocodifica o texto.
    const coords = coordsOverride ?? parseCoords(address);
    setCalculatingRoute(true);
    try {
      const data = await ordersService.calculateDeliveryFee(storeSlug, address, coords);
      setRouteQuote({ fee: data.fee, distance_km: data.distance_km, duration_minutes: data.duration_minutes });
      // O ponto que o servidor usou para cobrar o frete É o ponto da entrega:
      // link curto (só o servidor resolve) e nome de lugar digitado ("Escola
      // Adventista"). Antes só o link aproveitava o ponto; o nome cobrava pelo
      // colégio e o pedido saía sem coordenada — fora do mapa e das rotas
      // (pedido da Milla, 11/12). O servidor só devolve ponto confiável
      // (`localizar`: rua com número ou estabelecimento), nunca o centro da cidade.
      const doServidor = data.lat != null && data.lng != null ? { lat: Number(data.lat), lng: Number(data.lng) } : null;
      const ponto = coords ?? doServidor;
      setRouteCoords(ponto);
      await nomearSeForPonto(address, ponto);
    } catch (err) {
      console.error('[NewOrderWizard] handleCalculateRoute:', err);
      toast.error(getErrorMessage(err) || 'Erro ao calcular a taxa de entrega');
      setRouteQuote(null);
      setRouteCoords(null);
    } finally {
      setCalculatingRoute(false);
    }
  };

  // Puxa a última localização que o cliente mandou no WhatsApp e calcula o
  // frete pelo pin — sem redigitar. Usa o telefone do cliente selecionado.
  const aplicarPin = async (loc: PinDoWhatsapp) => {
    const label = (loc.address || '').trim() || `Localização enviada (${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)})`;
    setSelectedAddress(null);
    setFreeAddressText(label);
    const data = await ordersService.calculateDeliveryFee(storeSlug, label, { lat: loc.lat, lng: loc.lng });
    setRouteQuote({ fee: data.fee, distance_km: data.distance_km, duration_minutes: data.duration_minutes });
    setRouteCoords({ lat: loc.lat, lng: loc.lng });
    // O pin vem sem nome quase sempre: o WhatsApp manda só a coordenada.
    await nomearSeForPonto(label, { lat: loc.lat, lng: loc.lng });
  };

  const handleUseSharedLocation = async () => {
    if (!telefoneDoCliente || !storeSlug) return;
    setCalculatingRoute(true);
    try {
      const loc = pinDoWhatsapp ?? await ordersService.getSharedLocation(storeSlug, { phone: telefoneDoCliente });
      if (!loc) {
        toast.error('Esse cliente não enviou localização no WhatsApp.');
        return;
      }
      setPinDoWhatsapp(loc);
      await aplicarPin(loc);
    } catch (err) {
      toast.error(getErrorMessage(err) || 'Erro ao puxar a localização');
    } finally {
      setCalculatingRoute(false);
    }
  };

  // Tocar de novo no mesmo produto soma uma unidade: é o gesto do balcão.
  const addToCart = (product: Product) =>
    setCart((prev) =>
      prev.some((c) => c.product.id === product.id)
        ? prev.map((c) => (c.product.id === product.id ? { ...c, quantity: c.quantity + 1 } : c))
        : [...prev, { product, quantity: 1 }],
    );
  // Combo chega montado (escolhas + preço); mesma chave soma uma unidade.
  const addComboToCart = (linha: CartItem) =>
    setCart((prev) =>
      prev.some((c) => c.product.id === linha.product.id)
        ? prev.map((c) => (c.product.id === linha.product.id ? { ...c, quantity: c.quantity + linha.quantity } : c))
        : [...prev, linha],
    );
  const changeQty = (productId: string, qty: number) =>
    setCart((prev) => prev.map((c) => (c.product.id === productId ? { ...c, quantity: qty } : c)));
  const removeFromCart = (productId: string) =>
    setCart((prev) => prev.filter((c) => c.product.id !== productId));

  const canProceed = (): boolean => {
    if (step === 0) {
      if (!customer) return false;
      const isNewCustomer = customer.id === '';
      if (isNewCustomer) {
        const phone = customer.phone_number_edited || customer.phone_number;
        return Boolean(phone && phone.replace(/\D/g, '').length >= 10);
      }
      return true;
    }
    // Delivery só avança com a taxa JÁ calculada — foi exatamente isto que
    // faltou no pedido da Ana Paula: endereço preenchido, "Calcular" não
    // clicado, e o frete saiu 0. Sem cotação, não passa.
    if (step === 1) return deliveryMethod === 'pickup' || (freeAddressText.trim().length > 0 && routeQuote !== null);
    if (step === 2) return cart.length > 0;
    return true;
  };

  const handleSubmit = async () => {
    if (!customer || cart.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      // Endereço salvo viaja ESTRUTURADO (rua/número/bairro/cidade/UF/CEP), não
      // como rótulo montado: mandar o rótulo fazia o servidor guardá-lo inteiro
      // dentro de `street`, e o pedido seguinte montava rótulo em cima de
      // rótulo. Com coords (pin do WhatsApp / link do Maps) o pedido ainda sai
      // geolocalizado.
      const deliveryAddress = deliveryMethod !== 'delivery'
        ? undefined
        : enderecoParaOPedido({ selectedAddress, freeAddressText, routeCoords });
      const isNewCustomer = customer.id === '';
      const customerPhone = isNewCustomer ? (customer.phone_number_edited || customer.phone_number) : customer.phone_number;
      const orderSubtotal = cart.reduce((s, c) => s + precoVigenteDoProduto(c.product) * c.quantity, 0);
      const discountRaw = parseFloat(discountValue) || 0;
      const discountAmount = discountType === 'percent' ? Math.round(orderSubtotal * discountRaw) / 100 : discountRaw;
      const surchargeAmount = parseFloat(surchargeValue) || 0;
      const adjustmentReason = [discountReason.trim(), surchargeReason.trim()].filter(Boolean).join(' | ');

      const created = await ordersService.createOrder({
        store: storeSlug,
        customer_name: customer.name || 'Cliente PDV',
        customer_phone: customerPhone.replace(/\D/g, ''),
        customer_email: customer.email || undefined,
        delivery_method: deliveryMethod,
        delivery_address: deliveryAddress,
        delivery_fee: deliveryMethod === 'delivery' ? (routeQuote?.fee ?? 0) : 0,
        items: cart.map(itemDoPedido),
        // Pedido lançado por dentro da loja — mesmo canal do PDV no relatório.
        source: 'dashboard',
        payment_method: paymentMethod,
        notes: observacoes.trim() || undefined,
        // O servidor confere o cupom de novo e calcula o desconto dele.
        ...(cupom ? { coupon_code: cupom.codigo } : {}),
        ...(paymentMethod === 'cash' && trocoPara != null ? { change_for: trocoPara } : {}),
        ...(paymentMethod === 'voucher_on_delivery' && bandeiraDoVale ? { voucher_brand: bandeiraDoVale } : {}),
        ...(discountAmount > 0 ? { discount: Number(discountAmount.toFixed(2)) } : {}),
        ...(surchargeAmount > 0 ? { surcharge: Number(surchargeAmount.toFixed(2)) } : {}),
        ...(adjustmentReason ? { adjustment_reason: adjustmentReason } : {}),
        ...(enableScheduling && scheduledDate && scheduledTime
          ? { scheduled_date: scheduledDate, scheduled_time: scheduledTime }
          : {}),
        ...(suppressNotifications ? { suppress_notifications: true } : {}),
      });

      const pixLink = (created as { pix_ticket_url?: string })?.pix_ticket_url || '';
      const pixCode = (created as { pix_code?: string })?.pix_code || '';
      const paymentError = (created as { payment_error?: string })?.payment_error;
      if (paymentMethod === 'pix' && (pixLink || pixCode)) {
        const copied = await copyToClipboard(pixLink || pixCode);
        if (copied) {
          toast.success('Pedido criado! Link PIX copiado — cole no WhatsApp do cliente.', { duration: 6000 });
        } else {
          toast.success('Pedido criado! Abra o pedido para ver o PIX.', { duration: 6000 });
        }
      } else if (paymentMethod === 'pix' && paymentError) {
        toast.error(`Pedido criado, mas o PIX falhou: ${paymentError}`, { duration: 8000 });
      } else {
        toast.success('Pedido criado com sucesso!');
      }
      onCreated?.();
    } catch (err) {
      console.error('[NewOrderWizard] handleSubmit:', err);
      toast.error(getErrorMessage(err) || 'Erro ao criar pedido', { duration: 6000 });
    } finally {
      setSubmitting(false);
    }
  };

  // Editar o endereço invalida a cotação anterior: sem isto, dava para calcular
  // no endereço A, trocar para o B e enviar o frete errado do A.
  const updateAddress = (v: string) => {
    setFreeAddressText(v);
    setRouteQuote(null);
    setRouteCoords(null);
    // O endereço salvo também deixa de valer: sem isto dava para escolher o
    // salvo A, digitar o B por cima e o pedido sair com os campos do A.
    setSelectedAddress(null);
  };

  // Escolher um endereço salvo é o oposto de digitar: o texto vira só rótulo e
  // os CAMPOS continuam valendo. Precisa ser uma ação própria porque
  // `updateAddress` — o caminho de digitar — descarta o endereço salvo.
  const escolherEnderecoSalvo = (addr: UserAddress) => {
    setFreeAddressText(rotuloDoEndereco(addr));
    setRouteQuote(null);
    setRouteCoords(null);
    setSelectedAddress(addr);
  };

  return {
    step, setStep, next, back, canProceed,
    customer, setCustomer: escolherCliente, deliveryMethod, setDeliveryMethod, selectedAddress, setSelectedAddress,
    escolherEnderecoSalvo,
    freeAddressText, setFreeAddressText: updateAddress, routeQuote, calculatingRoute, handleCalculateRoute,
    handleUseSharedLocation,
    pinDoWhatsapp, usarPinDoWhatsapp: handleUseSharedLocation,
    pinEmUso: Boolean(pinDoWhatsapp && routeCoords && routeCoords.lat === pinDoWhatsapp.lat && routeCoords.lng === pinDoWhatsapp.lng),
    customerHasPhone: Boolean(telefoneDoCliente),
    cart, addToCart, addComboToCart, changeQty, removeFromCart,
    discountType, setDiscountType, discountValue, setDiscountValue, discountReason, setDiscountReason,
    surchargeValue, setSurchargeValue, surchargeReason, setSurchargeReason,
    paymentMethod, setPaymentMethod, submitting, handleSubmit,
    enableScheduling, setEnableScheduling, scheduledDate, setScheduledDate, scheduledTime, setScheduledTime,
    suppressNotifications, setSuppressNotifications,
    observacoes, setObservacoes, aplicarRascunho,
    cupom, setCupom, trocoPara, setTrocoPara, bandeiraDoVale, setBandeiraDoVale,
    reset, productStoreKey, storeSlug,
  };
}
