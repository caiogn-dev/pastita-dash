import React, { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import api, { getErrorMessage, normalizePaginatedResponse } from '../../services/api';
import { Aviso, Button, FalhaAoCarregar, Skeleton } from '../../components/ui';
import { cn } from '../../utils/cn';
import { estadoDaLista } from '../../utils/estadoDaLista';
import { ROTULO_DA_FONTE } from './PainelDoIngrediente';

interface Alergenico { valor: string; rotulo: string; gluten: boolean }
interface Pendente {
  id: string; display_name: string; store: string | null; source: string;
  allergens: string[]; may_contain: string[];
}

/**
 * Revisar alergênico de 51 ingredientes, um modal por vez, é onde a pessoa
 * desiste — e enquanto ela não termina, NENHUMA etiqueta declara alergênico,
 * porque a regra se recusa a afirmar em cima de cadastro não revisado.
 *
 * A maioria são alimentos íntegros da TACO e da POF: alface, cenoura, cebola.
 * Não têm alergênico nenhum. Mas "não tem" precisa ser dito, não deduzido do
 * silêncio — então o caminho rápido existe e é explícito, não automático.
 *
 * Mora dentro de uma janela aberta pelo aviso da Tabela nutricional (14/12):
 * ficou quatro meses pronta e sem ninguém que a montasse. O título vem de
 * quem a abre.
 */
export default function RevisaoDeAlergenicos({ storeUuid, aoTerminar }: {
  storeUuid?: string; aoTerminar?: () => void;
}) {
  const [alergenicos, setAlergenicos] = useState<Alergenico[]>([]);
  const [pendentes, setPendentes] = useState<Pendente[]>([]);
  const [marcados, setMarcados] = useState<Record<string, string[]>>({});
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [carregando, setCarregando] = useState(true);
  const [carregou, setCarregou] = useState(false);
  const [falhou, setFalhou] = useState(false);
  // Qual dos dois botões está gravando: o giro aparece só nele.
  const [salvando, setSalvando] = useState<'sem' | 'selecionados' | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setFalhou(false);
    try {
      const [listaAlerg, listaIng] = await Promise.all([
        api.get('/nutrition/alergenicos/'),
        api.get('/nutrition/ingredients/pendentes/', { params: { store: storeUuid } }),
      ]);
      setAlergenicos(listaAlerg.data.alergenicos || []);
      const itens = normalizePaginatedResponse<Pendente>(listaIng.data);
      setPendentes(itens);
      setMarcados(Object.fromEntries(itens.map((i) => [i.id, i.allergens || []])));
      setCarregou(true);
    } catch {
      // Sem isto a lista ficava [] e a tela dizia "Alergênicos em dia" — um
      // vazio confiante quando quem caiu foi a conexão.
      setFalhou(true);
    } finally { setCarregando(false); }
  }, [storeUuid]);

  useEffect(() => { carregar(); }, [carregar]);

  // Marcar um alergênico já é revisar aquela linha: sem selecionar junto, o
  // "Revisar selecionados" ignorava justamente o que a pessoa acabou de marcar.
  const alternar = (id: string, valor: string) => {
    setMarcados((m) => {
      const atual = m[id] || [];
      return { ...m, [id]: atual.includes(valor) ? atual.filter((v) => v !== valor) : [...atual, valor] };
    });
    setSelecionados((s) => (s.has(id) ? s : new Set(s).add(id)));
  };

  const alternarSelecao = (id: string) => setSelecionados((s) => {
    const novo = new Set(s);
    if (novo.has(id)) novo.delete(id); else novo.add(id);
    return novo;
  });

  const semAlergenico = useMemo(
    () => pendentes.filter((p) => !(marcados[p.id] || []).length).map((p) => p.id),
    [pendentes, marcados],
  );

  const confirmar = async (ids: string[], qual: 'sem' | 'selecionados') => {
    if (!ids.length) return;
    setSalvando(qual);
    let feitos = 0;
    for (const id of ids) {
      const pendente = pendentes.find((p) => p.id === id);
      if (!pendente) continue;
      try {
        // Alimento oficial não é editável: a loja adota uma cópia sua e
        // revisa nela, e as receitas dela passam a apontar para a cópia.
        let alvo = pendente.id;
        if (!pendente.store) {
          const { data } = await api.post(`/nutrition/ingredients/${pendente.id}/adotar/`, { store: storeUuid });
          alvo = data.id;
        }
        await api.patch(`/nutrition/ingredients/${alvo}/`, {
          allergens: marcados[id] || [], allergens_reviewed: true,
        });
        feitos += 1;
      } catch (e) { toast.error(`${pendente.display_name}: ${getErrorMessage(e)}`); }
    }
    setSalvando(null);
    if (feitos) {
      toast.success(feitos === 1 ? '1 ingrediente revisado' : `${feitos} ingredientes revisados`);
      setSelecionados(new Set());
      await carregar();
      aoTerminar?.();
    }
  };

  const estado = estadoDaLista({ temDados: carregou, buscando: carregando, falhou, quantidade: pendentes.length });

  if (estado === 'carregando') {
    return (
      <div role="status" aria-label="Carregando ingredientes a revisar" className="space-y-3">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  if (estado === 'falhou') {
    return <FalhaAoCarregar titulo="Não foi possível carregar os ingredientes a revisar" onTentarDeNovo={carregar} />;
  }

  if (estado === 'vazio') return <Aviso tom="sucesso" titulo="Alergênicos em dia" />;

  const qtdSelecionados = selecionados.size;

  return (
    <div className="space-y-4">
      <div className="superficie-2 flex flex-wrap items-center gap-2 p-3">
        <Button
          variant="outline"
          size="sm"
          disabled={!!salvando || !semAlergenico.length}
          isLoading={salvando === 'sem'}
          title="Alface, cenoura, cebola e afins não têm alergênico, mas isso precisa ser afirmado por você."
          onClick={() => confirmar(semAlergenico, 'sem')}
        >
          Confirmar {semAlergenico.length} sem alergênico
        </Button>
        <div className="flex-1" />
        <Button
          size="sm"
          disabled={!!salvando || !qtdSelecionados}
          isLoading={salvando === 'selecionados'}
          onClick={() => confirmar([...selecionados], 'selecionados')}
        >
          {qtdSelecionados ? `Revisar ${qtdSelecionados} selecionado${qtdSelecionados > 1 ? 's' : ''}` : 'Revisar selecionados'}
        </Button>
      </div>

      <ul className="divide-y divide-border-token">
        {pendentes.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
            <input
              type="checkbox"
              aria-label={`Selecionar ${p.display_name}`}
              className="h-4 w-4 accent-[var(--color-brand)]"
              checked={selecionados.has(p.id)}
              onChange={() => alternarSelecao(p.id)}
            />
            <span className="min-w-48 flex-1 text-sm text-fg-token">
              {p.display_name}
              {!p.store && (
                <span className="ml-2 text-xs text-fg-muted-token">{ROTULO_DA_FONTE[p.source] ?? p.source}</span>
              )}
            </span>
            <div role="group" aria-label={`Alergênicos de ${p.display_name}`} className="flex flex-wrap gap-1">
              {alergenicos.map((a) => {
                const on = (marcados[p.id] || []).includes(a.valor);
                return (
                  <button
                    key={a.valor}
                    type="button"
                    aria-pressed={on}
                    disabled={!!salvando}
                    onClick={() => alternar(p.id, a.valor)}
                    className={cn(
                      'rounded-full border px-2 py-0.5 text-xs transition',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50',
                      on
                        ? 'border-danger-token bg-danger-soft font-semibold text-danger-token'
                        : 'border-border-token text-fg-muted-token hover:text-fg-token',
                    )}
                  >
                    {a.rotulo}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
