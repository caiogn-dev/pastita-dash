/**
 * Aviso de "sem ao vivo" no topo (14/12): ao vivo é o normal e não ocupa
 * lugar; a falta aparece com ponto + palavra, mas só depois de 5 s — a
 * conexão leva um ou dois segundos para subir a cada carregamento e o aviso
 * piscava em toda tela aberta.
 */
import { render, screen, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router-dom';

// A Navbar usa `React.Fragment` pelo import default; sem esModuleInterop o
// ts-jest entrega `undefined` nele. O Vite resolve igual nos dois casos.
jest.mock('react', () => {
  const real = jest.requireActual('react');
  return { __esModule: true, ...real, default: real };
});
jest.mock('../../../hooks/useStore', () => ({ useStore: () => ({ store: null }) }));
let mockConectado = false;
jest.mock('../../../stores/chatStore', () => ({ useWsConnected: () => mockConectado }));
jest.mock('../../../stores/accountStore', () => ({
  useAccountStore: () => ({ accounts: [], selectedAccount: null, setSelectedAccount: jest.fn() }),
}));
jest.mock('../StoreSelector', () => ({ StoreSelector: () => null }));
jest.mock('../CentralDePedidosLink', () => ({ CentralDePedidosLink: () => null }));
jest.mock('../../theme', () => ({ ThemeToggle: () => null }));
jest.mock('../../notifications', () => ({ NotificationDropdown: () => null }));
jest.mock('../AccountMenu', () => ({ AccountMenu: () => null, ACCOUNT_LINKS: [] }));
jest.mock('../useNavSections', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { buildNavSections } = require('../navSections');
  return {
    useNavSections: () =>
      buildNavSections({ storeHref: (p: string) => `/stores/loja/${p}`, automationEnabled: false }),
  };
});

import { Navbar } from '../Navbar';
jest.mock('../IfoodNoTopo', () => ({ __esModule: true, IfoodNoTopo: () => null, default: () => null }));
jest.mock('../WidgetDoIfood', () => ({ __esModule: true, WidgetDoIfood: () => null, default: () => null }));
jest.mock('../BolinhaDoWhatsApp', () => ({ __esModule: true, BolinhaDoWhatsApp: () => null, default: () => null }));



const montar = () =>
  render(
    <MemoryRouter>
      <Navbar semNavegacaoDesktop />
    </MemoryRouter>
  );

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('conectado: nada de aviso', () => {
  mockConectado = true;
  montar();
  act(() => { jest.advanceTimersByTime(6000); });
  expect(screen.queryByText('Sem ao vivo')).toBeNull();
});

it('sem conexão: não pisca no carregamento, avisa depois de 5 s', () => {
  mockConectado = false;
  montar();
  expect(screen.queryByText('Sem ao vivo')).toBeNull();
  act(() => { jest.advanceTimersByTime(5000); });
  expect(screen.getByText('Sem ao vivo')).toBeInTheDocument();
});
