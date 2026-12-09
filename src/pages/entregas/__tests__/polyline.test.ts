/**
 * O traçado pelas ruas vem do Directions como "encoded polyline". Decodificar
 * aqui evita carregar a biblioteca `geometry` do Maps só para isso.
 */
import { decodificarPolyline } from '../polyline';

test('decodifica o exemplo da documentação do Google', () => {
  // https://developers.google.com/maps/documentation/utilities/polylinealgorithm
  const pontos = decodificarPolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@');
  expect(pontos).toEqual([
    { lat: 38.5, lng: -120.2 },
    { lat: 40.7, lng: -120.95 },
    { lat: 43.252, lng: -126.453 },
  ]);
});

test('vazio ou quebrado não derruba o mapa', () => {
  expect(decodificarPolyline('')).toEqual([]);
  expect(decodificarPolyline('_p~iF~ps|U_')).toEqual([{ lat: 38.5, lng: -120.2 }]);
});
