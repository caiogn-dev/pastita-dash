import React, { useState } from 'react';
import { XMarkIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { Button, Badge, Input, Textarea, Switch, Segmentado, Gaveta } from '../../components/ui';
import { rotuloDeDias } from './rotulosDeCrm';
import { getErrorMessage } from '../../services';
import { StoreCustomer, StoreCustomerAddress, createCustomer, getCustomer, updateCustomer } from '../../services/storesApi';
import { formatCurrency, formatPhone, formatPhoneForWhatsApp } from '../../utils/formatters';
import { buscarCep } from '../../services/cep';
import { fiscalService } from '../../services/fiscal';
import { cnpjValido, cpfValido, formatarDocumento, somenteDigitos } from '../../utils/documento';
import { ENDERECO_VAZIO, complementoDoEndereco, enderecoPreenchido, linhaDoEndereco } from './enderecoDoCliente';
import { TITULO_DE_BLOCO, formatDate } from './formatoDeClientes';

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
