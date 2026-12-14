/**
 * ModalDeAtalhos — o `?` do painel: lista os atalhos da tela que está aberta.
 *
 * A lista não é mantida à mão: sai do registro de `useAtalho`, então todo
 * atalho que uma tela registra aparece aqui sozinho, e some quando a tela sai.
 * `CentralDeAtalhos` é o que a casca monta UMA vez (MainLayout): escuta o `?`
 * e abre o modal.
 *
 * O `?` vale até com gaveta aberta (é quando J/K mais importam) e nunca com o
 * cursor num campo — ali `?` é o caractere.
 */
import React, { Fragment, useMemo, useState } from 'react';

import { Modal } from './modal';
import { cn } from '../../utils/cn';
import {
  GRUPO_DO_PAINEL,
  gruposDeAtalhos,
  teclasParaMostrar,
  useAtalho,
  useAtalhosRegistrados,
  type AtalhoFixo,
} from '../../hooks/useAtalho';

export type { AtalhoFixo };

export interface ModalDeAtalhosProps {
  aberto: boolean;
  onFechar: () => void;
  /** Atalhos do painel inteiro, listados por último no grupo "Painel". */
  fixos?: AtalhoFixo[];
}

/** Uma tecla: `<kbd>` com a mesma altura em todas as linhas. */
export const Tecla: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <kbd
    className={cn(
      'inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-border-token bg-surface-2 px-1.5',
      'font-sans text-caption font-medium text-fg-token',
      className,
    )}
  >
    {children}
  </kbd>
);

/** `['j', 'ArrowDown']` → J ou ↓; `mod+s` → Ctrl S. */
const Combinacoes: React.FC<{ teclas: string[] }> = ({ teclas }) => (
  <span className="flex shrink-0 items-center gap-1.5 text-caption text-fg-muted-token">
    {teclas.map((t, i) => (
      <Fragment key={t}>
        {i > 0 && <span>ou</span>}
        <span className="flex items-center gap-1">
          {teclasParaMostrar(t).map((pedaco) => (
            <Tecla key={pedaco}>{pedaco}</Tecla>
          ))}
        </span>
      </Fragment>
    ))}
  </span>
);

export const ModalDeAtalhos: React.FC<ModalDeAtalhosProps> = ({ aberto, onFechar, fixos = [] }) => {
  const registrados = useAtalhosRegistrados();
  const grupos = useMemo(() => gruposDeAtalhos(registrados, fixos), [registrados, fixos]);
  const daTela = grupos.some((g) => g.grupo !== GRUPO_DO_PAINEL);

  return (
    <Modal open={aberto} onClose={onFechar} title="Atalhos" size="sm">
      <div className="flex flex-col gap-5 pb-2">
        {!daTela && <p className="text-body text-fg-muted-token">Nenhum atalho nesta tela</p>}
        {grupos.map((g) => (
          <section key={g.grupo} aria-label={g.grupo}>
            <h3 className="mb-1 text-caption font-medium text-fg-muted-token">{g.grupo}</h3>
            <ul className="divide-y divide-border-token">
              {g.atalhos.map((a) => (
                <li key={`${a.teclas.join(',')}-${a.descricao}`} className="flex items-center justify-between gap-4 py-2">
                  <span className="min-w-0 text-body text-fg-token">{a.descricao}</span>
                  <Combinacoes teclas={a.teclas} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  );
};

ModalDeAtalhos.displayName = 'ModalDeAtalhos';

const FIXOS_DA_CASCA: AtalhoFixo[] = [{ teclas: ['mod+k'], descricao: 'Buscar no painel' }];

export interface CentralDeAtalhosProps {
  /** Atalhos que a casca trata fora do registro. Padrão: Ctrl+K. */
  fixos?: AtalhoFixo[];
}

/**
 * Monte UMA vez, na casca (MainLayout). Escuta o `?` e abre o modal; o `?` de
 * novo (ou Esc) fecha.
 */
export const CentralDeAtalhos: React.FC<CentralDeAtalhosProps> = ({ fixos = FIXOS_DA_CASCA }) => {
  const [aberto, setAberto] = useState(false);
  useAtalho('?', () => setAberto((v) => !v), {
    descricao: 'Ver atalhos',
    grupo: GRUPO_DO_PAINEL,
    sempre: true,
  });
  return <ModalDeAtalhos aberto={aberto} onFechar={() => setAberto(false)} fixos={fixos} />;
};

CentralDeAtalhos.displayName = 'CentralDeAtalhos';

export default ModalDeAtalhos;
