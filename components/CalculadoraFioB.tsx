import React, { useMemo, useState } from 'react';
import { calcularTotais, serieFioB } from '../packages/fiob-engine/engine';
import { PRESETS } from '../packages/fiob-engine/presets';

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Calculadora Fio B — mobile primeiro, preset Energisa MT verificado. */
export default function CalculadoraFioB() {
  const [presetIdx, setPresetIdx] = useState(0);
  const [consumo, setConsumo] = useState(500);
  const [geracao, setGeracao] = useState(450);
  const [autoconsumo, setAutoconsumo] = useState(30);
  const [ano, setAno] = useState(2026);
  const preset = PRESETS[presetIdx];

  const s = useMemo(() => calcularTotais({
    consumoMensal: consumo, te: preset.te, tusd: preset.tusd,
    modoFioB: 'direto', fracaoFioB: 0, fioBKwhDireto: preset.fioBKwh,
    autoconsumoPerc: autoconsumo, modoGeracao: 'geracao', geracaoMensal: geracao,
    potenciaSistema: 0, produtividade: 0, padraoLigacao: 'mono', anoSimulacao: ano,
    usarVmf: false, vmfValor: 0, pisPerc: 0.0065, cofinsPerc: 0.03,
    icmsPerc: 0.17, icmsSobreTusd: false, icmsSobreFioB: false,
  }), [preset, consumo, geracao, autoconsumo, ano]);

  const campo = (label: string, valor: number, set: (n: number) => void, sufixo: string) => (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      <span className="mt-1 flex items-center gap-2">
        <input type="number" inputMode="decimal" value={valor}
          onChange={(e) => set(Number(e.target.value) || 0)}
          className="w-full rounded-lg border px-3 py-2" />
        <span className="text-sm text-gray-500">{sufixo}</span>
      </span>
    </label>
  );

  return (
    <section id="calculadora" className="mx-auto max-w-3xl px-4 py-12">
      <h2 className="text-2xl font-bold">Calculadora Fio B</h2>
      <p className="mt-1 text-sm text-gray-600">
        Quanto do Fio B você paga sobre a energia compensada, ano a ano (Lei 14.300/2022).
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium">Distribuidora</span>
          <select value={presetIdx} onChange={(e) => setPresetIdx(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border px-3 py-2">
            {PRESETS.map((p, i) => (
              <option key={p.label} value={i}>{p.label}{p.naoVerificado ? ' (a verificar)' : ''}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-medium">Ano da simulação</span>
          <select value={ano} onChange={(e) => setAno(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border px-3 py-2">
            {[2026, 2027, 2028, 2029].map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
        {campo('Consumo mensal', consumo, setConsumo, 'kWh')}
        {campo('Geração mensal do sistema', geracao, setGeracao, 'kWh')}
        {campo('Autoconsumo instantâneo', autoconsumo, setAutoconsumo, '%')}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-gray-50 p-4">
          <p className="text-xs uppercase text-gray-500">Conta sem solar</p>
          <p className="text-xl font-bold">{brl(s.totalSemSolar)}/mês</p>
        </div>
        <div className="rounded-xl bg-gray-50 p-4">
          <p className="text-xs uppercase text-gray-500">Conta com solar ({ano})</p>
          <p className="text-xl font-bold">{brl(s.totalComSolar)}/mês</p>
        </div>
        <div className="rounded-xl bg-green-50 p-4">
          <p className="text-xs uppercase text-gray-500">Economia</p>
          <p className="text-xl font-bold text-green-700">{brl(s.economiaMensal)}/mês</p>
          <p className="text-sm text-green-700">{brl(s.economiaAnual)}/ano</p>
        </div>
      </div>

      <table className="mt-6 w-full text-sm">
        <thead><tr className="text-left text-gray-500">
          <th className="py-1">Ano</th><th>Fio B no mês</th>
        </tr></thead>
        <tbody>
          {serieFioB(s.compensada, preset.fioBKwh)
            .filter((r) => r.ano >= 2026)
            .map((r) => (
              <tr key={r.ano} className={r.ano === ano ? 'font-bold' : ''}>
                <td className="py-1">{r.ano}</td><td>{brl(r.valor)}</td>
              </tr>
            ))}
        </tbody>
      </table>

      <p className="mt-4 text-xs text-gray-500">
        TE {brl(preset.te)}/kWh · TUSD {brl(preset.tusd)}/kWh · Fio B {brl(preset.fioBKwh)}/kWh
        {preset.fonte ? <> — {preset.fonte}, vigência {preset.vigencia}.</> : ' — valores a verificar na ANEEL.'}
        {' '}Estimativa sem bandeira tarifária e iluminação pública.
      </p>
    </section>
  );
}
