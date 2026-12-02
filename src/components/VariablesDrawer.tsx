import React from 'react';
import { AlertTriangle, Check, Lock } from 'lucide-react';
import {
  countOnes,
  formatDisplayValue,
  formatValue,
  Radix,
  VariableValidationResult,
} from '../core/radix';
import { LevelDefinition, VariableKey } from '../data/levels';
import {
  formatConstraintDescription,
  formatValidationError,
  Language,
  UI_STRINGS,
} from '../i18n';

interface ActiveTargetInfo {
  id: string;
  label: string;
  value: bigint;
}

interface VariablesDrawerProps {
  open: boolean;
  level: LevelDefinition;
  radix: Radix;
  lang: Language;
  activeTestLabel?: string;
  activeSourceValues: Partial<Record<VariableKey, bigint | null>>;
  activeTargets: ActiveTargetInfo[];
  varRawByKey: Record<VariableKey, string>;
  varValidations: Record<VariableKey, VariableValidationResult>;
  onVarInputChange: (key: VariableKey, raw: string) => void;
  onToggleVarBit: (key: VariableKey, bitIndex: number) => void;
}

export const VariablesDrawer: React.FC<VariablesDrawerProps> = ({
  open,
  level,
  radix,
  lang,
  activeTestLabel,
  activeSourceValues,
  activeTargets,
  varRawByKey,
  varValidations,
  onVarInputChange,
  onToggleVarBit,
}) => {
  if (!open) return null;

  const t = UI_STRINGS[lang];
  const isSigned = Boolean(level.signed);
  const activeErrors = level.variables
    .filter((v) => v.editable && varValidations[v.key]?.error)
    .map((v) => ({
      key: v.key,
      error:
        formatValidationError(
          varValidations[v.key],
          varRawByKey[v.key],
          radix,
          level.bits,
          v.constraint,
          lang,
          isSigned
        ) ?? varValidations[v.key].error!,
    }));

  const isMultiTest = Boolean(level.testCases && level.testCases.length > 0);
  const is8Bit = level.bits >= 8;
  const is16Bit = level.bits >= 16;

  return (
    <section
      id="variables-drawer"
      aria-label={t.drawerAria}
      className="relative z-20 border-b-2 border-[#2B323B] bg-[#0F141A] px-5 py-3 text-xs"
    >
      <div className="mx-auto max-w-5xl">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold tracking-wider text-[#8B98A8]">
              {t.drawerTitle} · {level.bits}{t.bitLabelSuffix} {isSigned ? t.signedLabel : t.unsignedLabel} · {t.activeRadixLabel}: {radix}
              {activeTestLabel ? ` · ${t.previewingLabel}: ${activeTestLabel}` : ''}
            </span>
            {isSigned && (
              <span
                data-testid="drawer-signed-badge"
                className="border border-[#FFB000] bg-[#FFB000]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide text-[#FFB000] whitespace-nowrap"
              >
                {t.badgeSignedMode}
              </span>
            )}
          </div>
          <span className="flex flex-wrap items-center gap-3 text-[#8B98A8]">
            {activeTargets.map((target) => (
              <span key={target.id}>
                {target.label} ={' '}
                <strong className="font-mono tabular-nums text-[#00FF66]">
                  {formatDisplayValue(target.value, radix, level.bits, isSigned)}
                </strong>{' '}
                ({radix})
              </span>
            ))}
          </span>
        </div>

        <div className="overflow-x-auto border border-[#2B323B] bg-[#0B0E11]">
          <table className="w-full border-collapse text-left font-mono tabular-nums">
            <thead>
              <tr className="border-b border-[#2B323B] bg-[#141A22] text-[11px] text-[#8B98A8]">
                <th className="px-3 py-1.5 font-semibold">{t.colVar}</th>
                <th className="px-3 py-1.5 font-semibold">{t.colAccess}</th>
                <th className="px-3 py-1.5 font-semibold">{t.colValue} ({radix})</th>
                <th className="px-3 py-1.5 font-semibold">{t.colBits} ({level.bits}{t.bitLabelSuffix})</th>
                <th className="px-3 py-1.5 font-semibold">{t.colConstraint}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2630]">
              {level.variables.map((v) => {
                const keyLower = v.key.toLowerCase();

                if (!v.editable) {
                  const val = activeSourceValues[v.key] ?? v.initialValue;
                  const formatted = formatDisplayValue(val, radix, level.bits, isSigned);
                  const binary = formatValue(val, 'BIN', level.bits);

                  return (
                    <tr key={v.key}>
                      <td className="px-3 py-2 font-bold text-[#E6EDF3]">{v.key}</td>
                      <td className="px-3 py-2 text-[#8B98A8]">
                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                          <Lock className="h-3 w-3" />
                          {isMultiTest ? t.accessTestInput : t.accessFixed}
                        </span>
                      </td>
                      <td
                        className={`px-3 py-2 font-bold text-[#00FF66] whitespace-nowrap ${
                          is16Bit && radix === 'BIN' ? 'text-xs' : 'text-sm'
                        }`}
                        data-testid={`drawer-var-${keyLower}-value`}
                      >
                        {formatted}
                      </td>
                      <td className="px-3 py-2">
                        <div
                          className={`inline-flex items-end ${is16Bit ? 'gap-0.5' : 'gap-1'} ${
                            isSigned ? 'pt-3' : ''
                          }`}
                        >
                          {binary.split('').map((bit, idx) => {
                            const isSignBit = isSigned && idx === 0;
                            const isNegativeSign = isSignBit && bit === '1';
                            const isNibbleEnd =
                              is8Bit && idx % 4 === 3 && idx !== level.bits - 1;
                            return (
                              <span
                                key={idx}
                                data-sign-bit={isSignBit ? 'true' : undefined}
                                className={`relative inline-flex ${
                                  is16Bit ? 'h-5 w-5 text-[11px]' : 'h-6 w-6 text-xs'
                                } items-center justify-center border font-bold ${
                                  isNibbleEnd ? 'mr-1.5' : ''
                                } ${
                                  isSignBit
                                    ? isNegativeSign
                                      ? 'border-[#FF5555] bg-[#FF5555]/20 text-[#FF7B7B] ring-1 ring-[#FF5555]/40'
                                      : 'border-[#FFB000] bg-[#FFB000]/12 text-[#FFB000]'
                                    : bit === '1'
                                      ? 'border-[#00FF66]/60 bg-[#00FF66]/10 text-[#00FF66]'
                                      : 'border-[#2B323B] bg-[#11161C] text-[#6E7A8A]'
                                }`}
                              >
                                {isSignBit && (
                                  <span
                                    className={`pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 font-mono text-[8px] font-bold tracking-wider whitespace-nowrap ${
                                      isNegativeSign ? 'text-[#FF7B7B]' : 'text-[#FFB000]'
                                    }`}
                                  >
                                    {t.signBitLabel}
                                  </span>
                                )}
                                {bit}
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-[#8B98A8]">
                        {isMultiTest
                          ? `${t.drivenByPrefix}: ${activeTestLabel ?? t.testSuiteFallback}`
                          : t.lockedBySpec}
                      </td>
                    </tr>
                  );
                }

                const validation = varValidations[v.key];
                const rawVal = varRawByKey[v.key];
                const parsedVal = validation?.value ?? null;
                const binary =
                  parsedVal !== null
                    ? formatValue(parsedVal, 'BIN', level.bits)
                    : '-'.repeat(level.bits);
                const onesCount = parsedVal !== null ? countOnes(parsedVal) : null;

                return (
                  <tr key={v.key} className={!validation.valid ? 'bg-[#FFB000]/5' : ''}>
                    <td className="px-3 py-2 font-bold text-[#FFB000]">{v.key}</td>
                    <td className="px-3 py-2 font-semibold text-[#FFB000] whitespace-nowrap">
                      {isMultiTest ? t.accessConstMask : t.accessEditable}
                    </td>
                    <td className="px-3 py-2">
                      <label htmlFor={`var-${keyLower}-input`} className="sr-only">
                        {v.key} ({radix})
                      </label>
                      <input
                        id={`var-${keyLower}-input`}
                        data-testid={`var-${keyLower}-input`}
                        type="text"
                        value={rawVal}
                        onChange={(e) => onVarInputChange(v.key, e.target.value)}
                        spellCheck={false}
                        autoComplete="off"
                        aria-invalid={!validation.valid}
                        aria-describedby={
                          validation.error ? `var-${keyLower}-error` : `var-${keyLower}-rule`
                        }
                        className={`h-7 ${
                          is16Bit ? 'w-44' : is8Bit ? 'w-36' : 'w-32'
                        } rounded-[2px] border bg-[#11161C] px-2 font-mono text-sm font-bold tracking-wider transition-colors ${
                          validation.valid
                            ? 'border-[#2B323B] text-[#E6EDF3] focus:border-[#00FF66]'
                            : 'border-[#FFB000] text-[#FFB000] focus:border-[#FFB000]'
                        }`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <div
                        className={`inline-flex items-end ${is16Bit ? 'gap-0.5' : 'gap-1'} ${
                          isSigned ? 'pt-3' : ''
                        }`}
                        role="group"
                        aria-label={`${v.key} bits`}
                      >
                        {Array.from({ length: level.bits }).map((_, i) => {
                          const bitPos = level.bits - 1 - i;
                          const bitChar = binary[i] ?? '0';
                          const isOn = bitChar === '1';
                          const isSignBit = isSigned && i === 0;
                          const isNegativeSign = isSignBit && isOn;
                          const isNibbleEnd =
                            is8Bit && i % 4 === 3 && i !== level.bits - 1;
                          return (
                            <button
                              key={bitPos}
                              type="button"
                              data-sign-bit={isSignBit ? 'true' : undefined}
                              onClick={() => onToggleVarBit(v.key, bitPos)}
                              aria-label={`${v.key}[${bitPos}] = ${bitChar}`}
                              aria-pressed={isOn}
                              className={`relative inline-flex ${
                                is16Bit ? 'h-5 w-5 text-[11px]' : 'h-6 w-6 text-xs'
                              } items-center justify-center border font-bold transition-colors cursor-pointer ${
                                isNibbleEnd ? 'mr-1.5' : ''
                              } ${
                                isSignBit
                                  ? isNegativeSign
                                    ? 'border-[#FF5555] bg-[#FF5555]/25 text-[#FF7B7B] ring-1 ring-[#FF5555]/40 hover:bg-[#FF5555]/35'
                                    : 'border-[#FFB000] bg-[#FFB000]/12 text-[#FFB000] hover:bg-[#FFB000]/22'
                                  : isOn
                                    ? 'border-[#FFB000] bg-[#FFB000]/20 text-[#FFB000] hover:bg-[#FFB000]/30'
                                    : 'border-[#2B323B] bg-[#11161C] text-[#8B98A8] hover:border-[#4B5868] hover:text-[#E6EDF3]'
                              }`}
                            >
                              {isSignBit && (
                                <span
                                  className={`pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 font-mono text-[8px] font-bold tracking-wider whitespace-nowrap ${
                                    isNegativeSign ? 'text-[#FF7B7B]' : 'text-[#FFB000]'
                                  }`}
                                >
                                  {t.signBitLabel}
                                </span>
                              )}
                              {bitChar}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                    <td className="px-3 py-2" id={`var-${keyLower}-rule`}>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-[#FFB000]">
                          {formatConstraintDescription(v.constraint, lang)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px]">
                          {validation.valid ? (
                            <>
                              <Check className="h-3 w-3 text-[#00FF66]" />
                              <span className="text-[#00FF66]">
                                {t.statusValid} ({onesCount} / {v.constraint?.maxOnes ?? level.bits} {t.onesUnit})
                              </span>
                            </>
                          ) : (
                            <>
                              <AlertTriangle className="h-3 w-3 text-[#FFB000]" />
                              <span className="text-[#FFB000]">{t.statusInvalid}</span>
                            </>
                          )}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Explicit validation warnings for any editable variable */}
        {activeErrors.map(({ key, error }) => (
          <div
            key={key}
            id={`var-${key.toLowerCase()}-error`}
            role="alert"
            data-testid={`var-${key.toLowerCase()}-error`}
            className="mt-2 flex items-center gap-2 border border-[#FFB000] bg-[#FFB000]/12 px-3 py-1.5 font-mono text-xs font-semibold text-[#FFB000]"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              [{t.warnPrefix} {key}] {error}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
};

