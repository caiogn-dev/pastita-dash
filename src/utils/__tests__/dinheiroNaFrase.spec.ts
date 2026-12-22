/**
 * ESPECIFICAÇÃO — valor dentro de frase usa `dinheiroNaFrase` (22/12).
 *
 * `formatCurrency` devolve "R$ 10,00" com espaço comum, de propósito (CSV e
 * WhatsApp). Numa frase da tela, esse espaço deixa "R$" sozinho no fim da
 * linha: "Falta R$ / 10,00". Esta spec acha o padrão "palavra + valor".
 */
import * as fs from 'fs';
import * as path from 'path';

const SRC = path.join(__dirname, '..', '..');
const arquivos: string[] = [];
const varrer = (dir: string) => {
  for (const nome of fs.readdirSync(dir)) {
    if (nome === '__tests__' || nome === 'node_modules') continue;
    // comanda impressa: a térmica pode imprimir o NBSP como lixo
    if (nome === 'OrderPrint.tsx') continue;
    const p = path.join(dir, nome);
    if (fs.statSync(p).isDirectory()) varrer(p);
    else if (p.endsWith('.tsx') && !/\.(test|spec)\./.test(nome)) arquivos.push(p);
  }
};
varrer(SRC);

// "de ${formatCurrency(" no template, "Falta {formatCurrency(" no JSX
const PALAVRA_E_VALOR = /[A-Za-zÀ-ú.,:;)·] ?(\$\{|\{)(formatCurrency|formatMoney)\(/;

describe('spec: valor em frase não quebra no R$', () => {
  it('nenhuma frase da tela usa formatCurrency logo depois de uma palavra', () => {
    const achados: string[] = [];
    for (const arq of arquivos) {
      fs.readFileSync(arq, 'utf8').split('\n').forEach((linha, i) => {
        if (/^\s*(\/\/|\*)/.test(linha)) return;
        // leitor de tela e dica do mouse não quebram linha
        if (/(aria-label|title)=\{`/.test(linha)) return;
        if (PALAVRA_E_VALOR.test(linha)) achados.push(`${path.relative(SRC, arq)}:${i + 1}`);
      });
    }
    expect(achados).toEqual([]);
  });
});
