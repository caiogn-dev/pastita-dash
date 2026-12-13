/**
 * A roda da roleta, desenhada como o cliente vê no cardápio: fatias do mesmo
 * tamanho (a chance não aparece para o cliente), cores da loja, texto da
 * fatia ao longo do raio com a última palavra na linha de baixo, menor.
 *
 * A primeira fatia fica sob o ponteiro. É só figura: quem gira é o cardápio,
 * e quem sorteia é o servidor.
 */
import React, { useMemo } from 'react';

import { cn } from '../../../utils/cn';
import { paletaDaRoda, SEPARADOR_DAS_FATIAS, COR_DO_MIOLO } from './coresDaRoda';
import { linhasDaFatia } from './regrasDaRoleta';

export interface RodaDaRoletaProps {
  /** Texto de cada fatia, na ordem da roda (só os prêmios ativos). */
  fatias: string[];
  /** Cores da Aparência da loja; inválida ou ausente cai na cor padrão. */
  primaria?: string | null;
  secundaria?: string | null;
  /** Cópia só visual (ex.: a roda pequena do celular): não é anunciada de novo. */
  decorativa?: boolean;
  className?: string;
}

const C = 100; // centro do viewBox 200×200
const RAIO = 86;
const PONTO_DO_TEXTO = 0.58; // distância do centro, em raios

const ponto = (graus: number, raio = RAIO) => {
  const rad = (graus * Math.PI) / 180;
  return { x: C + raio * Math.cos(rad), y: C + raio * Math.sin(rad) };
};

const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Tamanho de letra que cabe no comprimento disponível e na largura da fatia. */
function tamanhos(linhas: string[], larguraDaFatia: number, comprimento: number) {
  const porLetra = (texto: string) => comprimento / (Math.max(texto.length, 1) * 0.62);
  const cabeNaLargura = (larguraDaFatia * 0.8) / (linhas.length > 1 ? 1.8 : 1);
  const principal = limitar(Math.min(porLetra(linhas[0] ?? ''), cabeNaLargura), 6, 15);
  const segunda = limitar(Math.min(porLetra(linhas[1] ?? ''), principal * 0.8), 5, 12);
  return { principal, segunda };
}

interface TextoProps {
  linhas: string[];
  x: number;
  cor: string;
  /** Largura da fatia na altura do texto (limita a soma das duas linhas). */
  largura: number;
  /** Quanto cabe ao longo da linha do texto. */
  comprimento?: number;
}

const Texto: React.FC<TextoProps> = ({ linhas, x, cor, largura, comprimento = RAIO * 0.62 }) => {
  if (!linhas.length) return null;
  const { principal, segunda } = tamanhos(linhas, largura, comprimento);
  const duas = linhas.length > 1;
  return (
    <text fill={cor} fontWeight={800} textAnchor="middle" dominantBaseline="central" style={{ fontFamily: 'inherit' }}>
      <tspan x={x} y={duas ? C - segunda * 0.55 : C} fontSize={principal}>{linhas[0]}</tspan>
      {duas && <tspan x={x} y={C + principal * 0.6} fontSize={segunda} fontWeight={700}>{linhas[1]}</tspan>}
    </text>
  );
};

export const RodaDaRoleta: React.FC<RodaDaRoletaProps> = ({ fatias, primaria, secundaria, decorativa = false, className }) => {
  const n = fatias.length;
  const paleta = useMemo(() => paletaDaRoda(n, primaria, secundaria), [n, primaria, secundaria]);
  const passo = n > 0 ? 360 / n : 360;

  const nome = n === 0
    ? 'Roleta sem prêmio ativo'
    : `Roleta com ${n} ${n === 1 ? 'fatia' : 'fatias'}: ${fatias.join(', ')}`;

  const acessivel = decorativa
    ? { 'aria-hidden': true as const, focusable: 'false' as const }
    : { role: 'img', 'aria-label': nome };

  return (
    <svg viewBox="0 0 200 200" className={cn('h-auto w-full', className)} {...acessivel}>
      {n === 0 ? (
        <>
          <circle cx={C} cy={C} r={RAIO + 4} fill="none" stroke="var(--fg-muted)" strokeWidth={2} strokeDasharray="6 6" />
          <circle cx={C} cy={C} r={10} fill="none" stroke="var(--fg-muted)" strokeWidth={2} />
        </>
      ) : (
        <>
          <circle cx={C} cy={C} r={RAIO + 7} fill={paleta.aro} />
          {n === 1 ? (
            <g data-fatia="0">
              <circle cx={C} cy={C} r={RAIO} fill={paleta.fatias[0].fundo} />
              {/* Uma fatia só: o texto deitado, acima do miolo. */}
              <g transform={`translate(0 ${-RAIO * 0.42})`}>
                <Texto linhas={linhasDaFatia(fatias[0])} x={C} cor={paleta.fatias[0].texto} largura={RAIO * 1.6} comprimento={RAIO * 1.4} />
              </g>
            </g>
          ) : (
            fatias.map((texto, i) => {
              const inicio = -90 - passo / 2 + i * passo;
              const a = ponto(inicio);
              const b = ponto(inicio + passo);
              const meio = inicio + passo / 2;
              const largura = 2 * RAIO * PONTO_DO_TEXTO * Math.sin(((passo / 2) * Math.PI) / 180);
              // Na metade esquerda o texto ao longo do raio ficaria de cabeça
              // para baixo; meia-volta no próprio lugar o deixa legível na
              // prévia parada (lê de fora para dentro).
              const graus = ((meio % 360) + 360) % 360;
              const xDoTexto = C + RAIO * PONTO_DO_TEXTO;
              const virar = graus >= 90 && graus < 270;
              return (
                <g key={i} data-fatia={i}>
                  <path
                    d={`M ${C} ${C} L ${a.x} ${a.y} A ${RAIO} ${RAIO} 0 ${passo > 180 ? 1 : 0} 1 ${b.x} ${b.y} Z`}
                    fill={paleta.fatias[i].fundo}
                    stroke={SEPARADOR_DAS_FATIAS}
                    strokeWidth={1}
                  />
                  <g transform={`rotate(${meio} ${C} ${C})${virar ? ` rotate(180 ${xDoTexto} ${C})` : ''}`}>
                    <Texto linhas={linhasDaFatia(texto)} x={xDoTexto} cor={paleta.fatias[i].texto} largura={largura} />
                  </g>
                </g>
              );
            })
          )}
          <circle cx={C} cy={C} r={11} fill={COR_DO_MIOLO} stroke={paleta.aro} strokeWidth={3} />
          {/* Ponteiro no alto, sobre a primeira fatia. */}
          <path d={`M ${C - 9} 1 L ${C + 9} 1 L ${C} 21 Z`} fill={paleta.ponteiro} stroke={COR_DO_MIOLO} strokeWidth={2} strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
};

RodaDaRoleta.displayName = 'RodaDaRoleta';

export default RodaDaRoleta;
