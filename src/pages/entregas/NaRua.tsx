/**
 * Coluna da direita em "Na rua": um cartão por rota enviada — progresso,
 * sinal do GPS, horário de cada parada, Ligar/WhatsApp — e as ações que
 * fazem a rota andar pelo painel enquanto o entregador não tem o app.
 */
import React from 'react';
import { ClipboardDocumentIcon, PhoneIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

import { Button, RowActions } from '../../components/ui';
import type { EntregadorDaCasa, ParadaDaRota, RotaDaCasa } from '../../services/entregas';
import { cn } from '../../utils/cn';
import {
  COR_DO_TOM, MOTIVOS_DE_NAO_ENTREGA, corDaRota, hora, pendentesComPrimeiro, pendentesTrocadas, progressoDaRota,
  sinalDaRota,
} from './montagem';
import { SeloDaMarca } from './pecas';

interface Props {
  rotas: RotaDaCasa[];
  agora: Date;
  semRota: number;
  ocupadas: Set<string>;
  rotaDestacada: number | null;
  onDestacar: (n: number) => void;
  onIniciar: (rota: RotaDaCasa) => void;
  onCancelar: (rota: RotaDaCasa) => void;
  onEntregue: (parada: ParadaDaRota) => void;
  onNaoEntregue: (parada: ParadaDaRota, motivo: string) => void;
  onMontar: () => void;
  /** Quem pode receber a rota no lugar do atual (só enquanto ela não saiu). */
  entregadores: EntregadorDaCasa[];
  /** Nova ordem das pendentes (ids), para rota enviada ou na rua. */
  onReordenar: (rota: RotaDaCasa, paradas: string[]) => void;
  /** Tira a parada; na rua o pedido volta para a fila. */
  onTirar: (rota: RotaDaCasa, parada: ParadaDaRota) => void;
  /** Leva a parada para outra rota que também ainda não saiu. */
  onMover: (parada: ParadaDaRota, destino: RotaDaCasa) => void;
  onPassar: (rota: RotaDaCasa, entregadorId: string) => void;
}

const soDigitos = (t: string) => (t || '').replace(/\D/g, '');

export const NaRua: React.FC<Props> = ({
  rotas, agora, semRota, ocupadas, rotaDestacada, onDestacar, onIniciar, onCancelar, onEntregue, onNaoEntregue, onMontar,
  entregadores, onReordenar, onTirar, onMover, onPassar,
}) => (
  <section aria-label="Rotas na rua" className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-border-token bg-surface">
    <header className="flex items-center gap-2 border-b border-border-token px-3.5 py-2.5 text-sm font-semibold text-fg-token">
      Na rua<span className="font-medium text-fg-muted-token">{rotas.length}</span>
      <span className="ml-auto text-xs font-medium text-fg-muted-token">{hora(agora.toISOString())}</span>
    </header>
    <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-2.5">
      {rotas.length === 0 && <p className="px-2 py-6 text-center text-sm text-fg-muted-token">Nenhuma rota na rua.</p>}
      {rotas.map((r) => {
        const cor = corDaRota(r.numero);
        const { feitas, total } = progressoDaRota(r);
        const sinal = sinalDaRota(r, agora);
        const tel = soDigitos(r.entregador.telefone);
        const ocupada = ocupadas.has(r.id);
        const proxima = r.paradas.find((p) => p.status === 'pendente');
        const naLoja = r.status === 'enviada';
        const destinos = naLoja ? rotas.filter((o) => o.id !== r.id && o.status === 'enviada') : [];
        const outros = naLoja ? entregadores.filter((e) => e.id !== r.entregador.id) : [];
        return (
          <article key={r.id} className="flex flex-col gap-2.5 rounded-xl border bg-surface-2 p-3" style={{ borderColor: rotaDestacada === r.numero ? cor : undefined }}>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => onDestacar(r.numero)} title="Destacar no mapa" className="flex min-w-0 items-center gap-2 text-left">
                <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full text-[13px] font-extrabold text-[#0f0d0b]" style={{ background: cor }}>
                  {r.entregador.nome.slice(0, 1).toUpperCase()}
                </span>
                <span className="flex min-w-0 flex-col leading-tight">
                  <b className="truncate text-sm text-fg-token">{r.entregador.nome}</b>
                  <span className="text-xs text-fg-muted-token">Rota {r.numero} · {feitas} de {total} entregues</span>
                </span>
              </button>
              <span className="ml-auto flex items-center gap-1.5">
                {tel && (
                  <a href={`tel:+${tel}`} aria-label={`Ligar para ${r.entregador.nome}`} title="Ligar" className="grid h-8 w-8 place-items-center rounded-lg border border-border-token text-fg-muted-token hover:text-fg-token">
                    <PhoneIcon className="h-4 w-4" />
                  </a>
                )}
                {tel && (
                  <a href={`https://wa.me/${tel}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp do ${r.entregador.nome}`} title="WhatsApp" className="grid h-8 w-8 place-items-center rounded-lg border border-border-token text-success-token">
                    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><path d="M4 20l1.3-3.9A8 8 0 1112 20a8 8 0 01-4-1.1z" /></svg>
                  </a>
                )}
                <RowActions
                  rotulo={`Rota ${r.numero}`}
                  acoes={[
                    ...(naLoja ? [{ rotulo: 'Saiu agora', onClick: () => onIniciar(r), desabilitada: ocupada }] : []),
                    ...outros.map((e) => ({ rotulo: `Passar para ${e.nome}`, onClick: () => onPassar(r, e.id), desabilitada: ocupada })),
                    { rotulo: 'Cancelar a rota', onClick: () => onCancelar(r), destrutiva: true, desabilitada: ocupada },
                  ]}
                />
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-border-token">
              <span className="block h-full rounded-full" style={{ width: `${total ? Math.round((feitas / total) * 100) : 0}%`, background: cor }} />
            </div>
            <div className={cn('flex items-center gap-1.5 text-xs font-semibold', COR_DO_TOM[sinal.tom])}>
              <span className="h-[7px] w-[7px] rounded-full bg-current" />{sinal.texto}
            </div>
            {r.aviso_erro && (
              <div className="flex items-start gap-2 rounded-lg bg-warning-soft px-2.5 py-2 text-xs text-warning-token">
                <span className="flex-1">O WhatsApp não foi: {r.aviso_erro}</span>
                <button
                  type="button"
                  className="flex shrink-0 items-center gap-1 font-semibold underline"
                  onClick={() => { void navigator.clipboard?.writeText(r.texto).then(() => toast.success('Texto da rota copiado')); }}
                >
                  <ClipboardDocumentIcon className="h-3.5 w-3.5" /> Copiar texto da rota
                </button>
              </div>
            )}
            <ol className="flex flex-col">
              {r.paradas.map((p) => {
                const feita = p.status !== 'pendente';
                const ehProxima = proxima?.id === p.id;
                const nomes = p.pedidos.map((x) => x.cliente || 'Cliente').filter((n, i, a) => a.indexOf(n) === i).join(' · ');
                return (
                  <li key={p.id} className={cn('grid grid-cols-[22px_minmax(0,1fr)_auto_auto] items-center gap-2 border-t border-border-token px-0.5 py-1.5 text-xs', feita && 'opacity-60')}>
                    <span
                      className="grid h-[22px] w-[22px] place-items-center rounded-full border-2 text-[10px] font-extrabold"
                      style={{ borderColor: cor, background: feita ? cor : 'transparent', color: feita ? '#0f0d0b' : cor }}
                      title={p.status === 'nao_entregue' ? `Não entregue${p.motivo ? `: ${p.motivo}` : ''}` : undefined}
                    >
                      {p.status === 'entregue' ? '✓' : p.status === 'nao_entregue' ? '✕' : p.ordem}
                    </span>
                    <span className="flex min-w-0 items-center gap-1">
                      {p.pedidos.map((x) => <SeloDaMarca key={x.id} marca={x.marca} pequeno />)}
                      <b className={cn('truncate text-fg-token', ehProxima ? 'font-bold' : 'font-medium')}>{nomes}</b>
                      <span className="truncate text-fg-muted-token">{p.pedidos[0]?.bairro}</span>
                    </span>
                    <span className={cn('whitespace-nowrap font-bold', p.status === 'entregue' ? 'text-success-token' : p.status === 'nao_entregue' ? 'text-danger-token' : ehProxima ? 'text-fg-token' : 'text-fg-muted-token')}>
                      {feita ? hora(p.resolvida_em) : p.eta ? `~${hora(p.eta)}` : ''}
                    </span>
                    {feita ? <span /> : (
                      <RowActions
                        rotulo={`Parada ${p.ordem} da Rota ${r.numero}`}
                        acoes={acoesDaParada(r, p, {
                          ehProxima, naLoja, ocupada, destinos,
                          onReordenar, onTirar, onMover, onEntregue, onNaoEntregue,
                        })}
                      />
                    )}
                  </li>
                );
              })}
            </ol>
          </article>
        );
      })}
    </div>
    <footer className="border-t border-border-token p-2.5">
      <Button variant="outline" className="w-full justify-center" onClick={onMontar}>
        Montar a próxima rota{semRota > 0 ? ` · ${semRota} ${semRota === 1 ? 'pedido' : 'pedidos'}` : ''}
      </Button>
    </footer>
  </section>
);

interface Contexto {
  ehProxima: boolean;
  naLoja: boolean;
  ocupada: boolean;
  destinos: RotaDaCasa[];
  onReordenar: Props['onReordenar'];
  onTirar: Props['onTirar'];
  onMover: Props['onMover'];
  onEntregue: Props['onEntregue'];
  onNaoEntregue: Props['onNaoEntregue'];
}

/**
 * O ⋮ de uma parada pendente. Ordem primeiro (é o que o cliente pede pelo
 * WhatsApp: "entrega a minha antes"), depois para onde ela vai, depois o
 * desfecho. Entregue/Não entregue só valem com a rota na rua.
 */
function acoesDaParada(r: RotaDaCasa, p: ParadaDaRota, c: Contexto) {
  const subir = pendentesTrocadas(r, p.id, -1);
  const descer = pendentesTrocadas(r, p.id, 1);
  return [
    ...(!c.ehProxima ? [{ rotulo: 'Fazer agora', onClick: () => c.onReordenar(r, pendentesComPrimeiro(r, p.id)), desabilitada: c.ocupada }] : []),
    ...(subir ? [{ rotulo: 'Subir', onClick: () => c.onReordenar(r, subir), desabilitada: c.ocupada }] : []),
    ...(descer ? [{ rotulo: 'Descer', onClick: () => c.onReordenar(r, descer), desabilitada: c.ocupada }] : []),
    ...c.destinos.map((d) => ({
      rotulo: `Mover para a Rota ${d.numero} · ${d.entregador.nome}`, onClick: () => c.onMover(p, d), desabilitada: c.ocupada,
    })),
    ...(!c.naLoja ? [
      { rotulo: 'Entregue', onClick: () => c.onEntregue(p), desabilitada: c.ocupada },
      ...MOTIVOS_DE_NAO_ENTREGA.map((m) => ({ rotulo: `Não entregue — ${m.toLowerCase()}`, onClick: () => c.onNaoEntregue(p, m), desabilitada: c.ocupada })),
    ] : []),
    {
      rotulo: c.naLoja ? 'Tirar da rota' : 'Tirar da rota (volta para a fila)',
      onClick: () => c.onTirar(r, p), destrutiva: true, desabilitada: c.ocupada,
    },
  ];
}
