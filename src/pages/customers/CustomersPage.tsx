import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  ArrowPathIcon,
  PhoneIcon,
  MapPinIcon,
  EnvelopeIcon,
  ShoppingBagIcon,
  SparklesIcon,
  UserGroupIcon,
  XMarkIcon,
  ChatBubbleLeftRightIcon,
  CalendarDaysIcon,
  TagIcon,
  TrashIcon,
  PencilSquareIcon,
  BuildingOffice2Icon,
} from '@heroicons/react/24/outline';
import { format, formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { PageLoading } from '../../components/common';
import {
  Button, Badge, RowActions, Input, Textarea, Switch, Segmentado,
  PageShell, KpiGrid, InsightList, Tabela, SearchInput, PeriodChips,
  EmptyState, FalhaAoCarregar, SeloDeEstado, Skeleton, Gaveta,
  estadoDePedido, estadoDeCliente, estadoDeSegmento,
} from '../../components/ui';
import { insightsDeClientes } from './insightsDeClientes';
import { abasDeSegmento, regraDoSegmento, segmentoDaUrl, type Segmento } from './abasDeSegmento';
import { ritmoDoCliente, rotuloDeDias, rotuloDePerfil, type TomDeCrm } from './rotulosDeCrm';
import { getErrorMessage } from '../../services';
import { StoreCustomer, StoreCustomerAddress, createCustomer, deleteCustomer, excluirEnderecoDoCliente, exportarClientes, getCustomer, updateCustomer } from '../../services/storesApi';
import { downloadBlob } from '../../services/reports';
import { useStore, useDebounce } from '../../hooks';
import { useCustomers } from '../../hooks/queries/useCustomers';
import { useCustomerStats } from '../../hooks/queries/useCustomerStats';
import { useCustomerOrders } from '../../hooks/queries/useCustomerOrders';
import { useConfirm } from '../../hooks/useConfirm';
import { getAvatarColor, getInitials } from '../../utils/avatar';
import { publicEmail } from '../../utils/internalEmail';
import { buscaInicialDaUrl } from './buscaPelaUrl';
import { segmentoPorTelefone } from './segmentoDoCliente';
import { useAnalyticsReport } from '../../hooks/queries/useReports';
import type { RfmReport, DateRange } from '../../services/reports';
import { useOrderDetailModal } from '../../hooks/useOrderDetailModal';
import { useSaldoDoCliente } from '../../hooks/queries/useSaldoDoCliente';
import { cashbackService, type CashbackClienteRow } from '../../services/cashback';
import { ExtratoDeCashback } from './ExtratoDeCashback';
import { OrderDetailModal } from '../../components/orders/OrderDetailModal';
import { formatCurrency, formatPhone, formatPhoneForWhatsApp } from '../../utils/formatters';
import { buscarCep } from '../../services/cep';
import { fiscalService } from '../../services/fiscal';
import { cnpjValido, cpfValido, formatarDocumento, somenteDigitos } from '../../utils/documento';
import { cn } from '../../utils/cn';

/**
 * Telefone como uma PESSOA lê, para dentro do campo de edição.
 *
 * `formatPhone` devolve '-' para vazio, o que num input viraria o texto "-"
 * a ser apagado antes de digitar. Aqui vazio é vazio.
 */
function formatPhoneParaEdicao(valor?: string | null): string {
  if (!valor) return '';
  const formatado = formatPhone(valor);
  return formatado === '-' ? valor : formatado;
}

/**
 * O que vai para o backend: só dígitos, com o DDI que o resto do sistema usa.
 *
 * A máscara é da tela. Quem consome o campo é o WhatsApp e o casamento do
 * pedido por telefone — ambos comparam número, não pontuação.
 */
function telefoneParaEnvio(valor: string): string {
  return formatPhoneForWhatsApp(valor);
}

// ─── Constants ───────────────────────────────────────────────────────────────

const PAGE_SIZE = 30;

/**
 * Janela do relatório de RFM usada na ficha: 90 dias.
 *
 * O segmento precisa de HISTÓRIA. Com 30 dias, todo cliente que não pediu no
 * mês vira "perdido" — inclusive quem compra a cada 45, que é ritmo normal
 * numa saladeria. 90d é o maior preset abaixo de um ano e dá margem para
 * distinguir "sumiu" de "ainda não voltou".
 */
const PERIODO_DO_SEGMENTO: DateRange = { period: '90d' };

// ─── Helpers ─────────────────────────────────────────────────────────────────

const formatDate = (v?: string | null) => {
  if (!v) return '—';
  const d = new Date(v);
  if (isNaN(d.getTime())) return '—';
  return format(d, 'dd/MM/yyyy', { locale: ptBR });
};

/** Cor da célula "sem comprar". O texto já diz tudo — a cor só apressa a varredura. */
const TOM_CRM: Record<TomDeCrm, string> = {
  neutro: 'text-fg-muted-token',
  atencao: 'text-[var(--warning)]',
  perigo: 'text-[var(--danger)]',
};

/**
 * Título de bloco dentro das gavetas (ficha e formulário). Em frase, 14px/600:
 * era `text-xs font-bold` em caixa alta e espaçado, o rótulo vetado na
 * direção de 25/09. A gaveta já é a superfície — `Secao` aqui
 * empilharia um cartão dentro do outro.
 */
const TITULO_DE_BLOCO = 'text-sm font-semibold text-fg-token';

// ─── Customer Form Drawer ─────────────────────────────────────────────────────

export interface CustomerFormDrawerProps {
  storeSlug?: string;
  customer?: StoreCustomer | null;
  onClose: () => void;
  onSaved: (salvo?: StoreCustomer) => void;
}

export const CustomerFormDrawer: React.FC<CustomerFormDrawerProps> = ({ storeSlug, customer, onClose, onSaved }) => {
  const [tipo, setTipo] = useState<'pf' | 'pj'>(customer?.tipo_pessoa ?? 'pf');
  const [name, setName] = useState(customer?.tipo_pessoa === 'pj' ? '' : (customer?.user_name ?? ''));
  const [documento, setDocumento] = useState(formatarDocumento(customer?.documento ?? ''));
  const [razaoSocial, setRazaoSocial] = useState(customer?.razao_social ?? '');
  const [nomeFantasia, setNomeFantasia] = useState(customer?.nome_fantasia ?? '');
  const [ie, setIe] = useState(customer?.inscricao_estadual ?? '');
  const [email, setEmail] = useState(customer?.email ?? '');
  const [buscandoCnpj, setBuscandoCnpj] = useState(false);
  // Telefone já cadastrado: o servidor recusa (409) e aponta o cadastro.
  const [existenteId, setExistenteId] = useState<string | null>(null);
  // O telefone é EXIBIDO formatado e ENVIADO em dígitos. O painel mostrava
  // "5563999192628" num campo de cadastro, que é o número como o banco guarda
  // — não como uma pessoa lê ou confere.
  const [phone, setPhone] = useState(formatPhoneParaEdicao(customer?.phone));
  const [whatsapp, setWhatsapp] = useState(formatPhoneParaEdicao(customer?.whatsapp));
  const [notes, setNotes] = useState(customer?.notes ?? '');
  const [aceitaMarketing, setAceitaMarketing] = useState(Boolean(customer?.accepts_marketing));
  const [saving, setSaving] = useState(false);
  const [erros, setErros] = useState<Record<string, string>>({});
  const isEdit = Boolean(customer);

  /**
   * TODOS os endereços do cliente, editáveis.
   *
   * `_sync_address_list` no backend é replace-all por id: o que não vier no
   * payload é apagado. Antes o formulário só mostrava o padrão e dizia "mais N
   * endereços salvos" — sem como ver, corrigir, apagar o repetido ou trocar o
   * padrão. Foi assim que a Flávia ficou com 4 cópias do mesmo lugar sem
   * ninguém conseguir limpar pela tela (15/09).
   */
  const [enderecos, setEnderecos] = useState<StoreCustomerAddress[]>(() => {
    const lista = (customer?.address_list ?? []).map((a) => ({ ...a }));
    return lista.length ? lista : [{ ...ENDERECO_VAZIO, is_default: true }];
  });
  const [selecionado, setSelecionado] = useState(0);
  const atual = enderecos[selecionado] ?? ENDERECO_VAZIO;
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [erroDoCep, setErroDoCep] = useState<string | null>(null);

  const mudarCampo = (campo: keyof StoreCustomerAddress, valor: string, soSeVazio = false) => {
    setEnderecos((lista) => lista.map((a, i) => {
      if (i !== selecionado) return a;
      if (soSeVazio && String(a[campo] ?? '').trim()) return a;
      return { ...a, [campo]: valor };
    }));
  };

  const tornarPadrao = (indice: number) => {
    setEnderecos((lista) => lista.map((a, i) => ({ ...a, is_default: i === indice })));
  };

  const remover = (indice: number) => {
    setEnderecos((lista) => {
      const restantes = lista.filter((_, i) => i !== indice);
      if (restantes.length && !restantes.some((a) => a.is_default)) restantes[0] = { ...restantes[0], is_default: true };
      return restantes;
    });
    setSelecionado((sel) => (indice < sel ? sel - 1 : indice === sel ? 0 : sel));
  };

  const novoEndereco = () => {
    setEnderecos((lista) => [...lista, { ...ENDERECO_VAZIO, is_default: lista.length === 0 }]);
    setSelecionado(enderecos.length);
  };

  /**
   * CEP completo preenche rua, bairro, cidade e UF.
   *
   * Sete campos digitados na mão viravam quatro erros de digitação. O ViaCEP
   * falhando não trava nada: a mensagem aparece e os campos seguem editáveis.
   */
  const aoDigitarCep = async (valor: string) => {
    mudarCampo('zip_code', valor);
    setErroDoCep(null);
    const digits = valor.replace(/\D/g, '');
    if (digits.length !== 8) return;
    setBuscandoCep(true);
    try {
      const achado = await buscarCep(digits);
      if (!achado) {
        setErroDoCep('CEP não encontrado — preencha à mão');
        return;
      }
      // Rua e bairro já digitados não são sobrescritos: quem digitou sabe
      // mais que o ViaCEP sobre aquela entrega.
      mudarCampo('street', achado.street, true);
      mudarCampo('neighborhood', achado.neighborhood, true);
      mudarCampo('city', achado.city);
      mudarCampo('state', achado.state);
    } finally {
      setBuscandoCep(false);
    }
  };

  const buildAddressList = (): StoreCustomerAddress[] | undefined => {
    const preenchidos = enderecos.filter(enderecoPreenchido);
    // Cliente que nunca teve endereço e continua sem: `undefined` mantém o
    // comportamento antigo — o backend não recebe a chave e não mexe em nada.
    if (!preenchidos.length && !(customer?.address_list ?? []).length) return undefined;
    if (preenchidos.length && !preenchidos.some((a) => a.is_default)) {
      preenchidos[0] = { ...preenchidos[0], is_default: true };
    }
    return preenchidos;
  };

  /**
   * A validação que faltava.
   *
   * O formulário salvava nome vazio e telefone com duas letras. O cadastro
   * ruim só aparece semanas depois, quando a campanha não entrega e o pedido
   * não acha o cliente.
   */
  const validar = (): Record<string, string> => {
    const achados: Record<string, string> = {};
    const doc = somenteDigitos(documento);
    if (tipo === 'pf') {
      if (!name.trim()) achados.name = 'Nome é obrigatório';
      if (doc && !cpfValido(doc)) achados.documento = 'CPF inválido — confira o número.';
    } else {
      if (!razaoSocial.trim()) achados.razao_social = 'Informe a razão social.';
      if (doc && !cnpjValido(doc)) achados.documento = 'CNPJ inválido — confira o número.';
    }
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) achados.email = 'E-mail inválido';
    const digitos = (t: string) => t.replace(/\D/g, '');
    if (phone.trim() && digitos(phone).length < 10) achados.phone = 'Telefone incompleto';
    if (whatsapp.trim() && digitos(whatsapp).length < 10) achados.whatsapp = 'WhatsApp incompleto';
    enderecos.forEach((a, i) => {
      const uf = (a.state ?? '').trim();
      const cep = digitos(a.zip_code ?? '');
      if (uf && uf.length !== 2) { achados.uf = 'UF tem 2 letras'; if (!achados.enderecoIndice) achados.enderecoIndice = String(i); }
      if (cep && cep.length !== 8) { achados.zip = 'CEP tem 8 dígitos'; if (!achados.enderecoIndice) achados.enderecoIndice = String(i); }
    });
    return achados;
  };

  const abrirExistente = async () => {
    if (!existenteId) return;
    try {
      onSaved(await getCustomer(existenteId));
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };

  /** CNPJ → razão social, fantasia e e-mail pela Receita (só preenche o vazio). */
  const buscarCnpj = async () => {
    if (!storeSlug || buscandoCnpj) return;
    setBuscandoCnpj(true);
    try {
      const d = await fiscalService.consultarCnpj(storeSlug, somenteDigitos(documento)) as
        Awaited<ReturnType<typeof fiscalService.consultarCnpj>> & { nome_fantasia?: string };
      if (d.nome) setRazaoSocial(d.nome);
      if (d.nome_fantasia) setNomeFantasia((v) => v || d.nome_fantasia || '');
      if (d.email) setEmail((v) => v || d.email || '');
      if (d.inscricao_estadual) setIe((v) => v || d.inscricao_estadual);
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setBuscandoCnpj(false);
    }
  };

  const handleSave = async () => {
    if (saving) return;
    const achados = validar();
    setErros(achados);
    if (achados.enderecoIndice) setSelecionado(Number(achados.enderecoIndice));
    if (Object.keys(achados).length) return;
    setSaving(true);
    try {
      const address_list = buildAddressList();
      const payload = {
        name: tipo === 'pj' ? (nomeFantasia.trim() || razaoSocial.trim()) : name,
        tipo_pessoa: tipo,
        documento: somenteDigitos(documento),
        razao_social: tipo === 'pj' ? razaoSocial.trim() : '',
        nome_fantasia: tipo === 'pj' ? nomeFantasia.trim() : '',
        inscricao_estadual: tipo === 'pj' ? ie.trim() : '',
        email: email.trim(),
        // Dígitos, nunca a máscara: quem consome isto é o WhatsApp e o
        // casamento por telefone do checkout.
        phone: telefoneParaEnvio(phone),
        whatsapp: telefoneParaEnvio(whatsapp),
        notes,
        accepts_marketing: aceitaMarketing,
        ...(address_list ? { address_list } : {}),
      };
      let salvo: StoreCustomer | undefined;
      if (isEdit && customer) {
        salvo = await updateCustomer(customer.id, payload);
      } else {
        salvo = await createCustomer(storeSlug, payload);
      }
      toast.success(isEdit ? 'Cliente atualizado' : 'Cliente criado');
      onSaved(salvo);
    } catch (e) {
      const erro = (e as { response?: { data?: { error?: { code?: string; details?: { cliente_id?: string } } } } })
        ?.response?.data?.error;
      if (erro?.code === 'cliente_existente' && erro.details?.cliente_id) {
        setExistenteId(erro.details.cliente_id);
        setErros((atual) => ({ ...atual, phone: 'Já existe um cliente com este telefone.' }));
        return;
      }
      toast.error(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const outrosVisiveis = enderecos.length > 1 || enderecoPreenchido(enderecos[0] ?? ENDERECO_VAZIO);

  return (
    <>
      <Gaveta ariaLabel={isEdit ? 'Editar cliente' : 'Novo cliente'} onClose={onClose} className="max-w-md">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-token">
          <p className="font-bold text-fg-token">{isEdit ? 'Editar cliente' : 'Novo cliente'}</p>
          <button onClick={onClose} aria-label="Fechar" className="p-2 rounded text-fg-muted-token hover:text-fg-token hover:bg-surface-2">
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        {/* QUEM está sendo editado. O formulário não dizia nada sobre a pessoa
            — os mesmos números da ficha, aqui, evitam editar às cegas. */}
        {isEdit && customer && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border-token bg-surface-2 px-6 py-3 text-xs text-fg-muted-token">
            <span className="font-semibold text-fg-token">
              {customer.pedidos_reais ?? customer.total_orders ?? 0} pedidos
            </span>
            <span className="font-semibold text-fg-token">
              {formatCurrency(customer.gasto_real ?? Number(customer.total_spent ?? 0))}
            </span>
            <span>{rotuloDeDias(customer.dias_sem_comprar).texto}</span>
            <span>cliente desde {formatDate(customer.created_at)}</span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <Segmentado
            rotulo="Tipo de cliente"
            valor={tipo}
            onChange={(v) => { setTipo(v); setErros({}); }}
            opcoes={[
              { valor: 'pf', rotulo: 'Pessoa física' },
              { valor: 'pj', rotulo: 'Pessoa jurídica' },
            ]}
          />
          {tipo === 'pf' ? (
            <>
              <Input label="Nome" value={name} error={erros.name} onChange={(e) => setName(e.target.value)} />
              <Input
                label="CPF"
                inputMode="numeric"
                value={documento}
                error={erros.documento}
                hint="Opcional — vai na nota fiscal"
                onChange={(e) => setDocumento(e.target.value)}
                onBlur={() => setDocumento(formatarDocumento(documento))}
              />
            </>
          ) : (
            <>
              <div className="flex items-end gap-2">
                <Input
                  label="CNPJ"
                  inputMode="numeric"
                  value={documento}
                  error={erros.documento}
                  className="flex-1"
                  onChange={(e) => setDocumento(e.target.value)}
                  onBlur={() => setDocumento(formatarDocumento(documento))}
                />
                <Button
                  variant="outline"
                  isLoading={buscandoCnpj}
                  disabled={!cnpjValido(somenteDigitos(documento))}
                  onClick={buscarCnpj}
                >
                  Buscar na Receita
                </Button>
              </div>
              <Input label="Razão social" value={razaoSocial} error={erros.razao_social} onChange={(e) => setRazaoSocial(e.target.value)} />
              <Input label="Nome fantasia" value={nomeFantasia} hint="É o nome que aparece no pedido" onChange={(e) => setNomeFantasia(e.target.value)} />
              <Input label="Inscrição estadual" value={ie} hint="Em branco = isento" onChange={(e) => setIe(e.target.value)} />
            </>
          )}
          <Input
            label="E-mail"
            type="email"
            value={email}
            error={erros.email}
            hint={tipo === 'pj' ? 'Recebe a nota fiscal' : undefined}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="Telefone"
            inputMode="tel"
            value={phone}
            error={erros.phone}
            hint="Usado para casar o pedido com o cadastro"
            onChange={(e) => { setPhone(e.target.value); setExistenteId(null); }}
            onBlur={() => setPhone(formatPhoneParaEdicao(telefoneParaEnvio(phone)))}
          />
          {existenteId && (
            <Button size="sm" variant="outline" onClick={abrirExistente}>
              Abrir cadastro existente
            </Button>
          )}
          <Input
            label="WhatsApp"
            inputMode="tel"
            value={whatsapp}
            error={erros.whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            onBlur={() => setWhatsapp(formatPhoneParaEdicao(telefoneParaEnvio(whatsapp)))}
          />
          <Textarea
            id="cf-notes"
            label="Notas"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          {/* Consentimento de marketing: o campo existe no backend e é a base
              legal das campanhas, mas não havia onde ler nem mudar. */}
          <div className="flex items-start justify-between gap-3 rounded-lg border border-border-token p-3 text-sm text-fg-token">
            <span>
              Aceita receber campanhas
              <span className="mt-0.5 block text-xs text-fg-muted-token">
                {customer?.marketing_opt_in_at
                  ? `Consentimento registrado em ${formatDate(customer.marketing_opt_in_at)}`
                  : 'Sem consentimento registrado'}
              </span>
            </span>
            <Switch
              ligado={aceitaMarketing}
              onMudar={setAceitaMarketing}
              rotulo="Aceita receber campanhas"
            />
          </div>

          <div className="space-y-3 border-t border-border-token pt-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className={TITULO_DE_BLOCO}>
                Endereços{outrosVisiveis ? ` (${enderecos.filter(enderecoPreenchido).length})` : ''}
              </h3>
              <Button size="xs" variant="link" onClick={novoEndereco}>
                + Novo endereço
              </Button>
            </div>

            {/* Um cartão por endereço: o que está sendo editado fica marcado e
                os campos abaixo mudam só ele. */}
            {outrosVisiveis && (
              <ul className="space-y-2" aria-label="Endereços do cliente">
                {enderecos.map((a, i) => (
                  <li
                    key={a.id ?? `novo-${i}`}
                    className={`rounded-xl border px-3 py-2 text-sm ${i === selecionado ? 'border-brand bg-surface-2' : 'border-border-token'}`}
                  >
                    <button type="button" className="block w-full text-left" onClick={() => setSelecionado(i)}>
                      <span className="flex items-center gap-2">
                        <span className="font-medium text-fg-token">{linhaDoEndereco(a) || 'Endereço novo'}</span>
                        {a.is_default && <Badge tone="brand">Padrão</Badge>}
                      </span>
                      {complementoDoEndereco(a) && (
                        <span className="block text-xs text-fg-muted-token">{complementoDoEndereco(a)}</span>
                      )}
                    </button>
                    <span className="mt-1.5 flex gap-3 text-xs">
                      {!a.is_default && (
                        <button type="button" className="font-semibold text-brand-ink hover:underline" onClick={() => tornarPadrao(i)}>
                          Tornar padrão
                        </button>
                      )}
                      {/* `text-danger` não existe no tema (a cor `danger` só tem
                          400/500/600): o "Remover" saía na cor do texto. */}
                      <button
                        type="button"
                        className="font-semibold text-danger-token hover:underline"
                        aria-label={`Remover endereço ${linhaDoEndereco(a) || i + 1}`}
                        onClick={() => remover(i)}
                      >
                        Remover
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {enderecos.length > 0 && (
              <>
                <Input
                  label="CEP"
                  inputMode="numeric"
                  value={atual.zip_code ?? ''}
                  error={erros.zip}
                  hint={buscandoCep ? 'Buscando endereço…' : (erroDoCep ?? 'Preenche rua, bairro e cidade')}
                  onChange={(e) => aoDigitarCep(e.target.value)}
                />
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <Input label="Rua" value={atual.street ?? ''} onChange={(e) => mudarCampo('street', e.target.value)} />
                  </div>
                  <Input label="Número" value={atual.number ?? ''} onChange={(e) => mudarCampo('number', e.target.value)} />
                </div>
                <Input label="Complemento" value={atual.complement ?? ''} onChange={(e) => mudarCampo('complement', e.target.value)} />
                <Input label="Bairro" value={atual.neighborhood ?? ''} onChange={(e) => mudarCampo('neighborhood', e.target.value)} />
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <Input label="Cidade" value={atual.city ?? ''} onChange={(e) => mudarCampo('city', e.target.value)} />
                  </div>
                  <Input
                    label="UF"
                    maxLength={2}
                    value={atual.state ?? ''}
                    error={erros.uf}
                    onChange={(e) => mudarCampo('state', e.target.value.toUpperCase())}
                  />
                </div>
              </>
            )}
          </div>
        </div>

        {/* Botões do kit: o "Salvar" era `bg-brand text-white` — branco sobre
            ouro não passa contraste; a tinta do ouro é `on-brand`. */}
        <div className="px-6 py-4 border-t border-border-token flex gap-2">
          <Button variant="outline" className="flex-1" onClick={onClose}>Cancelar</Button>
          <Button className="flex-1" onClick={handleSave} disabled={saving}>
            {saving ? 'Salvando...' : 'Salvar'}
          </Button>
        </div>
      </Gaveta>
    </>
  );
};

const ENDERECO_VAZIO: StoreCustomerAddress = {
  street: '', number: '', complement: '', neighborhood: '', city: '', state: '', zip_code: '', is_default: false,
};

function enderecoPreenchido(a: StoreCustomerAddress): boolean {
  return Boolean((a.street ?? '').trim() || (a.number ?? '').trim() || (a.neighborhood ?? '').trim()
    || (a.city ?? '').trim() || (a.zip_code ?? '').trim());
}

/** "Rua X, nº 9" — como a comanda escreve. */
export function linhaDoEndereco(a: StoreCustomerAddress): string {
  return [a.street?.trim(), a.number?.trim() ? `nº ${a.number.trim()}` : ''].filter(Boolean).join(', ');
}

/** Link do Google Maps para o endereço — o entregador abre direto no celular. */
export function mapaDoEndereco(a: StoreCustomerAddress): string {
  const texto = [linhaDoEndereco(a).replace('nº ', ''), a.neighborhood, a.city, a.state, a.zip_code]
    .map((v) => (v ?? '').trim()).filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(texto)}`;
}

/** "Recepção · Centro · Palmas-TO" */
export function complementoDoEndereco(a: StoreCustomerAddress): string {
  const cidade = [a.city?.trim(), a.state?.trim()].filter(Boolean).join('-');
  return [a.complement?.trim(), a.neighborhood?.trim(), cidade].filter(Boolean).join(' · ');
}

// ─── Customer Drawer ──────────────────────────────────────────────────────────

interface CustomerDrawerProps {
  customer: StoreCustomer | null;
  onClose: () => void;
  onEdit?: (customer: StoreCustomer) => void;
  /**
   * Segmento RFM (campeão, em risco, perdido…), resolvido pelo pai.
   *
   * Opcional: sem ele a ficha só não mostra o selo. Nenhuma tela deve deixar
   * de abrir porque um relatório de apoio não respondeu.
   */
  segmento?: string | null;
  /**
   * Saldo de cashback, buscado pelo PAI.
   *
   * Mesma regra do `segmento`: buscar aqui dentro faria uma consulta por ficha
   * aberta e obrigaria todo teste que monta o drawer isolado a carregar um
   * QueryClient só por causa disso — o arquivo já avisava e eu quebrei a regra
   * uma vez (05/09).
   */
  saldo?: CashbackClienteRow | null;
  /** Avisa o pai que o saldo mudou, para ele refazer a consulta. */
  onAjustado?: () => void;
  /** Excluir o cliente (o pai confirma e remove). Sem ele, o botão não aparece. */
  onDelete?: (customer: StoreCustomer) => void;
  /** Lixeira de cada endereço (o pai confirma e apaga). Sem ele, a lixeira não aparece. */
  onExcluirEndereco?: (customer: StoreCustomer, endereco: StoreCustomerAddress) => void;
}

export const CustomerDrawer: React.FC<CustomerDrawerProps> = ({
  customer, onClose, onEdit, segmento = null, saldo = null, onAjustado, onDelete, onExcluirEndereco,
}) => {
  const { storeId, storeSlug } = useStore();
  const storeQuery = storeSlug || storeId;
  const navigate = useNavigate();

  // Pedidos filtrados server-side por telefone (?customer=<phone>) — sem baixar 200.
  const customerPhone = customer?.phone || customer?.whatsapp || '';
  const ordersQuery = useCustomerOrders(storeQuery, customerPhone);

  // O segmento chega PRONTO do pai, não buscado aqui.
  //
  // Buscar o relatório de RFM dentro do drawer significaria uma consulta por
  // ficha aberta para exibir um selo — e obrigaria todo teste que monta o
  // drawer isolado a carregar um QueryClient só por causa disso. O pai já
  // busca uma vez para a página inteira.
  const orders = ordersQuery.data?.results ?? [];
  // Mesma convenção do kanban: o detalhe do pedido é um modal em `?pedido=`.
  const { openOrder } = useOrderDetailModal();

  const loadingOrders = ordersQuery.isLoading && ordersQuery.fetchStatus !== 'idle';
  // Falha ao buscar os pedidos SEM nada em cache. O histórico e os três KPIs
  // do topo saem todos daqui; sem esta guarda, a lista virava `[]` e a ficha
  // exibia "Gasto total R$ 0,00 · Pedidos 0" + "Nenhum pedido encontrado" —
  // exatamente o engano de "zeros" do incidente do Vinicius acima, só que
  // nascido de uma falha de rede/500 em vez de contador defasado. Com dado em
  // cache (falha só ao atualizar), mantém os números anteriores.
  const pedidosFalharam = ordersQuery.isError && ordersQuery.data === undefined;

  /**
   * Os indicadores saem dos MESMOS pedidos que a tabela abaixo mostra.
   *
   * Vinham de `total_orders`/`total_spent`, contadores gravados no cadastro
   * que ninguém mantém: a ficha do Vinicius dizia "0 pedidos, R$ 0,00" com o
   * pedido de R$ 36,99 listado logo abaixo, na mesma tela (04/09). Duas
   * fontes discordando na mesma janela é pior que não ter o número — quem lê
   * não sabe em qual acreditar.
   *
   * Cancelado não conta como venda; o histórico continua listando tudo,
   * porque lá o assunto é o que aconteceu, não o que a loja faturou.
   */
  const resumoDosPedidos = useMemo(() => {
    const pagos = orders.filter((o) => o.status !== 'cancelled');
    const gasto = pagos.reduce((t, o) => t + Number(o.total || 0), 0);
    return {
      pedidos: pagos.length,
      gasto,
      ticket: pagos.length ? gasto / pagos.length : 0,
    };
  }, [orders]);

  // Ajuste de saldo pela própria ficha. Antes só existia na tela de
  // Fidelidade, com o telefone digitado à mão: a ficha mostrava o número do
  // cliente e não deixava mexer nele.
  const [ajusteAberto, setAjusteAberto] = useState(false);
  // "De onde veio esse dinheiro?" — a pergunta que a ficha não respondia.
  // Fica fechado por padrão: o extrato só é buscado quando alguém pergunta.
  const [extratoAberto, setExtratoAberto] = useState(false);
  const [valorDoAjuste, setValorDoAjuste] = useState('');
  const [motivoDoAjuste, setMotivoDoAjuste] = useState('');
  const [ajustando, setAjustando] = useState(false);

  const aplicarAjuste = async (sinal: 1 | -1) => {
    const telefone = customer?.whatsapp || customer?.phone || '';
    const valor = valorDoAjuste.replace(',', '.').trim();
    // `motivo` é obrigatório no backend de propósito: crédito sem
    // justificativa é o buraco por onde some dinheiro num programa de
    // fidelidade. A trava vive aqui também para não gastar a ida ao servidor.
    if (!telefone || !valor || Number(valor) <= 0 || !motivoDoAjuste.trim() || ajustando) return;
    setAjustando(true);
    try {
      await cashbackService.ajustar(String(storeQuery), {
        phone: telefone,
        valor: sinal > 0 ? valor : `-${valor}`,
        motivo: motivoDoAjuste.trim(),
      });
      toast.success(sinal > 0 ? 'Saldo creditado' : 'Saldo debitado');
      setValorDoAjuste('');
      setMotivoDoAjuste('');
      setAjusteAberto(false);
      onAjustado?.();
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setAjustando(false);
    }
  };

  const whatsappNumber = customer?.whatsapp || customer?.phone || '';
  const cleanPhone = whatsappNumber.replace(/\D/g, '');

  if (!customer) return null;

  const enderecosDaFicha = customer.address_list ?? [];
  const estadoDoSegmento = estadoDeSegmento(segmento);

  return (
    <>
      <Gaveta ariaLabel={`Ficha de ${customer.user_name || 'cliente'}`} onClose={onClose} className="max-w-lg">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-token">
          <div className="flex items-center gap-3">
            {(() => {
              const bg = getAvatarColor(customer.user_name || customer.user_email || '');
              const initials = getInitials(customer.user_name, customer.whatsapp || customer.phone);
              return (
                <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0" style={{ backgroundColor: bg }}>
                  {initials}
                </div>
              );
            })()}
            <div>
              <p className="font-bold text-fg-token leading-tight">{customer.user_name || '—'}</p>
              <p className="text-xs text-fg-muted-token">
                Cliente desde {formatDate(customer.created_at)}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="p-2 rounded text-fg-muted-token hover:text-fg-token hover:bg-surface-2 transition-colors"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        {/* KPI strip */}
        <div className="grid grid-cols-3 divide-x divide-border-token border-b border-border-token">
          <div className="px-4 py-3 text-center">
            <p className="mb-1 text-caption text-fg-muted-token">Gasto total</p>
            <p className="text-lg font-bold tabular-nums text-fg-token">
              {pedidosFalharam ? '—' : formatCurrency(resumoDosPedidos.gasto)}
            </p>
          </div>
          <div className="px-4 py-3 text-center">
            <p className="mb-1 text-caption text-fg-muted-token">Pedidos</p>
            <p className="text-lg font-bold tabular-nums text-fg-token">
              {pedidosFalharam ? '—' : resumoDosPedidos.pedidos}
            </p>
          </div>
          <div className="px-4 py-3 text-center">
            <p className="mb-1 text-caption text-fg-muted-token">Ticket médio</p>
            <p className="text-lg font-bold tabular-nums text-fg-token">
              {pedidosFalharam ? '—' : formatCurrency(resumoDosPedidos.ticket)}
            </p>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* Contact */}
          <div className="space-y-2">
            <h3 className={TITULO_DE_BLOCO}>Contato</h3>
            <div className="rounded border border-border-token divide-y divide-border-token overflow-hidden">
              {(customer.whatsapp || customer.phone) && (
                <div className="flex items-center gap-3 px-4 py-3">
                  <PhoneIcon className="h-4 w-4 text-fg-muted-token shrink-0" />
                  <span className="text-sm text-fg-token">
                    <a
                      href={`tel:+${(customer.whatsapp || customer.phone || '').replace(/\D/g, '')}`}
                      className="hover:underline"
                    >
                      {formatPhone(customer.whatsapp || customer.phone)}
                    </a>
                  </span>
                </div>
              )}
              {customer.tipo_pessoa === 'pj' && (
                <div className="flex items-start gap-3 px-4 py-3">
                  <BuildingOffice2Icon className="h-4 w-4 mt-0.5 text-fg-muted-token shrink-0" />
                  <span className="text-sm text-fg-token">
                    {customer.razao_social}
                    <span className="block text-xs text-fg-muted-token tabular-nums">
                      {[customer.documento && `CNPJ ${formatarDocumento(customer.documento)}`,
                        customer.inscricao_estadual ? `IE ${customer.inscricao_estadual}` : 'IE isento']
                        .filter(Boolean).join(' · ')}
                    </span>
                  </span>
                </div>
              )}
              {customer.tipo_pessoa !== 'pj' && customer.documento && (
                <div className="flex items-center gap-3 px-4 py-3 text-sm text-fg-token tabular-nums">
                  <span className="w-4 text-center text-badge font-bold text-fg-muted-token">CPF</span>
                  {formatarDocumento(customer.documento)}
                </div>
              )}
              {(customer.email || publicEmail(customer.user_email)) && (
                <div className="flex items-center gap-3 px-4 py-3">
                  <EnvelopeIcon className="h-4 w-4 text-fg-muted-token shrink-0" />
                  <span className="text-sm text-fg-token">{customer.email || publicEmail(customer.user_email)}</span>
                </div>
              )}
              {customer.last_order_at && (
                <div className="flex items-center gap-3 px-4 py-3">
                  <CalendarDaysIcon className="h-4 w-4 text-fg-muted-token shrink-0" />
                  <span className="text-sm text-fg-token">
                    Último pedido {formatDistanceToNow(new Date(customer.last_order_at), { locale: ptBR, addSuffix: true })}
                  </span>
                </div>
              )}
              {estadoDoSegmento && (
                <div className="flex items-center gap-3 px-4 py-3">
                  <SparklesIcon className="h-4 w-4 text-fg-muted-token shrink-0" />
                  <span className="flex items-center gap-2 text-sm text-fg-token">
                    <SeloDeEstado tone={estadoDoSegmento.tone}>{estadoDoSegmento.rotulo}</SeloDeEstado>
                    <span className="text-fg-muted-token">{estadoDoSegmento.dica}</span>
                  </span>
                </div>
              )}
              {customer.tags?.length > 0 && (
                <div className="flex items-start gap-3 px-4 py-3">
                  <TagIcon className="h-4 w-4 text-fg-muted-token shrink-0 mt-0.5" />
                  <div className="flex flex-wrap gap-1.5">
                    {/* Etiqueta é rótulo, não estado: verde aqui dizia "tudo
                        certo" sobre uma palavra qualquer. */}
                    {customer.tags.map(tag => (
                      <Badge key={tag} tone="neutral">{tag}</Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Endereços — todos, com o padrão marcado. A ficha não mostrava
              nenhum: para conferir onde entregar era preciso abrir a edição. */}
          {enderecosDaFicha.length > 0 && (
            <div className="space-y-2">
              <h3 className={TITULO_DE_BLOCO}>Endereços ({enderecosDaFicha.length})</h3>
              <ul className="rounded border border-border-token divide-y divide-border-token overflow-hidden">
                {enderecosDaFicha.map((a, i) => (
                  <li key={a.id ?? i} className="flex items-start gap-3 px-4 py-3">
                    <MapPinIcon className="h-4 w-4 text-fg-muted-token shrink-0 mt-0.5" />
                    <span className="text-sm text-fg-token">
                      <span className="flex items-center gap-2">
                        <a
                          href={mapaDoEndereco(a)}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:underline"
                          title="Abrir no mapa"
                        >
                          {linhaDoEndereco(a) || '—'}
                        </a>
                        {a.is_default && <Badge tone="brand">Padrão</Badge>}
                      </span>
                      {complementoDoEndereco(a) && (
                        <span className="block text-xs text-fg-muted-token">{complementoDoEndereco(a)}</span>
                      )}
                    </span>
                    {onExcluirEndereco && (
                      <button
                        type="button"
                        onClick={() => onExcluirEndereco(customer, a)}
                        aria-label={`Excluir endereço ${linhaDoEndereco(a) || i + 1}`}
                        title="Excluir endereço"
                        className="ml-auto -my-1 shrink-0 rounded-lg p-2 text-fg-muted-token hover:bg-surface-2 hover:text-danger-token focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Cashback — sempre presente enquanto a loja usa o programa.
              Escondê-lo com saldo zero deixava "cliente sem saldo" e "a loja
              não tem cashback" com exatamente a mesma cara — e o telefone
              gravado em outra grafia (com/sem o nono dígito) cai no mesmo
              zero, o que fazia a ficha mentir em silêncio. */}
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className={TITULO_DE_BLOCO}>Cashback</h3>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setExtratoAberto((v) => !v)}
                  className="text-xs font-semibold text-brand-ink hover:underline"
                >
                  De onde veio
                </button>
                <button
                  type="button"
                  onClick={() => setAjusteAberto((v) => !v)}
                  className="text-xs font-semibold text-brand-ink hover:underline"
                >
                  Ajustar saldo
                </button>
              </div>
            </div>
            <div className="rounded border border-border-token px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-lg font-bold text-brand-ink">
                  {formatCurrency(saldo?.saldo ?? 0)}
                </span>
                {saldo && Number(saldo.saldo) > 0 && (
                  <span className="text-xs text-fg-muted-token">
                    {saldo.dias_para_vencer === 0
                      ? 'vence hoje'
                      : `vence em ${saldo.dias_para_vencer} dia${saldo.dias_para_vencer > 1 ? 's' : ''}`}
                  </span>
                )}
              </div>
              {saldo && (Number(saldo.saldo_carteira) > 0 || saldo.cupons_entrega > 0) && (
                <p className="mt-1.5 text-xs text-fg-muted-token">
                  {Number(saldo.saldo_carteira) > 0 && (
                    // O comprado separado do concedido: são dinheiros
                    // diferentes e só um deles a loja ainda deve.
                    <>{formatCurrency(saldo.saldo_carteira)} são de carteira comprada</>
                  )}
                  {Number(saldo.saldo_carteira) > 0 && saldo.cupons_entrega > 0 && ' · '}
                  {saldo.cupons_entrega > 0 && (
                    <>{saldo.cupons_entrega} entrega{saldo.cupons_entrega > 1 ? 's' : ''} grátis</>
                  )}
                </p>
              )}

              {/* Montado só depois do clique: assim a consulta acontece uma
                  vez, quando alguém realmente pergunta. */}
              {extratoAberto && customerPhone && (
                <ExtratoDeCashback storeSlug={String(storeQuery)} telefone={customerPhone} />
              )}

              {ajusteAberto && (
                <div className="mt-3 space-y-2 border-t border-border-token pt-3">
                  <div className="grid grid-cols-3 gap-2">
                    <Input
                      label="Valor"
                      inputMode="decimal"
                      placeholder="10,00"
                      value={valorDoAjuste}
                      onChange={(e) => setValorDoAjuste(e.target.value)}
                    />
                    <div className="col-span-2">
                      <Input
                        label="Motivo"
                        placeholder="cortesia pelo atraso"
                        value={motivoDoAjuste}
                        onChange={(e) => setMotivoDoAjuste(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" isLoading={ajustando} onClick={() => aplicarAjuste(1)}>
                      Creditar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      isLoading={ajustando}
                      onClick={() => aplicarAjuste(-1)}
                    >
                      Debitar
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Order history */}
          <div className="space-y-2">
            <h3 className={TITULO_DE_BLOCO}>Histórico de pedidos</h3>
            {!customerPhone ? (
              <EmptyState
                className="rounded-lg border border-dashed border-border-token py-8"
                icone={<PhoneIcon className="h-7 w-7" />}
                titulo="Cliente sem telefone"
               
              />
            ) : loadingOrders ? (
              <Skeleton count={3} className="h-8" />
            ) : pedidosFalharam ? (
              <FalhaAoCarregar
                titulo="Não foi possível carregar os pedidos"
                onTentarDeNovo={() => ordersQuery.refetch()}
              />
            ) : orders.length === 0 ? (
              <EmptyState
                className="rounded-lg border border-dashed border-border-token py-8"
                icone={<ShoppingBagIcon className="h-7 w-7" />}
                titulo="Nenhum pedido encontrado"
                descricao="Nenhum pedido com o telefone deste cliente."
              />
            ) : (
              <Tabela<(typeof orders)[number]>
                itens={orders.slice(0, 15)}
                chave={(o) => String(o.id)}
                rotuloDaLinha={(o) => `Abrir pedido ${o.order_number}`}
                // Abre o MESMO modal de detalhe do kanban (`?pedido=<id>`): o
                // dono clicava na linha esperando ver itens e frete e não
                // acontecia nada.
                onAbrir={(o) => openOrder(String(o.id))}
                colunas={[
                  {
                    chave: 'numero',
                    cabecalho: 'Pedido',
                    render: (o) => (
                      <span className="font-mono text-xs font-semibold">#{o.order_number}</span>
                    ),
                  },
                  {
                    chave: 'data',
                    cabecalho: 'Data',
                    classe: 'max-sm:hidden',
                    render: (o) => (
                      <span className="text-xs text-fg-muted-token">{formatDate(o.created_at)}</span>
                    ),
                  },
                  {
                    chave: 'status',
                    cabecalho: 'Status',
                    render: (o) => {
                      const estado = estadoDePedido(o.status);
                      return <SeloDeEstado tone={estado.tone}>{estado.rotulo}</SeloDeEstado>;
                    },
                  },
                  {
                    chave: 'total',
                    cabecalho: 'Total',
                    alinhamento: 'direita',
                    render: (o) => <span className="font-bold tabular-nums">{formatCurrency(o.total)}</span>,
                  },
                ]}
              />
            )}
          </div>

          {/* Notes */}
          {customer.notes && (
            <div className="space-y-2">
              <h3 className={TITULO_DE_BLOCO}>Observações</h3>
              <p className="text-sm text-fg-muted-token bg-surface-2 rounded p-4 leading-relaxed">
                {customer.notes}
              </p>
            </div>
          )}
        </div>

        {/* Rodapé: a ação destrutiva fica à parte, à esquerda e sem moldura.
            "Excluir" entre dois botões dourados (27/10) era o botão mais
            fácil de acertar sem querer. */}
        <div className="px-6 py-4 border-t border-border-token flex items-center gap-2">
          {onDelete && (
            <Button
              variant="ghost"
              size="sm"
              className="mr-auto text-[var(--danger)] hover:bg-[var(--danger-soft)]"
              leftIcon={<TrashIcon className="h-4 w-4" />}
              onClick={() => onDelete(customer)}
            >
              Excluir
            </Button>
          )}
          {onEdit && (
            <Button
              variant="outline"
              className={cn('justify-center', !onDelete && 'mr-auto')}
              leftIcon={<PencilSquareIcon className="h-4 w-4" />}
              // A ficha fica aberta por baixo: salvar volta para ela já atualizada.
              onClick={() => onEdit(customer)}
            >
              Editar
            </Button>
          )}
          {cleanPhone && (
            <Button
              className="justify-center"
              leftIcon={<ChatBubbleLeftRightIcon className="h-4 w-4" />}
              onClick={() => {
                onClose();
                // Rota viva do inbox; WhatsAppInboxPage lê `?search` (não `?phone`).
                navigate(`/inbox/whatsapp?search=${cleanPhone}`);
              }}
            >
              Conversar no WhatsApp
            </Button>
          )}
        </div>
      </Gaveta>
    </>
  );
};

// ─── Sub-components ───────────────────────────────────────────────────────────


// ─── Main Component ───────────────────────────────────────────────────────────

export const CustomersPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { storeId, storeSlug } = useStore();

  const pageParam = parseInt(searchParams.get('page') ?? '1', 10);
  const page = Math.max(1, pageParam);

  const setPage = (p: number) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (p > 1) next.set('page', String(p)); else next.delete('page');
      return next;
    });
  };

  // A busca nasce da URL: é o que faz o link do relatório ("Fulana, em risco")
  // chegar aqui JÁ filtrado. Sem isso o link cai na lista inteira e a pessoa
  // apontada some no meio da base — o dono procura na mão de novo, que é
  // exatamente o trabalho que o link deveria ter eliminado.
  //
  // De quebra, o filtro passa a sobreviver ao F5 e a ser compartilhável.
  const [search, setSearch] = useState(() => buscaInicialDaUrl(searchParams));
  const debouncedSearch = useDebounce(search.trim(), 400);

  // Espelha o termo na URL depois do debounce — não a cada tecla, senão o
  // histórico do navegador vira uma entrada por letra digitada.
  useEffect(() => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (debouncedSearch) next.set('busca', debouncedSearch);
      else next.delete('busca');
      return next;
    }, { replace: true });
  }, [debouncedSearch, setSearchParams]);

  const storeQuery = storeSlug || storeId;

  // Exporta o que está na tela: a aba e a busca vão junto.
  const [exportando, setExportando] = useState(false);
  const exportar = async () => {
    if (!storeQuery) return;
    setExportando(true);
    try {
      const params: { store: string; search?: string; segmento?: string } = { store: storeQuery };
      if (debouncedSearch) params.search = debouncedSearch;
      const seg = segmentoDaUrl(searchParams);
      if (seg !== 'todos') params.segmento = seg;
      downloadBlob(await exportarClientes(params), `clientes-${params.segmento ?? 'todos'}.csv`);
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setExportando(false);
    }
  };

  // Aba de segmento na URL, como a busca: o link "107 em risco" do topo
  // chega aqui já filtrado e sobrevive ao F5.
  const segmento = segmentoDaUrl(searchParams);
  const mudarSegmento = (s: Segmento) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (s === 'todos') next.delete('segmento'); else next.set('segmento', s);
      next.delete('page');
      return next;
    });
  };

  // Lista paginada + busca server-side (count/results vêm do backend).
  const customersQuery = useCustomers(
    storeQuery, debouncedSearch, page, PAGE_SIZE, segmento === 'todos' ? undefined : segmento,
  );

  const customers = customersQuery.data?.results ?? [];
  const totalCount = customersQuery.data?.count ?? 0;

  // KPIs agregados pelo backend (sem reduce/filter sobre a página).
  const statsQuery = useCustomerStats(storeQuery);
  const kpis = {
    total: statsQuery.data?.total ?? 0,
    active: statsQuery.data?.active ?? 0,
    withOrders: statsQuery.data?.with_orders ?? 0,
    totalRevenue: Number(statsQuery.data?.total_revenue ?? 0),
  };

  // Os segmentos são o que transforma a lista em ferramenta de reengajamento:
  // "12 em risco, 30 a 45 dias sem comprar" dá para agir hoje; "2.386
  // cadastrados" não.
  const insights = useMemo(
    () => insightsDeClientes(statsQuery.data?.segmentos),
    [statsQuery.data?.segmentos]
  );

  // Erro isolado da seção de KPIs: sem isto, uma falha do endpoint de stats
  // deixava os cards com zeros ("Total 0", "Receita total R$ 0,00"), enganando
  // o lojista a achar que perdeu todos os clientes/faturamento. Só tratamos como
  // falha quando NÃO há dado em cache — com cache, mantemos os números anteriores.
  const statsFailed = statsQuery.isError && statsQuery.data === undefined;

  useEffect(() => {
    if (customersQuery.error) toast.error(getErrorMessage(customersQuery.error));
  }, [customersQuery.error]);

  const refreshing = customersQuery.isFetching || statsQuery.isFetching;
  const refresh = () => {
    customersQuery.refetch();
    statsQuery.refetch();
  };

  const navigate = useNavigate();
  const [selectedCustomer, setSelectedCustomer] = useState<StoreCustomer | null>(null);
  /**
   * A ficha tem endereço: `?cliente=<id>`. Link colado no WhatsApp, vindo de um
   * relatório ou de um pedido abre a pessoa direto, e o "voltar" do navegador
   * fecha a ficha em vez de sair da página.
   */
  const abrirFicha = useCallback((c: StoreCustomer | null) => {
    setSelectedCustomer(c);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (c) next.set('cliente', c.id); else next.delete('cliente');
      return next;
    });
  }, [setSearchParams]);
  const clienteDaUrl = searchParams.get('cliente');
  useEffect(() => {
    if (!clienteDaUrl) { setSelectedCustomer(null); return; }
    if (selectedCustomer?.id === clienteDaUrl) return;
    const lista = (customersQuery.data as { results?: StoreCustomer[] } | undefined)?.results ?? [];
    const naLista = lista.find((c) => c.id === clienteDaUrl);
    if (naLista) { setSelectedCustomer(naLista); return; }
    getCustomer(clienteDaUrl).then(setSelectedCustomer).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clienteDaUrl]);

  const [ConfirmDialog, confirmar] = useConfirm();
  const excluirCliente = useCallback(async (c: StoreCustomer) => {
    const ok = await confirmar({
      title: `Excluir ${c.user_name || 'este cliente'}?`,
      message: 'Sai da lista de clientes da loja, junto com os endereços salvos. Pedidos, cashback e fidelidade continuam no histórico.',
      confirmText: 'Excluir cliente',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await deleteCustomer(c.id);
      toast.success('Cliente excluído');
      abrirFicha(null);
      customersQuery.refetch();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmar, abrirFicha]);
  const excluirEndereco = useCallback(async (c: StoreCustomer, endereco: StoreCustomerAddress) => {
    const ok = await confirmar({
      title: 'Excluir este endereço?',
      message: [linhaDoEndereco(endereco), complementoDoEndereco(endereco)].filter(Boolean).join(' · ') || 'Endereço sem rua',
      // A ficha já tem um "Excluir" — o do cliente inteiro.
      confirmText: 'Excluir endereço',
      variant: 'danger',
    });
    if (!ok || !endereco.id) return;
    try {
      const atualizado = await excluirEnderecoDoCliente(c.id, endereco.id);
      setSelectedCustomer(atualizado);
      toast.success('Endereço excluído');
      customersQuery.refetch();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmar]);
  // RFM buscado UMA vez para a página, e só quando existe ficha aberta: é o
  // único lugar que usa o segmento, e a lista não deve pagar a consulta.
  const rfm = useAnalyticsReport<RfmReport>(
    'rfm', PERIODO_DO_SEGMENTO, Boolean(selectedCustomer),
  );
  // O cashback vinha só na tela de Fidelidade: para saber o saldo de alguém o
  // dono saía da ficha, abria outra página e procurava o telefone na lista.
  const saldoQuery = useSaldoDoCliente(
    storeSlug ?? storeId,
    selectedCustomer?.whatsapp || selectedCustomer?.phone || null,
  );
  const saldoDoSelecionado = saldoQuery.data ?? null;

  const segmentoDoSelecionado = segmentoPorTelefone(
    rfm.data?.customers ?? [],
    selectedCustomer?.phone || selectedCustomer?.whatsapp || '',
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<StoreCustomer | null>(null);

  if (customersQuery.isLoading) return <PageLoading />;

  return (
    <>
    <PageShell
      titulo="Clientes"
      acoes={
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            aria-label="Atualizar clientes"
            className="w-10 px-0"
            onClick={refresh}
            disabled={refreshing}
          >
            <ArrowPathIcon className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          </Button>
          <Button variant="outline" onClick={exportar} disabled={exportando || !storeQuery}>
            {exportando ? 'Exportando…' : 'Exportar'}
          </Button>
          <Button onClick={() => { setEditingCustomer(null); setFormOpen(true); }}>
            Novo cliente
          </Button>
        </div>
      }
      filtros={
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            className="w-72 max-sm:w-full"
            placeholder="Buscar por nome, e-mail ou telefone…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              if (page !== 1) setPage(1);
            }}
          />
          <PeriodChips<Segmento>
            ariaLabel="Grupo de clientes"
            options={abasDeSegmento(statsQuery.data?.segmentos)}
            value={segmento}
            onChange={mudarSegmento}
          />
        </div>
      }
    >

      {/* ── KPIs ── */}
      {statsFailed ? (
        <FalhaAoCarregar
          titulo="Não foi possível carregar os indicadores"
          descricao="Os totais de clientes e receita não puderam ser carregados. Tente novamente."
          onTentarDeNovo={refresh}
        />
      ) : (
        // Sem tom: nenhum destes números pede ação sozinho. O dourado em
        // "Ativos" e "Receita" era cor por métrica, não informação.
        <KpiGrid
          itens={[
            { label: 'Total', value: kpis.total, definicao: 'cadastros nesta loja, comprando ou não' },
            { label: 'Ativos', value: kpis.active, definicao: 'cadastro habilitado a pedir' },
            { label: 'Com pedidos', value: kpis.withOrders, definicao: 'já fizeram ao menos uma compra' },
            {
              label: 'Receita total',
              value: formatCurrency(kpis.totalRevenue),
              definicao: 'soma dos pedidos pagos de todos os clientes',
            },
          ]}
        />
      )}

      {insights.length > 0 && (
        <InsightList
          titulo="Sua base agora"
         
          tom={insights.some((i) => i.direcao === 'baixa') ? 'alerta' : 'neutro'}
          itens={insights.map((i) => ({
            direcao: i.direcao,
            titulo: i.titulo,
            valor: i.valor,
            recomendacao: i.recomendacao,
            // "107 em risco" abre a aba com os 107 — antes mandava criar
            // cupom sem mostrar para quem, e o número morria em texto.
            acao:
              i.chave === 'saudavel'
                ? undefined
                : { rotulo: 'Ver quem são', onClick: () => mudarSegmento(i.chave as Segmento) },
          }))}
        />
      )}

      <Tabela<(typeof customers)[number]>
        itens={customers}
        chave={(c) => String(c.id)}
        rotuloDaLinha={(c) => `Abrir ${c.user_name || 'cliente'}`}
        onAbrir={abrirFicha}
        carregando={customersQuery.isFetching}
        vazio={{
          titulo: segmento !== 'todos' ? 'Ninguém neste grupo' : 'Nenhum cliente encontrado',
          descricao: debouncedSearch
            ? `Nenhum cadastro bate com "${debouncedSearch}". Confira a grafia ou busque pelo telefone.`
            : segmento !== 'todos'
              ? (regraDoSegmento(statsQuery.data?.segmentos, segmento) ?? '')
              : 'Clientes entram aqui no primeiro pedido, ou pelo botão Novo cliente.',
          icone: <UserGroupIcon className="h-8 w-8" />,
        }}
        paginacao={{
          pagina: page,
          porPagina: PAGE_SIZE,
          total: totalCount,
          onPagina: setPage,
          rotulo: 'clientes',
        }}
        colunas={[
          {
            chave: 'cliente',
            cabecalho: 'Cliente',
            render: (c) => (
              <div className="flex items-center gap-3">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: getAvatarColor(c.user_name || c.user_email || '') }}
                >
                  {getInitials(c.user_name, c.whatsapp || c.phone)}
                </div>
                <div className="min-w-0">
                  <p className="flex items-center gap-2 truncate font-semibold text-fg-token">
                    <span className="truncate">{c.user_name || '—'}</span>
                    {!c.is_active && (
                      <SeloDeEstado tone={estadoDeCliente(c.is_active).tone}>{estadoDeCliente(c.is_active).rotulo}</SeloDeEstado>
                    )}
                  </p>
                  <p className="flex items-center gap-1.5 truncate text-xs text-fg-muted-token tabular-nums">
                    {(c.whatsapp || c.phone) && <PhoneIcon className="h-3 w-3 shrink-0" aria-hidden />}
                    {c.whatsapp || c.phone ? formatPhone(c.whatsapp || c.phone) : (c.email || publicEmail(c.user_email) || '')}
                    {c.tipo_pessoa === 'pj' && c.documento && (
                      <span className="flex items-center gap-1"><BuildingOffice2Icon className="h-3 w-3 shrink-0" aria-hidden />{formatarDocumento(c.documento)}</span>
                    )}
                  </p>
                </div>
              </div>
            ),
          },
          {
            // Ritmo: a distância do último pedido, em barra. Quem está no
            // vermelho é quem recebe mensagem hoje — a barra acha em um olhar.
            chave: 'sem_comprar',
            cabecalho: 'Ritmo',
            classe: 'max-md:hidden w-[220px]',
            render: (c) => {
              const ritmo = ritmoDoCliente(c.dias_sem_comprar, c.intervalo_de_costume);
              if (!ritmo) return <span className="text-xs text-fg-muted-token">Nunca comprou</span>;
              const cor = ritmo.tom === 'perigo' ? 'bg-danger-token' : ritmo.tom === 'atencao' ? 'bg-warning-token' : 'bg-success-token';
              const texto = ritmo.tom === 'perigo' ? 'text-danger-token' : ritmo.tom === 'atencao' ? 'text-warning-token' : 'text-success-token';
              return (
                <div className="flex flex-col gap-1" title={`Último pedido: ${formatDate(c.last_order_at)}`}>
                  <span className="flex items-baseline gap-2 text-xs">
                    <span className={`font-semibold ${texto}`}>{ritmo.rotulo}</span>
                    <span className="text-fg-muted-token tabular-nums">
                      {c.dias_sem_comprar}d{c.intervalo_de_costume ? ` · pede a cada ${c.intervalo_de_costume}d` : ''}
                    </span>
                  </span>
                  {/* O traço no meio é o dia em que ele costuma pedir. */}
                  <span className="relative h-1.5 w-full overflow-hidden rounded-pill bg-surface-2" aria-hidden>
                    <span className={`block h-full rounded-pill ${cor}`} style={{ width: `${ritmo.pct}%` }} />
                    {c.intervalo_de_costume ? <span className="absolute inset-y-0 left-1/2 w-px bg-fg-muted-token" /> : null}
                  </span>
                </div>
              );
            },
          },
          {
            chave: 'pedidos',
            cabecalho: 'Pedidos',
            alinhamento: 'direita',
            classe: 'max-lg:hidden',
            // Campos derivados dos pedidos: os contadores gravados por signal
            // divergiram em 12 dos 78 clientes da Cê Saladas. `??` e não `||`.
            render: (c) => <span className="tabular-nums text-fg-token">{c.pedidos_reais ?? c.total_orders ?? 0}</span>,
          },
          {
            chave: 'gasto',
            cabecalho: 'Gasto total',
            alinhamento: 'direita',
            classe: 'max-lg:hidden',
            render: (c) => {
              const gasto = c.gasto_real ?? Number(c.total_spent ?? 0);
              // Ouro, não verde: gasto alto não é estado, é o cliente que vale mais.
              return (
                <span className={`font-bold tabular-nums ${Number(gasto) > 500 ? 'text-brand-ink' : 'text-fg-token'}`}>
                  {formatCurrency(gasto)}
                </span>
              );
            },
          },
          {
            chave: 'perfil',
            cabecalho: 'Perfil',
            alinhamento: 'centro',
            classe: 'max-lg:hidden',
            render: (c) => {
              const perfil = rotuloDePerfil(c.perfil);
              return (
                <Badge tone={c.perfil === 'vip' ? 'success' : 'neutral'} title={perfil.definicao}>
                  {perfil.texto}
                </Badge>
              );
            },
          },
          {
            chave: 'acoes',
            cabecalho: '',
            alinhamento: 'direita',
            render: (c) => {
              const tel = (c.whatsapp || c.phone || '').replace(/\D/g, '');
              return (
                // Uma ação na linha: chamar. O resto fica no ⋯.
                <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                  {tel && (
                    <Button size="xs" variant="outline" leftIcon={<ChatBubbleLeftRightIcon className="h-3.5 w-3.5" />}
                      onClick={() => navigate(`/inbox/whatsapp?search=${tel}`)}>
                      Chamar
                    </Button>
                  )}
                  <RowActions
                    rotulo={`Ações de ${c.user_name || 'cliente'}`}
                    acoes={[
                      { rotulo: 'Ver detalhes', onClick: () => abrirFicha(c) },
                      { rotulo: 'Editar', onClick: () => { setEditingCustomer(c); setFormOpen(true); } },
                      { rotulo: 'Falar no WhatsApp', desabilitada: !tel, onClick: () => navigate(`/inbox/whatsapp?search=${tel}`) },
                      { rotulo: 'Excluir', onClick: () => excluirCliente(c) },
                    ]}
                  />
                </div>
              );
            },
          },
        ]}
      />

    </PageShell>

    {ConfirmDialog}
    <CustomerDrawer
      customer={selectedCustomer}
      onClose={() => abrirFicha(null)}
      onDelete={excluirCliente}
      onExcluirEndereco={excluirEndereco}
      onEdit={(c) => { setEditingCustomer(c); setFormOpen(true); }}
      segmento={segmentoDoSelecionado}
      saldo={saldoDoSelecionado}
      // O crédito acabou de ser lançado: sem refazer a consulta o bloco
      // continuaria mostrando o saldo de antes do ajuste.
      onAjustado={() => saldoQuery.refetch()}
    />
    {formOpen && (
      <CustomerFormDrawer
        storeSlug={storeSlug ?? storeId ?? undefined}
        customer={editingCustomer}
        onClose={() => setFormOpen(false)}
        onSaved={(salvo) => {
          setFormOpen(false);
          // A ficha que estava aberta mostra o que acabou de ser salvo, sem
          // fechar e procurar o cliente de novo na lista.
          if (salvo) {
            setSelectedCustomer((aberto) => (aberto && aberto.id === salvo.id ? { ...aberto, ...salvo } : aberto));
          }
          customersQuery.refetch();
          statsQuery.refetch();
        }}
      />
    )}

    {/* O MESMO modal do kanban. A linha do histórico na ficha abre por
        `?pedido=<id>`; sem renderizar o modal aqui, o clique só mexeria na
        URL e nada apareceria. */}
    <OrderDetailModal />
    </>
  );
};

export default CustomersPage;
