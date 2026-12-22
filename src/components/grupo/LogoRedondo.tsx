/** Logo da loja/marca num círculo (17/12). */
import React from 'react';

interface LogoProps {
  nome: string;
  logo?: string;
  cor?: string;
  tamanho?: number;
  apagado?: boolean;
}

/** Logo da loja/marca num círculo; sem logo, a inicial na cor da marca. */
export const LogoRedondo: React.FC<LogoProps> = ({ nome, logo, cor = '#4D7300', tamanho = 32, apagado }) => (
  <span
    aria-hidden="true"
    className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full font-display font-bold text-white ${apagado ? 'opacity-40' : ''}`}
    style={{ width: tamanho, height: tamanho, background: logo ? undefined : cor, fontSize: tamanho * 0.45 }}
  >
    {logo ? (
      <img src={logo} alt="" className="block h-[116%] w-[116%] max-w-none object-cover" loading="lazy" />
    ) : (
      (nome.trim()[0] || '·').toUpperCase()
    )}
  </span>
);
