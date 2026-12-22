/**
 * ESPECIFICAÇÃO — a espera do painel.
 *
 * Vinte e oito arquivos desenhavam o próprio spinner, em quatorze variações de
 * classe. Existia um `Loading` comum, e ele tinha três defeitos que explicam
 * por que ninguém usava:
 *
 *  1. COR ERRADA. `border-primary-500` é o terracota do storefront (#C7492E),
 *     não o ouro da marca do painel. Pior: num tenant, `--primary-500` é a cor
 *     DA LOJA — o spinner do painel mudava de cor conforme a loja selecionada.
 *     As versões à mão usavam `border-brand`, que é o certo. Elas foram
 *     escritas porque a comum parecia de outro produto.
 *
 *  2. FORMA DIFERENTE. O comum usava `border-b-2`: um traço fino embaixo. As
 *     versões à mão usam `border-4 ... border-t-transparent`, o anel cheio com
 *     um vão. Quem trocasse via a espera mudar de desenho.
 *
 *  3. MUDO. Nenhum tinha `role="status"`. Para quem usa leitor de tela, a
 *     página simplesmente emudece: nada anuncia que há algo carregando, e
 *     nada anuncia quando termina. Um spinner é uma animação — sem papel, é
 *     decoração invisível.
 *
 * Esta spec fixa os três.
 */
import React from 'react';
import { render, screen } from '@testing-library/react';

import { FullPageLoading, Loading, PageLoading } from '../../common/Loading';

describe('spec: espera do painel', () => {
  describe('anúncio', () => {
    it('tem papel de status — a página não emudece', () => {
      render(<Loading />);

      expect(screen.getByRole('status')).toBeInTheDocument();
    });

    it('diz o que está acontecendo, com texto próprio quando informado', () => {
      // `role="status"` é REGIÃO VIVA: o leitor de tela lê o CONTEÚDO quando
      // ele aparece. Não é nome acessível — pedir `toHaveAccessibleName` aqui
      // testaria a coisa errada.
      render(<Loading rotulo="Carregando pedidos" />);

      expect(screen.getByRole('status')).toHaveTextContent('Carregando pedidos');
    });

    it('sem rótulo próprio, ainda diz "Carregando"', () => {
      render(<Loading />);

      expect(screen.getByRole('status')).toHaveTextContent(/carregando/i);
    });

    it('o texto do rótulo NÃO ocupa espaço na tela', () => {
      // Ele existe para o leitor de tela; desenhá-lo empurraria o layout.
      render(<Loading rotulo="Carregando pedidos" />);

      expect(screen.getByText('Carregando pedidos')).toHaveClass('sr-only');
    });
  });

  describe('aparência', () => {
    it('gira na cor da MARCA, não no terracota do storefront', () => {
      const { container } = render(<Loading />);

      const anel = container.querySelector('[aria-hidden]') as HTMLElement;
      expect(anel.className).toMatch(/border-brand/);
      expect(anel.className).not.toMatch(/primary-500/);
    });

    it('é o anel cheio com um vão, a mesma forma das versões à mão', () => {
      const { container } = render(<Loading />);

      const anel = container.querySelector('[aria-hidden]') as HTMLElement;
      expect(anel.className).toMatch(/border-t-transparent/);
      expect(anel.className).not.toMatch(/border-b-2\b/);
    });

    it('aceita os três tamanhos que as telas realmente usam', () => {
      const { container: p } = render(<Loading size="sm" />);
      const { container: g } = render(<Loading size="lg" />);

      expect((p.querySelector('[aria-hidden]') as HTMLElement).className).toMatch(/h-4/);
      expect((g.querySelector('[aria-hidden]') as HTMLElement).className).toMatch(/h-12/);
    });
  });

  describe('espera de página inteira', () => {
    it('anuncia uma vez só — não um status dentro do outro', () => {
      // `PageLoading` embrulha `Loading`. Dois `role="status"` aninhados fazem
      // o leitor de tela anunciar a mesma espera duas vezes.
      render(<PageLoading />);

      expect(screen.getAllByRole('status')).toHaveLength(1);
    });

    it('o texto visível "Carregando…" usa token, não cinza cru', () => {
      // `text-gray-500 dark:text-zinc-400` era o par cru: no claro dava um
      // cinza que não é o do painel, e o escuro consertava por fora.
      render(<PageLoading />);

      const visivel = screen.getByText(/carregando/i, { selector: 'p' });
      expect(visivel.className).toMatch(/text-fg-muted-token/);
      expect(visivel.className).not.toMatch(/text-(gray|zinc)-\d/);
    });
  });

  // 22/12, dono: "muda o loading, você deixou a logo do cardapidex com C
  // dourado ainda" / "bota uma animação do Dex, tipo loading". A entrada do
  // painel é o Dex carregando, não o ícone (que ficava em cache como C dourado).
  describe('entrada do painel = o Dex carregando', () => {
    const imagens = (c: HTMLElement) => [...c.querySelectorAll('img')].map((i) => i.getAttribute('src') || '');

    it('mostra o Dex, não o ícone antigo', () => {
      const { container } = render(<FullPageLoading />);
      expect(imagens(container).some((s) => s.endsWith('dex/carregando.webp'))).toBe(true);
      expect(container.innerHTML).not.toContain('symbol-256');
      expect(screen.getByRole('status', { name: /abrindo o cardapidex/i })).toBeInTheDocument();
    });

    it('anima: vídeo transparente onde dá, WebP animado no resto', () => {
      const { container } = render(<FullPageLoading />);
      // jsdom não toca VP9 (canPlayType vazio) → cai no WebP animado
      expect(imagens(container).some((s) => s.endsWith('dex/carregando-lite.webp'))).toBe(true);
    });

    it('quem pede menos movimento fica com o Dex parado', () => {
      const original = window.matchMedia;
      window.matchMedia = ((q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
      try {
        const { container } = render(<FullPageLoading />);
        expect(imagens(container).some((s) => s.includes('carregando-lite'))).toBe(false);
        expect(container.querySelector('video')).toBeNull();
      } finally {
        window.matchMedia = original;
      }
    });
  });
});
