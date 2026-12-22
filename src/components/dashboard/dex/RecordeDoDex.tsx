/**
 * O Dex comemorando: ontem foi o melhor dia das últimas 4 semanas.
 * Número grande e duas legendas curtas (dono, 22/12: "menos texto, mais
 * resumo estruturado"). A regra (empate não conta, loja com pouca venda não
 * comemora) mora em `recordeDeOntem`.
 */
import React from 'react';

import { caminhoPublico } from '../../../utils/caminhoPublico';
import { reais, type Recorde } from './perguntasDoDex';

export const RecordeDoDex: React.FC<{ recorde: Recorde; janela: string }> = ({ recorde, janela }) => (
  <section
    data-recorde
    aria-labelledby="recorde-do-dex"
    className="flex items-center gap-4 rounded-lg border border-border-token border-l-4 border-l-brand-ink p-3 pr-4"
  >
    <img
      src={caminhoPublico('dex/comemora.webp')}
      alt=""
      width={180}
      height={192}
      className="h-20 w-auto shrink-0 object-contain"
      onError={(e) => { e.currentTarget.style.display = 'none'; }}
    />
    <div className="min-w-0">
      <h3 id="recorde-do-dex" className="text-body font-semibold text-fg-token">Recorde!</h3>
      <p data-valor className="font-display text-3xl font-bold leading-none tabular-nums text-fg-token">
        {reais(recorde.valor)}
      </p>
      <p className="mt-1.5 text-caption text-fg-muted-token">melhor dia {janela}</p>
      <p className="text-caption text-fg-muted-token">
        antes {reais(recorde.anterior)}, {recorde.diaAnterior}
      </p>
    </div>
  </section>
);

export default RecordeDoDex;
