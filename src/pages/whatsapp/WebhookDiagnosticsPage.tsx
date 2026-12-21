/**
 * WhatsApp Webhook Diagnostics Page
 * 
 * Provides real-time diagnostics for WhatsApp webhook processing,
 * helping identify and fix issues with message reception.
 */
import React, { useState, useEffect, useCallback } from 'react';
import { usePolling } from '../../hooks/usePolling';
import {
  CheckCircleIcon,
  XCircleIcon,
  ExclamationTriangleIcon,
  ArrowPathIcon,
  SignalIcon,
  ServerIcon,
  ChatBubbleLeftRightIcon,
  ClockIcon,
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { Card, Button, Loading, Badge } from '../../components/common';
import api from '@/services/api';
import logger from '@/services/logger';
import { PageShell, KpiGrid, Tabela } from '../../components/ui';

interface DiagnosticsData {
  status: string;
  server_time: string;
  celery_status: string;
  stats: {
    webhook_events: {
      total: number;
      pending: number;
      processing: number;
      completed: number;
      failed: number;
      last_24h: number;
      last_hour: number;
    };
    messages: {
      total_inbound: number;
      total_outbound: number;
      inbound_last_24h: number;
      inbound_last_hour: number;
    };
  };
  accounts: Array<{
    id: string;
    name: string;
    phone_number: string;
    phone_number_id: string;
    status: string;
    is_active: boolean;
    auto_response_enabled: boolean;
  }>;
  recent_events: Array<{
    id: string;
    event_type: string;
    processing_status: string;
    created_at: string;
    error_message: string | null;
    account_id: string | null;
    retry_count: number;
  }>;
  recent_inbound_messages: Array<{
    id: string;
    from_number: string;
    text_body: string | null;
    message_type: string;
    created_at: string;
    account_id: string;
  }>;
  failed_events: Array<{
    id: string;
    event_type: string;
    error_message: string | null;
    retry_count: number;
    created_at: string;
  }>;
  diagnosis: {
    has_active_accounts: boolean;
    has_pending_events: boolean;
    has_failed_events: boolean;
    celery_connected: boolean;
    receiving_webhooks: boolean;
    receiving_messages: boolean;
  };
}

const StatusIndicator: React.FC<{ ok: boolean; label: string }> = ({ ok, label }) => (
  <div className="flex items-center gap-2">
    {ok ? (
      <CheckCircleIcon className="w-5 h-5 text-success-token" />
    ) : (
      <XCircleIcon className="w-5 h-5 text-danger-token" />
    )}
    <span className={ok ? 'text-success-token' : 'text-danger-token'}>
      {label}
    </span>
  </div>
);

export const WebhookDiagnosticsPage: React.FC = () => {
  const [data, setData] = useState<DiagnosticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [reprocessing, setReprocessing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);

  const fetchDiagnostics = useCallback(async () => {
    try {
      const response = await api.get('/webhooks/whatsapp/debug/');
      setData(response.data);
    } catch (error) {
      logger.error('Failed to fetch diagnostics', error);
      toast.error('Erro ao carregar diagnóstico');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDiagnostics();
  }, [fetchDiagnostics]);

  // Só com a aba visível: o painel de depuração esquecido aberto não bate na API de 5 em 5 s.
  usePolling(() => { if (autoRefresh) void fetchDiagnostics(); }, 5000);

  const handleReprocess = async (action: string) => {
    setReprocessing(true);
    try {
      const response = await api.post('/webhooks/whatsapp/debug/', { action, limit: 50 });
      const results = response.data;
      toast.success(`Reprocessado: ${results.processed} sucesso, ${results.failed} falhas`);
      fetchDiagnostics();
    } catch (error) {
      logger.error('Failed to reprocess events', error);
      toast.error('Erro ao reprocessar eventos');
    } finally {
      setReprocessing(false);
    }
  };

  if (loading) {
    return <Loading />;
  }

  if (!data) {
    return (
      <div className="p-6">
        <Card className="p-6 text-center">
          <ExclamationTriangleIcon className="w-12 h-12 text-warning-token mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-fg-token mb-2">
            Erro ao carregar diagnóstico
          </h2>
          <Button onClick={fetchDiagnostics}>Tentar novamente</Button>
        </Card>
      </div>
    );
  }

  // Defaults em vez de desestruturação crua: a tela lia `diagnosis.x` logo
  // abaixo e um payload sem `diagnosis` (erro do backend, contrato mudado,
  // resposta parcial) derrubava a página inteira com tela branca. Justo a tela
  // de diagnóstico — a que se abre QUANDO algo já está errado — não pode
  // depender de tudo estar certo para aparecer.
  const {
    diagnosis = {} as Partial<NonNullable<typeof data>['diagnosis']>,
    // `stats` também é lido em cadeia (`stats.webhook_events.pending`): um
    // nível faltando derruba tudo igual.
    stats = {} as Partial<NonNullable<typeof data>['stats']>,
    accounts = [],
    recent_events = [],
    recent_inbound_messages = [],
    failed_events = [],
  } = data;

  // Calculate overall health
  const healthScore = [
    diagnosis.has_active_accounts,
    diagnosis.celery_connected,
    !diagnosis.has_failed_events,
    diagnosis.receiving_webhooks,
    diagnosis.receiving_messages,
  ].filter(Boolean).length;

  const healthStatus = healthScore >= 4 ? 'healthy' : healthScore >= 2 ? 'warning' : 'critical';

  return (
    <PageShell
      titulo="Diagnóstico de webhooks"
      acoes={
        <div className="flex items-center gap-2">
        <label className="flex items-center gap-2 text-sm text-fg-muted-token">
        <input
        type="checkbox"
        checked={autoRefresh}
        onChange={(e) => setAutoRefresh(e.target.checked)}
        className="rounded border-border-token"
        />
        Auto-refresh (5s)
        </label>
        <Button variant="secondary" onClick={fetchDiagnostics} aria-label="Atualizar" title="Atualizar">
        <ArrowPathIcon className="w-5 h-5" aria-hidden="true" />
        </Button>
        </div>
      }
    >

      {/* Health Status */}
      <Card className={`p-6 border-l-4 ${
        healthStatus === 'healthy' ? 'border-l-success-token bg-success-soft' :
        healthStatus === 'warning' ? 'border-l-warning-token bg-warning-soft' :
        'border-l-danger-token bg-danger-soft'
      }`}>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-fg-token mb-2">
              Status do Sistema
            </h2>
            <div className="grid grid-cols-3 max-md:grid-cols-2 gap-4">
              <StatusIndicator ok={Boolean(diagnosis.has_active_accounts)} label="Contas ativas" />
              <StatusIndicator ok={Boolean(diagnosis.celery_connected)} label="Celery conectado" />
              <StatusIndicator ok={!diagnosis.has_failed_events} label="Sem eventos falhos" />
              <StatusIndicator ok={Boolean(diagnosis.receiving_webhooks)} label="Recebendo webhooks" />
              <StatusIndicator ok={Boolean(diagnosis.receiving_messages)} label="Recebendo mensagens" />
              <StatusIndicator ok={!diagnosis.has_pending_events} label="Sem eventos pendentes" />
            </div>
          </div>
          <div className={`text-4xl font-bold ${
            healthStatus === 'healthy' ? 'text-success-token' :
            healthStatus === 'warning' ? 'text-warning-token' :
            'text-danger-token'
          }`}>
            {healthScore}/5
          </div>
        </div>
      </Card>

      <KpiGrid
        itens={[
          {
            label: 'Webhooks na última hora',
            value: stats.webhook_events?.last_hour ?? 0,
            definicao: 'Avisos que a Meta mandou para o Cardapidex na última hora.',
            icone: <SignalIcon />,
          },
          {
            label: 'Mensagens na última hora',
            value: stats.messages?.inbound_last_hour ?? 0,
            definicao: 'Mensagens de cliente que chegaram na última hora.',
            icone: <ChatBubbleLeftRightIcon />,
          },
          {
            label: 'Eventos na fila',
            value: stats.webhook_events?.pending ?? 0,
            definicao: 'Chegaram e ainda não foram processados. Fila crescendo é sinal ruim.',
            tone: (stats.webhook_events?.pending ?? 0) > 0 ? 'warning' : 'default',
            icone: <ClockIcon />,
          },
          {
            label: 'Eventos com falha',
            value: stats.webhook_events?.failed ?? 0,
            definicao: 'Chegaram e deram erro no processamento — mensagem que o cliente mandou e ninguém viu.',
            tone: (stats.webhook_events?.failed ?? 0) > 0 ? 'danger' : 'default',
            icone: <XCircleIcon />,
          },
        ]}
      />

      {/* Accounts */}
      <Card className="p-6">
        <h3 className="text-base font-semibold text-fg-token mb-4">
          Contas WhatsApp
        </h3>
        <Tabela<(typeof accounts)[number]>
          itens={accounts}
          chave={(a) => String(a.id)}
          rotuloDaLinha={(a) => `Conta ${a.name}`}
          vazio={{ titulo: 'Nenhuma conta de WhatsApp conectada' }}
          colunas={[
            { chave: 'nome', cabecalho: 'Nome', render: (a) => a.name },
            { chave: 'telefone', cabecalho: 'Telefone', render: (a) => a.phone_number },
            {
              chave: 'id',
              cabecalho: 'ID do número',
              classe: 'max-lg:hidden',
              render: (a) => <span className="font-mono text-xs">{a.phone_number_id}</span>,
            },
            {
              chave: 'status',
              cabecalho: 'Status',
              render: (a) => (
                <Badge variant={a.status === 'active' ? 'success' : 'warning'}>{a.status}</Badge>
              ),
            },
            {
              chave: 'ativo',
              cabecalho: 'Ativo',
              render: (a) =>
                a.is_active ? (
                  <CheckCircleIcon className="h-5 w-5 text-[var(--success)]" />
                ) : (
                  <XCircleIcon className="h-5 w-5 text-[var(--danger)]" />
                ),
            },
          ]}
        />
      </Card>

      {/* Actions */}
      {(diagnosis.has_pending_events || diagnosis.has_failed_events) && (
        <Card className="p-6 bg-warning-soft">
          <h3 className="text-base font-semibold text-fg-token mb-4">
            Ações de Recuperação
          </h3>
          <div className="flex flex-wrap gap-4">
            {diagnosis.has_pending_events && (
              <Button
                onClick={() => handleReprocess('reprocess_pending')}
                disabled={reprocessing}
              >
                {reprocessing ? 'Processando...' : `Processar ${stats.webhook_events?.pending ?? 0} eventos pendentes`}
              </Button>
            )}
            {diagnosis.has_failed_events && (
              <Button
                variant="secondary"
                onClick={() => handleReprocess('reprocess_failed')}
                disabled={reprocessing}
              >
                {reprocessing ? 'Processando...' : `Reprocessar ${stats.webhook_events?.failed ?? 0} eventos com falha`}
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* Failed Events */}
      {failed_events.length > 0 && (
        <Card className="p-6">
          <h3 className="text-base font-semibold text-fg-token mb-4">
            Eventos com Falha (últimos 5)
          </h3>
          <div className="space-y-3">
            {failed_events.map((event) => (
              <div key={event.id} className="p-3 bg-danger-soft rounded-lg">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-medium text-fg-token">
                      {event.event_type} - Tentativas: {event.retry_count}
                    </p>
                    <p className="text-sm text-danger-token mt-1">
                      {event.error_message || 'Erro desconhecido'}
                    </p>
                  </div>
                  <span className="text-xs text-fg-muted-token">
                    {new Date(event.created_at).toLocaleString('pt-BR')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Recent Events */}
      <Card className="p-6">
        <h3 className="text-base font-semibold text-fg-token mb-4">
          Eventos Recentes (últimos 20)
        </h3>
        <Tabela<(typeof recent_events)[number]>
          itens={recent_events}
          chave={(e) => String(e.id)}
          rotuloDaLinha={(e) => `Evento ${e.event_type}`}
          vazio={{ titulo: 'Nenhum evento recente' }}
          colunas={[
            { chave: 'tipo', cabecalho: 'Tipo', render: (e) => e.event_type },
            {
              chave: 'status',
              cabecalho: 'Status',
              render: (e) => (
                <Badge
                  variant={
                    e.processing_status === 'completed'
                      ? 'success'
                      : e.processing_status === 'failed'
                        ? 'danger'
                        : e.processing_status === 'pending'
                          ? 'warning'
                          : 'info'
                  }
                >
                  {e.processing_status}
                </Badge>
              ),
            },
            {
              chave: 'quando',
              cabecalho: 'Data',
              render: (e) => new Date(e.created_at).toLocaleString('pt-BR'),
            },
            {
              chave: 'erro',
              cabecalho: 'Erro',
              classe: 'max-lg:hidden',
              render: (e) => (
                <span className="block max-w-xs truncate text-[var(--danger)]">
                  {e.error_message || '—'}
                </span>
              ),
            },
          ]}
        />
      </Card>

      {/* Recent Messages */}
      <Card className="p-6">
        <h3 className="text-base font-semibold text-fg-token mb-4">
          Mensagens Recebidas (últimas 10)
        </h3>
        <Tabela<(typeof recent_inbound_messages)[number]>
          itens={recent_inbound_messages}
          chave={(m) => String(m.id)}
          rotuloDaLinha={(m) => `Mensagem de ${m.from_number}`}
          vazio={{ titulo: 'Nenhuma mensagem recebida recentemente' }}
          colunas={[
            { chave: 'de', cabecalho: 'De', render: (m) => m.from_number },
            { chave: 'tipo', cabecalho: 'Tipo', classe: 'max-lg:hidden', render: (m) => m.message_type },
            {
              chave: 'texto',
              cabecalho: 'Mensagem',
              render: (m) => (
                <span className="block max-w-xs truncate">{m.text_body || '—'}</span>
              ),
            },
            {
              chave: 'quando',
              cabecalho: 'Data',
              render: (m) => new Date(m.created_at).toLocaleString('pt-BR'),
            },
          ]}
        />
      </Card>

      {/* Server Info */}
      <Card className="p-4 bg-surface-2">
        <div className="flex items-center gap-4 text-sm text-fg-muted-token">
          <ServerIcon className="w-5 h-5" />
          <span>Servidor: {new Date(data.server_time).toLocaleString('pt-BR')}</span>
          <span>|</span>
          <span>Celery: {data.celery_status}</span>
        </div>
      </Card>
    </PageShell>
  );
};

export default WebhookDiagnosticsPage;
