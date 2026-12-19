import React, { useState } from 'react';
import { ROOF_OPTIONS, RoofOption } from './roofOptions';

interface RoofSelectorProps {
    onSelect: (option: RoofOption) => void;
    disabled?: boolean;
}

/**
 * Caixa de seleção do tipo de telhado: cartões com imagem para o visitante
 * tocar e escolher, em vez de digitar. Aparece quando a Solara pergunta
 * o tipo de telhado no levantamento.
 */
const RoofSelector: React.FC<RoofSelectorProps> = ({ onSelect, disabled }) => {
    const [selected, setSelected] = useState<RoofOption | null>(null);

    return (
        <div className="flex justify-start pl-10 pr-2">
            <div className="w-full max-w-[560px] bg-slate-800 border border-slate-700 rounded-2xl rounded-bl-none p-3.5 shadow-md">
                <p className="text-sm font-semibold text-white mb-1">Escolha o tipo do seu telhado 👇</p>
                <p className="text-xs text-gray-400 mb-3">Toque na imagem que parece com a sua casa. Se preferir, pode digitar a resposta.</p>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5" role="radiogroup" aria-label="Tipo de telhado">
                    {ROOF_OPTIONS.map((option) => {
                        const isSelected = selected?.id === option.id;
                        return (
                            <button
                                key={option.id}
                                type="button"
                                role="radio"
                                aria-checked={isSelected}
                                disabled={disabled}
                                onClick={() => setSelected(option)}
                                className={`relative text-left rounded-xl overflow-hidden border-2 transition-all focus:outline-none focus:ring-2 focus:ring-yellow-400 ${
                                    isSelected
                                        ? 'border-yellow-400 ring-2 ring-yellow-400/60 scale-[1.02]'
                                        : 'border-slate-600 hover:border-slate-400'
                                } ${disabled ? 'opacity-50' : ''}`}
                            >
                                <img
                                    src={option.image}
                                    alt={option.label}
                                    className="w-full aspect-square object-cover"
                                    loading="lazy"
                                />
                                <span className={`absolute top-1.5 right-1.5 w-5 h-5 rounded-full border-2 flex items-center justify-center text-[11px] font-bold ${
                                    isSelected
                                        ? 'bg-yellow-400 border-yellow-400 text-slate-900'
                                        : 'bg-slate-900/70 border-white/70 text-transparent'
                                }`}>
                                    ✓
                                </span>
                                <span className={`block px-2 py-1.5 text-xs font-semibold ${
                                    isSelected ? 'bg-yellow-400 text-slate-900' : 'bg-slate-900 text-gray-100'
                                }`}>
                                    {option.label}
                                </span>
                            </button>
                        );
                    })}
                </div>

                <button
                    type="button"
                    disabled={!selected || disabled}
                    onClick={() => selected && onSelect(selected)}
                    className="w-full mt-3 py-2.5 rounded-xl font-semibold text-sm transition-colors bg-indigo-600 hover:bg-indigo-500 text-white disabled:bg-slate-700 disabled:text-gray-500 disabled:cursor-not-allowed"
                >
                    {selected ? `Confirmar: ${selected.label}` : 'Selecione uma imagem para confirmar'}
                </button>
            </div>
        </div>
    );
};

export default RoofSelector;
