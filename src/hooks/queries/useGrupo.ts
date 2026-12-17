/**
 * Números das lojas juntas e metas do mês (17/12).
 *
 * A meta é otimista: o número e a barra mudam no clique, em todo lugar que
 * mostra aquela meta (Início, Lojas juntas, Metas). Se o servidor recusar,
 * tudo volta ao que era e um toast diz por quê.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  getMetas,
  getNumerosDoGrupo,
  motivoDoErro,
  salvarMeta,
  type CampoNumericoDaMeta,
  type MetaDoEscopo,
  type MetasDoMes,
  type NumerosDoGrupo,
  type ParamsDosNumeros,
  type SalvarMetaInput,
} from '../../services/grupo';

export const chaveDosNumeros = ({ lojas, marcasFora, period }: ParamsDosNumeros): QueryKey =>
  ['grupo', 'numeros', lojas.join(','), marcasFora.join(','), period];

export const chaveDasMetas = (mes: string): QueryKey => ['grupo', 'metas', mes];

export function useNumerosDoGrupo(params: ParamsDosNumeros, ligado = true) {
  return useQuery({
    queryKey: chaveDosNumeros(params),
    queryFn: () => getNumerosDoGrupo(params),
    staleTime: 60_000,
    retry: false,
    enabled: ligado,
    // Trocar loja, marca ou período troca a chave: sem isto o painel some
    // durante a busca e leva junto a lista de lojas aberta (revisão 17/12).
    placeholderData: keepPreviousData,
  });
}

export function useMetas(mes: string) {
  return useQuery({ queryKey: chaveDasMetas(mes), queryFn: () => getMetas(mes), staleTime: 60_000 });
}

/**
 * A meta do grupo campo a campo, como o servidor (17/12): o campo que o dono
 * escreveu no grupo manda; o resto é a soma das lojas, e o ticket sai da conta.
 */
function metaDoGrupo(grupo: MetaDoEscopo, lojas: Record<string, MetaDoEscopo>): MetaDoEscopo {
  const todas = Object.values(lojas);
  const proprio = (campo: CampoNumericoDaMeta) => grupo.proprios.includes(campo);
  const soma = (campo: 'faturamento' | 'pedidos') => {
    const com = todas.map((m) => m[campo]).filter((v): v is number => v !== null && v > 0);
    return com.length ? com.reduce((a, b) => a + b, 0) : null;
  };
  const faturamento = proprio('faturamento') ? grupo.faturamento : soma('faturamento');
  const pedidos = proprio('pedidos') ? grupo.pedidos : soma('pedidos');
  const ticket_medio = proprio('ticket_medio')
    ? grupo.ticket_medio
    : faturamento !== null && pedidos ? Math.round((faturamento / pedidos) * 100) / 100 : null;
  return { ...grupo, faturamento, pedidos, ticket_medio };
}

function valorNovo(campo: SalvarMetaInput['campo'], valor: SalvarMetaInput['valor']) {
  if (campo === 'objetivo') return String(valor ?? '');
  if (valor === null || valor === '') return null;
  const n = typeof valor === 'number' ? valor : Number(String(valor).replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** A meta com o campo novo, já no formato das telas. Exportada para os testes das telas. */
export function aplicarMeta(metas: MetasDoMes, v: SalvarMetaInput, grupoInteiro = true): MetasDoMes {
  const novo = valorNovo(v.campo, v.valor);
  const trocar = (m: MetaDoEscopo): MetaDoEscopo => ({ ...m, [v.campo]: novo });
  if (v.marca) {
    const atual = metas.marcas[v.marca];
    return atual ? { ...metas, marcas: { ...metas.marcas, [v.marca]: trocar(atual) } } : metas;
  }
  if (v.loja) {
    const atual = metas.lojas[v.loja];
    if (!atual) return metas;
    const lojas = { ...metas.lojas, [v.loja]: trocar(atual) };
    return { ...metas, lojas, grupo: metaDoGrupo(metas.grupo, lojas) };
  }
  if (!grupoInteiro) return metas;
  if (v.campo === 'objetivo') return { ...metas, grupo: trocar(metas.grupo) };
  const campo = v.campo;
  const outros = metas.grupo.proprios.filter((c) => c !== campo);
  const proprios = novo === null ? outros : [...outros, campo];
  return { ...metas, grupo: metaDoGrupo({ ...trocar(metas.grupo), proprios, propria: true }, metas.lojas) };
}

const mesmoMes = (metas: MetasDoMes, mes: string) => (metas.mes || '').slice(0, 7) === mes;

/** Para as telas saberem quais metas estão a caminho do servidor (useMutationState). */
export const CHAVE_DE_SALVAR_META = ['grupo', 'salvar-meta'] as const;

export function useSalvarMeta() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: CHAVE_DE_SALVAR_META,
    mutationFn: salvarMeta,
    onMutate: async (v: SalvarMetaInput) => {
      await queryClient.cancelQueries({ queryKey: ['grupo'] });
      const antes = queryClient.getQueriesData<NumerosDoGrupo | MetasDoMes>({ queryKey: ['grupo'] });
      for (const [chave, dados] of antes) {
        if (!dados) continue;
        if (chave[1] === 'numeros' && 'metas' in dados && dados.grupo === true && mesmoMes(dados.metas, v.mes)) {
          const inteiro = dados.lojas.length === dados.lojas_disponiveis.length;
          queryClient.setQueryData(chave, { ...dados, metas: aplicarMeta(dados.metas, v, inteiro) });
        } else if (chave[1] === 'metas' && chave[2] === v.mes) {
          queryClient.setQueryData(chave, aplicarMeta(dados as MetasDoMes, v));
        }
      }
      return { antes };
    },
    onError: (erro, _v, ctx) => {
      ctx?.antes.forEach(([chave, dados]) => queryClient.setQueryData(chave, dados));
      toast.error(motivoDoErro(erro));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['grupo'] }),
  });
}
