// Rode com: npx tsx --test packages/fiob-engine/engine.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularTotais, kwhMinimo, PROGRESSAO_FIOB } from './engine';

const base = {
  consumoMensal: 500, te: 0.48, tusd: 0.52, modoFioB: 'fracao' as const,
  fracaoFioB: 0.32, fioBKwhDireto: 0, autoconsumoPerc: 30,
  modoGeracao: 'geracao' as const, geracaoMensal: 450, potenciaSistema: 0,
  produtividade: 0, padraoLigacao: 'mono' as const, anoSimulacao: 2026,
  usarVmf: false, vmfValor: 0, pisPerc: 0.0065, cofinsPerc: 0.03,
  icmsPerc: 0.17, icmsSobreTusd: false, icmsSobreFioB: false,
};

test('confere com o motor Python original (solara-fiob)', () => {
  const s = calcularTotais(base);
  assert.equal(s.geracao, 450);
  assert.equal(s.autoconsumo, 135);
  assert.equal(s.injetada, 315);
  assert.equal(s.compensada, 315);
  assert.equal(s.residual, 50);
  assert.ok(Math.abs(s.custoFioB - 31.4496) < 1e-6);
  assert.ok(Math.abs(s.totalComSolar - 88.50251) < 1e-5);
  assert.ok(Math.abs(s.totalSemSolar - 559.05) < 1e-6);
  assert.ok(Math.abs(s.economiaMensal - 470.54749) < 1e-5);
});

test('progressão Fio B e disponibilidade', () => {
  assert.equal(PROGRESSAO_FIOB[2026], 0.60);
  assert.equal(kwhMinimo('mono'), 30);
  assert.equal(kwhMinimo('bi3fios'), 50);
  assert.equal(kwhMinimo('tri'), 100);
});
