/**
 * Ensinar o bot — testar, ensinar, ver o que ele sabe e ver se funcionou.
 *
 * 28/09: a tela "O bot não entendeu" tinha três botões que não serviam para
 * o que aparecia na lista, e "responder assim" gravava numa tabela que o bot
 * nunca lia. Ninguém usou. O dono pediu o que faltava: ensinar detalhes de
 * produto, entrega, etc. — contexto, para a IA parar de responder "coisas
 * aleatórias".
 *
 * 14/12, o dono olhando a tela: "a UI tá feia demais, muito bagunçada, muito
 * texto". Eram seis abas para quatro trabalhos. Viraram quatro, na ordem em
 * que ele trabalha:
 *
 * - Testar: conversa com o robô de verdade, em ensaio (ver testarOBot.ts). É a
 *   que abre — é por ela que o dono descobre o que falta ensinar;
 * - Ensinar: Sugestões (o que o atendimento aprendeu de conversa que virou
 *   pedido, aprovação de um toque) em cima, e Não entendeu (onde a IA falhou
 *   de verdade) embaixo. As duas são fila de trabalho: aprovar ou ensinar;
 * - O que ele sabe: os fatos da loja e os exemplos de resposta — o que já
 *   está na cabeça da IA, para conferir e corrigir;
 * - Resultado (26/10): quem ensina precisa ver se funcionou. "O bot falhou"
 *   leva direto para Ensinar.
 *
 * Link antigo (`?aba=nao-entendeu`, `sugestoes`, `fatos`, `respostas`) cai na
 * aba nova certa por APELIDOS_DAS_ABAS — o PageTabs mandaria para a primeira,
 * e ali o dono estaria testando em vez de ensinando.
 */
import React, { useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AcademicCapIcon, BookOpenIcon, ChartBarIcon, ChatBubbleLeftRightIcon } from '@heroicons/react/24/outline';

import { PageShell, PageTabs } from '../../components/ui';
import { NaoEntendiSecao } from './NaoEntendiSecao';
import { FatosDaLojaSecao } from './FatosDaLojaSecao';
import { RespostasEnsinadasSecao } from './RespostasEnsinadasSecao';
import { SugestoesDoBotSecao } from './SugestoesDoBotSecao';
import { ResultadoDoBotSecao } from './ResultadoDoBotSecao';
import { TestarOBotSecao } from './TestarOBotSecao';

const ABAS = [
  { id: 'testar', rotulo: 'Testar', icone: ChatBubbleLeftRightIcon },
  { id: 'ensinar', rotulo: 'Ensinar', icone: AcademicCapIcon },
  { id: 'o-que-ele-sabe', rotulo: 'O que ele sabe', icone: BookOpenIcon },
  { id: 'resultado', rotulo: 'Resultado', icone: ChartBarIcon },
];

/** Para onde vai, dentro de uma aba: a seção que o link antigo abria. */
const FOCO_NAO_ENTENDEU = 'nao-entendeu';

/** As seis abas de antes de 14/12 → a aba que as abriga agora (e a seção). */
const APELIDOS_DAS_ABAS: ReadonlyMap<string, { aba: string; foco?: string }> = new Map([
  ['nao-entendeu', { aba: 'ensinar', foco: FOCO_NAO_ENTENDEU }],
  ['sugestoes', { aba: 'ensinar' }],
  ['fatos', { aba: 'o-que-ele-sabe' }],
  ['respostas', { aba: 'o-que-ele-sabe' }],
]);

const AbaEnsinar: React.FC<{ foco: string | null; onFocado: () => void }> = ({ foco, onFocado }) => {
  // Quem chega por "O bot falhou" quer a lista de falhas, não as sugestões
  // que moram em cima dela. Uma vez só: voltar à aba depois não rola de novo.
  useEffect(() => {
    if (foco !== FOCO_NAO_ENTENDEU) return;
    document.getElementById(`ensinar-${FOCO_NAO_ENTENDEU}`)?.scrollIntoView?.({ block: 'start' });
    onFocado();
  }, [foco]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col gap-5">
      <SugestoesDoBotSecao />
      <div id={`ensinar-${FOCO_NAO_ENTENDEU}`} className="scroll-mt-4">
        <NaoEntendiSecao />
      </div>
    </div>
  );
};

export const EnsinarOBotPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const pedida = params.get('aba');
  const apelido = pedida ? APELIDOS_DAS_ABAS.get(pedida) : undefined;

  // Efeito comum, não de layout: no primeiro render o roteador ainda não
  // escuta o histórico (ele assina num efeito de layout que roda DEPOIS dos
  // filhos) e a troca se perderia. Enquanto isso as abas não aparecem — o
  // link antigo nunca mostra a aba errada, nem por um quadro.
  useEffect(() => {
    if (!apelido) return;
    const proximos = new URLSearchParams(params);
    proximos.set('aba', apelido.aba);
    if (apelido.foco) proximos.set('foco', apelido.foco);
    setParams(proximos, { replace: true });
  }, [apelido]); // eslint-disable-line react-hooks/exhaustive-deps

  const limparFoco = useCallback(() => {
    setParams((atuais) => {
      const proximos = new URLSearchParams(atuais);
      proximos.delete('foco');
      return proximos;
    }, { replace: true });
  }, [setParams]);

  const ensinarOQueFalhou = useCallback(() => {
    // Empilha no histórico: o Voltar devolve ao Resultado de onde ele veio.
    setParams({ aba: 'ensinar', foco: FOCO_NAO_ENTENDEU });
  }, [setParams]);

  return (
    <PageShell titulo="Ensinar o bot">
      {!apelido && (
        <PageTabs abas={ABAS} ariaLabel="Ensinar o bot">
          {(aba) => (
            aba === 'ensinar' ? <AbaEnsinar foco={params.get('foco')} onFocado={limparFoco} />
              : aba === 'o-que-ele-sabe' ? (
                <div className="flex flex-col gap-5">
                  <FatosDaLojaSecao />
                  <RespostasEnsinadasSecao />
                </div>
              )
              : aba === 'resultado' ? <ResultadoDoBotSecao onEnsinar={ensinarOQueFalhou} />
                : <TestarOBotSecao />
          )}
        </PageTabs>
      )}
    </PageShell>
  );
};

export default EnsinarOBotPage;
