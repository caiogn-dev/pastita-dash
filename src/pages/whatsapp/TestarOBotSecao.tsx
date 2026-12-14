/**
 * Ensinar o bot › Testar: o dono escreve como cliente e vê o que o robô
 * responderia no WhatsApp — texto e botões — sem mandar, cobrar nem gravar.
 * Ver `testarOBot.ts` (por que voltou) e server2 `apps/core/ensaio.py`.
 */
import React, { Fragment, useEffect, useRef, useState } from 'react';
import { ArrowPathIcon, PaperAirplaneIcon } from '@heroicons/react/24/outline';

import { Button, Input, Secao } from '../../components/ui';
import { useStore } from '../../hooks/useStore';
import { perguntarAoBot } from '../../services/atendimentoBot';
import {
  aplicarResposta,
  historicoParaEnviar,
  pedacosComNegrito,
  type BotaoDoBot,
  type PassoDoTeste,
} from './testarOBot';

const ATALHOS = ['Oi', 'Quero ver o cardápio', 'Quero falar com atendente', 'Vocês entregam no meu bairro?'];

const TextoDoWhatsApp: React.FC<{ texto: string }> = ({ texto }) => (
  <>
    {pedacosComNegrito(texto).map((p, i) => (p.negrito ? <strong key={i}>{p.texto}</strong> : <Fragment key={i}>{p.texto}</Fragment>))}
  </>
);

export const TestarOBotSecao: React.FC = () => {
  const { storeId } = useStore();
  const [passos, setPassos] = useState<PassoDoTeste[]>([]);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const fim = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fim.current?.scrollIntoView?.({ block: 'nearest' });
  }, [passos.length]);

  const enviar = async (mensagem: string, botao?: BotaoDoBot) => {
    const limpa = mensagem.trim();
    if (!limpa || !storeId || enviando) return;
    const anteriores = passos;
    setPassos([...anteriores, { de: 'cliente', texto: limpa, ...(botao ? { botao } : {}) }]);
    setTexto('');
    setErro('');
    setEnviando(true);
    try {
      const resposta = await perguntarAoBot(storeId, historicoParaEnviar(anteriores), limpa, botao);
      setPassos((atuais) => aplicarResposta(atuais, resposta));
    } catch {
      setErro('Não consegui falar com o robô. Tente de novo.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Secao
      titulo="Testar o bot"
      acoes={passos.length > 0 ? (
        <Button variant="ghost" size="sm" leftIcon={<ArrowPathIcon className="h-4 w-4" />} onClick={() => { setPassos([]); setErro(''); }}>
          Recomeçar
        </Button>
      ) : undefined}
    >
      <div className="flex flex-col gap-3 rounded border border-border-token bg-surface p-3 min-h-[18rem] max-h-[32rem] overflow-y-auto">
        {passos.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {ATALHOS.map((a) => (
              <Button key={a} variant="outline" size="sm" onClick={() => enviar(a)} disabled={enviando}>{a}</Button>
            ))}
          </div>
        )}
        {passos.map((p, i) => (
          p.de === 'aviso' ? (
            <p key={i} className="text-center text-caption text-fg-muted-token">{p.texto}</p>
          ) : (
            <div key={i} className={p.de === 'cliente' ? 'flex flex-col items-end' : 'flex flex-col items-start'}>
              <div
                className={`max-w-[85%] whitespace-pre-wrap rounded px-3 py-2 text-sm text-fg-token ${p.de === 'cliente' ? 'bg-brand-soft' : 'bg-surface-2'}`}
              >
                <TextoDoWhatsApp texto={p.texto} />
              </div>
              {p.acao && (
                <span className="mt-1 rounded border border-border-token px-3 py-1 text-caption text-fg-muted-token">
                  {p.acao}
                </span>
              )}
              {p.botoes && (
                <div className="mt-1 flex flex-wrap gap-2">
                  {p.botoes.map((b) => (
                    <Button key={b.id} variant="outline" size="sm" onClick={() => enviar(b.title, b)} disabled={enviando}>
                      {b.title}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          )
        ))}
        {enviando && <p className="text-caption text-fg-muted-token">digitando…</p>}
        <div ref={fim} />
      </div>
      {erro && <p role="alert" className="mt-2 text-sm text-danger-token">{erro}</p>}
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => { e.preventDefault(); enviar(texto); }}
      >
        <Input
          aria-label="Mensagem"
          placeholder="Escreva como cliente"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className="flex-1"
        />
        <Button type="submit" leftIcon={<PaperAirplaneIcon className="h-4 w-4" />} isLoading={enviando} disabled={!texto.trim()}>
          Enviar
        </Button>
      </form>
    </Secao>
  );
};

export default TestarOBotSecao;
