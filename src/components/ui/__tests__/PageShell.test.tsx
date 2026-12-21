/**
 * PageShell — o cabeçalho de página é UM componente, não 40 cópias.
 *
 * Antes, cada página do painel montava seu próprio topo: título com tamanho
 * diferente, subtítulo às vezes ausente, botões ora à direita ora embaixo, e
 * nenhuma tinha trilha de navegação. Mudar o padrão significava caçar arquivo
 * por arquivo — foi exatamente a dor dos "119 lugares".
 *
 * Estes testes travam o CONTRATO, não a aparência: quem consome pede
 * `titulo`/`descricao`/`trilha`/`acoes`/`filtros` e recebe sempre a mesma
 * estrutura, com landmark e hierarquia de heading corretos.
 */
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router-dom';

import { PageShell } from '../PageShell';

function renderizar(ui: React.ReactElement) {
  return render(<MemoryRouter>{ui}</MemoryRouter>);
}

describe('PageShell', () => {
  it('o título da página é o único h1', () => {
    // Leitor de tela navega por heading. Duas páginas com h1 diferente e uma
    // sem nenhum é o que temos hoje.
    renderizar(<PageShell titulo="Relatórios">conteúdo</PageShell>);
    const h1s = screen.getAllByRole('heading', { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent('Relatórios');
  });

  // Dono, 18/12: "tirar o título e deixar apenas o navegador… sem título
  // embaixo, tire o espaçamento". A frase não ocupa a tela; vira a dica do
  // título (passar o mouse), para quem quiser.
  it('a descrição não ocupa a tela: vira a dica do título', () => {
    renderizar(
      <PageShell titulo="Cupons" descricao="Gerencie campanhas e regras de uso.">
        x
      </PageShell>
    );
    expect(screen.queryByText('Gerencie campanhas e regras de uso.')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Cupons' })).toHaveAttribute('title', 'Gerencie campanhas e regras de uso.');
  });

  it('a trilha é navegação de verdade, com o item atual não-clicável', () => {
    // O último elo é onde você ESTÁ. Link para a própria página é ruído.
    renderizar(
      <PageShell
        trilha={[
          { rotulo: 'Cardápio', href: '/produtos' },
          { rotulo: 'Cupons' },
        ]}
        titulo="Cupons"
      >
        x
      </PageShell>
    );
    const nav = screen.getByRole('navigation', { name: /trilha/i });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cardápio' })).toHaveAttribute('href', '/produtos');
    expect(screen.queryByRole('link', { name: 'Cupons' })).not.toBeInTheDocument();
  });

  // Antes o último elo REPETIA o título num h1 grande logo abaixo. O dono
  // (18/12) quer só a trilha: "Relatórios › Operação". O título É o último
  // elo — aparece uma vez, dentro da trilha, e continua sendo o único h1.
  it('o título é o último elo da trilha e aparece uma vez só', () => {
    renderizar(
      <PageShell trilha={[{ rotulo: 'PDV' }, { rotulo: 'Pagamentos' }]} titulo="Pagamentos">
        x
      </PageShell>
    );
    expect(screen.getAllByText('Pagamentos')).toHaveLength(1);
    const h1 = screen.getByRole('heading', { level: 1, name: 'Pagamentos' });
    expect(screen.getByRole('navigation', { name: /trilha/i })).toContainElement(h1);
    expect(screen.getByText('PDV')).toBeInTheDocument();
  });

  it('sub-rota: o item do menu vira link e o título entra depois dele', () => {
    // /cardapio/produtos/123 casa com "Cardápio › Produtos" (com href): o
    // produto aberto é o último elo, e "Produtos" leva de volta à lista.
    renderizar(
      <PageShell trilha={[{ rotulo: 'Cardápio' }, { rotulo: 'Produtos', href: '/produtos' }]} titulo="Salada Caesar">
        x
      </PageShell>
    );
    expect(screen.getByRole('link', { name: 'Produtos' })).toHaveAttribute('href', '/produtos');
    expect(screen.getByRole('heading', { level: 1, name: 'Salada Caesar' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /trilha/i })).toHaveTextContent('Cardápio›Produtos›Salada Caesar');
  });

  it('ações moram na mesma linha da trilha', () => {
    renderizar(
      <PageShell trilha={[{ rotulo: 'Relatórios' }, { rotulo: 'Operação' }]} titulo="Operação" acoes={<button type="button">Baixar</button>}>
        x
      </PageShell>
    );
    const linha = screen.getByRole('navigation', { name: /trilha/i }).parentElement;
    expect(linha).toContainElement(screen.getByRole('button', { name: 'Baixar' }));
  });

  it('sem trilha não renderiza navegação vazia', () => {
    renderizar(<PageShell titulo="Início">x</PageShell>);
    expect(screen.queryByRole('navigation', { name: /trilha/i })).not.toBeInTheDocument();
  });

  it('ações e filtros aparecem, e o conteúdo vem depois deles', () => {
    renderizar(
      <PageShell
        titulo="Pedidos"
        acoes={<button type="button">Exportar</button>}
        filtros={<div data-testid="filtros">chips</div>}
      >
        <div data-testid="conteudo">tabela</div>
      </PageShell>
    );
    expect(screen.getByRole('button', { name: 'Exportar' })).toBeInTheDocument();

    const filtros = screen.getByTestId('filtros');
    const conteudo = screen.getByTestId('conteudo');
    // compareDocumentPosition: 4 = conteudo vem DEPOIS de filtros no documento.
    expect(filtros.compareDocumentPosition(conteudo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
