/**
 * Configurações › Marcas do delivery (17/12).
 *
 * As marcas que vendem pela cozinha desta loja no iFood e no 99 (Santa
 * Parmê, Escondidão… na Agrião). Cada uma tem logo, cor e os códigos com que
 * os apps marcam o pedido — é por eles que os relatórios separam a venda.
 *
 * Grade de cartões; o cartão escolhido abre o painel ao lado. Salvar é
 * otimista: o cartão muda no clique, e se o servidor recusar ele volta, o
 * aviso diz por quê e o painel reabre com o que foi digitado.
 */
import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { PlusIcon, XMarkIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { Button, Campo, EmptyState, EnvioDeImagem, EsqueletoDe, FalhaAoCarregar, Input, PageShell, SeloDeEstado } from '../../components/ui';
import { LogoRedondo } from '../../components/grupo/LogoRedondo';
import { nomeDoMes, pedidosTexto, reais } from '../../components/grupo/formato';
import { useStore } from '../../hooks/useStore';
import { useNumerosDoGrupo } from '../../hooks/queries/useGrupo';
import {
  useApagarMarca,
  useMarcasDoDelivery,
  useSalvarMarca,
  useSugestoesDeMarcas,
  type MarcaParaSalvar,
} from '../../hooks/queries/useMarcasDoDelivery';
import type { MarcaDoDelivery, SugestaoDeMarca } from '../../services/grupo';
import { estadoDaLista } from '../../utils/estadoDaLista';

const CORES = ['#8E1111', '#E07B39', '#F4D90B', '#1E4D2B', '#0F3D1C', '#2D5CC8', '#FF5C6A', '#4A2511', '#1C1917'];
const COR_PADRAO = '#7D6225';

interface Rascunho {
  id?: number;
  nome: string;
  cor: string;
  codigos: string[];
  logo: File | null;
  previa?: string;
  logoAtual: string;
}

const nomeDoApp = (app: string) => (app === 'ifood' ? 'iFood' : '99');
const appDoCodigo = (codigo: string) => (/^\d+$/.test(codigo) ? '99' : 'ifood');

// ── Cartão da grade ─────────────────────────────────────────────────────────

const CartaoDaMarca: React.FC<{
  marca: MarcaDoDelivery;
  ativo: boolean;
  /** undefined = o número ainda não chegou (ou não há grupo): o cartão não afirma nada. */
  venda?: { faturamento: number; pedidos: number };
  mes: string;
  onAbrir: () => void;
}> = ({ marca, ativo, venda, mes, onAbrir }) => (
  <li>
    <button
      type="button"
      onClick={onAbrir}
      aria-pressed={ativo}
      className={`flex h-full w-full flex-col gap-3 rounded-lg border bg-surface p-4 shadow-repouso text-left transition-colors ${
        ativo ? 'border-fg-token ring-1 ring-[var(--fg)]' : 'border-border-token hover:border-border-strong-token'
      }`}
    >
      <span className="flex items-center gap-3">
        <LogoRedondo nome={marca.nome} logo={marca.logo_url} cor={marca.cor} tamanho={56} />
        <span className="flex min-w-0 flex-col gap-1">
          <span className="truncate text-base font-semibold text-fg-token">{marca.nome}</span>
          <span aria-hidden="true" className="h-2.5 w-6 rounded-full" style={{ background: marca.cor }} />
        </span>
      </span>
      <span className="flex flex-wrap gap-1.5">
        {marca.apps.map((a) => (
          <span key={a.codigo} className="inline-flex max-w-full items-center gap-1 rounded-md bg-canvas px-2 py-0.5 text-xs text-fg-token">
            <span className="font-semibold">{nomeDoApp(a.app)}</span>
            <span className="truncate">{a.nome_visto || 'ligado'}</span>
          </span>
        ))}
        {marca.codigos.length === 0 && <SeloDeEstado tone="warning">nenhum app ligado</SeloDeEstado>}
      </span>
      {venda && (
        <span className="mt-auto text-xs text-fg-muted-token">
          {venda.pedidos > 0
            ? <><span className="font-display text-sm font-bold text-fg-token">{reais(venda.faturamento)}</span> · {pedidosTexto(venda.pedidos)}</>
            : `sem venda em ${mes}`}
        </span>
      )}
    </button>
  </li>
);

// ── Painel de edição ────────────────────────────────────────────────────────

const PainelDaMarca: React.FC<{
  rascunho: Rascunho;
  marca?: MarcaDoDelivery;
  sugestoes: SugestaoDeMarca[];
  onMudar: (r: Rascunho) => void;
  onSalvar: () => void;
  onApagar: () => void;
  onFechar: () => void;
}> = ({ rascunho: r, marca, sugestoes, onMudar, onSalvar, onApagar, onFechar }) => {
  const nome = useRef<HTMLInputElement>(null);
  const [colado, setColado] = useState('');
  const [confirmando, setConfirmando] = useState(false);

  useEffect(() => {
    if (!confirmando) return undefined;
    const t = window.setTimeout(() => setConfirmando(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirmando]);

  const nomeVisto = (codigo: string) =>
    marca?.apps.find((a) => a.codigo === codigo)?.nome_visto
    || sugestoes.find((s) => s.codigo === codigo)?.nome
    || '';
  const appDe = (codigo: string) =>
    marca?.apps.find((a) => a.codigo === codigo)?.app
    || sugestoes.find((s) => s.codigo === codigo)?.app
    || appDoCodigo(codigo);
  const adicionar = (codigo: string) => {
    const limpo = codigo.trim();
    if (limpo && !r.codigos.some((c) => c.toLowerCase() === limpo.toLowerCase())) {
      onMudar({ ...r, codigos: [...r.codigos, limpo] });
    }
  };
  const livres = sugestoes.filter((s) => !r.codigos.includes(s.codigo));
  const cores = CORES.includes(r.cor.toUpperCase()) ? CORES : [...CORES, r.cor];

  return (
    <aside
      aria-label={r.id ? `Editar ${marca?.nome ?? r.nome}` : 'Nova marca'}
      className="flex flex-col gap-5 self-start superficie p-5 lg:sticky lg:top-4"
    >
      <div className="flex items-center gap-3">
        <LogoRedondo nome={r.nome || '?'} logo={r.previa || r.logoAtual} cor={r.cor} tamanho={56} />
        <h2 className="min-w-0 flex-1 truncate font-display text-2xl font-extrabold text-fg-token">{r.nome.trim() || 'Nova marca'}</h2>
        <button type="button" aria-label="Fechar" onClick={onFechar}
          className="flex h-10 w-10 items-center justify-center rounded-lg text-fg-token hover:bg-surface-2">
          <XMarkIcon aria-hidden="true" className="h-5 w-5" />
        </button>
      </div>

      <EnvioDeImagem
        rotulo="Logo"
        previaUrl={r.previa || r.logoAtual || null}
        onEscolher={(arquivo) => onMudar({ ...r, logo: arquivo, previa: URL.createObjectURL(arquivo) })}
        onInvalido={() => toast.error('A logo precisa ser PNG, JPG ou WebP')}
      />

      <Campo rotulo="Nome">
        <Input
          ref={nome}
          maxLength={80}
          value={r.nome}
          onChange={(e) => onMudar({ ...r, nome: e.target.value })}
        />
      </Campo>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium text-fg-token">Cor</legend>
        <div className="flex flex-wrap gap-2">
          {cores.map((cor) => {
            const escolhida = cor.toUpperCase() === r.cor.toUpperCase();
            return (
              <button
                key={cor}
                type="button"
                aria-label={`Cor ${cor}`}
                aria-pressed={escolhida}
                onClick={() => onMudar({ ...r, cor })}
                className={`h-8 w-8 rounded-full transition-transform ${escolhida ? 'scale-110 ring-2 ring-[var(--fg)] ring-offset-2 ring-offset-[var(--surface)]' : 'hover:scale-105'}`}
                style={{ background: cor }}
              />
            );
          })}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-medium text-fg-token">Códigos nos apps</h3>
        <ul aria-label="Códigos nos apps" className="flex flex-col divide-y divide-border-token rounded-lg border border-border-token">
          {r.codigos.length === 0 && (
            <li className="px-3 py-2.5"><SeloDeEstado tone="warning">nenhum app ligado</SeloDeEstado></li>
          )}
          {r.codigos.map((codigo) => (
            <li key={codigo} className="flex min-h-11 items-center gap-2.5 px-3 py-1.5">
              <span className="w-10 shrink-0 text-xs font-bold text-fg-token">{nomeDoApp(appDe(codigo))}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                {nomeVisto(codigo) ? (
                  <span className="truncate text-sm text-fg-token">{nomeVisto(codigo)}</span>
                ) : (
                  <>
                    <span className="truncate text-sm text-fg-muted-token">ainda sem pedido</span>
                    {/* Só sem nome o código aparece: é o único jeito de saber qual é. */}
                    <span className="truncate font-mono text-overline text-fg-muted-token">{codigo}</span>
                  </>
                )}
              </span>
              <button
                type="button"
                aria-label={`Tirar ${nomeVisto(codigo) || codigo}`}
                onClick={() => onMudar({ ...r, codigos: r.codigos.filter((c) => c !== codigo) })}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-fg-muted-token hover:bg-surface-2 hover:text-fg-token"
              >
                <XMarkIcon aria-hidden="true" className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
        {livres.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {livres.map((s) => (
              <button
                key={s.codigo}
                type="button"
                onClick={() => adicionar(s.codigo)}
                className="inline-flex items-center gap-1 rounded-md border border-border-strong-token bg-surface px-2 py-1 text-xs font-semibold text-fg-token hover:border-fg-token"
              >
                <PlusIcon aria-hidden="true" className="h-3.5 w-3.5" />
                {s.nome || s.codigo} ({nomeDoApp(s.app)})
              </button>
            ))}
          </div>
        )}
        <Input
          aria-label="Colar código"
          placeholder="Colar código do iFood ou do 99"
          value={colado}
          onChange={(e) => setColado(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); adicionar(colado); setColado(''); }
          }}
          onBlur={() => { if (colado.trim()) { adicionar(colado); setColado(''); } }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => (r.nome.trim() ? onSalvar() : nome.current?.focus())}>Salvar</Button>
        {r.id && (
          <Button
            variant="outline"
            onClick={() => (confirmando ? onApagar() : setConfirmando(true))}
            className={confirmando ? 'text-[var(--danger)]' : ''}
          >
            {confirmando ? 'Apagar mesmo?' : 'Apagar'}
          </Button>
        )}
      </div>
    </aside>
  );
};

// ── Página ──────────────────────────────────────────────────────────────────

export const MarcasDoDeliveryPage: React.FC = () => {
  const { storeId: daRota } = useParams<{ storeId?: string }>();
  const { storeSlug } = useStore();
  const loja = storeSlug || daRota || '';
  const consulta = useMarcasDoDelivery(loja);
  const sugestoes = useSugestoesDeMarcas(loja).data ?? [];
  const numeros = useNumerosDoGrupo({ lojas: loja ? [loja] : [], marcasFora: [], period: 'mes' }, !!loja).data;
  const salvar = useSalvarMarca(loja);
  const apagar = useApagarMarca(loja);
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);

  const marcas = consulta.data?.marcas ?? [];
  const estado = estadoDaLista({
    temDados: consulta.data !== undefined,
    buscando: consulta.isLoading,
    falhou: consulta.isError,
    quantidade: marcas.length,
  });
  // Mês no relógio de quem olha (toISOString é UTC: depois das 21h do último dia já era o mês seguinte).
  const hoje = new Date();
  const mes = nomeDoMes(`${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-01`);
  const vendaDe = (m: MarcaDoDelivery) => {
    if (!numeros || numeros.grupo !== true) return undefined;
    return numeros.por_marca.find((x) => x.chave === m.chave) ?? { faturamento: 0, pedidos: 0 };
  };

  const abrir = (m: MarcaDoDelivery) =>
    setRascunho({ id: m.id, nome: m.nome, cor: m.cor, codigos: [...m.codigos], logo: null, logoAtual: m.logo_url });
  const nova = (s?: SugestaoDeMarca) =>
    setRascunho({ nome: s?.nome ?? '', cor: COR_PADRAO, codigos: s ? [s.codigo] : [], logo: null, logoAtual: '' });

  const gravar = () => {
    if (!rascunho) return;
    const enviado: MarcaParaSalvar = {
      id: rascunho.id, nome: rascunho.nome.trim(), cor: rascunho.cor, codigos: rascunho.codigos,
      logo: rascunho.logo, previa: rascunho.previa,
    };
    const copia = rascunho;
    setRascunho(null);
    salvar.mutate(enviado, { onError: () => setRascunho(copia) });
  };

  const tocarSugestao = (s: SugestaoDeMarca) => {
    if (rascunho) {
      if (!rascunho.codigos.includes(s.codigo)) setRascunho({ ...rascunho, codigos: [...rascunho.codigos, s.codigo] });
    } else {
      nova(s);
    }
  };

  const chipsDeSugestao = sugestoes.length > 0 && (
    <div className="flex flex-wrap justify-center gap-1.5">
      {sugestoes.map((s) => (
        <button key={s.codigo} type="button" onClick={() => tocarSugestao(s)}
          className="inline-flex items-center gap-1 rounded-md border border-border-strong-token bg-surface px-2 py-1 text-xs font-semibold text-fg-token hover:border-fg-token">
          <PlusIcon aria-hidden="true" className="h-3.5 w-3.5" />
          {s.nome || s.codigo} ({nomeDoApp(s.app)})
        </button>
      ))}
    </div>
  );

  const painel = rascunho && (
    <PainelDaMarca
      rascunho={rascunho}
      marca={marcas.find((m) => m.id === rascunho.id)}
      sugestoes={sugestoes}
      onMudar={setRascunho}
      onSalvar={gravar}
      onApagar={() => { if (rascunho.id) apagar.mutate(rascunho.id); setRascunho(null); }}
      onFechar={() => setRascunho(null)}
    />
  );

  return (
    <PageShell
      titulo="Marcas do delivery"
      acoes={<Button variant={rascunho ? 'outline' : 'primary'} leftIcon={<PlusIcon className="h-4 w-4" />} onClick={() => nova()}>Nova marca</Button>}
    >
      {estado === 'carregando' && <EsqueletoDe molde="mestre-detalhe" />}
      {estado === 'falhou' && (
        <FalhaAoCarregar titulo="Não consegui abrir as marcas" onTentarDeNovo={() => void consulta.refetch()} />
      )}
      {estado === 'vazio' && (
        <div className={`grid gap-6 ${rascunho ? 'lg:grid-cols-[minmax(0,1fr)_24rem]' : ''}`}>
          <EmptyState titulo="Nenhuma marca cadastrada" acao={chipsDeSugestao || undefined} />
          {painel}
        </div>
      )}
      {estado === 'lista' && (
        <div className={`grid gap-6 ${rascunho ? 'lg:grid-cols-[minmax(0,1fr)_24rem]' : ''}`}>
          <ul aria-label="Marcas" className="grid content-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {marcas.map((m) => (
              <CartaoDaMarca key={m.id} marca={m} ativo={m.id === rascunho?.id} venda={vendaDe(m)} mes={mes} onAbrir={() => abrir(m)} />
            ))}
          </ul>
          {painel}
        </div>
      )}
    </PageShell>
  );
};

export default MarcasDoDeliveryPage;
