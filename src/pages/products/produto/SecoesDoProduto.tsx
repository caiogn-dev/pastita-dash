/**
 * As seções da página do produto. Eram as 7 abas do modal (Básico, Preços,
 * Estoque, Variantes, Mídia, Google, Nutricional): numa página, viram seções
 * que se lê de cima a baixo — nada some atrás de uma aba, e o erro de
 * validação é um lugar com âncora, não uma aba pintada.
 *
 * Campos do kit (`Campo`, `Input`, `Select`, `CampoDeDinheiro`,
 * `EnvioDeImagem`): rótulo ligado ao campo, erro embaixo, mesma altura.
 */
import React, { lazy, Suspense } from 'react';

import {
  CampoDeDinheiro,
  Campo,
  ChoiceCards,
  EnvioDeImagem,
  EsqueletoDe,
  Input,
  Select,
  StringListField,
  Textarea,
} from '../../../components/ui';
import VariantsManager from '../../../components/products/VariantsManager';
import type {
  CustomField,
  StoreCategory,
  StoreProduct,
  StoreProductInput,
  StoreProductType,
} from '../../../services/storesApi';
import { cn } from '../../../utils/cn';
import { formatCurrency, formatPercent } from '../../../utils/formatters';
import DescriptionEditor from '../DescriptionEditor';
import LigaDesliga from '../LigaDesliga';
import MelhorarComIa from '../MelhorarComIa';
import RegrasDeVendaCampos from '../RegrasDeVendaCampos';
import { SelosDoProduto, gravarSelos, lerSelos } from '../SelosDoProduto';
import { itensInclusos } from '../formularioDoProduto';
import type { AbaDoProduto, ErroDeProduto } from '../validarProduto';
import { PREFIXO_DA_SECAO } from './partesDoProduto';

// Lazy: a receita é a seção menos usada e puxa o cliente de nutrição inteiro.
const ReceitaDoProduto = lazy(() => import('../../nutrition/ReceitaDoProduto'));

/** Uma seção: título, fio em cima, sem caixa (DIRECAO: seção = espaço + fio). */
export const Secao: React.FC<{ id: AbaDoProduto; titulo: string; children: React.ReactNode; className?: string }> = ({
  id,
  titulo,
  children,
  className,
}) => (
  <section
    id={`${PREFIXO_DA_SECAO}${id}`}
    aria-labelledby={`${PREFIXO_DA_SECAO}${id}-titulo`}
    className={cn('scroll-mt-4 border-t border-border-token pt-6 first:border-t-0 first:pt-0', className)}
  >
    <h2 id={`${PREFIXO_DA_SECAO}${id}-titulo`} className="mb-4 text-lead font-semibold text-fg-token">
      {titulo}
    </h2>
    <div className="flex flex-col gap-4">{children}</div>
  </section>
);

interface PropsDaSecao {
  form: StoreProductInput;
  mudar: (patch: Partial<StoreProductInput>) => void;
  erros: ErroDeProduto[];
}

const erroDe = (erros: ErroDeProduto[], campo: string) => erros.find((e) => e.campo === campo)?.mensagem ?? null;

// ─── Campos do tipo de produto ──────────────────────────────────────────────

const CampoDoTipo: React.FC<{ campo: CustomField; valor: unknown; onMudar: (v: unknown) => void }> = ({ campo, valor, onMudar }) => {
  switch (campo.type) {
    case 'select':
      return (
        <Select
          rotulo={campo.label}
          vazio="Selecione…"
          opcoes={(campo.options ?? []).map((o) => ({ valor: o.value, rotulo: o.label }))}
          valor={String(valor ?? '')}
          onMudar={onMudar}
          required={campo.required}
        />
      );
    case 'multiselect': {
      // Botões que ligam e desligam (aria-pressed) no lugar de caixinhas nativas.
      const marcados = Array.isArray(valor) ? (valor as string[]) : [];
      return (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="text-sm font-medium text-fg-token">{campo.label}</legend>
          <div className="flex flex-wrap gap-2">
            {(campo.options ?? []).map((o) => {
              const ligado = marcados.includes(o.value);
              return (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={ligado}
                  onClick={() => onMudar(ligado ? marcados.filter((v) => v !== o.value) : [...marcados, o.value])}
                  className={cn(
                    'min-h-10 rounded-pill border px-3 text-body transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                    ligado ? 'border-transparent bg-brand-soft font-medium text-brand-ink' : 'border-border-token text-fg-muted-token hover:text-fg-token',
                  )}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
        </fieldset>
      );
    }
    case 'boolean':
      return <LigaDesliga rotulo={campo.label} ligado={Boolean(valor)} onMudar={onMudar} />;
    case 'number':
      return (
        <Campo rotulo={campo.label} obrigatorio={campo.required}>
          <Input
            type="number"
            value={Number(valor) || ''}
            onChange={(e) => onMudar(Number(e.target.value))}
            min={campo.min}
            max={campo.max}
            step={campo.step || 1}
            placeholder={campo.placeholder}
          />
        </Campo>
      );
    case 'textarea':
      return (
        <Textarea
          label={campo.label}
          value={String(valor ?? '')}
          onChange={(e) => onMudar(e.target.value)}
          rows={campo.rows || 3}
          placeholder={campo.placeholder}
          required={campo.required}
        />
      );
    case 'color':
      return (
        <Campo rotulo={campo.label}>
          <Input type="color" value={String(valor || '#000000')} onChange={(e) => onMudar(e.target.value)} />
        </Campo>
      );
    default:
      return (
        <Campo rotulo={campo.label} obrigatorio={campo.required}>
          <Input value={String(valor ?? '')} onChange={(e) => onMudar(e.target.value)} placeholder={campo.placeholder} />
        </Campo>
      );
  }
};

// ─── Básico ─────────────────────────────────────────────────────────────────

export const SecaoBasico: React.FC<PropsDaSecao & {
  categorias: StoreCategory[];
  tipos: StoreProductType[];
  sugestoesDeSelos: string[];
  nomeRef?: React.Ref<HTMLInputElement>;
}> = ({ form, mudar, erros, categorias, tipos, sugestoesDeSelos, nomeRef }) => {
  const tipo = form.product_type ? tipos.find((t) => t.id === form.product_type) ?? null : null;
  return (
    <Secao id="basic" titulo="Básico">
      <Campo rotulo="Nome" obrigatorio erro={erroDe(erros, 'name')}>
        <Input
          ref={nomeRef}
          value={form.name}
          onChange={(e) => mudar({ name: e.target.value })}
          placeholder="Ex.: Rondelli 4 queijos"
        />
      </Campo>

      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          rotulo="Categoria"
          vazio="Sem categoria"
          opcoes={categorias.map((c) => ({ valor: c.id, rotulo: c.name }))}
          valor={form.category ?? ''}
          onMudar={(v) => mudar({ category: v || null })}
        />
        {tipos.length > 0 && (
          <Select
            rotulo="Tipo de produto"
            vazio="Sem tipo"
            opcoes={tipos.map((t) => ({ valor: t.id, rotulo: `${t.icon ?? ''} ${t.name}`.trim() }))}
            valor={form.product_type ?? ''}
            onMudar={(v) => mudar({ product_type: v || null, type_attributes: {} })}
          />
        )}
      </div>

      {tipo && tipo.custom_fields.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {tipo.custom_fields.map((campo) => (
            <CampoDoTipo
              key={campo.name}
              campo={campo}
              valor={form.type_attributes?.[campo.name] ?? campo.default_value ?? ''}
              onMudar={(v) => mudar({ type_attributes: { ...form.type_attributes, [campo.name]: v } })}
            />
          ))}
        </div>
      )}

      <Campo rotulo="Descrição curta" extra={`${(form.short_description ?? '').length}/200`}>
        <Input
          value={form.short_description ?? ''}
          onChange={(e) => mudar({ short_description: e.target.value })}
          maxLength={200}
          placeholder="Uma linha que aparece no card"
        />
      </Campo>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-fg-token">Descrição completa</span>
        <DescriptionEditor
          value={form.description ?? ''}
          onChange={(description) => mudar({ description })}
          rows={5}
          placeholder={'Massa artesanal de *500g*, serve _2 pessoas_.\n\nAcompanha:\n- Molho da casa\n- Queijo ralado'}
        />
        <MelhorarComIa
          nome={form.name || ''}
          descricao={form.description || ''}
          categoria={categorias.find((c) => c.id === form.category)?.name}
          onUsar={({ descricao, descricao_curta }) =>
            mudar({ description: descricao, short_description: descricao_curta || form.short_description })
          }
        />
      </div>

      <SelosDoProduto
        value={lerSelos(form.attributes)}
        onChange={(selos) => mudar({ attributes: gravarSelos(form.attributes, selos) })}
        sugestoes={sugestoesDeSelos}
      />

      <StringListField
        label="O que já vem incluso"
        value={itensInclusos(form.attributes)}
        onChange={(itens) => {
          const attrs = { ...(form.attributes || {}) };
          // Chave ausente ≠ lista vazia: sem `inclui`, o atendente afirma que
          // nada acompanha. Lista vazia apaga a chave para não poluir.
          if (itens.length === 0) delete attrs.inclui;
          else attrs.inclui = itens;
          mudar({ attributes: attrs });
        }}
        placeholder="Ex.: 1 molho branco"
        addLabel="Adicionar"
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Código interno (SKU)">
          <Input value={form.sku ?? ''} onChange={(e) => mudar({ sku: e.target.value })} />
        </Campo>
        <Campo rotulo="Código de barras">
          <Input value={form.barcode ?? ''} onChange={(e) => mudar({ barcode: e.target.value })} placeholder="EAN" inputMode="numeric" />
        </Campo>
        <Campo rotulo="Selos de fidelidade por unidade" dica="Vazio segue a regra da categoria">
          <Input
            type="number"
            min={0}
            step={1}
            value={(form.attributes?.loyalty_units as number | undefined) ?? ''}
            onChange={(e) => {
              const bruto = e.target.value;
              const attrs = { ...(form.attributes || {}) };
              const n = parseInt(bruto, 10);
              if (!bruto || Number.isNaN(n) || n <= 0) delete attrs.loyalty_units;
              else attrs.loyalty_units = n;
              mudar({ attributes: attrs });
            }}
          />
        </Campo>
      </div>

      <LigaDesliga rotulo="Produto em destaque" ligado={!!form.featured} onMudar={(featured) => mudar({ featured })} />
    </Secao>
  );
};

// ─── Preço ──────────────────────────────────────────────────────────────────

const DIAS_DA_SEMANA = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo'];

export const SecaoPreco: React.FC<PropsDaSecao> = ({ form, mudar, erros }) => {
  const preco = form.price || 0;
  const custo = form.cost_price || 0;
  return (
    <Secao id="pricing" titulo="Preço">
      <div className="grid gap-4 sm:grid-cols-3">
        <CampoDeDinheiro
          rotulo="Preço de venda"
          obrigatorio
          valor={form.price || null}
          onMudar={(v) => mudar({ price: v ?? 0 })}
          erro={erroDe(erros, 'price')}
        />
        <CampoDeDinheiro
          rotulo="Preço antes (riscado)"
          valor={form.compare_at_price ?? null}
          onMudar={(v) => mudar({ compare_at_price: v ?? undefined })}
          erro={erroDe(erros, 'compare_at_price')}
        />
        <CampoDeDinheiro
          rotulo="Custo"
          valor={form.cost_price ?? null}
          onMudar={(v) => mudar({ cost_price: v ?? undefined })}
        />
      </div>

      {/* Margem numa linha de leitura: três cartões de número aqui eram caixa
          dentro de caixa para um cálculo de conferência. */}
      {preco > 0 && custo > 0 && (
        <p className="text-body text-fg-muted-token">
          Lucro <strong className="font-semibold tabular-nums text-fg-token">{formatCurrency(preco - custo)}</strong>
          {' · '}margem <strong className="font-semibold tabular-nums text-fg-token">{formatPercent(((preco - custo) / preco) * 100)}</strong>
          {' · '}markup <strong className="font-semibold tabular-nums text-fg-token">{formatPercent(((preco - custo) / custo) * 100)}</strong>
        </p>
      )}

      <LigaDesliga rotulo="Brinde (pode ficar a R$ 0,00)" ligado={!!form.is_brinde} onMudar={(is_brinde) => mudar({ is_brinde })} />

      {/* Promoção que se repete toda semana ("quarta da almôndega"). O preço
          normal NUNCA muda: o sistema decide na hora de mostrar. */}
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoDeDinheiro
          rotulo="Preço na promoção da semana"
          valor={form.promo_price ?? null}
          // null, não undefined: undefined some no JSON e o servidor mantinha a promo (26/11).
          onMudar={(v) => mudar({ promo_price: v ?? null })}
          erro={
            form.promo_price != null && form.promo_price >= preco
              ? `Precisa ser menor que ${formatCurrency(preco)}, senão é ignorada`
              : null
          }
        />
        <Select
          rotulo="Dia da promoção"
          vazio="Sem promoção"
          opcoes={DIAS_DA_SEMANA.map((d, i) => ({ valor: String(i), rotulo: d }))}
          valor={form.promo_weekday == null ? '' : String(form.promo_weekday)}
          onMudar={(v) => mudar({ promo_weekday: v === '' ? null : Number(v) })}
          erro={form.promo_price != null && form.promo_weekday == null ? 'Escolha o dia: sem dia, a promoção não vale' : undefined}
        />
      </div>
    </Secao>
  );
};

// ─── Estoque e venda ────────────────────────────────────────────────────────

export const SecaoEstoque: React.FC<PropsDaSecao & { statusGravado?: string }> = ({ form, mudar, erros, statusGravado }) => (
  <Secao id="inventory" titulo="Estoque e venda">
    <ChoiceCards
      rotulo="No cardápio"
      valor={form.status ?? 'active'}
      onChange={(v) => mudar({ status: v })}
      opcoes={[
        { valor: 'active', titulo: 'No ar', descricao: 'Aparece e pode ser pedido.' },
        { valor: 'inactive', titulo: 'Pausado', descricao: 'Sai do cardápio até você religar.' },
        { valor: 'out_of_stock', titulo: 'Esgotado', descricao: 'Aparece esgotado; o cliente sabe que existe.' },
        { valor: 'discontinued', titulo: 'Descontinuado', descricao: 'Saiu de vez. O histórico fica.' },
        // Só para quem já é rascunho: criar um é pelo "Salvar rascunho" do Novo produto.
        ...(form.status === 'draft' || statusGravado === 'draft'
          ? [{ valor: 'draft', titulo: 'Rascunho', descricao: 'Fora do cardápio até você ativar.' }]
          : []),
      ]}
    />

    <LigaDesliga rotulo="Controlar estoque" ligado={!!form.track_stock} onMudar={(track_stock) => mudar({ track_stock })} />
    {form.track_stock && (
      <>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Quantidade em estoque" erro={erroDe(erros, 'stock_quantity')}>
            <Input
              type="number"
              min={0}
              value={form.stock_quantity ?? 0}
              onChange={(e) => mudar({ stock_quantity: Number(e.target.value) })}
            />
          </Campo>
          <Campo rotulo="Avisar quando chegar em">
            <Input
              type="number"
              min={0}
              value={form.low_stock_threshold ?? 5}
              onChange={(e) => mudar({ low_stock_threshold: Number(e.target.value) })}
            />
          </Campo>
        </div>
        <LigaDesliga rotulo="Permitir venda sem estoque" ligado={!!form.allow_backorder} onMudar={(allow_backorder) => mudar({ allow_backorder })} />
        <LigaDesliga rotulo="Pausar ao zerar o estoque" ligado={!!form.pausar_ao_zerar} onMudar={(pausar_ao_zerar) => mudar({ pausar_ao_zerar })} />
      </>
    )}

    <RegrasDeVendaCampos valor={form.regras_de_venda ?? {}} onChange={(regras_de_venda) => mudar({ regras_de_venda })} />
    {erroDe(erros, 'regras_de_venda') && (
      <p role="alert" className="text-caption text-danger-token">{erroDe(erros, 'regras_de_venda')}</p>
    )}
  </Secao>
);

// ─── Variações ──────────────────────────────────────────────────────────────

export const SecaoVariacoes: React.FC<{ produto: StoreProduct }> = ({ produto }) => (
  <Secao id="variants" titulo="Variações">
    <VariantsManager productId={produto.id} basePrice={produto.price} />
  </Secao>
);

// ─── Foto ───────────────────────────────────────────────────────────────────

export const SecaoFoto: React.FC<Omit<PropsDaSecao, 'erros'> & {
  previa: string | null;
  onEscolher: (arquivo: File) => void;
  onRemover: () => void;
  onInvalido: () => void;
}> = ({ form, mudar, previa, onEscolher, onRemover, onInvalido }) => (
  <Secao id="media" titulo="Foto">
    <EnvioDeImagem
      rotulo="Foto do produto"
      previaUrl={previa}
      onEscolher={onEscolher}
      onRemover={previa ? onRemover : undefined}
      onInvalido={onInvalido}
      dica="Quadrada, 800 × 800, JPG ou PNG"
    />
    <Campo rotulo="Ou o link de uma imagem">
      <Input
        type="url"
        value={form.main_image_url ?? ''}
        onChange={(e) => mudar({ main_image_url: e.target.value })}
        placeholder="https://"
      />
    </Campo>
  </Secao>
);

// ─── No Google ──────────────────────────────────────────────────────────────

export const SecaoGoogle: React.FC<Omit<PropsDaSecao, 'erros'>> = ({ form, mudar }) => {
  const titulo = form.meta_title || form.name || '';
  const descricao = form.meta_description || form.short_description || '';
  return (
    <Secao id="seo" titulo="No Google">
      <Campo rotulo="Título" extra={`${titulo.length}/60`}>
        <Input
          value={form.meta_title ?? ''}
          onChange={(e) => mudar({ meta_title: e.target.value })}
          placeholder={form.name || 'Título na busca'}
          maxLength={60}
        />
      </Campo>
      <Textarea
        label="Descrição"
        value={form.meta_description ?? ''}
        onChange={(e) => mudar({ meta_description: e.target.value })}
        rows={3}
        maxLength={160}
        placeholder={form.short_description || 'Descrição na busca'}
        hint={`${descricao.length}/160`}
      />
      {/* A prévia de como sai na busca, plana: fio à esquerda, sem caixa. */}
      <div className="border-l-2 border-border-token pl-4" aria-label="Prévia no Google">
        <p className="text-lead text-info-token">{titulo || 'Título do produto'}</p>
        <p className="line-clamp-2 text-body text-fg-muted-token">
          {descricao || form.description || 'A descrição do produto aparece aqui.'}
        </p>
      </div>
    </Secao>
  );
};

// ─── Nutrição ───────────────────────────────────────────────────────────────

export const SecaoNutricao: React.FC<{ produtoId: string; storeId: string }> = ({ produtoId, storeId }) => (
  <Secao id="nutrition" titulo="Nutrição">
    <Suspense fallback={<EsqueletoDe molde="configuracoes" rotulo="Carregando a receita" />}>
      <ReceitaDoProduto productId={produtoId} storeUuid={storeId} />
    </Suspense>
  </Secao>
);
