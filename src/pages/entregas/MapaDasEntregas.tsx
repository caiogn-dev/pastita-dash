/**
 * Mapa da tela Entregas: a sede, as paradas numeradas na cor da rota, o
 * traçado pelas ruas (não em linha reta) e, na rua, onde está o entregador.
 *
 * Só desenha o que recebe: quem decide cor, número e destaque é a página.
 */
import React, { useEffect, useRef, useState } from 'react';
import { ArrowsPointingOutIcon } from '@heroicons/react/24/outline';

import { loadGoogleMaps } from '../../components/maps/loadGoogleMaps';
import { useTheme } from '../../hooks/useTheme';
import { decodificarPolyline } from './polyline';

export interface PinoDoMapa {
  lat: number;
  lng: number;
  rotulo: string;
  cor: string;
  /** Contorno só (ainda em preparo, ou ainda não entregue na rua). */
  oco?: boolean;
  dica: string;
  apagado?: boolean;
}

export interface LinhaDoMapa {
  cor: string;
  polyline: string;
  apagada?: boolean;
  /** Sem Google (falhou ou passou do limite): linha tracejada, em reta. */
  aproximada?: boolean;
}

export interface MotoDoMapa {
  lat: number;
  lng: number;
  inicial: string;
  cor: string;
  semSinal: boolean;
  dica: string;
}

interface Props {
  sede: { lat: number; lng: number; nome: string } | null;
  linhas: LinhaDoMapa[];
  pinos: PinoDoMapa[];
  motos: MotoDoMapa[];
}

// Estilo escuro discreto: rua visível, nome de comércio fora (é ruído aqui).
const ESCURO: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#1a1613' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8a7d6c' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#14110e' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2e261d' }] },
  { featureType: 'road.arterial', elementType: 'geometry', stylers: [{ color: '#3a2f22' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#4a3c2b' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0d171a' }] },
];
const CLARO: google.maps.MapTypeStyle[] = [
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
];

const svg = (conteudo: string, tamanho: number) =>
  `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${tamanho}" height="${tamanho}" viewBox="0 0 ${tamanho} ${tamanho}">${conteudo}</svg>`,
  )}`;

const escapar = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

function iconeDoPino(p: PinoDoMapa): google.maps.Icon {
  const fundo = p.oco ? '#1a1613' : p.cor;
  const texto = p.oco ? p.cor : '#0f0d0b';
  return {
    url: svg(
      `<circle cx="14" cy="14" r="11" fill="${fundo}" stroke="${p.cor}" stroke-width="2.5"/>`
      + `<text x="14" y="18.5" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="11" font-weight="800" fill="${texto}">${escapar(p.rotulo)}</text>`,
      28,
    ),
    anchor: new google.maps.Point(14, 14),
  };
}

function iconeDaMoto(m: MotoDoMapa): google.maps.Icon {
  const anel = m.semSinal ? 'rgba(251,191,36,.6)' : 'rgba(52,211,153,.45)';
  return {
    url: svg(
      `<circle cx="22" cy="22" r="20" fill="${anel}"/>`
      + `<circle cx="22" cy="22" r="14" fill="${m.cor}" stroke="#f5ecde" stroke-width="3"/>`
      + `<text x="22" y="27" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="13" font-weight="800" fill="#0f0d0b">${escapar(m.inicial)}</text>`,
      44,
    ),
    anchor: new google.maps.Point(22, 22),
  };
}

const ICONE_SEDE = () => ({
  url: svg(
    '<rect x="2" y="2" width="30" height="30" rx="9" fill="#debe79"/>'
    + '<path d="M9 17l8-6 8 6v8h-5v-5h-6v5H9z" fill="none" stroke="#14100a" stroke-width="2" stroke-linejoin="round"/>',
    34,
  ),
  anchor: new google.maps.Point(17, 17),
});

export const MapaDasEntregas: React.FC<Props> = ({ sede, linhas, pinos, motos }) => {
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<google.maps.Map | null>(null);
  const desenhos = useRef<{ setMap: (m: google.maps.Map | null) => void }[]>([]);
  const enquadrou = useRef(false);
  const [pronto, setPronto] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const { isDark } = useTheme();

  useEffect(() => {
    let vivo = true;
    loadGoogleMaps()
      .then(() => {
        if (!vivo || !caixa.current || mapa.current) return;
        mapa.current = new google.maps.Map(caixa.current, {
          center: sede ? { lat: sede.lat, lng: sede.lng } : { lat: -10.184, lng: -48.334 },
          zoom: 13,
          disableDefaultUI: true,
          zoomControl: true,
          clickableIcons: false,
          gestureHandling: 'greedy',
        });
        setPronto(true);
      })
      .catch(() => { if (vivo) setFalhou(true); });
    return () => {
      vivo = false;
      desenhos.current.forEach((d) => d.setMap(null));
      desenhos.current = [];
      mapa.current = null;
    };
    // A sede só centraliza na criação; depois quem enquadra é o fitBounds.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    mapa.current?.setOptions({ styles: isDark ? ESCURO : CLARO, backgroundColor: isDark ? '#12100d' : undefined });
  }, [isDark, pronto]);

  useEffect(() => {
    const m = mapa.current;
    if (!pronto || !m) return;
    desenhos.current.forEach((d) => d.setMap(null));
    desenhos.current = [];
    const limites = new google.maps.LatLngBounds();

    for (const l of linhas) {
      const caminho = decodificarPolyline(l.polyline);
      if (caminho.length < 2) continue;
      caminho.forEach((p) => limites.extend(p));
      desenhos.current.push(new google.maps.Polyline({
        map: m, path: caminho, strokeColor: l.cor, strokeOpacity: l.aproximada ? 0 : (l.apagada ? 0.2 : 0.9),
        strokeWeight: 4, zIndex: l.apagada ? 1 : 2,
        icons: l.aproximada
          ? [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: l.apagada ? 0.2 : 0.9, scale: 3 }, offset: '0', repeat: '14px' }]
          : undefined,
      }));
    }
    for (const p of pinos) {
      limites.extend(p);
      desenhos.current.push(new google.maps.Marker({
        map: m, position: p, icon: iconeDoPino(p), title: p.dica, opacity: p.apagado ? 0.3 : 1, zIndex: 3,
      }));
    }
    for (const moto of motos) {
      limites.extend(moto);
      desenhos.current.push(new google.maps.Marker({ map: m, position: moto, icon: iconeDaMoto(moto), title: moto.dica, zIndex: 5 }));
    }
    if (sede) {
      limites.extend(sede);
      desenhos.current.push(new google.maps.Marker({ map: m, position: sede, icon: ICONE_SEDE(), title: sede.nome, zIndex: 4 }));
    }
    // Enquadra uma vez: depois o lojista manda no zoom (o refresh de 20 s não
    // pode puxar o mapa de volta enquanto ele olha um bairro).
    if (!enquadrou.current && !limites.isEmpty()) {
      m.fitBounds(limites, 48);
      enquadrou.current = true;
    }
  }, [pronto, linhas, pinos, motos, sede]);

  const verTudo = () => {
    const m = mapa.current;
    if (!m) return;
    const limites = new google.maps.LatLngBounds();
    pinos.forEach((p) => limites.extend(p));
    motos.forEach((p) => limites.extend(p));
    if (sede) limites.extend(sede);
    if (!limites.isEmpty()) m.fitBounds(limites, 48);
  };

  return (
    <section aria-label="Mapa" className="relative min-h-0 overflow-hidden rounded-xl border border-border-token bg-surface-2">
      <div ref={caixa} className="absolute inset-0" />
      {falhou && (
        <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-fg-muted-token">
          O mapa não carregou. As rotas continuam valendo — dá para montar e enviar.
        </p>
      )}
      {pronto && (
        <button
          type="button"
          onClick={verTudo}
          aria-label="Ver todas as paradas"
          title="Ver todas as paradas"
          className="absolute bottom-3 left-3 grid h-9 w-9 place-items-center rounded-lg border border-border-token bg-surface text-fg-muted-token hover:text-fg-token"
        >
          <ArrowsPointingOutIcon className="h-4 w-4" />
        </button>
      )}
    </section>
  );
};
