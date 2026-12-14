/**
 * "Chame hoje" — clientes que estão parando de pedir, cada um com o botão
 * de chamar no WhatsApp.
 *
 * A régua é a do servidor (segmento `em_risco` da lista de Clientes: 30 a 45
 * dias sem comprar), pelo mesmo hook da tela de Clientes — sem cálculo novo
 * aqui. "Ver todos" abre Clientes já na aba "Em risco".
 *
 * "Quem está para pedir" (pelo intervalo de costume) não entra: o servidor
 * não tem esse filtro, e calcular aqui exigiria baixar a base inteira.
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightIcon, ChatBubbleLeftRightIcon, UserGroupIcon } from '@heroicons/react/24/outline';

import { Button, EmptyState, FalhaAoCarregar, Secao, Skeleton } from '../../components/ui';
import { useCustomers } from '../../hooks/queries/useCustomers';
import type { StoreCustomer } from '../../services/storesApi';
import { estadoDaLista } from '../../utils/estadoDaLista';

/** Quantos cabem na coluna sem rolar. O resto está em "Ver todos". */
const QUANTOS_NA_HOME = 5;

export interface ChameHojeProps {
  /** Slug (ou id) da loja — o mesmo que a tela de Clientes usa no cache. */
  rotaDaLoja: string;
  className?: string;
}

const telefoneDe = (c: StoreCustomer) => (c.whatsapp || c.phone || '').replace(/\D/g, '');

const nomeDe = (c: StoreCustomer) => c.user_name?.trim() || c.nome_fantasia?.trim() || c.razao_social?.trim() || 'Cliente';

/** "38 dias sem pedir" — `null` é quem nunca comprou (não cai neste segmento, mas não quebra). */
function semPedirHa(dias: number | null | undefined): string {
  if (dias === null || dias === undefined) return 'nunca pediu';
  return `${dias} ${dias === 1 ? 'dia' : 'dias'} sem pedir`;
}

const EsqueletoDosClientes: React.FC = () => (
  <ul aria-busy="true" aria-label="Carregando clientes" className="divide-y divide-border-token">
    {[0, 1, 2].map((i) => (
      <li key={i} className="flex items-center gap-3 py-2.5">
        <div className="min-w-0 flex-1 space-y-1.5">
          <Skeleton className="h-3.5 w-32 rounded" />
          <Skeleton className="h-3 w-24 rounded" />
        </div>
        <Skeleton className="h-7 w-20 rounded" />
      </li>
    ))}
  </ul>
);

export const ChameHoje: React.FC<ChameHojeProps> = ({ rotaDaLoja, className }) => {
  const navigate = useNavigate();
  const query = useCustomers(rotaDaLoja, '', 1, QUANTOS_NA_HOME, 'em_risco');
  const clientes = query.data?.results ?? [];
  const total = query.data?.count ?? clientes.length;
  const estado = estadoDaLista({
    temDados: query.data !== undefined,
    buscando: query.isLoading || query.isFetching,
    falhou: query.isError,
    quantidade: clientes.length,
  });
  const verTodos = () => navigate(`/stores/${rotaDaLoja}/customers?segmento=em_risco`);

  return (
    <Secao
      titulo="Chame hoje"
      descricao="Parando de pedir"
      contador={estado === 'lista' ? total : undefined}
      className={className}
      acoes={
        estado === 'lista' && total > clientes.length ? (
          <Button size="sm" variant="ghost" rightIcon={<ArrowRightIcon className="h-3.5 w-3.5" />} onClick={verTodos}>
            Ver todos
          </Button>
        ) : undefined
      }
    >
      {estado === 'carregando' ? (
        <EsqueletoDosClientes />
      ) : estado === 'falhou' ? (
        <FalhaAoCarregar titulo="Não foi possível carregar os clientes" onTentarDeNovo={() => void query.refetch()} />
      ) : estado === 'vazio' ? (
        <EmptyState
          className="py-6"
          icone={<UserGroupIcon className="h-8 w-8" />}
          titulo="Ninguém parando de pedir"
          acao={
            <Button size="sm" variant="outline" onClick={() => navigate(`/stores/${rotaDaLoja}/customers`)}>
              Clientes
            </Button>
          }
        />
      ) : (
        <ul aria-label="Clientes para chamar" className="divide-y divide-border-token">
          {clientes.map((c) => {
            const tel = telefoneDe(c);
            const nome = nomeDe(c);
            return (
              <li key={c.id} className="flex items-center gap-3 px-2 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-fg-token">{nome}</span>
                  <span className="block truncate text-caption text-fg-muted-token">{semPedirHa(c.dias_sem_comprar)}</span>
                </span>
                <Button
                  size="xs"
                  variant="outline"
                  leftIcon={<ChatBubbleLeftRightIcon className="h-3.5 w-3.5" aria-hidden />}
                  disabled={!tel}
                  title={tel ? undefined : 'Sem telefone'}
                  aria-label={`Chamar ${nome} no WhatsApp`}
                  onClick={() => navigate(`/inbox/whatsapp?search=${tel}`)}
                  className="shrink-0"
                >
                  Chamar
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </Secao>
  );
};

export default ChameHoje;
