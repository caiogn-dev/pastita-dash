/**
 * BarraDeAlteracoes — nome antigo da `BarraDeSalvar` (14/12). Mesma peça,
 * mesmas props: quem já usa (Storefront, Bio, Roleta, Pagamentos,
 * Configurações da loja) ganhou Ctrl+S e a pergunta antes de sair sem mudar
 * uma linha. Código novo importa `BarraDeSalvar`.
 */
import { BarraDeSalvar, type BarraDeSalvarProps } from './BarraDeSalvar';

export const BarraDeAlteracoes = BarraDeSalvar;
export type BarraDeAlteracoesProps = BarraDeSalvarProps;

export default BarraDeAlteracoes;
