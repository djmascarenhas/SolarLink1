// Motor único da Calculadora Fio B (SolarLink) — portado do solara-fiob (Python)
// em 18/12/2026, sem mudar a matemática. Testes em engine.test.ts conferem
// os mesmos números do motor original.

export type PadraoLigacao = 'mono' | 'bi3fios' | 'tri';
export type ModoGeracao = 'geracao' | 'potencia';
export type ModoFioB = 'fracao' | 'direto';

/** Progressão do Fio B (Lei 14.300/2022): fração cobrada por ano. */
export const PROGRESSAO_FIOB: Record<number, number> = {
  2023: 0.15, 2024: 0.30, 2025: 0.45, 2026: 0.60, 2027: 0.75, 2028: 0.90, 2029: 1.00,
};

export function kwhMinimo(padrao: PadraoLigacao): number {
  return padrao === 'mono' ? 30 : padrao === 'bi3fios' ? 50 : 100;
}

export interface Entradas {
  consumoMensal: number; te: number; tusd: number;
  modoFioB: ModoFioB; fracaoFioB: number; fioBKwhDireto: number;
  autoconsumoPerc: number; modoGeracao: ModoGeracao;
  geracaoMensal: number; potenciaSistema: number; produtividade: number;
  padraoLigacao: PadraoLigacao; anoSimulacao: number;
  usarVmf: boolean; vmfValor: number;
  pisPerc: number; cofinsPerc: number; icmsPerc: number;
  icmsSobreTusd: boolean; icmsSobreFioB: boolean;
}

export interface Saida {
  geracao: number; autoconsumo: number; injetada: number;
  consumoRemanescente: number; compensada: number; residual: number;
  valorFioBKwh: number; percAno: number; custoFioB: number;
  custoEnergiaResidual: number; custoDisponibilidade: number;
  subtotalSemTributos: number; valorPisCofins: number; valorIcms: number;
  totalComSolar: number; totalSemSolar: number;
  economiaMensal: number; economiaAnual: number;
}

export function calcularTotais(e: Entradas): Saida {
  const geracao = e.modoGeracao === 'geracao'
    ? Math.max(0, e.geracaoMensal)
    : Math.max(0, e.potenciaSistema * e.produtividade);
  const autoconsumo = Math.min(geracao * (e.autoconsumoPerc / 100), e.consumoMensal);
  const injetada = Math.max(0, geracao - autoconsumo);
  const consumoRemanescente = Math.max(0, e.consumoMensal - autoconsumo);
  const compensada = Math.min(injetada, consumoRemanescente);
  const residual = Math.max(0, consumoRemanescente - compensada);
  const valorFioBKwh = e.modoFioB === 'fracao' ? e.tusd * e.fracaoFioB : e.fioBKwhDireto;
  const percAno = PROGRESSAO_FIOB[e.anoSimulacao] ?? 0;
  const custoFioB = compensada * valorFioBKwh * percAno;
  const custoEnergiaResidual = residual * (e.te + e.tusd);
  const custoDisponibilidade = Math.max(0, kwhMinimo(e.padraoLigacao) - residual) * e.te;
  const subtotalSemTributos = custoFioB + custoEnergiaResidual + custoDisponibilidade;
  const valorPisCofins = subtotalSemTributos * (e.pisPerc + e.cofinsPerc);
  let baseIcms = residual * e.te;
  if (e.icmsSobreTusd) baseIcms += residual * e.tusd;
  if (e.icmsSobreFioB) baseIcms += custoFioB;
  const valorIcms = baseIcms * e.icmsPerc;
  const semVmf = subtotalSemTributos + valorPisCofins + valorIcms;
  const totalComSolar = e.usarVmf ? Math.max(semVmf, e.vmfValor) : semVmf;
  const baseSem = e.consumoMensal * (e.te + e.tusd);
  let icmsBaseSem = e.consumoMensal * e.te;
  if (e.icmsSobreTusd) icmsBaseSem += e.consumoMensal * e.tusd;
  const totalSemSolar = baseSem + baseSem * (e.pisPerc + e.cofinsPerc) + icmsBaseSem * e.icmsPerc;
  const economiaMensal = Math.max(0, totalSemSolar - totalComSolar);
  return {
    geracao, autoconsumo, injetada, consumoRemanescente, compensada, residual,
    valorFioBKwh, percAno, custoFioB, custoEnergiaResidual, custoDisponibilidade,
    subtotalSemTributos, valorPisCofins, valorIcms, totalComSolar, totalSemSolar,
    economiaMensal, economiaAnual: economiaMensal * 12,
  };
}

export function serieFioB(compensada: number, valorFioBKwh: number) {
  return Object.entries(PROGRESSAO_FIOB).map(([ano, perc]) => ({
    ano: Number(ano), valor: compensada * valorFioBKwh * perc,
  }));
}
