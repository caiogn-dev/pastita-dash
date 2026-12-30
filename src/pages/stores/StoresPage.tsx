/**
 * Stores Management Page
 * Main page for managing all stores in the platform
 */
import React, { useState, useEffect } from 'react';
import { lojaGravada } from '../../stores/rootStore';
import { useNavigate } from 'react-router-dom';
import { Plus, Store, Settings, Package, ShoppingCart, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import { Card, Button, Badge, Modal, Input } from '../../components/common';
import logger from '../../services/logger';
import storesApi, { Store as StoreType, StoreInput, StoreStats } from '../../services/storesApi';
import { PageShell, KpiGrid, EsqueletoDe, FalhaAoCarregar } from '../../components/ui';
import { estadoDaLista } from '../../utils/estadoDaLista';
import { formatCurrency } from '../../utils/formatters';
import { slugify } from '../../utils/texto';

const StoresPage: React.FC = () => {
  const navigate = useNavigate();
  const [stores, setStores] = useState<StoreType[]>([]);
  const [loading, setLoading] = useState(true);
  const [falhou, setFalhou] = useState(false);
  const [carregouAlgumaVez, setCarregouAlgumaVez] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [_selectedStore, _setSelectedStore] = useState<StoreType | null>(null);
  const [storeStats, setStoreStats] = useState<Record<string, StoreStats>>({});

  useEffect(() => {
    loadStores();
  }, []);

  const loadStores = async () => {
    try {
      setLoading(true);
      setFalhou(false);
      const response = await storesApi.getStores();
      setStores(response.results);
      setCarregouAlgumaVez(true);
      
      // Load stats for each store
      for (const store of response.results) {
        try {
          const stats = await storesApi.getStoreStats(store.id);
          setStoreStats(prev => ({ ...prev, [store.id]: stats }));
        } catch (error) {
          logger.error(`Failed to load stats for store ${store.id}`, error);
        }
      }
    } catch (error) {
      logger.error('Failed to load stores', error);
      setFalhou(true);
      toast.error('Erro ao carregar lojas');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateStore = async (data: StoreInput) => {
    try {
      const newStore = await storesApi.createStore(data);
      setStores(prev => [newStore, ...prev]);
      lojaGravada(newStore);
      setShowCreateModal(false);
      toast.success('Loja criada com sucesso!');
    } catch (error) {
      logger.error('Failed to create store', error);
      toast.error('Erro ao criar loja');
    }
  };

  const _handleToggleStatus = async (store: StoreType) => {
    try {
      if (store.status === 'active') {
        await storesApi.deactivateStore(store.id);
        toast.success('Loja desativada');
      } else {
        await storesApi.activateStore(store.id);
        toast.success('Loja ativada');
      }
      loadStores();
    } catch (error) {
      logger.error('Failed to toggle store status', error);
      toast.error('Erro ao alterar status da loja');
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, 'success' | 'warning' | 'danger' | 'gray'> = {
      active: 'success',
      inactive: 'gray',
      suspended: 'danger',
      pending: 'warning',
    };
    return <Badge variant={variants[status] || 'gray'}>{status}</Badge>;
  };

  const getStoreTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      food: '🍕 Alimentação',
      retail: '🛍️ Varejo',
      services: '🔧 Serviços',
      digital: '💻 Digital',
      other: '📦 Outro',
    };
    return labels[type] || type;
  };

  const estado = estadoDaLista({
    temDados: carregouAlgumaVez,
    buscando: loading,
    falhou,
    quantidade: stores.length,
  });

  if (estado === 'carregando') {
    return (
      <PageShell titulo="Lojas">
        <EsqueletoDe molde="tabela" rotulo="Carregando lojas" />
      </PageShell>
    );
  }

  if (estado === 'falhou') {
    return (
      <PageShell titulo="Lojas">
        <FalhaAoCarregar titulo="Não consegui abrir as lojas" onTentarDeNovo={() => void loadStores()} />
      </PageShell>
    );
  }

  return (
    <PageShell
      titulo="Lojas"
      acoes={
        <Button onClick={() => setShowCreateModal(true)}>
        <Plus className="w-4 h-4 mr-2" />
        Nova Loja
        </Button>
      }
    >

      {/* Quatro números que eram quatro `Card` escritos à mão, cada um com o
          seu `text-2xl font-bold` e o seu chip de cor crua (blue-100,
          green-100, purple-100, orange-100 — nenhuma delas existe na paleta do
          painel). O `KpiGrid` dá o mesmo peso em toda tela e ainda EXIGE a
          definição do indicador: "Integrações ativas" sem dizer o que conta
          como integração é um número que ninguém sabe conferir. */}
      <KpiGrid
        itens={[
          {
            label: 'Lojas',
            value: stores.length,
            definicao: 'Todas as lojas da sua conta, ativas ou não.',
            icone: <Store />,
          },
          {
            label: 'Produtos',
            value: stores.reduce((acc, s) => acc + s.products_count, 0),
            definicao: 'Itens cadastrados somando todas as lojas.',
            icone: <Package />,
          },
          {
            label: 'Pedidos',
            value: stores.reduce((acc, s) => acc + s.orders_count, 0),
            definicao: 'Pedidos já feitos somando todas as lojas, desde sempre.',
            icone: <ShoppingCart />,
          },
          {
            label: 'Integrações ativas',
            value: stores.reduce((acc, s) => acc + s.integrations_count, 0),
            definicao: 'Canais e serviços conectados: WhatsApp, pagamento, entrega.',
            icone: <Zap />,
          },
        ]}
      />

      {/* Stores Grid */}
      {stores.length === 0 ? (
        <Card className="p-12 text-center">
          <Store className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-base font-semibold text-fg-token dark:text-[var(--dark-text-primary,#FAF9F7)] mb-2">Nenhuma loja cadastrada</h3>
          <p className="text-fg-muted-token mb-4">Crie sua primeira loja para começar a vender</p>
          <Button onClick={() => setShowCreateModal(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Criar Loja
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-3 max-lg:grid-cols-2 max-md:grid-cols-1 gap-6">
          {stores.map(store => {
            const stats = storeStats[store.id];
            return (
              <Card key={store.id} className="overflow-hidden">
                {/* Store Header */}
                <div className="p-4 border-b">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      {store.logo_url ? (
                        <img
                          src={store.logo_url}
                          alt={store.name}
                          className="w-12 h-12 rounded-lg object-cover"
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-surface-2 flex items-center justify-center">
                          <Store className="w-6 h-6 text-fg-muted-token" />
                        </div>
                      )}
                      <div>
                        <h3 className="font-semibold text-fg-token dark:text-[var(--dark-text-primary,#FAF9F7)]">{store.name}</h3>
                        <p className="text-sm text-fg-muted-token">{getStoreTypeLabel(store.store_type)}</p>
                      </div>
                    </div>
                    {getStatusBadge(store.status)}
                  </div>
                </div>

                {/* Store Stats */}
                <div className="p-4 grid grid-cols-3 gap-4 text-center border-b">
                  <div>
                    <p className="text-2xl font-bold text-fg-token dark:text-[var(--dark-text-primary,#FAF9F7)]">{store.products_count}</p>
                    <p className="text-xs text-fg-muted-token">Produtos</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-fg-token dark:text-[var(--dark-text-primary,#FAF9F7)]">{store.orders_count}</p>
                    <p className="text-xs text-fg-muted-token">Pedidos</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-fg-token dark:text-[var(--dark-text-primary,#FAF9F7)]">{store.integrations_count}</p>
                    <p className="text-xs text-fg-muted-token">Integrações</p>
                  </div>
                </div>

                {/* Revenue Stats */}
                {stats && (
                  <div className="p-4 bg-surface-2 border-b">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-fg-muted-token">Receita Total</span>
                      <span className="font-semibold text-green-600 dark:text-green-400">
                        {formatCurrency(stats.revenue.total)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center mt-1">
                      <span className="text-sm text-fg-muted-token">Hoje</span>
                      <span className="font-medium text-fg-token dark:text-[var(--dark-text-primary,#FAF9F7)]">
                        {formatCurrency(stats.revenue.today)}
                      </span>
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="p-4 flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/stores/${store.id}`)}
                  >
                    <Settings className="w-4 h-4 mr-1" />
                    Gerenciar
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/stores/${store.id}/products`)}
                  >
                    <Package className="w-4 h-4 mr-1" />
                    Produtos
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/stores/${store.id}/orders`)}
                  >
                    <ShoppingCart className="w-4 h-4 mr-1" />
                    Pedidos
                  </Button>

                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Store Modal */}
      <CreateStoreModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSubmit={handleCreateStore}
      />
    </PageShell>
  );
};

// Create Store Modal Component
interface CreateStoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: StoreInput) => Promise<void>;
}

const CreateStoreModal: React.FC<CreateStoreModalProps> = ({ isOpen, onClose, onSubmit }) => {
  const [formData, setFormData] = useState<StoreInput>({
    name: '',
    slug: '',
    description: '',
    store_type: 'food',
    email: '',
    phone: '',
    whatsapp_number: '',
    address: '',
    city: '',
    state: '',
    zip_code: '',
    delivery_enabled: true,
    pickup_enabled: true,
    min_order_value: 0,
    default_delivery_fee: 10,
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit(formData);
      setFormData({
        name: '',
        slug: '',
        description: '',
        store_type: 'food',
        email: '',
        phone: '',
        whatsapp_number: '',
        address: '',
        city: '',
        state: '',
        zip_code: '',
        delivery_enabled: true,
        pickup_enabled: true,
        min_order_value: 0,
        default_delivery_fee: 10,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Nova Loja" size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Nome da Loja"
            value={formData.name}
            onChange={e => {
              setFormData(prev => ({
                ...prev,
                name: e.target.value,
                slug: slugify(e.target.value)
              }));
            }}
            required
          />
          <Input
            label="Endereço do cardápio"
            value={formData.slug}
            onChange={e => setFormData(prev => ({ ...prev, slug: e.target.value }))}
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-fg-token dark:text-[var(--dark-text-primary,#FAF9F7)] mb-1">Tipo de Loja</label>
          <select
            aria-label="Tipo de loja"
            value={formData.store_type}
            onChange={e => setFormData(prev => ({ ...prev, store_type: e.target.value }))}
            className="w-full px-3 py-2 border border-border-token rounded-lg focus:ring-2 focus:ring-brand"
          >
            <option value="food">🍕 Alimentação</option>
            <option value="retail">🛍️ Varejo</option>
            <option value="services">🔧 Serviços</option>
            <option value="digital">💻 Digital</option>
            <option value="other">📦 Outro</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-fg-token dark:text-[var(--dark-text-primary,#FAF9F7)] mb-1">Descrição</label>
          <textarea
            value={formData.description}
            onChange={e => setFormData(prev => ({ ...prev, description: e.target.value }))}
            rows={3}
            className="w-full px-3 py-2 border border-border-token rounded-lg focus:ring-2 focus:ring-brand"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Email"
            type="email"
            value={formData.email}
            onChange={e => setFormData(prev => ({ ...prev, email: e.target.value }))}
          />
          <Input
            label="Telefone"
            value={formData.phone}
            onChange={e => setFormData(prev => ({ ...prev, phone: e.target.value }))}
          />
        </div>

        <Input
          label="WhatsApp"
          value={formData.whatsapp_number}
          onChange={e => setFormData(prev => ({ ...prev, whatsapp_number: e.target.value }))}
          placeholder="5511999999999"
        />

        <div className="grid grid-cols-3 gap-4">
          <Input
            label="Cidade"
            value={formData.city}
            onChange={e => setFormData(prev => ({ ...prev, city: e.target.value }))}
          />
          <Input
            label="Estado"
            value={formData.state}
            onChange={e => setFormData(prev => ({ ...prev, state: e.target.value }))}
          />
          <Input
            label="CEP"
            value={formData.zip_code}
            onChange={e => setFormData(prev => ({ ...prev, zip_code: e.target.value }))}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Pedido Mínimo (R$)"
            type="number"
            value={formData.min_order_value}
            onChange={e => setFormData(prev => ({ ...prev, min_order_value: parseFloat(e.target.value) || 0 }))}
          />
          <Input
            label="Taxa de Entrega Padrão (R$)"
            type="number"
            value={formData.default_delivery_fee}
            onChange={e => setFormData(prev => ({ ...prev, default_delivery_fee: parseFloat(e.target.value) || 0 }))}
          />
        </div>

        <div className="flex gap-4">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={formData.delivery_enabled}
              onChange={e => setFormData(prev => ({ ...prev, delivery_enabled: e.target.checked }))}
              className="rounded"
            />
            <span className="text-sm">Entrega habilitada</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={formData.pickup_enabled}
              onChange={e => setFormData(prev => ({ ...prev, pickup_enabled: e.target.checked }))}
              className="rounded"
            />
            <span className="text-sm">Retirada habilitada</span>
          </label>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t">
          <Button variant="secondary" onClick={onClose} type="button">
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Criando...' : 'Criar Loja'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default StoresPage;
