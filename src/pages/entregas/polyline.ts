/** Decodifica o "encoded polyline" do Google (o traçado pelas ruas que o servidor guarda). */
export interface Ponto {
  lat: number;
  lng: number;
}

export function decodificarPolyline(codigo: string): Ponto[] {
  const pontos: Ponto[] = [];
  let i = 0;
  let lat = 0;
  let lng = 0;

  // Um número: blocos de 5 bits, o 6º bit diz "continua". Fim da string no
  // meio de um número = traçado cortado; devolve o que já deu para ler.
  const proximo = (): number | null => {
    let resultado = 0;
    let deslocamento = 0;
    for (;;) {
      if (i >= codigo.length) return null;
      const b = codigo.charCodeAt(i++) - 63;
      resultado |= (b & 0x1f) << deslocamento;
      deslocamento += 5;
      if (b < 0x20) break;
    }
    return resultado & 1 ? ~(resultado >> 1) : resultado >> 1;
  };

  while (i < codigo.length) {
    const dLat = proximo();
    const dLng = proximo();
    if (dLat === null || dLng === null) break;
    lat += dLat;
    lng += dLng;
    pontos.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return pontos;
}
