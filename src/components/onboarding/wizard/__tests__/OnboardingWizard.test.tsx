import { render, screen, fireEvent } from '@testing-library/react';

// framer-motion: stub que só renderiza children (evita timers/act no jsdom)
jest.mock('framer-motion', () => ({
  __esModule: true,
  motion: new Proxy({}, { get: () => (p: { children?: React.ReactNode }) => <div>{p.children}</div> }),
  AnimatePresence: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));

// @headlessui/react: passthrough simples (evita transições async/act no jsdom).
jest.mock('@headlessui/react', () => {
  const Dialog = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>;
  Dialog.Panel = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>;
  const Transition = ({ show, children }: { show?: boolean; children?: React.ReactNode }) =>
    show ? <>{children}</> : null;
  return { __esModule: true, Dialog, Transition };
});

import OnboardingWizard from '../OnboardingWizard';

const steps = [
  { key: 'a', title: 'Passo A', render: ({ onSaved }: { onSaved: () => void }) => <button onClick={onSaved}>salvar-a</button> },
  { key: 'b', title: 'Passo B', render: ({ onSaved }: { onSaved: () => void }) => <button onClick={onSaved}>salvar-b</button> },
];

describe('OnboardingWizard', () => {
  it('mostra o passo atual e avança ao salvar', () => {
    render(<OnboardingWizard open steps={steps} onClose={() => {}} />);
    expect(screen.getByText('Passo A')).toBeTruthy();
    fireEvent.click(screen.getByText('salvar-a'));
    expect(screen.getByText('Passo B')).toBeTruthy();
  });

  // 01/12: voltar a um passo salvo remontava o formulário vazio e salvar de
  // novo criava um 2º produto / 2ª zona "Padrão".
  it('voltar a um passo já salvo não reabre o formulário (não duplica)', () => {
    render(<OnboardingWizard open steps={steps} onClose={() => {}} />);
    fireEvent.click(screen.getByText('salvar-a'));
    fireEvent.click(screen.getByRole('button', { name: /voltar/i }));
    expect(screen.getByText('Passo A')).toBeTruthy();
    expect(screen.queryByText('salvar-a')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    expect(screen.getByText('Passo B')).toBeTruthy();
  });

  it('passo só pulado continua com o formulário ao voltar', () => {
    render(<OnboardingWizard open steps={steps} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /pular/i }));
    fireEvent.click(screen.getByRole('button', { name: /voltar/i }));
    expect(screen.getByText('salvar-a')).toBeTruthy();
  });

  it('Pular avança sem salvar', () => {
    render(<OnboardingWizard open steps={steps} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /pular/i }));
    expect(screen.getByText('Passo B')).toBeTruthy();
  });

  it('não renderiza quando open=false', () => {
    const { container } = render(<OnboardingWizard open={false} steps={steps} onClose={() => {}} />);
    expect(container.textContent).not.toMatch(/passo a/i);
  });
});
