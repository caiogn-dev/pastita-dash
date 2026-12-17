/**
 * Marcas do delivery de uma loja (17/12): lista, sugestões vindas do iFood e
 * do 99, e gravar/apagar otimista — o cartão muda no clique e volta se o
 * servidor recusar.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  apagarMarca,
  criarMarca,
  editarMarca,
  listarMarcasDoDelivery,
  motivoDoErro,
  sugestoesDeMarcas,
  type MarcaDoDelivery,
  type MarcasDaLoja,
} from '../../services/grupo';

export const chaveDasMarcas = (loja: string) => ['marcas-do-delivery', loja] as const;

export function useMarcasDoDelivery(loja: string) {
  return useQuery({ queryKey: chaveDasMarcas(loja), queryFn: () => listarMarcasDoDelivery(loja), enabled: !!loja });
}

export function useSugestoesDeMarcas(loja: string) {
  return useQuery({
    queryKey: ['marcas-do-delivery', loja, 'sugestoes'],
    queryFn: () => sugestoesDeMarcas(loja),
    enabled: !!loja,
  });
}

export interface MarcaParaSalvar {
  id?: number;
  nome: string;
  cor: string;
  codigos: string[];
  logo?: File | null;
  /** URL local do logo novo, para o cartão mostrar antes do upload terminar. */
  previa?: string;
}

const paraFormData = (m: MarcaParaSalvar) => {
  const fd = new FormData();
  fd.append('nome', m.nome);
  fd.append('cor', m.cor);
  fd.append('codigos', JSON.stringify(m.codigos));
  if (m.logo) fd.append('logo', m.logo);
  return fd;
};

function useRefazer(loja: string) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['marcas-do-delivery', loja] });
    // A marca decide de quem é cada venda: os números do grupo mudam junto.
    void queryClient.invalidateQueries({ queryKey: ['grupo'] });
  };
}

export function useSalvarMarca(loja: string) {
  const queryClient = useQueryClient();
  const refazer = useRefazer(loja);
  const chave = chaveDasMarcas(loja);
  return useMutation({
    mutationFn: (m: MarcaParaSalvar) => (m.id ? editarMarca(m.id, paraFormData(m)) : criarMarca(loja, paraFormData(m))),
    onMutate: async (m) => {
      await queryClient.cancelQueries({ queryKey: chave });
      const antes = queryClient.getQueryData<MarcasDaLoja>(chave);
      if (antes) {
        const atual = antes.marcas.find((x) => x.id === m.id);
        const nova: MarcaDoDelivery = {
          id: m.id ?? -Date.now(),
          chave: atual?.chave ?? '',
          nome: m.nome,
          cor: m.cor,
          codigos: m.codigos,
          logo_url: m.previa ?? atual?.logo_url ?? '',
          ordem: atual?.ordem ?? antes.marcas.length + 1,
          apps: atual?.apps.filter((a) => m.codigos.includes(a.codigo)) ?? [],
        };
        queryClient.setQueryData<MarcasDaLoja>(chave, {
          ...antes,
          marcas: atual ? antes.marcas.map((x) => (x.id === m.id ? nova : x)) : [...antes.marcas, nova],
        });
      }
      return { antes };
    },
    onError: (erro, _m, ctx) => {
      if (ctx?.antes) queryClient.setQueryData(chave, ctx.antes);
      toast.error(motivoDoErro(erro));
    },
    onSettled: refazer,
  });
}

export function useApagarMarca(loja: string) {
  const queryClient = useQueryClient();
  const refazer = useRefazer(loja);
  const chave = chaveDasMarcas(loja);
  return useMutation({
    mutationFn: (id: number) => apagarMarca(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: chave });
      const antes = queryClient.getQueryData<MarcasDaLoja>(chave);
      if (antes) queryClient.setQueryData<MarcasDaLoja>(chave, { ...antes, marcas: antes.marcas.filter((m) => m.id !== id) });
      return { antes };
    },
    onError: (erro, _id, ctx) => {
      if (ctx?.antes) queryClient.setQueryData(chave, ctx.antes);
      toast.error(motivoDoErro(erro, 'Não consegui apagar. A marca continua lá.'));
    },
    onSettled: refazer,
  });
}
