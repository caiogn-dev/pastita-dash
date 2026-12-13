/**
 * Marketing › Roleta de descontos.
 *
 * O visitante do cardápio gira a roleta, ganha um cupom só dele (preso ao
 * WhatsApp que informou) e pede. Aqui o lojista configura, monta os prêmios
 * e vê os resultados, nas 3 abas da tela de roleta do Prefiro Delivery, com a
 * prévia da roda ao lado nas cores da loja.
 *
 * Ligar é por loja e pede confirmação: o dono escolhe em quais lojas liga.
 *
 * Desenho: docs/superpowers/specs/2026-12-11-roleta-de-descontos-design.md.
 * API: server2 apps/stores/api/views/roleta_views.py.
 */
import React, { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

import {
  BarraDeAlteracoes, FalhaAoCarregar, PageShell, PageTabs, SeloDeEstado, Skeleton,
} from '../../../components/ui';
import { useConfirm } from '../../../hooks/useConfirm';
import { useStore } from '../../../hooks/useStore';
import { AbaConfiguracao } from './AbaConfiguracao';
import { AbaPremios } from './AbaPremios';
import { AbaResultados } from './AbaResultados';
import { PreviaDaRoleta } from './PreviaDaRoleta';
import { useRoleta } from './useRoleta';

type Aba = 'configuracao' | 'premios' | 'resultados';

const Carregando: React.FC = () => (
  <div role="status" aria-busy aria-label="Carregando a roleta" className="flex flex-col gap-4">
    <Skeleton className="h-10 w-full max-w-sm" />
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <Skeleton className="h-72 w-full" />
      <Skeleton className="h-72 w-full" />
    </div>
  </div>
);

export const RoletaPage: React.FC = () => {
  const { storeId, storeSlug, store } = useStore();
  const loja = storeSlug || storeId || '';
  const [ConfirmDialog, confirmar] = useConfirm();
  const [params, setParams] = useSearchParams();
  const roleta = useRoleta(loja, { confirmar, nomeDaLoja: store?.name ?? '' });
  const { salva, config, premios, previa } = roleta;
  const valorDaConfig = config.valor;
  const primaria = store?.primary_color;
  const secundaria = store?.secondary_color;

  const irPara = useCallback((aba: Aba) => {
    const proximos = new URLSearchParams(params);
    proximos.set('aba', aba);
    setParams(proximos, { replace: true });
  }, [params, setParams]);

  const salvar = async () => {
    // Erro de campo mora na Configuração: leva o lojista até ele.
    if ((await config.salvar()) === 'invalido') irPara('configuracao');
  };

  const temPremioAtivo = premios.lista.some((p) => p.ativo);
  const selo = !salva ? undefined : !salva.ativo ? (
    <SeloDeEstado tone="neutral">Desligada</SeloDeEstado>
  ) : temPremioAtivo ? (
    <SeloDeEstado tone="success" ponto>Ligada</SeloDeEstado>
  ) : (
    <SeloDeEstado tone="warning" ponto>Ligada sem prêmio ativo</SeloDeEstado>
  );

  return (
    <PageShell titulo="Roleta de descontos" selo={selo}>
      {roleta.falhou ? (
        <FalhaAoCarregar titulo="Não foi possível carregar a roleta" onTentarDeNovo={roleta.tentarDeNovo} />
      ) : !salva || !valorDaConfig ? (
        <Carregando />
      ) : (
        <PageTabs
          ariaLabel="Seções da roleta"
          abas={[
            {
              id: 'configuracao',
              rotulo: 'Configuração',
              mudou: config.alteracoes > 0,
              alerta: Object.keys(config.erros).length > 0,
            },
            { id: 'premios', rotulo: 'Prêmios' },
            { id: 'resultados', rotulo: 'Resultados' },
          ]}
        >
          {(aba) => (aba === 'resultados' ? (
            <AbaResultados
              loja={loja}
              ligada={salva.ativo}
              onLigar={() => {
                config.mudar({ ativo: true });
                irPara('configuracao');
              }}
            />
          ) : (
            // Prévia ao lado no computador; no celular ela desce para o fim
            // (fixa numa coluna só, cobriria os campos).
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_21rem]">
              <div className="flex min-w-0 flex-col gap-5">
                {aba === 'premios' ? (
                  <AbaPremios
                    premios={premios}
                    ligada={salva.ativo}
                    fatiasDaPrevia={previa.fatias}
                    primaria={primaria}
                    secundaria={secundaria}
                  />
                ) : (
                  <AbaConfiguracao valor={valorDaConfig} erros={config.erros} onMudar={config.mudar} />
                )}
              </div>
              <aside aria-label="Prévia da roleta" className="min-w-0 lg:sticky lg:top-4">
                <PreviaDaRoleta
                  titulo={previa.titulo}
                  texto={previa.texto}
                  fatias={previa.fatias}
                  primaria={primaria}
                  secundaria={secundaria}
                />
              </aside>
            </div>
          ))}
        </PageTabs>
      )}

      <BarraDeAlteracoes
        quantidade={config.alteracoes}
        salvando={config.salvando}
        onSalvar={() => void salvar()}
        onDescartar={config.descartar}
      />
      {ConfirmDialog}
    </PageShell>
  );
};

export default RoletaPage;
