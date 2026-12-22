import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Card } from '../Card';
import { Badge } from '../Badge';

describe('Card (canônico)', () => {
  it('separa do fundo por ELEVAÇÃO, não por borda', () => {
    // A borda cinza sólida cercava o bloco e achatava a tela: tudo virava
    // retângulo delimitado no mesmo plano. A sombra ampla e fraca faz o mesmo
    // trabalho de separar do fundo, mas por profundidade — o card parece
    // pousado, não emoldurado.
    render(<Card data-testid="card">conteúdo</Card>);
    const el = screen.getByTestId('card');
    expect(el.className).toContain('bg-surface');
    expect(el.className).toContain('shadow-repouso');
    expect(el.className).not.toContain('border-border-token');
  });

  it('cartão comum tem canto de papel (12), não de gaveta (16) — dono 22/12', () => {
    // "12 nos comuns e 16 nos destaques": o Card é o cartão comum. O 16 fica
    // para o que é destaque, gaveta e modal (DESIGN.md: papel 12, gaveta 16).
    render(
      <>
        <Card data-testid="puro">x</Card>
        <Card data-testid="com-titulo" title="Vendas">x</Card>
      </>
    );
    for (const id of ['puro', 'com-titulo']) {
      expect(screen.getByTestId(id).className).toContain('rounded-lg');
      expect(screen.getByTestId(id).className).not.toContain('rounded-xl');
    }
  });

  it('a variante outline mantém a borda — é o que ela é', () => {
    render(<Card variant="outline" data-testid="card">x</Card>);
    expect(screen.getByTestId('card').className).toContain('border-border-token');
  });

  it('mescla className extra e repassa props', () => {
    render(
      <Card data-testid="card" className="p-4">
        x
      </Card>
    );
    expect(screen.getByTestId('card').className).toContain('p-4');
  });
});

describe('Badge (canônico)', () => {
  // 15/12 "Comanda" (DESIGN.md, regra 4): estado é ponto + palavra — sem
  // fundo colorido. A pílula pintada voltar é exatamente o que este teste barra.
  it('tone success é ponto + palavra verde, sem fundo', () => {
    render(<Badge tone="success">OK</Badge>);
    const el = screen.getByText('OK');
    expect(el.className).toContain('text-[var(--success)]');
    expect(el.className).toContain('before:bg-current');
    expect(el.className).not.toMatch(/(^|\s)bg-/);
  });

  it('tone brand é etiqueta cinza — ouro nunca é fundo', () => {
    render(<Badge tone="brand">Marca</Badge>);
    const el = screen.getByText('Marca');
    expect(el.className).toContain('bg-surface-2');
    expect(el.className).not.toContain('bg-brand-soft');
  });

  it('tone neutral aplica surface-2', () => {
    render(<Badge tone="neutral">N</Badge>);
    expect(screen.getByText('N').className).toContain('bg-surface-2');
  });
});
