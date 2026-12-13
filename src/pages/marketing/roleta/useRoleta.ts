/**
 * Estado da tela da roleta: o que está gravado (react-query), o rascunho da
 * configuração, o prêmio em edição e as gravações.
 *
 * Duas regras de gravação, de propósito diferentes:
 *  - Configuração é RASCUNHO: o lojista mexe, vê na prévia e salva de uma vez
 *    (BarraDeAlteracoes). Vai só o que mudou — o PUT do servidor é parcial.
 *  - Prêmio grava NA HORA (adicionar, editar, ligar, desligar, excluir), como
 *    a lista de cupons. A tela só mostra o prêmio depois que o servidor
 *    confirmou: nada aparece salvo sem estar.
 *
 * Toda gravação devolve a configuração inteira, que vira o cache da tela
 * (`setQueryData`): salvou, a tela mostra o dado novo sem F5.
 *
 * Os rascunhos levam a loja junto: trocar de loja com a tela aberta descarta
 * o rascunho da anterior em vez de salvá-lo na nova.
 */
import { useCallback, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

import { getErrorMessage } from '../../../services/api';
import {
  roletaService, type ConfigDaRoleta, type PremioDaRoleta, type PremioParaEnviar,
} from '../../../services/roleta';
import { soOQueMudou } from '../../../utils/soOQueMudou';
import {
  TEXTO_PADRAO, TITULO_PADRAO, chancesDosPremios, errosDoServidor, mudarPremio, premioParaEnviar,
  rascunhoDaConfig, rascunhoDoPremio, validarConfig, validarPremio,
  type ErrosDaConfig, type ErrosDoPremio, type RascunhoDaConfig, type RascunhoDoPremio,
} from './regrasDaRoleta';

export interface OpcoesDeConfirmacao {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'info';
}
export type Confirmar = (opcoes: OpcoesDeConfirmacao) => Promise<boolean>;

/** O que aconteceu ao salvar a configuração — a página decide para onde ir. */
export type ResultadoDoSalvar = 'salvo' | 'nada' | 'invalido' | 'cancelado' | 'falhou';

export interface EditorDoPremio {
  /** `null` = prêmio novo (entra no fim da roda). */
  indice: number | null;
  rascunho: RascunhoDoPremio;
  erros: ErrosDoPremio;
}

export const chaveDaRoleta = (loja: string) => ['roleta', loja] as const;

const CONFIRA = 'Confira os campos marcados.';
const temErro = (erros: object) => Object.keys(erros).length > 0;
const semOsCampos = <T extends object>(erros: T, campos: string[]): T => {
  const resto = { ...erros };
  for (const c of campos) delete (resto as Record<string, unknown>)[c];
  return resto;
};

/** Estado que só vale para a loja em que nasceu. */
interface DaLoja<T> { loja: string; valor: T }

export function useRoleta(loja: string, { confirmar, nomeDaLoja }: { confirmar: Confirmar; nomeDaLoja: string }) {
  const cliente = useQueryClient();
  const chave = useMemo(() => chaveDaRoleta(loja), [loja]);
  const consulta = useQuery({
    queryKey: chave,
    queryFn: () => roletaService.ler(loja),
    enabled: Boolean(loja),
  });
  const salva = consulta.data;

  const [rascunhoDaLoja, setRascunho] = useState<DaLoja<RascunhoDaConfig> | null>(null);
  const [errosDaLoja, setErrosDaConfig] = useState<DaLoja<ErrosDaConfig> | null>(null);
  const [editorDaLoja, setEditor] = useState<DaLoja<EditorDoPremio> | null>(null);
  const [salvandoConfig, setSalvandoConfig] = useState(false);
  const [salvandoPremios, setSalvandoPremios] = useState(false);
  const [usandoSugestoes, setUsandoSugestoes] = useState(false);

  const daLoja = <T,>(estado: DaLoja<T> | null): T | null => (estado && estado.loja === loja ? estado.valor : null);
  const editor = daLoja(editorDaLoja);
  const errosDaConfig = daLoja(errosDaLoja) ?? {};

  // ── Configuração ─────────────────────────────────────────────────────────

  const base = useMemo(() => (salva ? rascunhoDaConfig(salva) : null), [salva]);
  const config = daLoja(rascunhoDaLoja) ?? base;
  const mudancas = useMemo(
    () => (base && config ? (soOQueMudou(base, config) as Partial<RascunhoDaConfig>) : {}),
    [base, config],
  );
  const alteracoes = Object.keys(mudancas).length;

  const mudarConfig = useCallback((mudanca: Partial<RascunhoDaConfig>) => {
    if (!config) return;
    setRascunho({ loja, valor: { ...config, ...mudanca } });
    setErrosDaConfig((e) => (e ? { loja, valor: semOsCampos(e.valor, Object.keys(mudanca)) } : e));
  }, [config, loja]);

  const descartarConfig = useCallback(() => {
    setRascunho(null);
    setErrosDaConfig(null);
  }, []);

  const salvarConfig = useCallback(async (): Promise<ResultadoDoSalvar> => {
    if (!salva || !config || alteracoes === 0) return 'nada';
    const ligando = mudancas.ativo === true;
    const erros = validarConfig(config, { ligando, premiosAtivos: salva.premios.filter((p) => p.ativo).length });
    if (temErro(erros)) {
      setErrosDaConfig({ loja, valor: erros });
      toast.error(CONFIRA);
      return 'invalido';
    }
    // Ligar é decisão por loja (o dono escolhe onde liga): pergunta antes.
    if (ligando) {
      const ok = await confirmar({
        title: 'Ligar a roleta?',
        message: nomeDaLoja
          ? `Ela começa a aparecer para quem abre o cardápio de ${nomeDaLoja}.`
          : 'Ela começa a aparecer para quem abre o cardápio.',
        confirmText: 'Ligar roleta',
        variant: 'warning',
      });
      if (!ok) return 'cancelado';
    }
    setSalvandoConfig(true);
    try {
      const nova = await roletaService.salvar(loja, mudancas);
      cliente.setQueryData(chave, nova);
      setRascunho(null);
      setErrosDaConfig(null);
      toast.success(ligando ? 'Roleta ligada' : mudancas.ativo === false ? 'Roleta desligada' : 'Roleta salva');
      return 'salvo';
    } catch (erro) {
      const doServidor = errosDoServidor(erro);
      if (doServidor && temErro(doServidor.config)) {
        setErrosDaConfig({ loja, valor: doServidor.config });
        toast.error(CONFIRA);
        return 'invalido';
      }
      toast.error(getErrorMessage(erro));
      return 'falhou';
    } finally {
      setSalvandoConfig(false);
    }
  }, [salva, config, alteracoes, mudancas, loja, confirmar, nomeDaLoja, cliente, chave]);

  // ── Prêmios ──────────────────────────────────────────────────────────────

  const premios = useMemo(() => salva?.premios ?? [], [salva]);
  const chances = useMemo(() => chancesDosPremios(premios), [premios]);

  /** A roleta está ligada e esta lista a deixaria sem fatia no cardápio. */
  const deixaSemAtivo = useCallback(
    (lista: Pick<PremioDaRoleta, 'ativo'>[]) =>
      Boolean(salva?.ativo) && premios.some((p) => p.ativo) && !lista.some((p) => p.ativo),
    [salva, premios],
  );

  const gravarPremios = useCallback(async (
    lista: PremioParaEnviar[], sucesso: string, indiceNoEditor?: number,
  ): Promise<ConfigDaRoleta | null> => {
    setSalvandoPremios(true);
    try {
      const nova = await roletaService.salvar(loja, { premios: lista });
      cliente.setQueryData(chave, nova);
      toast.success(sucesso);
      return nova;
    } catch (erro) {
      const doEditor = indiceNoEditor !== undefined ? errosDoServidor(erro)?.premios[indiceNoEditor] : undefined;
      if (doEditor && temErro(doEditor)) {
        setEditor((e) => (e && e.loja === loja ? { loja, valor: { ...e.valor, erros: doEditor } } : e));
        toast.error(CONFIRA);
      } else {
        toast.error(getErrorMessage(erro));
      }
      return null;
    } finally {
      setSalvandoPremios(false);
    }
  }, [loja, cliente, chave]);

  const confirmarSemAtivo = useCallback((titulo: string, confirmText: string) => confirmar({
    title: titulo,
    message: 'Sem prêmio ativo, a roleta sai do cardápio.',
    confirmText,
    variant: 'warning',
  }), [confirmar]);

  const novoPremio = useCallback(() => {
    setEditor({ loja, valor: { indice: null, rascunho: rascunhoDoPremio(), erros: {} } });
  }, [loja]);

  const editarPremio = useCallback((indice: number) => {
    const premio = premios[indice];
    if (premio) setEditor({ loja, valor: { indice, rascunho: rascunhoDoPremio(premio), erros: {} } });
  }, [loja, premios]);

  const mudarEditor = useCallback((mudanca: Partial<RascunhoDoPremio>) => {
    setEditor((e) => (e && e.loja === loja
      ? { loja, valor: { ...e.valor, rascunho: mudarPremio(e.valor.rascunho, mudanca), erros: semOsCampos(e.valor.erros, Object.keys(mudanca)) } }
      : e));
  }, [loja]);

  const cancelarEditor = useCallback(() => setEditor(null), []);

  const salvarEditor = useCallback(async () => {
    if (!editor) return;
    const erros = validarPremio(editor.rascunho);
    if (temErro(erros)) {
      setEditor({ loja, valor: { ...editor, erros } });
      return;
    }
    const enviado = premioParaEnviar(editor.rascunho);
    const novo = editor.indice === null;
    const lista: PremioParaEnviar[] = novo
      ? [...premios, enviado]
      : premios.map((p, i) => (i === editor.indice ? enviado : p));
    if (deixaSemAtivo(lista) && !(await confirmarSemAtivo('Desligar o último prêmio ativo?', 'Desligar prêmio'))) return;
    const salvou = await gravarPremios(lista, novo ? 'Prêmio adicionado' : 'Prêmio salvo', editor.indice ?? premios.length);
    if (salvou) setEditor(null);
  }, [editor, loja, premios, deixaSemAtivo, confirmarSemAtivo, gravarPremios]);

  const alternarPremio = useCallback(async (indice: number, ativo: boolean) => {
    const lista = premios.map((p, i) => (i === indice ? { ...p, ativo } : p));
    if (!ativo && deixaSemAtivo(lista) && !(await confirmarSemAtivo('Desligar o último prêmio ativo?', 'Desligar prêmio'))) return;
    const salvou = await gravarPremios(lista, ativo ? 'Prêmio ligado' : 'Prêmio desligado');
    // O prêmio aberto no editor acompanha o interruptor da linha.
    if (salvou) {
      setEditor((e) => (e && e.loja === loja && e.valor.indice === indice
        ? { loja, valor: { ...e.valor, rascunho: { ...e.valor.rascunho, ativo } } }
        : e));
    }
  }, [premios, deixaSemAtivo, confirmarSemAtivo, gravarPremios, loja]);

  const excluirPremio = useCallback(async (indice: number) => {
    const premio = premios[indice];
    if (!premio) return;
    const lista = premios.filter((_, i) => i !== indice);
    const ok = await confirmar({
      title: `Excluir o prêmio “${premio.texto_fatia}”?`,
      message: deixaSemAtivo(lista) ? 'Era o último prêmio ativo: a roleta sai do cardápio.' : 'A fatia sai da roleta.',
      confirmText: 'Excluir',
      variant: 'danger',
    });
    if (!ok) return;
    const salvou = await gravarPremios(lista, 'Prêmio excluído');
    if (salvou) {
      // O editor aberto continua apontando para o mesmo prêmio (ou fecha, se era ele).
      setEditor((e) => {
        if (!e || e.loja !== loja || e.valor.indice === null) return e;
        if (e.valor.indice === indice) return null;
        return e.valor.indice > indice ? { loja, valor: { ...e.valor, indice: e.valor.indice - 1 } } : e;
      });
    }
  }, [premios, confirmar, deixaSemAtivo, gravarPremios, loja]);

  const usarSugestoes = useCallback(async () => {
    setUsandoSugestoes(true);
    try {
      const nova = await roletaService.usarSugestoes(loja);
      cliente.setQueryData(chave, nova);
      setEditor(null);
      toast.success(`${nova.premios.length} prêmios na roleta`);
    } catch (erro) {
      toast.error(getErrorMessage(erro));
    } finally {
      setUsandoSugestoes(false);
    }
  }, [loja, cliente, chave]);

  // ── Prévia: o gravado com o que está sendo editado por cima ──────────────

  const premiosDaPrevia = useMemo<Pick<PremioDaRoleta, 'texto_fatia' | 'ativo' | 'peso'>[]>(() => {
    if (!editor) return premios;
    const r = editor.rascunho;
    const emEdicao = { texto_fatia: r.texto_fatia, ativo: r.ativo, peso: r.peso ?? 0 };
    return editor.indice === null
      ? [...premios, emEdicao]
      : premios.map((p, i) => (i === editor.indice ? emEdicao : p));
  }, [premios, editor]);

  const chanceDoEditor = editor
    ? chancesDosPremios(premiosDaPrevia)[editor.indice ?? premiosDaPrevia.length - 1] ?? null
    : null;

  const previa = {
    titulo: config?.titulo.trim() || TITULO_PADRAO,
    texto: config?.texto.trim() || TEXTO_PADRAO,
    fatias: premiosDaPrevia.filter((p) => p.ativo).map((p) => p.texto_fatia.trim()),
  };

  return {
    /** Primeira carga ainda em voo (sem dado e sem erro). */
    carregando: !salva && !consulta.isError,
    /** A carga falhou e não há nada em cache: erro acionável, nunca tela vazia. */
    falhou: !salva && consulta.isError,
    tentarDeNovo: () => void consulta.refetch(),
    salva,
    config: {
      valor: config,
      erros: errosDaConfig,
      alteracoes,
      mudar: mudarConfig,
      descartar: descartarConfig,
      salvar: salvarConfig,
      salvando: salvandoConfig,
    },
    premios: {
      lista: premios,
      chances,
      editor,
      chanceDoEditor,
      novo: novoPremio,
      editar: editarPremio,
      mudarEditor,
      cancelarEditor,
      salvarEditor,
      alternar: alternarPremio,
      excluir: excluirPremio,
      usarSugestoes,
      salvando: salvandoPremios,
      usandoSugestoes,
    },
    previa,
  };
}

export type EstadoDaRoleta = ReturnType<typeof useRoleta>;
