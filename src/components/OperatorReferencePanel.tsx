import React, { useEffect, useRef } from 'react';
import { Lock, X } from 'lucide-react';
import {
  getArithmeticExampleRows,
  getShiftExampleRows,
  getTruthTableRows,
  OPERATOR_ORDER,
  OPERATORS,
  OperatorType,
} from '../core/operators';
import { Language, OPERATOR_DESCRIPTIONS, UI_STRINGS } from '../i18n';

interface OperatorReferencePanelProps {
  open: boolean;
  lang: Language;
  highlightedOperator: OperatorType | null;
  inStockOperators: Set<OperatorType>;
  onSelectOperator: (op: OperatorType) => void;
  onClose: () => void;
}

const NON_COMMUTATIVE_SYMBOL: Partial<Record<OperatorType, string>> = {
  IMP: '→',
  SUB: '−',
  DIV: '/',
};

export const OperatorReferencePanel: React.FC<OperatorReferencePanelProps> = ({
  open,
  lang,
  highlightedOperator,
  inStockOperators,
  onSelectOperator,
  onClose,
}) => {
  const cardRefs = useRef<Partial<Record<OperatorType, HTMLElement | null>>>({});
  const t = UI_STRINGS[lang];

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !highlightedOperator) return;
    const cardEl = cardRefs.current[highlightedOperator];
    if (cardEl && typeof cardEl.scrollIntoView === 'function') {
      cardEl.scrollIntoView({ behavior: 'auto', block: 'center' });
    }
  }, [open, highlightedOperator]);

  if (!open) return null;

  return (
    <aside
      data-testid="ops-reference-panel"
      role="dialog"
      aria-label={t.opsPanelAria}
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute top-0 right-0 bottom-0 z-40 flex w-[392px] max-w-[94vw] flex-col border-l-2 border-[#00FF66] bg-[#0B0E11]/98 shadow-[-6px_0_0_rgba(0,0,0,0.85)] select-none"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b-2 border-[#2B323B] bg-[#11161C] px-3.5 py-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-mono text-xs font-bold tracking-wider text-[#00FF66]">
            <span>{t.opsPanelTitle}</span>
          </div>
          <p className="mt-0.5 font-mono text-[10px] text-[#8B98A8]">
            {t.opsPanelSubtitle}
          </p>
        </div>
        <button
          type="button"
          data-testid="ops-panel-close"
          aria-label={t.opsCloseAria}
          onClick={onClose}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-[#2B323B] bg-[#0B0E11] text-[#8B98A8] hover:border-[#00FF66] hover:text-[#00FF66] transition-colors cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Quick-Jump Chip Strip */}
      <div className="flex flex-wrap items-center gap-1 border-b border-[#2B323B] bg-[#0E1319] px-3 py-2">
        {OPERATOR_ORDER.map((op) => {
          const isHighlighted = highlightedOperator === op;
          const isInStock = inStockOperators.has(op);
          return (
            <button
              key={op}
              type="button"
              data-testid={`ops-jump-${op}`}
              onClick={() => onSelectOperator(op)}
              className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 font-mono text-[10px] font-bold tracking-wider transition-colors cursor-pointer ${
                isHighlighted
                  ? 'border-[#00FF66] bg-[#00FF66] text-[#0B0E11]'
                  : isInStock
                    ? 'border-[#00FF66]/55 bg-[#0D1C14] text-[#00FF66] hover:border-[#00FF66]'
                    : 'border-[#2B323B] bg-[#11161C] text-[#8B98A8] hover:border-[#4B5868] hover:text-[#E6EDF3]'
              }`}
            >
              <span>{op}</span>
              {isInStock && !isHighlighted && (
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-1.5 bg-[#00FF66]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Scrollable Operator Cards */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
        {/* Mystery Gates (???) Black-Box Note */}
        <section
          data-testid="ops-card-mystery"
          className="rounded-[2px] border-2 border-[#C084FC]/80 bg-[#181122] p-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="inline-flex h-6 min-w-[48px] items-center justify-center border border-[#C084FC] bg-[#0B0E11] px-1.5 text-[10px] tracking-wider text-[#D8B4FE]"
                style={{ fontFamily: 'var(--font-pixel)' }}
              >
                ???
              </span>
              <span className="font-mono text-[11px] font-bold tracking-wide text-[#FFB000]">
                {t.opsMysteryTitle}
              </span>
            </div>
            <span className="flex h-5 w-5 shrink-0 items-center justify-center border border-[#FFB000]/50 bg-[#FFB000]/10 text-[#FFB000]">
              <Lock className="h-3 w-3" />
            </span>
          </div>
          <p className="mt-1.5 font-mono text-[11px] leading-snug text-[#DDD6FE]">
            {t.opsMysteryBody}
          </p>
        </section>

        {OPERATOR_ORDER.map((op) => {
          const def = OPERATORS[op];
          const isShift = def.referenceKind === 'shift-examples';
          const isArith = def.referenceKind === 'arithmetic-examples';
          const rows = def.referenceKind === 'truth-table' ? getTruthTableRows(op) : [];
          const shiftRows = isShift ? getShiftExampleRows(op as 'SHL' | 'SHR') : [];
          const arithRows = isArith
            ? getArithmeticExampleRows(op as 'ADD' | 'SUB' | 'MUL' | 'DIV')
            : [];
          const isHighlighted = highlightedOperator === op;
          const isInStock = inStockOperators.has(op);
          const desc = OPERATOR_DESCRIPTIONS[lang][op];

          return (
            <section
              key={op}
              ref={(el) => {
                cardRefs.current[op] = el;
              }}
              data-testid={`ops-card-${op}`}
              data-highlighted={isHighlighted ? 'true' : 'false'}
              onClick={() => onSelectOperator(op)}
              className={`rounded-[2px] border-2 p-2.5 transition-colors cursor-pointer ${
                isHighlighted
                  ? 'border-[#00FF66] bg-[#0D1B14] shadow-[0_0_0_1px_rgba(0,255,102,0.2)]'
                  : 'border-[#2B323B] bg-[#11161C] hover:border-[#4B5868]'
              }`}
            >
              {/* Card Top Row: Gate Chip + Formula + Badges */}
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex h-6 min-w-[48px] items-center justify-center border px-1.5 text-[10px] tracking-wider ${
                      isHighlighted
                        ? 'border-[#00FF66] bg-[#0B0E11] text-[#00FF66]'
                        : 'border-[#4B5868] bg-[#0B0E11] text-[#E6EDF3]'
                    }`}
                    style={{ fontFamily: 'var(--font-pixel)' }}
                  >
                    {def.label}
                  </span>
                  <span
                    className={`font-mono text-xs font-bold ${
                      def.nonCommutative
                        ? 'text-[#FFB000]'
                        : isShift
                          ? 'text-[#38BDF8]'
                          : isArith
                            ? 'text-[#C084FC]'
                            : 'text-[#C9D1D9]'
                    }`}
                  >
                    {def.formula}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  {isInStock && (
                    <span className="border border-[#00FF66]/60 bg-[#00FF66]/10 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-[#00FF66]">
                      {t.opsInStockBadge}
                    </span>
                  )}
                </div>
              </div>

              {/* Non-Commutative Callout for IMP, SUB, DIV */}
              {def.nonCommutative && (
                <div className="mt-1.5 inline-block border border-[#FFB000]/70 bg-[#FFB000]/12 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide text-[#FFB000]">
                  {t.opsOrderMattersBadge(NON_COMMUTATIVE_SYMBOL[op] ?? '→')}
                </div>
              )}

              {/* Educational Description */}
              <p className="mt-1.5 font-mono text-[11px] leading-snug text-[#C9D1D9]">
                {desc}
              </p>

              {/* Compact Monospace Table: Shift Examples / Arithmetic Examples / 1-Bit Truth Table */}
              <div className="mt-2">
                <div className="mb-1 font-mono text-[9px] font-bold tracking-wider text-[#6E7A8A]">
                  {isShift
                    ? t.opsShiftExamplesLabel
                    : isArith
                      ? t.opsArithExamplesLabel
                      : t.opsTruthTableLabel}
                </div>

                {isShift ? (
                  <table
                    data-testid={`ops-table-${op}`}
                    className="w-full border-collapse border border-[#2B323B] bg-[#0B0E11] font-mono text-[11px] tabular-nums"
                  >
                    <thead>
                      <tr className="border-b border-[#2B323B] bg-[#141A22] text-[10px] font-bold">
                        <th className="border-r border-[#2B323B] px-2 py-1 text-center text-[#8B98A8]">
                          A (BIN)
                        </th>
                        <th className="border-r border-[#2B323B] px-2 py-1 text-center text-[#6E7A8A]">
                          DEC
                        </th>
                        <th className="border-r border-[#2B323B] px-2 py-1 text-center text-[#E6EDF3]">
                          OUT (BIN)
                        </th>
                        <th className="px-2 py-1 text-center text-[#6E7A8A]">DEC</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shiftRows.map((row, idx) => {
                        const droppedBit =
                          (op === 'SHL' && row.inputBin.startsWith('1')) ||
                          (op === 'SHR' && row.inputBin.endsWith('1'));
                        return (
                          <tr
                            key={idx}
                            className={`border-t border-[#1C232C] ${
                              droppedBit ? 'bg-[#FFB000]/8' : ''
                            }`}
                          >
                            <td className="border-r border-[#1C232C] px-2 py-0.5 text-center tracking-wider text-[#C9D1D9]">
                              {row.inputBin}
                            </td>
                            <td className="border-r border-[#1C232C] px-2 py-0.5 text-center text-[#8B98A8]">
                              {row.inputDec}
                            </td>
                            <td className="border-r border-[#1C232C] px-2 py-0.5 text-center font-bold tracking-wider text-[#00FF66]">
                              {row.outputBin}
                            </td>
                            <td
                              className={`px-2 py-0.5 text-center font-bold ${
                                droppedBit ? 'text-[#FFB000]' : 'text-[#00FF66]'
                              }`}
                            >
                              {row.outputDec}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : isArith ? (
                  <table
                    data-testid={`ops-table-${op}`}
                    className="w-full border-collapse border border-[#2B323B] bg-[#0B0E11] font-mono text-[11px] tabular-nums"
                  >
                    <thead>
                      <tr className="border-b border-[#2B323B] bg-[#141A22] text-[10px] font-bold">
                        <th
                          className={`border-r border-[#2B323B] px-1.5 py-1 text-center ${
                            def.nonCommutative ? 'text-[#FFB000]' : 'text-[#8B98A8]'
                          }`}
                        >
                          A (DEC)
                        </th>
                        <th
                          className={`border-r border-[#2B323B] px-1.5 py-1 text-center ${
                            def.nonCommutative ? 'text-[#FFB000]' : 'text-[#8B98A8]'
                          }`}
                        >
                          B (DEC)
                        </th>
                        <th className="px-1.5 py-1 text-center text-[#E6EDF3]">
                          OUT (BIN / DEC)
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {arithRows.map((row, idx) => (
                        <tr
                          key={idx}
                          className={`border-t border-[#1C232C] ${
                            row.highlight ? 'bg-[#FFB000]/10' : ''
                          }`}
                        >
                          <td className="border-r border-[#1C232C] px-1.5 py-0.5 text-center text-[#C9D1D9]">
                            {row.aBin}{' '}
                            <span className="text-[#6E7A8A]">({row.aDec})</span>
                          </td>
                          <td className="border-r border-[#1C232C] px-1.5 py-0.5 text-center text-[#C9D1D9]">
                            {row.bBin}{' '}
                            <span className="text-[#6E7A8A]">({row.bDec})</span>
                          </td>
                          <td
                            className={`px-1.5 py-0.5 text-center font-bold ${
                              row.highlight ? 'text-[#FFB000]' : 'text-[#00FF66]'
                            }`}
                          >
                            {row.outputBin}{' '}
                            <span className="font-normal">({row.outputDec})</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table
                    data-testid={`ops-table-${op}`}
                    className="w-full border-collapse border border-[#2B323B] bg-[#0B0E11] font-mono text-[11px] tabular-nums"
                  >
                    <thead>
                      <tr className="border-b border-[#2B323B] bg-[#141A22] text-[10px] font-bold">
                        <th
                          className={`border-r border-[#2B323B] px-2 py-1 text-center ${
                            def.nonCommutative ? 'text-[#FFB000]' : 'text-[#8B98A8]'
                          }`}
                        >
                          A
                        </th>
                        {def.inputCount === 2 && (
                          <th
                            className={`border-r border-[#2B323B] px-2 py-1 text-center ${
                              def.nonCommutative ? 'text-[#FFB000]' : 'text-[#8B98A8]'
                            }`}
                          >
                            B
                          </th>
                        )}
                        <th className="px-2 py-1 text-center text-[#E6EDF3]">OUT</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, idx) => {
                        const isImpFalseRow =
                          op === 'IMP' && row.inputs[0] === 1 && row.inputs[1] === 0;
                        return (
                          <tr
                            key={idx}
                            className={`border-t border-[#1C232C] ${
                              isImpFalseRow ? 'bg-[#FFB000]/10' : ''
                            }`}
                          >
                            <td className="border-r border-[#1C232C] px-2 py-0.5 text-center text-[#C9D1D9]">
                              {row.inputs[0]}
                            </td>
                            {def.inputCount === 2 && (
                              <td className="border-r border-[#1C232C] px-2 py-0.5 text-center text-[#C9D1D9]">
                                {row.inputs[1]}
                              </td>
                            )}
                            <td
                              className={`px-2 py-0.5 text-center font-bold ${
                                row.output === 1
                                  ? 'text-[#00FF66]'
                                  : isImpFalseRow
                                    ? 'text-[#FFB000]'
                                    : 'text-[#6E7A8A]'
                              }`}
                            >
                              {row.output}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Footer Tip */}
      <div className="border-t border-[#2B323B] bg-[#11161C] px-3.5 py-2 font-mono text-[10px] text-[#8B98A8]">
        {t.opsHintFooter}
      </div>
    </aside>
  );
};
