/**
 * Aba Configuração: ligar, quando aparece, para quem, de quanto em quanto
 * tempo, validade do cupom e o texto da janela. Tudo é rascunho até o
 * "Salvar" da barra de alterações; a prévia ao lado já mostra o efeito.
 *
 * Nenhum número solto para digitar: as faixas do servidor viram listas com o
 * efeito escrito ("Ao abrir o cardápio", "A cada 7 dias"), que dispensam
 * explicação.
 */
import React from 'react';

import { Campo, Input, Secao, Select, Switch, Textarea } from '../../../components/ui';
import {
  ABRIR_DEPOIS_MIN, GIRAR_DE_NOVO, PUBLICOS, TEXTO_MAX, TEXTO_PADRAO, TITULO_MAX, TITULO_PADRAO,
  VALIDADE_DO_CUPOM_DIAS, opcoesComOAtual, rotuloDaValidade, rotuloDoAbrirDepois,
  type ErrosDaConfig, type RascunhoDaConfig,
} from './regrasDaRoleta';

export interface AbaConfiguracaoProps {
  valor: RascunhoDaConfig;
  erros: ErrosDaConfig;
  onMudar: (mudanca: Partial<RascunhoDaConfig>) => void;
}

const contador = (texto: string, maximo: number) => `${texto.length}/${maximo}`;

export const AbaConfiguracao: React.FC<AbaConfiguracaoProps> = ({ valor, erros, onMudar }) => (
  <>
    <Secao titulo="Quando aparece">
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4 rounded border border-border-token bg-surface-2 p-3">
          <div className="min-w-0">
            <p className="text-body font-semibold text-fg-token">Ligada no cardápio</p>
            {erros.ativo && (
              <p role="alert" className="mt-1 text-xs text-danger-token">{erros.ativo}</p>
            )}
          </div>
          <Switch
            rotulo="Roleta ligada no cardápio"
            ligado={valor.ativo}
            onMudar={(ativo) => onMudar({ ativo })}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            rotulo="Quando abre"
            valor={String(valor.abrir_depois_min)}
            onMudar={(v) => onMudar({ abrir_depois_min: Number(v) })}
            opcoes={opcoesComOAtual(ABRIR_DEPOIS_MIN, valor.abrir_depois_min).map((n) => ({
              valor: String(n), rotulo: rotuloDoAbrirDepois(n),
            }))}
            erro={erros.abrir_depois_min}
          />
          <Select
            rotulo="Quem vê"
            valor={valor.publico}
            onMudar={(v) => onMudar({ publico: v as RascunhoDaConfig['publico'] })}
            opcoes={PUBLICOS}
            erro={erros.publico}
          />
          <Select
            rotulo="Girar de novo"
            title="Conta por aparelho e por número de WhatsApp"
            valor={String(valor.girar_de_novo_dias)}
            onMudar={(v) => onMudar({ girar_de_novo_dias: Number(v) })}
            opcoes={GIRAR_DE_NOVO.map((o) => ({ valor: String(o.valor), rotulo: o.rotulo }))}
            erro={erros.girar_de_novo_dias}
          />
          <Select
            rotulo="Validade do cupom"
            title="1 dia: vale até o fim do dia seguinte ao giro"
            valor={String(valor.cupom_dias)}
            onMudar={(v) => onMudar({ cupom_dias: Number(v) })}
            opcoes={opcoesComOAtual(VALIDADE_DO_CUPOM_DIAS, valor.cupom_dias).map((n) => ({
              valor: String(n), rotulo: rotuloDaValidade(n),
            }))}
            erro={erros.cupom_dias}
          />
        </div>
      </div>
    </Secao>

    <Secao titulo="Janela">
      <div className="flex flex-col gap-4">
        <Campo rotulo="Título" erro={erros.titulo} extra={contador(valor.titulo, TITULO_MAX)}>
          <Input
            value={valor.titulo}
            maxLength={TITULO_MAX}
            placeholder={TITULO_PADRAO}
            onChange={(e) => onMudar({ titulo: e.target.value })}
          />
        </Campo>
        <Campo rotulo="Texto" erro={erros.texto} extra={contador(valor.texto, TEXTO_MAX)}>
          <Textarea
            rows={3}
            value={valor.texto}
            maxLength={TEXTO_MAX}
            placeholder={TEXTO_PADRAO}
            onChange={(e) => onMudar({ texto: e.target.value })}
          />
        </Campo>
      </div>
    </Secao>
  </>
);

AbaConfiguracao.displayName = 'AbaConfiguracao';

export default AbaConfiguracao;
