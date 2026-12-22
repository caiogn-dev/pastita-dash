import React, { useEffect, useState } from 'react';

import { cn } from '../../utils/cn';
import { caminhoPublico } from '../../utils/caminhoPublico';

/**
 * O Dex carregando (22/12, dono: "bota uma animação do Dex, tipo loading").
 * Mesma regra do `<Dex>` do cardápio web (cardapidex-web/src/components/marca):
 *   - Chrome, Android, Firefox, Edge: vídeo VP9 com transparência (29 KB);
 *   - Safari e todo navegador do iPhone (WebKit): WebP animado (53 KB), porque
 *     o WebKit toca o VP9 mas pinta o fundo de preto;
 *   - menos movimento pedido ou economia de dados: o Dex parado (14 KB).
 * A imagem parada entra primeiro, com a proporção reservada; a animação cobre
 * a parada quando começa a tocar.
 */
type Jeito = 'video' | 'lite' | null;

const ehWebKit = () => {
  const ua = navigator.userAgent || '';
  const ios = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const safari = /Safari\//.test(ua) && !/(Chrome|Chromium|Edg|OPR|Firefox|SamsungBrowser)\//.test(ua);
  return ios || safari;
};

export function jeitoDeAnimarODex(): Jeito {
  if (typeof window === 'undefined') return null;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return null;
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return null;
  if (ehWebKit()) return 'lite';
  const vp9 = document.createElement('video').canPlayType?.('video/webm; codecs="vp9"');
  return vp9 ? 'video' : 'lite';
}

export const DexCarregando: React.FC<{ className?: string }> = ({ className }) => {
  const [jeito, setJeito] = useState<Jeito>(null);
  const [tocando, setTocando] = useState(false);
  useEffect(() => setJeito(jeitoDeAnimarODex()), []);

  const camada = 'absolute inset-0 h-full w-full object-contain';
  return (
    <span
      aria-hidden
      data-dex="carregando"
      className={cn('relative inline-block', className)}
      style={{ aspectRatio: '332 / 314' }}
    >
      <img
        src={caminhoPublico('dex/carregando.webp')}
        alt=""
        width={332}
        height={314}
        className={cn(camada, tocando && 'opacity-0')}
      />
      {jeito === 'video' && (
        <video
          src={caminhoPublico('dex/carregando.webm')}
          autoPlay
          loop
          muted
          playsInline
          onPlaying={() => setTocando(true)}
          className={camada}
        />
      )}
      {jeito === 'lite' && (
        <img
          src={caminhoPublico('dex/carregando-lite.webp')}
          alt=""
          onLoad={() => setTocando(true)}
          className={camada}
        />
      )}
    </span>
  );
};

export default DexCarregando;
