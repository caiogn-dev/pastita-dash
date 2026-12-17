/**
 * Lojas juntas (17/12): os números das lojas escolhidas, somados.
 *
 * Seletor → KPIs → duas pizzas (por loja, por marca; faturamento ou pedidos)
 * → pedidos × faturamento com a leitura em cima → metas. Dono com uma loja
 * só não vê nada: o servidor responde `grupo: false` e o painel some.
 */
import React, { useState } from 'react';
import { KpiGrid, Segmentado, Tabela, type ColunaDaTabela, type KpiItem } from '../ui';
import { DonutChart } from '../reports/DonutChart';
import { useNumerosDoGrupo } from '../../hooks/queries/useGrupo';
import { selecaoValida, useRootStore } from '../../stores/rootStore';
import type { LinhaDeNumeros, NumerosDoGrupo } from '../../services/grupo';
import { BlocoDeMetas } from './BlocoDeMetas';
import { frasesDoGrupo } from './leituraDoGrupo';
import { LogoRedondo } from './LogoRedondo';
import { SeletorDeLojas } from './SeletorDeLojas';
import { reais, reaisCurto } from './formato';

type Medida = 'faturamento' | 'pedidos';
type Grupo = Extract<NumerosDoGrupo, { grupo: true }>;

interface Props {
  period: string;
  titulo?: string;
  mostrarMetas?: boolean;
}

const pct = (parte: number, todo: number) => (todo > 0 ? Math.round((parte / todo) * 100) : 0);

const Fatias: React.FC<{ titulo: string; linhas: LinhaDeNumeros[]; medida: Medida; total: number }> = ({
  titulo, linhas, medida, total,
}) => {
  const valor = (l: LinhaDeNumeros) => (medida === 'faturamento' ? l.faturamento : l.pedidos);
  const formatar = (v: number) => (medida === 'faturamento' ? reais(v) : String(v));
  const comValor = linhas.filter((l) => valor(l) > 0);
  return (
    <section aria-label={titulo} className="flex min-w-0 flex-col gap-4">
      <h3 className="text-sm font-semibold text-fg-muted-token">{titulo}</h3>
      <div className="grid grid-cols-[9.5rem_minmax(0,1fr)] items-center gap-5">
        <DonutChart
          data={comValor.map((l) => ({ name: l.nome, value: valor(l), cor: l.cor }))}
          centerLabel={medida === 'faturamento' ? reaisCurto(total) : String(total)}
          centerSub={medida === 'faturamento' ? 'faturamento' : 'pedidos'}
          height={152}
          valueFormat={formatar}
        />
        <ul className="flex min-w-0 flex-col gap-2">
          {comValor.map((l) => (
            <li key={l.chave ?? l.slug} className="flex min-w-0 items-center gap-2.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: l.cor }} aria-hidden="true" />
              <LogoRedondo nome={l.nome} logo={l.logo_url} cor={l.cor} tamanho={22} />
              <span className="min-w-0 flex-1 truncate text-sm text-fg-token">{l.nome}</span>
              <span className="font-display text-base font-bold tabular-nums text-fg-token">{formatar(valor(l))}</span>
              <span className="w-9 text-right text-xs tabular-nums text-fg-muted-token">{pct(valor(l), total)}%</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

/** As duas barrinhas da tabela: parte nos pedidos (cinza) e no faturamento (ouro). */
const Partes: React.FC<{ ped: number; fat: number }> = ({ ped, fat }) => (
  <span className="flex w-28 flex-col gap-1" aria-label={`${ped}% dos pedidos, ${fat}% do faturamento`}>
    <span className="h-1.5 rounded-full bg-surface-2">
      <span className="block h-full rounded-full bg-[#8E8E96] transition-[width] duration-500" style={{ width: `${ped}%` }} />
    </span>
    <span className="h-1.5 rounded-full bg-surface-2">
      <span className="block h-full rounded-full bg-[#7D6225] transition-[width] duration-500" style={{ width: `${fat}%` }} />
    </span>
  </span>
);

interface LinhaDaTabela extends LinhaDeNumeros {
  id: string;
  nomeDaLoja: string;
  total?: boolean;
}

export const PainelDoGrupo: React.FC<Props> = ({ period, titulo, mostrarMetas = true }) => {
  const lojasDoGrupo = useRootStore((s) => s.lojasDoGrupo);
  const marcasFora = useRootStore((s) => s.marcasFora);
  const [medida, setMedida] = useState<Medida>('faturamento');
  const consulta = useNumerosDoGrupo({ lojas: lojasDoGrupo, marcasFora, period });
  const dados = consulta.data;
  const buscando = consulta.isPlaceholderData;

  if (!dados || dados.grupo !== true) return null;
  const g: Grupo = dados;
  const { totais } = g;
  const escolhidas = selecaoValida(g.lojas_disponiveis, g.lojas);
  const lojasEscolhidas = g.lojas_disponiveis.filter((l) => escolhidas.includes(l.slug));
  const selecaoCompleta = escolhidas.length === g.lojas_disponiveis.length;
  const metaGrupo = g.metas.grupo;
  const totalDaMedida = medida === 'faturamento' ? totais.faturamento : totais.pedidos;

  const kpis: KpiItem[] = [
    { label: 'Faturamento', value: reais(totais.faturamento), definicao: 'pago, sem frete e sem cancelado' },
    { label: 'Pedidos', value: String(totais.pedidos), definicao: 'pagos no período' },
    { label: 'Ticket médio', value: totais.ticket_medio === null ? '—' : reais(totais.ticket_medio), definicao: 'faturamento ÷ pedidos' },
  ];
  if (g.janela.mes_corrente && totais.ritmo_faturamento !== null) {
    kpis.push({ label: 'No ritmo', value: reaisCurto(totais.ritmo_faturamento), definicao: 'o mês fecha assim no passo de hoje' });
  }
  kpis.push(
    metaGrupo.faturamento
      ? {
          label: 'Meta do mês',
          value: `${pct(metaGrupo.feito_faturamento, metaGrupo.faturamento)}%`,
          definicao: `de ${reaisCurto(metaGrupo.faturamento)}`,
        }
      : { label: 'Meta do mês', value: '—', definicao: 'sem meta no mês' },
  );

  const nomeDaLoja = (slug?: string) => g.lojas_disponiveis.find((l) => l.slug === slug)?.nome ?? '';
  const linhas: LinhaDaTabela[] = [
    ...g.por_marca.map((m) => ({ ...m, id: m.chave ?? m.nome, nomeDaLoja: nomeDaLoja(m.loja) })),
    {
      id: 'grupo', nome: 'Grupo', nomeDaLoja: '', logo_url: '', cor: '', total: true,
      faturamento: totais.faturamento, pedidos: totais.pedidos, ticket_medio: totais.ticket_medio,
    },
  ];
  const colunas: ColunaDaTabela<LinhaDaTabela>[] = [
    {
      chave: 'marca', cabecalho: 'Marca',
      render: (l) => (
        <span className="flex min-w-0 items-center gap-2.5">
          {!l.total && <LogoRedondo nome={l.nome} logo={l.logo_url} cor={l.cor} tamanho={26} />}
          <span className="truncate font-semibold">{l.nome}</span>
        </span>
      ),
    },
    { chave: 'loja', cabecalho: 'Loja', soNoDesktop: true, render: (l) => <span className="text-fg-muted-token">{l.nomeDaLoja}</span> },
    { chave: 'pedidos', cabecalho: 'Pedidos', numero: true, render: (l) => l.pedidos },
    { chave: 'faturamento', cabecalho: 'Faturamento', numero: true, render: (l) => reais(l.faturamento) },
    { chave: 'ticket', cabecalho: 'Ticket médio', numero: true, render: (l) => (l.ticket_medio === null ? '—' : reais(l.ticket_medio)) },
    {
      chave: 'partes', cabecalho: 'Pedidos · faturamento', soNoDesktop: true,
      render: (l) => (l.total ? null : <Partes ped={pct(l.pedidos, totais.pedidos)} fat={pct(l.faturamento, totais.faturamento)} />),
    },
  ];
  const frases = frasesDoGrupo(g);

  return (
    <div className="flex flex-col gap-4">
      {titulo && <h2 className="font-display text-2xl font-extrabold text-fg-token">{titulo}</h2>}
      <SeletorDeLojas disponiveis={g.lojas_disponiveis} numeros={g} />
      <div
        aria-busy={buscando}
        className={`flex flex-col gap-4 transition-opacity duration-200 ${buscando ? 'opacity-60' : ''}`}
      >
        <KpiGrid itens={kpis} />

        <section aria-label="Participação" className="superficie p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-extrabold text-fg-token">Participação</h2>
            <Segmentado<Medida>
              rotulo="Medida"
              valor={medida}
              onChange={setMedida}
              opcoes={[{ valor: 'faturamento', rotulo: 'Faturamento' }, { valor: 'pedidos', rotulo: 'Pedidos' }]}
            />
          </div>
          <div className="grid gap-8 lg:grid-cols-2">
            <Fatias titulo="Por loja" linhas={g.por_loja} medida={medida} total={totalDaMedida} />
            <Fatias titulo="Por marca" linhas={g.por_marca} medida={medida} total={totalDaMedida} />
          </div>
        </section>

        <section aria-label="Pedidos × faturamento" className="flex flex-col gap-3">
          <h2 className="font-display text-2xl font-extrabold text-fg-token">Pedidos × faturamento</h2>
          {frases.length > 0 && (
            <ul className="flex flex-col gap-1">
              {frases.map((f) => (
                <li key={f} className="text-sm font-semibold text-fg-token">{f}</li>
              ))}
            </ul>
          )}
          <Tabela<LinhaDaTabela>
            itens={linhas}
            colunas={colunas}
            chave={(l) => l.id}
            rotuloDaLinha={(l) => (l.total ? 'Grupo' : `${l.nome}${l.nomeDaLoja && l.nomeDaLoja !== l.nome ? ` (${l.nomeDaLoja})` : ''}`)}
            classeDaLinha={(l) => (l.total ? 'font-bold [&>td]:border-t [&>td]:border-border-strong-token' : '')}
          />
        </section>

        {mostrarMetas && (
          <BlocoDeMetas metas={g.metas} lojas={lojasEscolhidas} selecaoCompleta={selecaoCompleta} />
        )}
      </div>
    </div>
  );
};
