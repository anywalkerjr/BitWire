export type OperatorType =
  | 'NOT'
  | 'AND'
  | 'OR'
  | 'XOR'
  | 'NAND'
  | 'NOR'
  | 'XNOR'
  | 'IMP'
  | 'SHL'
  | 'SHR'
  | 'ADD'
  | 'SUB'
  | 'MUL'
  | 'DIV';

export type ReferenceTableKind = 'truth-table' | 'shift-examples' | 'arithmetic-examples';

export interface OperatorDefinition {
  type: OperatorType;
  label: string;
  symbol: string;
  /** Expanded symbolic formula shown in the educational Operator Reference */
  formula: string;
  description: string;
  inputCount: 1 | 2;
  /** Pin labels rendered on the left input pins (top to bottom) */
  inputPinLabels: string[];
  /** True if order of inputs matters (e.g. IMP: A -> B, SUB: A - B, DIV: A / B) */
  nonCommutative: boolean;
  /** Table representation used in Operator Reference */
  referenceKind: ReferenceTableKind;
  /** Pure BigInt evaluation strictly masked to the level's bit-width */
  evaluate: (inputs: bigint[], bits: number) => bigint;
}

export interface TruthTableRow {
  inputs: (0 | 1)[];
  output: 0 | 1;
}

export interface ShiftExampleRow {
  inputBin: string;
  inputDec: number;
  outputBin: string;
  outputDec: number;
}

export interface ArithmeticExampleRow {
  aBin: string;
  aDec: number;
  bBin: string;
  bDec: number;
  outputBin: string;
  outputDec: number;
  /** True when the row demonstrates wrap-around overflow/underflow, truncation, or safe div-by-zero */
  highlight: boolean;
}

export const OPERATOR_ORDER: readonly OperatorType[] = [
  'NOT',
  'AND',
  'OR',
  'XOR',
  'NAND',
  'NOR',
  'XNOR',
  'IMP',
  'SHL',
  'SHR',
  'ADD',
  'SUB',
  'MUL',
  'DIV',
] as const;

export function bitMask(bits: number): bigint {
  if (!Number.isInteger(bits) || bits < 1) {
    throw new Error(`Invalid bit width: ${bits}`);
  }
  return (1n << BigInt(bits)) - 1n;
}

export const OPERATORS: Record<OperatorType, OperatorDefinition> = {
  NOT: {
    type: 'NOT',
    label: 'NOT',
    symbol: '~A',
    formula: '¬A = ~A',
    description: 'Bitwise inversion (flips every bit)',
    inputCount: 1,
    inputPinLabels: ['IN'],
    nonCommutative: false,
    referenceKind: 'truth-table',
    evaluate: ([a], bits) => {
      const mask = bitMask(bits);
      return ~a & mask;
    },
  },
  AND: {
    type: 'AND',
    label: 'AND',
    symbol: 'A & B',
    formula: 'A ∧ B = A & B',
    description: 'Bitwise conjunction (1 only if both bits are 1)',
    inputCount: 2,
    inputPinLabels: ['1', '2'],
    nonCommutative: false,
    referenceKind: 'truth-table',
    evaluate: ([a, b], bits) => {
      const mask = bitMask(bits);
      return a & b & mask;
    },
  },
  OR: {
    type: 'OR',
    label: 'OR',
    symbol: 'A | B',
    formula: 'A ∨ B = A | B',
    description: 'Bitwise disjunction (1 if either bit is 1)',
    inputCount: 2,
    inputPinLabels: ['1', '2'],
    nonCommutative: false,
    referenceKind: 'truth-table',
    evaluate: ([a, b], bits) => {
      const mask = bitMask(bits);
      return (a | b) & mask;
    },
  },
  XOR: {
    type: 'XOR',
    label: 'XOR',
    symbol: 'A ^ B',
    formula: 'A ⊕ B = A ^ B',
    description: 'Bitwise exclusive-OR (1 if bits differ)',
    inputCount: 2,
    inputPinLabels: ['1', '2'],
    nonCommutative: false,
    referenceKind: 'truth-table',
    evaluate: ([a, b], bits) => {
      const mask = bitMask(bits);
      return (a ^ b) & mask;
    },
  },
  NAND: {
    type: 'NAND',
    label: 'NAND',
    symbol: '~(A & B)',
    formula: 'A ↑ B = ~(A & B)',
    description: 'Inverted AND (0 only if both bits are 1)',
    inputCount: 2,
    inputPinLabels: ['1', '2'],
    nonCommutative: false,
    referenceKind: 'truth-table',
    evaluate: ([a, b], bits) => {
      const mask = bitMask(bits);
      return ~(a & b) & mask;
    },
  },
  NOR: {
    type: 'NOR',
    label: 'NOR',
    symbol: '~(A | B)',
    formula: 'A ↓ B = ~(A | B)',
    description: 'Inverted OR (1 only if both bits are 0)',
    inputCount: 2,
    inputPinLabels: ['1', '2'],
    nonCommutative: false,
    referenceKind: 'truth-table',
    evaluate: ([a, b], bits) => {
      const mask = bitMask(bits);
      return ~(a | b) & mask;
    },
  },
  XNOR: {
    type: 'XNOR',
    label: 'XNOR',
    symbol: '~(A ^ B)',
    formula: 'A ↔ B = ~(A ^ B)',
    description: 'Bitwise equivalence (1 if bits match)',
    inputCount: 2,
    inputPinLabels: ['1', '2'],
    nonCommutative: false,
    referenceKind: 'truth-table',
    evaluate: ([a, b], bits) => {
      const mask = bitMask(bits);
      return ~(a ^ b) & mask;
    },
  },
  IMP: {
    type: 'IMP',
    label: 'IMP',
    symbol: 'A -> B',
    formula: 'A → B = ~A | B',
    description: 'Logical implication (~A | B; 0 only when A=1 and B=0)',
    inputCount: 2,
    inputPinLabels: ['A', 'B'],
    nonCommutative: true,
    referenceKind: 'truth-table',
    evaluate: ([a, b], bits) => {
      const mask = bitMask(bits);
      return (~a | b) & mask;
    },
  },
  SHL: {
    type: 'SHL',
    label: 'SHL',
    symbol: 'A << 1',
    formula: 'A << 1',
    description: 'Logical shift left by 1 bit (multiplies by 2; drops MSB, inserts 0 at LSB)',
    inputCount: 1,
    inputPinLabels: ['IN'],
    nonCommutative: false,
    referenceKind: 'shift-examples',
    evaluate: ([a], bits) => {
      const mask = bitMask(bits);
      return (a << 1n) & mask;
    },
  },
  SHR: {
    type: 'SHR',
    label: 'SHR',
    symbol: 'A >> 1',
    formula: 'A >> 1',
    description: 'Logical shift right by 1 bit (integer division by 2; drops LSB, inserts 0 at MSB)',
    inputCount: 1,
    inputPinLabels: ['IN'],
    nonCommutative: false,
    referenceKind: 'shift-examples',
    evaluate: ([a], bits) => {
      const mask = bitMask(bits);
      return (a & mask) >> 1n;
    },
  },
  ADD: {
    type: 'ADD',
    label: 'ADD',
    symbol: 'A + B',
    formula: 'A + B',
    description: 'Unsigned addition masked to bit width (overflow wraps modulo 2^bits)',
    inputCount: 2,
    inputPinLabels: ['1', '2'],
    nonCommutative: false,
    referenceKind: 'arithmetic-examples',
    evaluate: ([a, b], bits) => {
      const mask = bitMask(bits);
      return (a + b) & mask;
    },
  },
  SUB: {
    type: 'SUB',
    label: 'SUB',
    symbol: 'A - B',
    formula: 'A - B',
    description: 'Unsigned subtraction masked to bit width (wraps via Two\'s Complement on underflow)',
    inputCount: 2,
    inputPinLabels: ['A', 'B'],
    nonCommutative: true,
    referenceKind: 'arithmetic-examples',
    evaluate: ([a, b], bits) => {
      const mask = bitMask(bits);
      return (a - b) & mask;
    },
  },
  MUL: {
    type: 'MUL',
    label: 'MUL',
    symbol: 'A * B',
    formula: 'A * B',
    description: 'Unsigned multiplication masked to bit width (keeps the low bits)',
    inputCount: 2,
    inputPinLabels: ['1', '2'],
    nonCommutative: false,
    referenceKind: 'arithmetic-examples',
    evaluate: ([a, b], bits) => {
      const mask = bitMask(bits);
      return (a * b) & mask;
    },
  },
  DIV: {
    type: 'DIV',
    label: 'DIV',
    symbol: 'A / B',
    formula: 'A / B',
    description: 'Unsigned integer division (truncates remainder; division by 0 safely outputs 0)',
    inputCount: 2,
    inputPinLabels: ['A', 'B'],
    nonCommutative: true,
    referenceKind: 'arithmetic-examples',
    evaluate: ([a, b], bits) => {
      const mask = bitMask(bits);
      if (b === 0n) return 0n;
      return (a / b) & mask;
    },
  },
};

export function evaluateOperator(
  type: OperatorType,
  inputs: bigint[],
  bits: number
): bigint {
  const def = OPERATORS[type];
  if (inputs.length !== def.inputCount) {
    throw new Error(
      `Operator ${type} requires ${def.inputCount} input(s), received ${inputs.length}`
    );
  }
  const mask = bitMask(bits);
  const maskedInputs = inputs.map((v) => v & mask);
  return def.evaluate(maskedInputs, bits) & mask;
}

/** Generates the exact 1-bit truth table rows for any bitwise gate directly from its evaluator. */
export function getTruthTableRows(type: OperatorType): TruthTableRow[] {
  const def = OPERATORS[type];
  if (def.inputCount === 1) {
    return ([0, 1] as const).map((a) => ({
      inputs: [a],
      output: Number(evaluateOperator(type, [BigInt(a)], 1)) as 0 | 1,
    }));
  }
  const pairs: readonly [0 | 1, 0 | 1][] = [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
  ];
  return pairs.map(([a, b]) => ({
    inputs: [a, b],
    output: Number(evaluateOperator(type, [BigInt(a), BigInt(b)], 1)) as 0 | 1,
  }));
}

/** Generates compact 4-bit example rows for unary shift operators directly from their evaluator. */
export function getShiftExampleRows(type: 'SHL' | 'SHR'): ShiftExampleRow[] {
  const sampleInputs: readonly bigint[] =
    type === 'SHL' ? [0b0011n, 0b0101n, 0b1001n] : [0b1010n, 0b0111n, 0b1000n];
  return sampleInputs.map((val) => {
    const out = evaluateOperator(type, [val], 4);
    return {
      inputBin: val.toString(2).padStart(4, '0'),
      inputDec: Number(val),
      outputBin: out.toString(2).padStart(4, '0'),
      outputDec: Number(out),
    };
  });
}

/** Generates compact 4-bit example rows for binary ALU arithmetic operators directly from their evaluator. */
export function getArithmeticExampleRows(
  type: 'ADD' | 'SUB' | 'MUL' | 'DIV'
): ArithmeticExampleRow[] {
  const samples: Record<'ADD' | 'SUB' | 'MUL' | 'DIV', readonly [bigint, bigint, boolean][]> = {
    ADD: [
      [3n, 5n, false],
      [6n, 6n, false],
      [12n, 6n, true], // 18 mod 16 = 2 (overflow wrap)
    ],
    SUB: [
      [9n, 4n, false],
      [5n, 5n, false],
      [2n, 5n, true], // -3 mod 16 = 13 (Two's Complement wrap)
    ],
    MUL: [
      [3n, 2n, false],
      [3n, 5n, false],
      [4n, 5n, true], // 20 mod 16 = 4 (overflow wrap)
    ],
    DIV: [
      [8n, 2n, false],
      [7n, 2n, false],
      [5n, 0n, true], // Safe division by zero -> 0
    ],
  };

  return samples[type].map(([a, b, highlight]) => {
    const out = evaluateOperator(type, [a, b], 4);
    return {
      aBin: a.toString(2).padStart(4, '0'),
      aDec: Number(a),
      bBin: b.toString(2).padStart(4, '0'),
      bDec: Number(b),
      outputBin: out.toString(2).padStart(4, '0'),
      outputDec: Number(out),
      highlight,
    };
  });
}
