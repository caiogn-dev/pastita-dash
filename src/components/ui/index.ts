export { Button } from './Button';
export type { ButtonProps, ButtonVariant } from './Button';
export { Card } from './Card';
export type { CardProps } from './Card';
export { StatCard } from './StatCard';
export type { StatCardProps, StatCardTone } from './StatCard';
export { Input, SearchInput } from './input';
export { Label } from './label';
export { Modal, ConfirmModal, ModalHeader, ModalBody, ModalFooter } from './modal';
export type { ModalProps, ModalHeaderProps, ConfirmModalProps } from './modal';
export { Badge } from './Badge';
export type { BadgeProps, BadgeTone } from './Badge';
// Texto longo cortado em N linhas, inteiro com "Mostrar tudo" (14/12).
export { TextoQueAbre } from './TextoQueAbre';
export type { TextoQueAbreProps } from './TextoQueAbre';
export { Skeleton, TableSkeleton, CardSkeleton, StatsSkeleton, BarraDeEsqueleto } from './skeleton';
export { Dropdown, DropdownButton } from './dropdown';
export { Toast, ToastContainer } from './toast';
export { PeriodChips, PERIODOS_PADRAO } from './PeriodChips';
export { TrilhoDeSecoes } from './TrilhoDeSecoes';
export type { ItemDoTrilho, TrilhoDeSecoesProps } from './TrilhoDeSecoes';
export type { PeriodChipsProps, PeriodOption } from './PeriodChips';

// Chassi de página — o cabeçalho, os indicadores, os insights e o vazio de
// TODA tela do painel vivem aqui. Não monte esses blocos à mão numa página.
export { PageShell } from './PageShell';
export type { PageShellProps, TrilhaItem } from './PageShell';
export { Paginacao } from './Paginacao';
export type { PaginacaoProps } from './Paginacao';
export { Tabela } from './Tabela';
export type { TabelaProps, ColunaDaTabela, DensidadeDaTabela, SelecaoDaTabela } from './Tabela';
export { AbasDeVisao, type AbaDeVisao, type AbasDeVisaoProps } from './AbasDeVisao';
export { Select } from './Select';
export type { SelectProps, OpcaoDeSelect } from './Select';
export { KpiGrid } from './KpiGrid';
export type { KpiGridProps, KpiItem } from './KpiGrid';
export { NumeroComDefinicao, type NumeroComDefinicaoProps } from './NumeroComDefinicao';
export { InsightList } from './InsightList';
export type { InsightListProps, InsightItem, InsightDirecao } from './InsightList';
export { ListaDeTarefas, type Tarefa, type ListaDeTarefasProps } from './ListaDeTarefas';
export { EmptyState } from './EmptyState';
export type { EmptyStateProps, EmptyStateBeneficio } from './EmptyState';
export { PhonePreview } from './PhonePreview';
export type { PhonePreviewProps, Dispositivo } from './PhonePreview';
export { RowActions, linhaClicavel } from './RowActions';
export type { RowActionsProps, RowAction } from './RowActions';
export { PageTabs } from './PageTabs';
export type { PageTabsProps, PageTab } from './PageTabs';
export { StringListField } from './StringListField';
export { FormChecklist } from './FormChecklist';
export type { FormChecklistProps, ItemDeChecklist } from './FormChecklist';
export { ChoiceCards } from './ChoiceCards';
export type { ChoiceCardsProps, OpcaoDeEscolha } from './ChoiceCards';
export { FormSummary } from './FormSummary';
export type { FormSummaryProps, LinhaDeResumo } from './FormSummary';
export { FormStepper } from './FormStepper';
export type { FormStepperProps, PassoDeFormulario } from './FormStepper';
export { Sparkline } from './Sparkline';
export type { SparklineProps } from './Sparkline';

// Lista ranqueada — o formato canônico de 'pessoas/coisas com um valor':
// rótulo (link quando há destino), sublinha, barra proporcional e valor.
export { RankedList, EmptyNote, type RankedItem } from './RankedList';

// Primitivas de 25/09 — o que as páginas reinventavam, uma vez só.
export { Switch } from './Switch';
export type { SwitchProps } from './Switch';
export { Progresso } from './Progresso';
export type { ProgressoProps } from './Progresso';
export { SeloDeEstado } from './SeloDeEstado';
export type { SeloDeEstadoProps } from './SeloDeEstado';
export { Secao } from './Secao';
export type { SecaoProps } from './Secao';
export { NumberField } from './NumberField';
export type { NumberFieldProps } from './NumberField';
export { Verificacao } from './Verificacao';
export type { VerificacaoProps } from './Verificacao';
export { AcaoCard } from './AcaoCard';
export type { AcaoCardProps } from './AcaoCard';
export { estadoDePagamento, estadoDeCampanha, estadoDePedido, tomDoPrazo, estadoDeEnvio } from './estados';
export { estadoDeCliente, estadoDeSegmento, estadoDeSaude } from './estados';
export { estadoDeCupom } from './estados'; export type { CupomParaEstado } from './estados';
export { estadoDeAutomacao, estadoDeConversa, modoDeAtendimento, estadoDeNota } from './estados';
export type { Estado, Prazo, EstadoDeSegmento } from './estados';
export { FalhaAoCarregar } from './FalhaAoCarregar';
export type { FalhaAoCarregarProps } from './FalhaAoCarregar';
export { Textarea } from './Textarea';
export type { TextareaProps } from './Textarea';
export { Aviso } from './Aviso';
export type { AvisoProps, TomDoAviso } from './Aviso';
// Editor do Storefront (13/10): painel de propriedades (Figma/Framer/editor de
// tema da Shopify) e o salvar único da página.
export { Segmentado } from './Segmentado';
export type { SegmentadoProps, OpcaoSegmentada } from './Segmentado';
export { Deslizador } from './Deslizador';
export type { DeslizadorProps } from './Deslizador';
export { Propriedade } from './Propriedade';
export type { PropriedadeProps } from './Propriedade';
// Nome antigo da BarraDeSalvar (14/12) — mesma peça.
export { BarraDeAlteracoes } from './BarraDeAlteracoes';
export type { BarraDeAlteracoesProps } from './BarraDeAlteracoes';
// Código de verificação (WhatsApp/SMS): 6 caixas em 3 + 3 sobre um campo só.
export { CampoDeCodigo } from './CampoDeCodigo';
export type { CampoDeCodigoProps } from './CampoDeCodigo';

// Formulário de um jeito só (14/10): rótulo, dica e erro ligados ao campo;
// dinheiro, telefone e imagem pedidos sempre igual.
export { Campo } from './Campo';
export type { CampoProps } from './Campo';
export { CampoDeDinheiro } from './CampoDeDinheiro';
export type { CampoDeDinheiroProps } from './CampoDeDinheiro';
export { CampoDeTelefone, mascararTelefone, limparTelefone } from './CampoDeTelefone';
export type { CampoDeTelefoneProps } from './CampoDeTelefone';
export { EnvioDeImagem } from './EnvioDeImagem';
export { CampoNoLugar } from './CampoNoLugar';
export type { CampoNoLugarProps } from './CampoNoLugar';
export { CaixaDeMarcar } from './CaixaDeMarcar';
export type { CaixaDeMarcarProps } from './CaixaDeMarcar';
export type { EnvioDeImagemProps } from './EnvioDeImagem';
export { Gaveta } from './Gaveta';
export type { GavetaProps } from './Gaveta';
// Configuração técnica atrás de um clique (26/11): credenciais não ficam na tela.
export { Recolhivel } from './Recolhivel';
export type { RecolhivelProps } from './Recolhivel';
export { FiltroRapido } from './FiltroRapido'; export type { FiltroRapidoProps, OpcaoDeFiltro } from './FiltroRapido';
export { FiltrosNoCelular } from './FiltrosNoCelular'; export type { FiltrosNoCelularProps } from './FiltrosNoCelular';
export { EsqueletoDoQuadro } from './EsqueletoDoQuadro'; export type { EsqueletoDoQuadroProps } from './EsqueletoDoQuadro';

// ─── Moldes e peças do redesign (Onda 0, 14/12) ─────────────────────────────
// Ver "Moldes e peças" no CLAUDE.md e o JSDoc de cada arquivo.
export { TabelaIndexada } from './TabelaIndexada';
export type { TabelaIndexadaProps } from './TabelaIndexada';
export { GavetaDeDetalhe } from './GavetaDeDetalhe';
export type { GavetaDeDetalheProps } from './GavetaDeDetalhe';
export { ColunaDeContexto } from './ColunaDeContexto';
export type { ColunaDeContextoProps, LinhaDeContexto } from './ColunaDeContexto';
export { BotaoQueDizOQueFalta } from './BotaoQueDizOQueFalta';
export type { BotaoQueDizOQueFaltaProps } from './BotaoQueDizOQueFalta';
export { Trilha } from './Trilha';
export type { TrilhaProps, PassoDaTrilha } from './Trilha';
export { BarraDeSalvar, ProtecaoDeSaida } from './BarraDeSalvar';
export type { BarraDeSalvarProps, ProtecaoDeSaidaProps } from './BarraDeSalvar';
export { EsqueletoDe } from './EsqueletoDe';
export type { EsqueletoDeProps, MoldeDeEsqueleto } from './EsqueletoDe';
export { ModalDeAtalhos, CentralDeAtalhos, Tecla } from './ModalDeAtalhos';
export type { ModalDeAtalhosProps, CentralDeAtalhosProps } from './ModalDeAtalhos';
// Hooks das peças (moram em src/hooks; saem daqui para a tela importar de um lugar só).
export { useAtalho, useAtalhosRegistrados, teclasParaMostrar } from '../../hooks/useAtalho';
export type { OpcoesDoAtalho, AtalhoListado, AtalhoFixo } from '../../hooks/useAtalho';
export { useOQueFalta, oQueFaltaEm, focarCampo } from '../../hooks/useOQueFalta';
export type { RegraDoQueFalta, OQueFalta } from '../../hooks/useOQueFalta';
export { useDetalheNaUrl } from '../../hooks/useDetalheNaUrl';
export type { DetalheNaUrl } from '../../hooks/useDetalheNaUrl';
