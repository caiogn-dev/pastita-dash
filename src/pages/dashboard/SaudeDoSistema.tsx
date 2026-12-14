/**
 * "Saúde do sistema" — só para a equipe (is_staff). Comércio, mensagens,
 * catálogo, agentes e os alertas operacionais do projeto.
 *
 * Saiu de dentro do DashboardPage no redesign de 14/12 (mudança só de
 * lugar). A busca continua na página e só acontece para a equipe: era o
 * request mais caro do Início (~24 queries) e dono de loja nunca via o card.
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightIcon, BoltIcon, CubeIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';

import { Button, Progresso, Secao, SeloDeEstado, Skeleton, Verificacao, estadoDeSaude } from '../../components/ui';
import type { ProjectHealth } from '../../types/dashboard';
import { formatCurrency } from '../../utils/formatters';

/** Área do alerta da saúde do sistema → para onde ele leva. */
function destinoDoAlerta(area: string, storeRoute: string): string {
  if (area === 'orders' || area === 'payments') return `/stores/${storeRoute}/orders`;
  if (area === 'catalog') return `/stores/${storeRoute}/products`;
  if (area === 'messages') return '/whatsapp/inbox';
  return '/analytics';
}

export interface SaudeDoSistemaProps {
  projectHealth: ProjectHealth | null;
  healthLoading: boolean;
  storeRoute: string;
}

export const SaudeDoSistema: React.FC<SaudeDoSistemaProps> = ({ projectHealth, healthLoading, storeRoute }) => {
  const navigate = useNavigate();
  const saude = estadoDeSaude(projectHealth?.status);
  const perdidas = projectHealth?.automation.pipeline.dropped ?? 0;

  return (
    <Secao
      titulo="Saúde do sistema"
      descricao="Visível só para a equipe."
      acoes={
        <>
          <SeloDeEstado tone={saude.tone} ponto>{saude.rotulo}</SeloDeEstado>
          {perdidas > 0 && (
            <SeloDeEstado tone="danger">{perdidas} mensagens perdidas</SeloDeEstado>
          )}
          <Button
            size="sm"
            variant="ghost"
            rightIcon={<ArrowRightIcon className="h-3.5 w-3.5" />}
            onClick={() => navigate('/analytics')}
          >
            Ver analytics
          </Button>
        </>
      }
    >
      {healthLoading && !projectHealth ? (
        <Skeleton count={3} className="h-8" />
      ) : projectHealth ? (
        <div className="grid gap-4 lg:grid-cols-3">
          {/* Comércio e mensagens: três números cada, lidos em linha. */}
          {[
            [
              { rotulo: 'Pedidos 24h', valor: projectHealth.commerce.orders_24h, sub: `${formatCurrency(projectHealth.commerce.revenue_today)} hoje` },
              {
                rotulo: 'Ticket médio',
                valor: formatCurrency(projectHealth.commerce.avg_ticket_month),
                sub: projectHealth.commerce.cancelled_7d > 0
                  ? `${projectHealth.commerce.cancelled_7d} cancel. (7d)`
                  : 'sem cancelamentos',
                subAlerta: projectHealth.commerce.cancelled_7d > 0,
              },
              {
                rotulo: 'Pag. pendentes',
                valor: projectHealth.commerce.payment_pending,
                sub: 'aguardando',
                tom: projectHealth.commerce.payment_pending > 0 ? 'text-warning-token' : undefined,
              },
            ],
            [
              {
                rotulo: 'Mensagens 24h',
                valor: projectHealth.messaging.messages_24h,
                sub: `${projectHealth.messaging.inbound_24h}↓ · ${projectHealth.messaging.outbound_24h}↑`,
              },
              {
                rotulo: 'Conversas',
                valor: projectHealth.messaging.open_conversations,
                sub: `${projectHealth.messaging.human_conversations} c/ humano`,
              },
              {
                rotulo: 'Andamento',
                valor: perdidas,
                sub: `perdidas · ${projectHealth.automation.pipeline.timeouts} timeouts`,
                tom: perdidas > 0 ? 'text-danger-token' : undefined,
              },
            ],
          ].map((grupo, g) => (
            <dl key={g} className="grid grid-cols-3 gap-3 rounded-lg bg-surface-2 p-3">
              {grupo.map((m) => (
                <div key={m.rotulo} className="min-w-0">
                  <dt className="text-caption text-fg-muted-token">{m.rotulo}</dt>
                  <dd className={`mt-1 text-xl font-bold tabular-nums ${m.tom ?? 'text-fg-token'}`}>{m.valor}</dd>
                  <dd className={`mt-0.5 text-badge ${m.subAlerta ? 'text-danger-token' : 'text-fg-muted-token'}`}>{m.sub}</dd>
                </div>
              ))}
            </dl>
          ))}

          {/* Catálogo, agentes, intenções e alertas. */}
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                {
                  rotulo: 'Est. baixo',
                  valor: projectHealth.catalog.low_stock_products,
                  Icone: CubeIcon,
                  alerta: projectHealth.catalog.low_stock_products > 0,
                },
                { rotulo: 'Agentes', valor: projectHealth.automation.active_agents, Icone: BoltIcon, alerta: false },
                {
                  rotulo: 'Alertas',
                  valor: projectHealth.issues.length,
                  Icone: ExclamationTriangleIcon,
                  alerta: projectHealth.issues.length > 0,
                },
              ].map(({ rotulo, valor, Icone, alerta }) => (
                <div key={rotulo} className="rounded-lg bg-surface-2 p-2.5">
                  <Icone
                    aria-hidden
                    className={`mx-auto mb-1 h-3.5 w-3.5 ${alerta ? 'text-warning-token' : 'text-fg-muted-token'}`}
                  />
                  <p className={`text-sm font-bold ${alerta ? 'text-warning-token' : 'text-fg-token'}`}>{valor}</p>
                  <p className="text-badge text-fg-muted-token">{rotulo}</p>
                </div>
              ))}
            </div>

            {/* Intenções mais frequentes no pipeline */}
            {projectHealth.automation.pipeline.intent_log_summary?.length > 0 && (
              <div>
                <p className="mb-2 text-caption text-fg-muted-token">
                  Intenções mais frequentes ({projectHealth.automation.pipeline.period_hours}h)
                </p>
                <ul className="space-y-1.5">
                  {projectHealth.automation.pipeline.intent_log_summary.slice(0, 4).map((item) => {
                    const total = projectHealth.automation.pipeline.total_messages || 1;
                    const pct = Math.round((item.count / total) * 100);
                    const nome = item.intent_type.replace(/_/g, ' ');
                    return (
                      <li key={item.intent_type} className="flex items-center gap-2">
                        <span className="flex-1 truncate text-badge text-fg-muted-token capitalize">
                          {nome}
                        </span>
                        <Progresso pct={Math.max(pct, 8)} rotulo={`${nome}: ${item.count}`} className="w-16" />
                        <span className="w-5 text-right text-badge font-bold tabular-nums text-fg-token">{item.count}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {projectHealth.issues.length > 0 ? (
              <ul className="space-y-1.5">
                {projectHealth.issues.slice(0, 2).map((issue, idx) => (
                  <li key={`${issue.area}-${idx}`}>
                    <Button
                      variant="outline"
                      className={`h-auto w-full flex-col items-start gap-0.5 p-2.5 text-left font-normal ${
                        issue.level === 'critical'
                          ? 'border-danger-token'
                          : issue.level === 'warning'
                          ? 'border-warning-token'
                          : ''
                      }`}
                      onClick={() => navigate(destinoDoAlerta(issue.area, storeRoute))}
                    >
                      <span className="line-clamp-1 text-xs font-semibold text-fg-token">{issue.title}</span>
                      <span className="line-clamp-1 text-badge text-fg-muted-token">{issue.detail}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <Verificacao ok rotulo="Nenhum alerta operacional" />
            )}
          </div>
        </div>
      ) : (
        <p className="text-sm text-fg-muted-token">Saúde do sistema indisponível.</p>
      )}
    </Secao>
  );
};

export default SaudeDoSistema;
