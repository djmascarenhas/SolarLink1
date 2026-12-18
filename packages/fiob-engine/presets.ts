// Presets de distribuidoras — TODO preset precisa de fonte e vigência.
// Valores herdados do solara-fiob (jan/2026) SEM fonte registrada: marcados
// como naoVerificado até conferência na resolução tarifária da ANEEL.
// Energisa Mato Grosso é a prioridade de conferência (mercado da CD Solar).
export interface PresetDistribuidora {
  label: string; te: number; tusd: number; fioBKwh: number;
  fonte: string | null; vigencia: string | null; naoVerificado: boolean;
}
const legado = (label: string, te: number, tusd: number, fioBKwh: number): PresetDistribuidora =>
  ({ label, te, tusd, fioBKwh, fonte: null, vigencia: null, naoVerificado: true });

export const PRESETS: PresetDistribuidora[] = [
  legado('Energisa Mato Grosso — B1 Conv. (MT)', 0, 0, 0),
  legado('CPFL Paulista — B1 Conv.', 0.462, 0.438, 0.20665),
  legado('ENEL SP — B1 Conv.', 0.49, 0.51, 0.19),
  legado('CEMIG — B1 Conv. (MG)', 0.48, 0.52, 0.21),
  legado('COPEL — B1 Conv. (PR)', 0.47, 0.53, 0.195),
  legado('Neoenergia Coelba — B1 Conv. (BA)', 0.5, 0.5, 0.205),
];
