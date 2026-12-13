/**
 * Formulário de um prêmio (uma fatia). Fica na própria aba, não num modal:
 * a prévia ao lado precisa continuar à vista enquanto o lojista digita o texto
 * da fatia. No celular, onde a prévia desce para o fim da página, uma roda
 * pequena acompanha o formulário.
 *
 * O texto da fatia se escreve sozinho a partir do prêmio ("10% OFF",
 * "Frete grátis") até o lojista escrever o dele.
 */
import React, { useEffect, useRef } from 'react';

import { Button, Campo, CampoDeDinheiro, Input, Secao, Select, Switch } from '../../../components/ui';
import type { TipoDePremio } from '../../../services/roleta';
import { RodaDaRoleta } from './RodaDaRoleta';
import {
  TEXTO_DA_FATIA_MAX, TIPOS_DE_PREMIO, formatarChance,
  type ErrosDoPremio, type RascunhoDoPremio,
} from './regrasDaRoleta';

export interface EditorDePremioProps {
  novo: boolean;
  rascunho: RascunhoDoPremio;
  erros: ErrosDoPremio;
  /** Chance que o prêmio terá com o peso digitado (`null` = desligado). */
  chance: number | null;
  salvando: boolean;
  onMudar: (mudanca: Partial<RascunhoDoPremio>) => void;
  onSalvar: () => void;
  onCancelar: () => void;
  /** Para a roda pequena do celular. */
  fatiasDaPrevia: string[];
  primaria?: string | null;
  secundaria?: string | null;
}

/** Número digitado → número; campo apagado → `null` (não zero). */
const lerNumero = (texto: string): number | null => {
  if (texto.trim() === '') return null;
  const n = Number(texto.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

export const EditorDePremio: React.FC<EditorDePremioProps> = ({
  novo, rascunho: r, erros, chance, salvando, onMudar, onSalvar, onCancelar, fatiasDaPrevia, primaria, secundaria,
}) => {
  const raiz = useRef<HTMLDivElement>(null);

  // Abriu (ou trocou de prêmio — o pai remonta pela chave): leva o foco e a
  // rolagem para o formulário, senão quem clicou em "Editar" no fim da lista
  // não vê nada acontecer.
  useEffect(() => {
    const el = raiz.current;
    el?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    el?.querySelector<HTMLElement>('select, input')?.focus({ preventScroll: true });
  }, []);

  return (
    <div ref={raiz}>
      <Secao titulo={novo ? 'Novo prêmio' : 'Editar prêmio'}>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            onSalvar();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              rotulo="Prêmio"
              valor={r.tipo}
              onMudar={(v) => onMudar({ tipo: v as TipoDePremio })}
              opcoes={TIPOS_DE_PREMIO}
              erro={erros.tipo}
            />
            {r.tipo === 'percentual' && (
              <Campo rotulo="Desconto" obrigatorio erro={erros.valor}>
                <Input
                  type="number"
                  inputMode="decimal"
                  min={1}
                  max={100}
                  step="any"
                  rightAddon="%"
                  value={r.valor ?? ''}
                  onChange={(e) => onMudar({ valor: lerNumero(e.target.value) })}
                />
              </Campo>
            )}
            {r.tipo === 'valor' && (
              <CampoDeDinheiro
                rotulo="Desconto"
                obrigatorio
                erro={erros.valor}
                valor={r.valor}
                onMudar={(valor) => onMudar({ valor })}
              />
            )}

            <Campo
              rotulo="Texto na fatia"
              obrigatorio
              erro={erros.texto_fatia}
              extra={`${r.texto_fatia.length}/${TEXTO_DA_FATIA_MAX}`}
            >
              <Input
                value={r.texto_fatia}
                maxLength={TEXTO_DA_FATIA_MAX}
                title="A última palavra vai para a linha de baixo"
                onChange={(e) => onMudar({ texto_fatia: e.target.value })}
              />
            </Campo>
            <Campo
              rotulo="Peso no sorteio"
              obrigatorio
              erro={erros.peso}
              extra={chance !== null ? `${formatarChance(chance)} de chance` : undefined}
            >
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                title="Quanto maior o peso, mais vezes o prêmio sai"
                value={r.peso ?? ''}
                onChange={(e) => onMudar({ peso: lerNumero(e.target.value) })}
              />
            </Campo>

            {r.tipo !== 'nada' && (
              <CampoDeDinheiro
                rotulo="Pedido mínimo"
                erro={erros.pedido_minimo}
                valor={r.pedido_minimo}
                onMudar={(pedido_minimo) => onMudar({ pedido_minimo })}
              />
            )}
            {r.tipo === 'percentual' && (
              <CampoDeDinheiro
                rotulo="Desconto máximo"
                erro={erros.desconto_maximo}
                valor={r.desconto_maximo}
                onMudar={(desconto_maximo) => onMudar({ desconto_maximo })}
              />
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-fg-token">Prêmio ativo</span>
            <Switch rotulo="Prêmio ativo" ligado={r.ativo} onMudar={(ativo) => onMudar({ ativo })} />
          </div>

          <div className="mx-auto w-40 lg:hidden">
            <RodaDaRoleta decorativa fatias={fatiasDaPrevia} primaria={primaria} secundaria={secundaria} />
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-border-token pt-4">
            <Button type="button" variant="ghost" onClick={onCancelar} disabled={salvando}>
              Cancelar
            </Button>
            <Button type="submit" isLoading={salvando}>
              Salvar prêmio
            </Button>
          </div>
        </form>
      </Secao>
    </div>
  );
};

EditorDePremio.displayName = 'EditorDePremio';

export default EditorDePremio;
