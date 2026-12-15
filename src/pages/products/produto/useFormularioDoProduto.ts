/**
 * O cérebro da página do produto: o que está gravado, o que mudou, salvar e
 * descartar. A casca (ProdutoPage) só desenha.
 *
 * Mesmas chamadas do modal de antes: `storesApi.updateProduct` com o
 * formulário inteiro e as regras de venda passadas por `regrasParaGravar`.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';

import storesApi, { type StoreProduct, type StoreProductInput } from '../../../services/storesApi';
import logger from '../../../services/logger';
import { compressImage } from '../../../utils/compressImage';
import { regrasParaGravar } from '../regrasDeVenda';
import { validarProduto, type ErroDeProduto } from '../validarProduto';
import { camposAlterados, formularioDoProduto } from '../formularioDoProduto';

export interface FormularioDoProduto {
  form: StoreProductInput | null;
  mudar: (patch: Partial<StoreProductInput>) => void;
  /** Campos alterados e não salvos. */
  alterados: (keyof StoreProductInput)[];
  /** Erros que a página mostra — só depois da primeira tentativa de salvar. */
  erros: ErroDeProduto[];
  /** O que falta para poder salvar, sempre calculado (prévia, coluna). */
  pendencias: ErroDeProduto[];
  previa: string | null;
  escolherImagem: (arquivo: File) => Promise<void>;
  removerImagem: () => void;
  salvando: boolean;
  /** Devolve o primeiro erro quando não deu para salvar (a página leva até ele). */
  salvar: () => Promise<ErroDeProduto | null>;
  descartar: () => void;
  /** Mensagem do limite do plano (400 do servidor) — abre o paywall. */
  paywall: string | null;
  fecharPaywall: () => void;
}

const previaDe = (p: StoreProduct | null) => (p ? p.main_image_url || p.main_image || null : null);

export function useFormularioDoProduto(
  produto: StoreProduct | null,
  storeId: string,
  onSalvo: () => void,
): FormularioDoProduto {
  const [gravado, setGravado] = useState<StoreProductInput | null>(null);
  const [form, setForm] = useState<StoreProductInput | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [mostrarErros, setMostrarErros] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [paywall, setPaywall] = useState<string | null>(null);

  const alterados = useMemo(
    () => (form && gravado ? camposAlterados(form, gravado) : []),
    [form, gravado],
  );

  // Recarrega quando muda o PRODUTO. A lista é rebuscada depois de salvar
  // (e por outras telas): recarregar no meio da edição apagaria o que está
  // digitado — só recarrega o mesmo produto se não houver alteração.
  const carregado = useRef<string | null>(null);
  const sujo = useRef(false);
  sujo.current = alterados.length > 0;
  useEffect(() => {
    if (!produto) return;
    if (carregado.current === produto.id && sujo.current) return;
    const novo = formularioDoProduto(produto, storeId);
    carregado.current = produto.id;
    setGravado(novo);
    setForm(novo);
    setPrevia(previaDe(produto));
    setMostrarErros(false);
  }, [produto, storeId]);

  const mudar = useCallback((patch: Partial<StoreProductInput>) => {
    setForm((atual) => (atual ? { ...atual, ...patch } : atual));
  }, []);

  const pendencias = useMemo(() => (form ? validarProduto(form) : []), [form]);
  const erros = mostrarErros ? pendencias : [];

  const escolherImagem = useCallback(async (original: File) => {
    let arquivo = original;
    try {
      arquivo = await compressImage(original);
    } catch (error) {
      logger.error('Erro ao comprimir imagem, usando original:', error);
    }
    setForm((atual) => (atual ? { ...atual, main_image: arquivo } : atual));
    setPrevia((antiga) => {
      if (antiga?.startsWith('blob:')) URL.revokeObjectURL(antiga);
      return URL.createObjectURL(arquivo);
    });
  }, []);

  const removerImagem = useCallback(() => {
    setForm((atual) => (atual ? { ...atual, main_image: null } : atual));
    setPrevia(null);
  }, []);

  const descartar = useCallback(() => {
    setForm(gravado);
    setPrevia(previaDe(produto));
    setMostrarErros(false);
  }, [gravado, produto]);

  const salvar = useCallback(async (): Promise<ErroDeProduto | null> => {
    if (!form || !produto) return null;
    const problemas = validarProduto(form);
    if (problemas.length > 0) {
      setMostrarErros(true);
      toast.error(problemas[0].mensagem);
      return problemas[0];
    }
    setSalvando(true);
    try {
      await storesApi.updateProduct(produto.id, { ...form, regras_de_venda: regrasParaGravar(form.regras_de_venda) });
      toast.success('Produto atualizado!');
      // O que foi gravado vira a nova base: a barra some na hora, sem esperar
      // a lista voltar do servidor.
      // A lista rebuscada (onSalvo) recarrega o formulário com a foto nova.
      setGravado(form);
      setMostrarErros(false);
      onSalvo();
      return null;
    } catch (error) {
      const axiosErr = error as { response?: { status?: number; data?: { detail?: string } } };
      const detail = axiosErr?.response?.data?.detail ?? '';
      if (axiosErr?.response?.status === 400 && /limite do plano/i.test(detail)) {
        setPaywall(detail);
        return null;
      }
      logger.error('Error saving product:', error);
      toast.error('Erro ao salvar produto');
      return null;
    } finally {
      setSalvando(false);
    }
  }, [form, produto, onSalvo]);

  return {
    form,
    mudar,
    alterados,
    erros,
    pendencias,
    previa,
    escolherImagem,
    removerImagem,
    salvando,
    salvar,
    descartar,
    paywall,
    fecharPaywall: () => setPaywall(null),
  };
}
