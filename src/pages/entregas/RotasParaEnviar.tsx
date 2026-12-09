/**
 * Coluna da direita em "Montar rotas": as rotas que o servidor já sugeriu
 * (pelas ruas), com paradas arrastáveis — dentro da rota e entre rotas —, o
 * entregador de cada uma e o botão de enviar.
 */
import React, { useState } from 'react';
import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter, useDroppable, useSensor, useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowPathIcon, PaperAirplaneIcon, PlusIcon, UserPlusIcon } from '@heroicons/react/24/outline';

import { Button, RowActions, Select, Switch } from '../../components/ui';
import type { EntregadorDaCasa, PedidoDaEntrega } from '../../services/entregas';
import { formatCurrency } from '../../utils/formatters';
import { cn } from '../../utils/cn';
import {
  corDaRota, duracao, hora, km, numeroDaSacola, paraEnviar, totalAoEntregador, type Lugar, type ParadaRascunho, type RotaRascunho,
} from './montagem';
import { IconeDoCanal, SeloDaMarca } from './pecas';

interface Props {
  rascunho: RotaRascunho[];
  numeroDe: (chave: string) => number;
  pedidos: Map<string, PedidoDaEntrega>;
  entregadores: EntregadorDaCasa[];
  aviso: string;
  podeEnviar: boolean;
  enviando: Set<string>;
  recalculando: Set<string>;
  refazendo: boolean;
  rotaDestacada: number | null;
  onDestacar: (n: number) => void;
  onMover: (de: Lugar, para: Lugar) => void;
  onTirar: (chave: string, indice: number) => void;
  onEntregador: (chave: string, id: string | null) => void;
  onNovaRota: () => void;
  onEnviar: (chave: string) => void;
  onEnviarTodas: () => void;
  onRefazer: () => void;
  onTurno: (id: string, noTurno: boolean) => void;
}

const idDaParada = (chave: string, p: ParadaRascunho) => `${chave}|${p.pedidos.join('+')}`;

export const RotasParaEnviar: React.FC<Props> = (props) => {
  const { rascunho, numeroDe, entregadores, aviso, podeEnviar, enviando, refazendo, onMover, onEnviarTodas } = props;
  const [turnoAberto, setTurnoAberto] = useState(false);
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const noTurno = entregadores.filter((e) => e.no_turno);
  const prontas = rascunho.filter((r) => !('motivo' in paraEnviar(r)));

  const soltar = ({ active, over }: DragEndEvent) => {
    const de = active.data.current as Lugar | undefined;
    const para = over?.data.current as Lugar | undefined;
    if (!de || !para || (de.rota === para.rota && de.indice === para.indice)) return;
    onMover({ rota: de.rota, indice: de.indice }, { rota: para.rota, indice: para.indice });
  };

  return (
    <section aria-label="Rotas para enviar" className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-border-token bg-surface">
      <header className="relative flex items-center gap-2 border-b border-border-token px-3.5 py-2.5 text-sm font-semibold text-fg-token">
        Rotas<span className="font-medium text-fg-muted-token">{rascunho.length}</span>
        <span className="ml-auto flex min-w-0 items-center gap-1.5">
          {noTurno.map((e) => (
            <span key={e.id} title={`${e.nome} no turno${e.ocupado ? ' · na rua' : ''}`} className="flex items-center gap-1 rounded-full border border-border-token bg-surface-2 py-0.5 pl-0.5 pr-2 text-xs font-semibold">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-brand text-[10px] text-brand-ink">{e.nome.slice(0, 1).toUpperCase()}</span>
              <span className="max-w-[72px] truncate">{e.nome.split(' ')[0]}</span>
            </span>
          ))}
          <button
            type="button"
            aria-expanded={turnoAberto}
            aria-label="Quem está no turno"
            title="Quem está no turno"
            onClick={() => setTurnoAberto((v) => !v)}
            className="grid h-7 w-7 place-items-center rounded-lg border border-border-token text-fg-muted-token hover:text-fg-token"
          >
            <UserPlusIcon className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Refazer sugestão"
            title="Refazer sugestão"
            onClick={props.onRefazer}
            disabled={refazendo}
            className="grid h-7 w-7 place-items-center rounded-lg border border-border-token text-fg-muted-token hover:text-fg-token disabled:opacity-50"
          >
            <ArrowPathIcon className={cn('h-3.5 w-3.5', refazendo && 'animate-spin')} />
          </button>
        </span>
        {(turnoAberto || (aviso === 'Ninguém no turno' && entregadores.length > 0)) && (
          <div className="absolute right-2 top-full z-20 mt-1 w-64 rounded-xl border border-border-token bg-surface p-2 shadow-lg">
            <p className="px-1.5 pb-1.5 text-xs font-semibold text-fg-muted-token">No turno</p>
            <ul className="flex flex-col">
              {entregadores.map((e) => (
                <li key={e.id} className="flex items-center gap-2 rounded-lg px-1.5 py-1.5 text-sm font-normal">
                  <span className="min-w-0 flex-1 truncate">{e.nome}</span>
                  {e.ocupado && <span className="text-[11px] font-semibold text-info-token">na rua</span>}
                  <Switch ligado={e.no_turno} onMudar={() => props.onTurno(e.id, !e.no_turno)} rotulo={`${e.nome} no turno`} />
                </li>
              ))}
              {entregadores.length === 0 && (
                <li className="px-1.5 py-2 text-xs text-fg-muted-token">Cadastre entregadores em Configurações › Equipe.</li>
              )}
            </ul>
          </div>
        )}
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-2.5">
        {aviso && aviso !== 'Ninguém no turno' && (
          <p className="rounded-lg border border-border-token bg-warning-soft px-3 py-2 text-xs font-semibold text-warning-token">{aviso}</p>
        )}
        {aviso === 'Ninguém no turno' && (
          <p className="px-2 py-4 text-center text-sm text-fg-muted-token">Ninguém no turno. Ligue quem vai sair.</p>
        )}
        <DndContext sensors={sensores} collisionDetection={closestCenter} onDragEnd={soltar}>
          {rascunho.map((r) => (
            <CartaoDaRota key={r.chave} rota={r} numero={numeroDe(r.chave)} {...props} />
          ))}
        </DndContext>
      </div>

      <footer className="flex flex-col gap-2 border-t border-border-token p-2.5">
        <button
          type="button"
          onClick={props.onNovaRota}
          className="flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold text-fg-muted-token hover:text-fg-token"
        >
          <PlusIcon className="h-3.5 w-3.5" /> Nova rota
        </button>
        {prontas.length > 1 && (
          <Button
            onClick={onEnviarTodas}
            disabled={!podeEnviar || enviando.size > 0}
            title={podeEnviar ? undefined : 'Programadas saem no dia'}
            className="w-full justify-center"
          >
            <PaperAirplaneIcon className="h-4 w-4" /> Enviar as {prontas.length} rotas
          </Button>
        )}
      </footer>
    </section>
  );
};

const CartaoDaRota: React.FC<Props & { rota: RotaRascunho; numero: number }> = ({
  rota, numero, pedidos, entregadores, podeEnviar, enviando, recalculando, rotaDestacada, onDestacar,
  onTirar, onEntregador, onEnviar, rascunho, numeroDe, onMover,
}) => {
  const cor = corDaRota(numero);
  // Área de soltar só na rota vazia: com paradas, quem recebe é a parada sob o
  // cursor — senão a rota inteira competia com elas e a parada ia para o fim.
  const { setNodeRef } = useDroppable({
    id: `rota|${rota.chave}`, data: { rota: rota.chave, indice: rota.paradas.length }, disabled: rota.paradas.length > 0,
  });
  const envio = paraEnviar(rota);
  const total = totalAoEntregador(rota);
  const emPreparo = rota.paradas.filter((p) => p.pedidos.some((id) => pedidos.get(id)?.em_preparo)).length;
  const ultimaEta = [...rota.paradas].reverse().find((p) => p.eta)?.eta ?? null;
  const ocupadoAqui = enviando.has(rota.chave);
  const destacada = rotaDestacada === numero;
  const outras = rascunho.filter((x) => x.chave !== rota.chave);

  const resumo = [
    `${rota.paradas.length} ${rota.paradas.length === 1 ? 'parada' : 'paradas'}`,
    !rota.mexida && rota.distancia_m ? km(rota.distancia_m / 1000) : '',
    !rota.mexida ? duracao(rota.duracao_s) : '',
  ].filter(Boolean).join(' · ');

  return (
    <article className="flex flex-col rounded-xl border bg-surface-2" style={{ borderColor: destacada ? cor : undefined }}>
      <div className="flex items-center gap-2 px-3 pb-1.5 pt-2.5">
        <button type="button" onClick={() => onDestacar(numero)} title="Destacar no mapa" className="flex items-center gap-2 text-sm font-bold text-fg-token">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: cor }} />
          Rota {numero}
        </button>
        <Select
          className="ml-auto w-40"
          rotuloOculto={`Entregador da rota ${numero}`}
          valor={rota.entregadorId ?? ''}
          vazio="Escolha o entregador"
          onMudar={(v) => onEntregador(rota.chave, v || null)}
          opcoes={entregadores.map((e) => ({ valor: e.id, rotulo: e.ocupado ? `${e.nome} (na rua)` : e.nome }))}
        />
      </div>
      <div className="flex gap-2.5 px-3 pb-2 pl-[30px] text-xs text-fg-muted-token">
        <span>{resumo}</span>
        {recalculando.has(rota.chave) ? <span>recalculando…</span> : ultimaEta && <span>última ~{hora(ultimaEta)}</span>}
        {rota.aproximado && !rota.mexida && <span title="Sem o traçado do Google: distância em linha reta">aproximada</span>}
      </div>

      <SortableContext id={rota.chave} items={rota.paradas.map((p) => idDaParada(rota.chave, p))} strategy={verticalListSortingStrategy}>
        <ol ref={setNodeRef} className="flex min-h-[36px] flex-col gap-0.5 px-2">
          {rota.paradas.length === 0 && (
            <li className="rounded-lg border border-dashed border-border-token px-3 py-2 text-center text-xs text-fg-muted-token">Arraste paradas para cá</li>
          )}
          {rota.paradas.map((p, i) => (
            <LinhaDaParada
              key={idDaParada(rota.chave, p)}
              id={idDaParada(rota.chave, p)}
              lugar={{ rota: rota.chave, indice: i }}
              parada={p}
              cor={cor}
              pedidos={pedidos}
              acoes={[
                ...outras.map((o) => ({
                  rotulo: `Mover para a rota ${numeroDe(o.chave)}`,
                  onClick: () => onMover({ rota: rota.chave, indice: i }, { rota: o.chave, indice: o.paradas.length }),
                })),
                ...(i > 0 ? [{ rotulo: 'Subir', onClick: () => onMover({ rota: rota.chave, indice: i }, { rota: rota.chave, indice: i - 1 }) }] : []),
                ...(i < rota.paradas.length - 1 ? [{ rotulo: 'Descer', onClick: () => onMover({ rota: rota.chave, indice: i }, { rota: rota.chave, indice: i + 1 }) }] : []),
                { rotulo: 'Tirar da rota', onClick: () => onTirar(rota.chave, i), destrutiva: true },
              ]}
            />
          ))}
        </ol>
      </SortableContext>

      <div className="mt-1 flex items-center gap-2 border-t border-border-token px-3 py-2.5">
        {total !== null && (
          <span className="whitespace-nowrap text-xs text-fg-muted-token">≈ <b className="text-fg-token">{formatCurrency(total)}</b> ao entregador</span>
        )}
        {emPreparo > 0 && <span className="whitespace-nowrap text-[11px] font-bold text-info-token">{emPreparo} em preparo</span>}
        <Button
          variant="secondary"
          size="sm"
          className="ml-auto"
          onClick={() => onEnviar(rota.chave)}
          disabled={'motivo' in envio || !podeEnviar || ocupadoAqui}
          title={'motivo' in envio ? envio.motivo : (podeEnviar ? 'Manda a rota no app e no WhatsApp do entregador' : 'Programadas saem no dia')}
        >
          <PaperAirplaneIcon className="h-3.5 w-3.5" /> {ocupadoAqui ? 'Enviando…' : 'Enviar'}
        </Button>
      </div>
    </article>
  );
};

const LinhaDaParada: React.FC<{
  id: string;
  lugar: Lugar;
  parada: ParadaRascunho;
  cor: string;
  pedidos: Map<string, PedidoDaEntrega>;
  acoes: { rotulo: string; onClick: () => void; destrutiva?: boolean }[];
}> = ({ id, lugar, parada, cor, pedidos, acoes }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, data: lugar });
  const lista = parada.pedidos.map((pid) => pedidos.get(pid)).filter((p): p is PedidoDaEntrega => Boolean(p));
  const primeiro = lista[0];
  const cobrar = lista.filter((p) => p.cobranca.cobrar);
  const preparo = lista.some((p) => p.em_preparo);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('grid grid-cols-[14px_22px_minmax(0,1fr)_auto_auto] items-center gap-1.5 border-t border-border-token px-1 py-1.5 text-xs', isDragging && 'relative z-10 rounded-lg bg-surface opacity-90 shadow-lg')}
    >
      <button type="button" aria-label="Arrastar para reordenar" className="cursor-grab touch-none text-fg-muted-token" {...attributes} {...listeners}>
        <svg aria-hidden="true" width="12" height="14" viewBox="0 0 12 14" fill="currentColor"><circle cx="3" cy="3" r="1.3" /><circle cx="9" cy="3" r="1.3" /><circle cx="3" cy="7" r="1.3" /><circle cx="9" cy="7" r="1.3" /><circle cx="3" cy="11" r="1.3" /><circle cx="9" cy="11" r="1.3" /></svg>
      </button>
      <span
        className="grid h-[22px] w-[22px] place-items-center rounded-full border-2 text-[10px] font-extrabold"
        style={{ borderColor: cor, background: preparo ? 'transparent' : cor, color: preparo ? cor : '#0f0d0b' }}
      >
        {lugar.indice + 1}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-1">
          {lista.map((p) => <SeloDaMarca key={p.id} marca={p.marca} pequeno />)}
          <b className="truncate font-semibold text-fg-token">{lista.map((p) => p.cliente || 'Cliente').filter((n, i, a) => a.indexOf(n) === i).join(' · ')}</b>
        </span>
        {primeiro && (
          <span className="flex min-w-0 items-center gap-1 text-fg-muted-token">
            <IconeDoCanal canal={primeiro.marca.canal} />
            <span className="truncate">#{lista.map(numeroDaSacola).join(' · ')} · {primeiro.bairro || primeiro.endereco}</span>
          </span>
        )}
      </span>
      <span className="flex flex-col items-end gap-0.5 whitespace-nowrap">
        <span className="text-fg-muted-token">{parada.eta ? `~${hora(parada.eta)}` : km(parada.km ?? primeiro?.km)}</span>
        {cobrar.length > 0 && (
          <span title={cobrar.flatMap((p) => p.cobranca.linhas).join('\n')} className="rounded border border-warning-token px-1 text-[10px] font-extrabold text-warning-token">COBRAR</span>
        )}
        {preparo && <span title="Ainda na cozinha" className="text-[10px] font-bold text-info-token">preparo</span>}
        {parada.atrasa && <span title="Chega depois do horário prometido" className="text-[10px] font-bold text-danger-token">atrasa</span>}
      </span>
      <RowActions rotulo={`Parada ${lugar.indice + 1}`} acoes={acoes} />
    </li>
  );
};
