import { OperatorType } from '../core/operators';
import { VariableConstraint } from '../core/radix';

export type VariableKey = 'A' | 'B' | 'C';
export type OutputFault = 'INVERT';

export interface InventoryAllowance {
  type: OperatorType;
  count: number;
}

export interface VariableConfig {
  key: VariableKey;
  initialValue: bigint;
  editable: boolean;
  constraint?: VariableConstraint;
}

export interface OutputPortSpec {
  id: string;
  label: string;
  shortLabel?: string;
  targetValue: bigint;
  outputFault?: OutputFault;
}

export interface LevelTestCase {
  id: string;
  label: string;
  inputs: Partial<Record<VariableKey, bigint>>;
  target?: bigint;
  targets?: Record<string, bigint>;
}

export interface PreplacedGateSpec {
  id: string;
  hiddenOperator: OperatorType;
  x: number;
  y: number;
}

export interface LevelDefinition {
  id: string;
  chapter: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  chapterTitle: string;
  number: number;
  title: string;
  objective: string;
  hint: string;
  bits: number;
  /** When true, DEC display & editable DEC input interpret bit patterns as Two's Complement signed integers */
  signed?: boolean;
  /** Maximum allowed signal propagation depth in clock ticks from inputs to OUT */
  maxDepth?: number;
  /** Optional locked Mystery Gates pre-placed on the canvas when the level loads */
  preplacedGates?: PreplacedGateSpec[];
  variables: VariableConfig[];
  targetValue: bigint;
  outputs?: OutputPortSpec[];
  testCases?: LevelTestCase[];
  inventory: InventoryAllowance[];
  mustUseAllGates?: boolean;
  outputFault?: OutputFault;
}

export interface ChapterGroup {
  chapter: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  heading: string;
  levels: LevelDefinition[];
}

export function getLevelOutputs(level: LevelDefinition): OutputPortSpec[] {
  if (level.outputs && level.outputs.length > 0) {
    return level.outputs;
  }
  return [
    {
      id: 'OUT',
      label: 'OUT',
      targetValue: level.targetValue,
      outputFault: level.outputFault,
    },
  ];
}

export function getExpectedTargetsForTest(
  level: LevelDefinition,
  testCase?: LevelTestCase
): Record<string, bigint> {
  const outputs = getLevelOutputs(level);
  const map: Record<string, bigint> = {};
  for (const out of outputs) {
    if (testCase?.targets && testCase.targets[out.id] !== undefined) {
      map[out.id] = testCase.targets[out.id];
    } else if (testCase?.target !== undefined && outputs.length === 1) {
      map[out.id] = testCase.target;
    } else {
      map[out.id] = out.targetValue;
    }
  }
  return map;
}

export const LEVELS: readonly LevelDefinition[] = [
  // =========================================================================
  // CHAPTER 1 = BASICS (Levels 1-5)
  // =========================================================================
  {
    id: 'lvl-01',
    chapter: 1,
    chapterTitle: 'BASICS',
    number: 1,
    title: 'Inverter',
    objective: 'Transform input A to match OUT. Try switching radix modes in the top bar.',
    hint: 'Wire input A through the NOT gate to invert every bit (0110 -> 1001).',
    bits: 4,
    variables: [{ key: 'A', initialValue: 0b0110n, editable: false }],
    targetValue: 0b1001n,
    inventory: [{ type: 'NOT', count: 1 }],
  },
  {
    id: 'lvl-02',
    chapter: 1,
    chapterTitle: 'BASICS',
    number: 2,
    title: 'Bitwise OR',
    objective: 'Set editable variable B (max 1 active bit) in Variables to match OUT.',
    hint: 'Set B = 0100 (1 active bit) in Variables and combine A with B using OR.',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b1010n, editable: false },
      {
        key: 'B',
        initialValue: 0b0000n,
        editable: true,
        constraint: {
          maxOnes: 1,
          description: 'MAX 1 BIT SET (popcount <= 1)',
        },
      },
    ],
    targetValue: 0b1110n,
    inventory: [{ type: 'OR', count: 1 }],
  },
  {
    id: 'lvl-03',
    chapter: 1,
    chapterTitle: 'BASICS',
    number: 3,
    title: 'Bitwise XOR',
    objective: 'Modify targeted bits of A using editable variable B (max 2 active bits) to reach OUT.',
    hint: 'Set B = 1010 (2 active bits) and wire A and B into XOR to flip bits 3 and 1.',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b1100n, editable: false },
      {
        key: 'B',
        initialValue: 0b0000n,
        editable: true,
        constraint: {
          maxOnes: 2,
          description: 'MAX 2 BITS SET (popcount <= 2)',
        },
      },
    ],
    targetValue: 0b0110n,
    inventory: [{ type: 'XOR', count: 1 }],
  },
  {
    id: 'lvl-04',
    chapter: 1,
    chapterTitle: 'BASICS',
    number: 4,
    title: 'Implication',
    objective: 'Match OUT using editable variable B (max 1 active bit) and the available logic gates.',
    hint: 'Set B = 0010 and wire A (top pin) -> B (bottom pin) into IMP (~A | B is non-commutative).',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b1010n, editable: false },
      {
        key: 'B',
        initialValue: 0b0000n,
        editable: true,
        constraint: {
          maxOnes: 1,
          description: 'MAX 1 BIT SET (popcount <= 1)',
        },
      },
    ],
    targetValue: 0b0111n,
    inventory: [
      { type: 'IMP', count: 1 },
      { type: 'NOT', count: 1 },
    ],
  },
  {
    id: 'lvl-05',
    chapter: 1,
    chapterTitle: 'BASICS',
    number: 5,
    title: 'Sheffer NAND',
    objective: 'Clear a single target bit position using a 1-bit mask in B to match OUT.',
    hint: 'Set B = 0100 (1 active bit) and combine A and B with NAND: only positions where both are 1 become 0.',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b1101n, editable: false },
      {
        key: 'B',
        initialValue: 0b0000n,
        editable: true,
        constraint: {
          maxOnes: 1,
          description: 'MAX 1 BIT SET (popcount <= 1)',
        },
      },
    ],
    targetValue: 0b1011n,
    inventory: [{ type: 'NAND', count: 1 }],
  },

  // =========================================================================
  // CHAPTER 2 = CHAINS && CONSTRAINTS (Levels 6-10)
  // =========================================================================
  {
    id: 'lvl-06',
    chapter: 2,
    chapterTitle: 'CHAINS && CONSTRAINTS',
    number: 6,
    title: 'Locked Mask',
    objective: 'Reach the target output using all available gates.',
    hint: 'Synthesize NAND by chaining AND into NOT.',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b1010n, editable: false },
      { key: 'B', initialValue: 0b1100n, editable: false },
    ],
    targetValue: 0b0111n,
    inventory: [
      { type: 'AND', count: 1 },
      { type: 'NOT', count: 1 },
    ],
    mustUseAllGates: true,
  },
  {
    id: 'lvl-07',
    chapter: 2,
    chapterTitle: 'CHAINS && CONSTRAINTS',
    number: 7,
    title: 'Three-Way Bus',
    objective: 'Combine fixed registers A, B, and C to match OUT using all gates in stock.',
    hint: 'Cascade A and B through AND first, then combine that output with C using OR: (A & B) | C.',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b1010n, editable: false },
      { key: 'B', initialValue: 0b1100n, editable: false },
      { key: 'C', initialValue: 0b0011n, editable: false },
    ],
    targetValue: 0b1011n,
    inventory: [
      { type: 'AND', count: 1 },
      { type: 'OR', count: 1 },
    ],
    mustUseAllGates: true,
  },
  {
    id: 'lvl-08',
    chapter: 2,
    chapterTitle: 'CHAINS && CONSTRAINTS',
    number: 8,
    title: 'Signal Filter',
    objective: 'Filter fixed inputs A, B, and C to match OUT using all three gates.',
    hint: 'Compute (A ^ B) with XOR, invert C with NOT, then combine both outputs in AND.',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b1110n, editable: false },
      { key: 'B', initialValue: 0b0101n, editable: false },
      { key: 'C', initialValue: 0b0011n, editable: false },
    ],
    targetValue: 0b1000n,
    inventory: [
      { type: 'XOR', count: 1 },
      { type: 'AND', count: 1 },
      { type: 'NOT', count: 1 },
    ],
    mustUseAllGates: true,
  },
  {
    id: 'lvl-09',
    chapter: 2,
    chapterTitle: 'CHAINS && CONSTRAINTS',
    number: 9,
    title: 'NOR Injection',
    objective: 'Combine fixed A and B with a 1-bit editable mask C to match OUT using all gates.',
    hint: 'Wire A and B into NOR (gives 0010), set C = 1000, and merge both through OR.',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b1001n, editable: false },
      { key: 'B', initialValue: 0b0101n, editable: false },
      {
        key: 'C',
        initialValue: 0b0000n,
        editable: true,
        constraint: {
          maxOnes: 1,
          description: 'MAX 1 BIT SET (popcount <= 1)',
        },
      },
    ],
    targetValue: 0b1010n,
    inventory: [
      { type: 'NOR', count: 1 },
      { type: 'OR', count: 1 },
    ],
    mustUseAllGates: true,
  },
  {
    id: 'lvl-10',
    chapter: 2,
    chapterTitle: 'CHAINS && CONSTRAINTS',
    number: 10,
    title: 'Logic Chain',
    objective: 'Ch.2 Boss: Route fixed A, B, and C through all gates to match OUT.',
    hint: 'First compute A -> B with IMP (A on top, B on bottom), then combine the result with C via XOR.',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b1100n, editable: false },
      { key: 'B', initialValue: 0b1010n, editable: false },
      { key: 'C', initialValue: 0b0110n, editable: false },
    ],
    targetValue: 0b1101n,
    inventory: [
      { type: 'IMP', count: 1 },
      { type: 'XOR', count: 1 },
    ],
    mustUseAllGates: true,
  },

  // =========================================================================
  // CHAPTER 3 = UNIVERSAL BASES && FAULTS (Levels 11-15)
  // =========================================================================
  {
    id: 'lvl-11',
    chapter: 3,
    chapterTitle: 'UNIVERSAL BASES && FAULTS',
    number: 11,
    title: "Sheffer's Inverter",
    objective: 'Build NOT A using only the gate in stock.',
    hint: 'Branch (fan-out) input A into BOTH input pins of the single NAND gate: A NAND A = ~A.',
    bits: 4,
    variables: [{ key: 'A', initialValue: 0b1010n, editable: false }],
    targetValue: 0b0101n,
    inventory: [{ type: 'NAND', count: 1 }],
  },
  {
    id: 'lvl-12',
    chapter: 3,
    chapterTitle: 'UNIVERSAL BASES && FAULTS',
    number: 12,
    title: "Sheffer's AND",
    objective: 'Construct A AND B using only the gates in stock.',
    hint: 'Wire A and B into NAND1 to get ~(A & B), then branch NAND1 into BOTH inputs of NAND2 to invert it back.',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b1101n, editable: false },
      { key: 'B', initialValue: 0b1011n, editable: false },
    ],
    targetValue: 0b1001n,
    inventory: [{ type: 'NAND', count: 2 }],
    mustUseAllGates: true,
  },
  {
    id: 'lvl-13',
    chapter: 3,
    chapterTitle: 'UNIVERSAL BASES && FAULTS',
    number: 13,
    title: "Peirce's OR",
    objective: 'Construct A OR B using only the gates in stock.',
    hint: 'Wire A and B into NOR1 to get ~(A | B), then branch NOR1 into BOTH inputs of NOR2 to invert it back.',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b1001n, editable: false },
      { key: 'B', initialValue: 0b0011n, editable: false },
    ],
    targetValue: 0b1011n,
    inventory: [{ type: 'NOR', count: 2 }],
    mustUseAllGates: true,
  },
  {
    id: 'lvl-14',
    chapter: 3,
    chapterTitle: 'UNIVERSAL BASES && FAULTS',
    number: 14,
    title: 'Faulty Output Port',
    objective: 'OUT port is damaged and inverts incoming bits! Compensate for the fault.',
    hint: 'Since OUT flips every incoming bit, feed it ~(TARGET) = 0110 — which is exactly A XOR B.',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b1100n, editable: false },
      { key: 'B', initialValue: 0b1010n, editable: false },
    ],
    targetValue: 0b1001n,
    outputFault: 'INVERT',
    inventory: [{ type: 'XOR', count: 1 }],
  },
  {
    id: 'lvl-15',
    chapter: 3,
    chapterTitle: 'UNIVERSAL BASES && FAULTS',
    number: 15,
    title: 'Universal XOR',
    objective: 'Build A XOR B using only the gates in stock.',
    hint: 'Classic 4-NAND XOR: wire A and B into NAND1, then branch NAND1 with A and B into NAND2/NAND3, and merge into NAND4.',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b1100n, editable: false },
      { key: 'B', initialValue: 0b1010n, editable: false },
    ],
    targetValue: 0b0110n,
    inventory: [{ type: 'NAND', count: 4 }],
    mustUseAllGates: true,
  },

  // =========================================================================
  // CHAPTER 4 = 8-BIT, MULTI-TEST && DUAL OUTPUTS (Levels 16-20)
  // =========================================================================
  {
    id: 'lvl-16',
    chapter: 4,
    chapterTitle: '8-BIT, MULTI-TEST && DUAL OUTPUTS',
    number: 16,
    title: 'Byte Inverter Mask',
    objective:
      '8-bit mode! Flip only the upper 4 bits of A to match OUT. Try switching to HEX.',
    hint: 'Invert B (00001111 -> 11110000) with NOT, then combine with A via XOR to toggle only the high nibble.',
    bits: 8,
    variables: [
      { key: 'A', initialValue: 0b11001010n, editable: false },
      { key: 'B', initialValue: 0b00001111n, editable: false },
    ],
    targetValue: 0b00111010n,
    inventory: [
      { type: 'NOT', count: 1 },
      { type: 'XOR', count: 1 },
    ],
    mustUseAllGates: true,
  },
  {
    id: 'lvl-17',
    chapter: 4,
    chapterTitle: '8-BIT, MULTI-TEST && DUAL OUTPUTS',
    number: 17,
    title: 'Multi-Test Bit Setter',
    objective: 'Force the least significant bit (LSB) of A to 1 across all 3 test cases.',
    hint: 'Set constant editable mask B = 0001 in Variables and wire A and B through OR.',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b0000n, editable: false },
      {
        key: 'B',
        initialValue: 0b0000n,
        editable: true,
        constraint: {
          maxOnes: 1,
          description: 'MAX 1 BIT SET (popcount <= 1)',
        },
      },
    ],
    targetValue: 0b0001n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b0000n }, target: 0b0001n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b1010n }, target: 0b1011n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b0111n }, target: 0b0111n },
    ],
    inventory: [{ type: 'OR', count: 1 }],
  },
  {
    id: 'lvl-18',
    chapter: 4,
    chapterTitle: '8-BIT, MULTI-TEST && DUAL OUTPUTS',
    number: 18,
    title: 'Multi-Test Middle Flip',
    objective: 'Invert only the two middle bits of A across all 3 test cases.',
    hint: 'Set constant editable mask B = 0110 (2 bits set) in Variables and wire A and B into XOR.',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b0000n, editable: false },
      {
        key: 'B',
        initialValue: 0b0000n,
        editable: true,
        constraint: {
          maxOnes: 2,
          description: 'MAX 2 BITS SET (popcount <= 2)',
        },
      },
    ],
    targetValue: 0b0110n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b0000n }, target: 0b0110n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b1111n }, target: 0b1001n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b1010n }, target: 0b1100n },
    ],
    inventory: [{ type: 'XOR', count: 1 }],
  },
  {
    id: 'lvl-19',
    chapter: 4,
    chapterTitle: '8-BIT, MULTI-TEST && DUAL OUTPUTS',
    number: 19,
    title: 'Half Adder',
    objective:
      'Build a bitwise Half Adder: output SUM to OUT 1 and CARRY to OUT 2 across all tests.',
    hint: 'Branch A and B to both gates: route A XOR B to OUT 1 (SUM) and A AND B to OUT 2 (CARRY).',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b0101n, editable: false },
      { key: 'B', initialValue: 0b0011n, editable: false },
    ],
    targetValue: 0b0110n,
    outputs: [
      { id: 'OUT1', label: 'OUT 1 (SUM)', shortLabel: 'SUM', targetValue: 0b0110n },
      { id: 'OUT2', label: 'OUT 2 (CARRY)', shortLabel: 'CARRY', targetValue: 0b0001n },
    ],
    testCases: [
      {
        id: 't1',
        label: 'TEST 1',
        inputs: { A: 0b0101n, B: 0b0011n },
        targets: { OUT1: 0b0110n, OUT2: 0b0001n },
      },
      {
        id: 't2',
        label: 'TEST 2',
        inputs: { A: 0b1100n, B: 0b1010n },
        targets: { OUT1: 0b0110n, OUT2: 0b1000n },
      },
      {
        id: 't3',
        label: 'TEST 3',
        inputs: { A: 0b1111n, B: 0b1111n },
        targets: { OUT1: 0b0000n, OUT2: 0b1111n },
      },
    ],
    inventory: [
      { type: 'XOR', count: 1 },
      { type: 'AND', count: 1 },
    ],
    mustUseAllGates: true,
  },
  {
    id: 'lvl-20',
    chapter: 4,
    chapterTitle: '8-BIT, MULTI-TEST && DUAL OUTPUTS',
    number: 20,
    title: 'Byte Splitter',
    objective:
      'Split 8-bit A into lower nibble on OUT 1 (LOW) and upper nibble on OUT 2 (HIGH).',
    hint: 'Compute OUT 1 with A AND B (mask 0F), invert B with NOT (mask F0), then compute OUT 2 with A AND (~B).',
    bits: 8,
    variables: [
      { key: 'A', initialValue: 0b10101100n, editable: false },
      { key: 'B', initialValue: 0b00001111n, editable: false },
    ],
    targetValue: 0b00001100n,
    outputs: [
      { id: 'OUT1', label: 'OUT 1 (LOW)', shortLabel: 'LOW', targetValue: 0b00001100n },
      { id: 'OUT2', label: 'OUT 2 (HIGH)', shortLabel: 'HIGH', targetValue: 0b10100000n },
    ],
    testCases: [
      {
        id: 't1',
        label: 'TEST 1',
        inputs: { A: 0b10101100n, B: 0b00001111n },
        targets: { OUT1: 0b00001100n, OUT2: 0b10100000n },
      },
      {
        id: 't2',
        label: 'TEST 2',
        inputs: { A: 0b11110011n, B: 0b00001111n },
        targets: { OUT1: 0b00000011n, OUT2: 0b11110000n },
      },
    ],
    inventory: [
      { type: 'AND', count: 2 },
      { type: 'NOT', count: 1 },
    ],
    mustUseAllGates: true,
  },
  // =========================================================================
  // CHAPTER 5 = DECOYS && DEDUCTION (Levels 21-25)
  // =========================================================================
  {
    id: 'lvl-21',
    chapter: 5,
    chapterTitle: 'DECOYS && DEDUCTION',
    number: 21,
    title: 'Bitwise Equality',
    objective:
      'Output 1 where A and B match, and 0 where they differ. Beware of decoy gates.',
    hint: 'Synthesize XNOR from stock: wire A and B into XOR, then invert the output with NOT.',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b1010n, editable: false },
      { key: 'B', initialValue: 0b1100n, editable: false },
    ],
    targetValue: 0b1001n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b1010n, B: 0b1100n }, target: 0b1001n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b1111n, B: 0b0101n }, target: 0b0101n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b0011n, B: 0b0011n }, target: 0b1111n },
    ],
    inventory: [
      { type: 'AND', count: 1 },
      { type: 'OR', count: 1 },
      { type: 'XOR', count: 1 },
      { type: 'NOT', count: 1 },
      { type: 'IMP', count: 1 },
    ],
  },
  {
    id: 'lvl-22',
    chapter: 5,
    chapterTitle: 'DECOYS && DEDUCTION',
    number: 22,
    title: 'Reverse Implication',
    objective: 'Output 1 everywhere except where A=0 and B=1 across all tests.',
    hint: 'Use a single IMP gate with reversed pin order: wire B to top pin A, and A to bottom pin B (~B | A).',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b1010n, editable: false },
      { key: 'B', initialValue: 0b1100n, editable: false },
    ],
    targetValue: 0b1011n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b1010n, B: 0b1100n }, target: 0b1011n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b0101n, B: 0b0011n }, target: 0b1101n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b0000n, B: 0b1001n }, target: 0b0110n },
    ],
    inventory: [
      { type: 'IMP', count: 1 },
      { type: 'AND', count: 1 },
      { type: 'OR', count: 1 },
      { type: 'XOR', count: 1 },
      { type: 'NAND', count: 1 },
    ],
  },
  {
    id: 'lvl-23',
    chapter: 5,
    chapterTitle: 'DECOYS && DEDUCTION',
    number: 23,
    title: 'Selective Clear',
    objective: 'Zero out every bit of A where B has a 1 across all tests.',
    hint: 'Invert mask B with NOT, then combine A and (~B) using AND: A & (~B).',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b1111n, editable: false },
      { key: 'B', initialValue: 0b0101n, editable: false },
    ],
    targetValue: 0b1010n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b1111n, B: 0b0101n }, target: 0b1010n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b1011n, B: 0b0011n }, target: 0b1000n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b0110n, B: 0b1100n }, target: 0b0010n },
    ],
    inventory: [
      { type: 'AND', count: 1 },
      { type: 'OR', count: 1 },
      { type: 'XOR', count: 1 },
      { type: 'NOT', count: 1 },
      { type: 'NAND', count: 1 },
      { type: 'NOR', count: 1 },
    ],
  },
  {
    id: 'lvl-24',
    chapter: 5,
    chapterTitle: 'DECOYS && DEDUCTION',
    number: 24,
    title: 'Bitwise Multiplexer',
    objective:
      'Use C as a selector: pick bits from A where C=1, and from B where C=0.',
    hint: 'Standard 2:1 MUX formula: compute (A AND C) and (B AND (~C)), then combine both branches with OR.',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b1100n, editable: false },
      { key: 'B', initialValue: 0b0011n, editable: false },
      { key: 'C', initialValue: 0b1010n, editable: false },
    ],
    targetValue: 0b1001n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b1100n, B: 0b0011n, C: 0b1010n }, target: 0b1001n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b1010n, B: 0b0101n, C: 0b1100n }, target: 0b1001n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b1111n, B: 0b0000n, C: 0b0110n }, target: 0b0110n },
    ],
    inventory: [
      { type: 'AND', count: 2 },
      { type: 'OR', count: 2 },
      { type: 'NOT', count: 2 },
      { type: 'XOR', count: 2 },
      { type: 'NAND', count: 1 },
    ],
  },
  {
    id: 'lvl-25',
    chapter: 5,
    chapterTitle: 'DECOYS && DEDUCTION',
    number: 25,
    title: 'Faulty Dual Decoder',
    objective:
      'Ch.5 Boss: Output bit difference to OUT 1 and common 1-bits to OUT 2. Watch out for faults!',
    hint: 'Wire A XOR B to OUT 1. Since OUT 2 is inverted, wire A NAND B into OUT 2 so the fault flips it into A AND B.',
    bits: 8,
    variables: [
      { key: 'A', initialValue: 0b11001010n, editable: false },
      { key: 'B', initialValue: 0b10101100n, editable: false },
    ],
    targetValue: 0b01100110n,
    outputs: [
      { id: 'OUT1', label: 'OUT 1 (DIFF)', shortLabel: 'DIFF', targetValue: 0b01100110n },
      {
        id: 'OUT2',
        label: 'OUT 2 (MASK)',
        shortLabel: 'MASK',
        targetValue: 0b10001000n,
        outputFault: 'INVERT',
      },
    ],
    testCases: [
      {
        id: 't1',
        label: 'TEST 1',
        inputs: { A: 0b11001010n, B: 0b10101100n },
        targets: { OUT1: 0b01100110n, OUT2: 0b10001000n },
      },
      {
        id: 't2',
        label: 'TEST 2',
        inputs: { A: 0b11110000n, B: 0b00111100n },
        targets: { OUT1: 0b11001100n, OUT2: 0b00110000n },
      },
    ],
    inventory: [
      { type: 'XOR', count: 1 },
      { type: 'NAND', count: 1 },
      { type: 'NOR', count: 1 },
      { type: 'OR', count: 1 },
      { type: 'IMP', count: 1 },
      { type: 'XNOR', count: 1 },
    ],
  },

  // =========================================================================
  // CHAPTER 6 = BITWISE SHIFTS (Levels 26-30)
  // =========================================================================
  {
    id: 'lvl-26',
    chapter: 6,
    chapterTitle: 'BITWISE SHIFTS',
    number: 26,
    title: 'Fast Multiply x2',
    objective: 'Multiply A by 2 across all tests. Switch to DEC to observe the arithmetic.',
    hint: 'Wire A through SHL (A << 1) to shift all bits left by 1 position, doubling the value.',
    bits: 4,
    variables: [{ key: 'A', initialValue: 0b0011n, editable: false }],
    targetValue: 0b0110n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b0011n }, target: 0b0110n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b0101n }, target: 0b1010n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b0111n }, target: 0b1110n },
    ],
    inventory: [{ type: 'SHL', count: 1 }],
  },
  {
    id: 'lvl-27',
    chapter: 6,
    chapterTitle: 'BITWISE SHIFTS',
    number: 27,
    title: 'Integer Divide /2',
    objective: 'Perform integer division A / 2 (dropping any remainder) across all tests.',
    hint: 'Wire A through SHR (A >> 1) to shift right by 1 bit and drop the LSB remainder.',
    bits: 4,
    variables: [{ key: 'A', initialValue: 0b1010n, editable: false }],
    targetValue: 0b0101n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b1010n }, target: 0b0101n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b0111n }, target: 0b0011n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b1100n }, target: 0b0110n },
    ],
    inventory: [{ type: 'SHR', count: 1 }],
  },
  {
    id: 'lvl-28',
    chapter: 6,
    chapterTitle: 'BITWISE SHIFTS',
    number: 28,
    title: 'Make Even',
    objective: 'Round every odd input A down to the nearest even number across all tests.',
    hint: 'Chain A -> SHR -> SHL: shifting right drops the LSB, and shifting back left fills bit 0 with 0.',
    bits: 4,
    variables: [{ key: 'A', initialValue: 0b0111n, editable: false }],
    targetValue: 0b0110n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b0111n }, target: 0b0110n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b1011n }, target: 0b1010n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b1100n }, target: 0b1100n },
    ],
    inventory: [
      { type: 'SHR', count: 1 },
      { type: 'SHL', count: 1 },
    ],
    mustUseAllGates: true,
  },
  {
    id: 'lvl-29',
    chapter: 6,
    chapterTitle: 'BITWISE SHIFTS',
    number: 29,
    title: 'Gray Code Encoder',
    objective: 'Convert binary A into Gray Code across all test cases.',
    hint: 'Use the Gray Code formula: A XOR (A >> 1).',
    bits: 4,
    variables: [{ key: 'A', initialValue: 0b0101n, editable: false }],
    targetValue: 0b0111n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b0101n }, target: 0b0111n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b1010n }, target: 0b1111n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b1100n }, target: 0b1010n },
    ],
    inventory: [
      { type: 'SHR', count: 1 },
      { type: 'XOR', count: 1 },
    ],
    mustUseAllGates: true,
  },
  {
    id: 'lvl-30',
    chapter: 6,
    chapterTitle: 'BITWISE SHIFTS',
    number: 30,
    title: 'Circular Rotate Left',
    objective: 'Ch.6 Boss: Rotate A left by 1 bit so the top bit wraps around to bit 0.',
    hint: 'Split A into two paths: SHL(A) for the upper bits and three chained SHRs (A >> 3) to bring MSB to bit 0, then merge with OR.',
    bits: 4,
    variables: [{ key: 'A', initialValue: 0b1001n, editable: false }],
    targetValue: 0b0011n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b1001n }, target: 0b0011n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b1010n }, target: 0b0101n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b0110n }, target: 0b1100n },
    ],
    inventory: [
      { type: 'SHL', count: 1 },
      { type: 'SHR', count: 3 },
      { type: 'OR', count: 1 },
    ],
    mustUseAllGates: true,
  },

  // =========================================================================
  // CHAPTER 7 = ARITHMETIC UNDER THE HOOD (Levels 31-35)
  // =========================================================================
  {
    id: 'lvl-31',
    chapter: 7,
    chapterTitle: 'ARITHMETIC UNDER THE HOOD',
    number: 31,
    title: 'Build ADD: 2-Bit Adder',
    objective: 'Build a 2-bit adder (A + B) from logic gates.',
    hint: 'Combine sum (A XOR B) with shifted carry ((A AND B) << 1) using a second XOR.',
    bits: 2,
    variables: [
      { key: 'A', initialValue: 0b01n, editable: false },
      { key: 'B', initialValue: 0b01n, editable: false },
    ],
    targetValue: 0b10n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b01n, B: 0b01n }, target: 0b10n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b10n, B: 0b01n }, target: 0b11n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b11n, B: 0b01n }, target: 0b00n },
      { id: 't4', label: 'TEST 4', inputs: { A: 0b11n, B: 0b10n }, target: 0b01n },
    ],
    inventory: [
      { type: 'XOR', count: 2 },
      { type: 'AND', count: 1 },
      { type: 'SHL', count: 1 },
    ],
    mustUseAllGates: true,
  },
  {
    id: 'lvl-32',
    chapter: 7,
    chapterTitle: 'ARITHMETIC UNDER THE HOOD',
    number: 32,
    title: 'Build ADD: 3-Bit Cascade',
    objective: 'Build a 3-bit adder (A + B) from logic gates across all tests.',
    hint: 'Repeat the half-adder stage twice: S1 = A ^ B, C1 = (A & B) << 1; then S2 = S1 ^ C1, C2 = (S1 & C1) << 1; output S2 ^ C2.',
    bits: 3,
    variables: [
      { key: 'A', initialValue: 0b011n, editable: false },
      { key: 'B', initialValue: 0b001n, editable: false },
    ],
    targetValue: 0b100n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b011n, B: 0b001n }, target: 0b100n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b101n, B: 0b011n }, target: 0b000n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b011n, B: 0b011n }, target: 0b110n },
    ],
    inventory: [
      { type: 'XOR', count: 3 },
      { type: 'AND', count: 2 },
      { type: 'SHL', count: 2 },
    ],
    mustUseAllGates: true,
  },
  {
    id: 'lvl-33',
    chapter: 7,
    chapterTitle: 'ARITHMETIC UNDER THE HOOD',
    number: 33,
    title: 'ALU Unlocked: Difference',
    objective: 'ALU modules unlocked! Compute A - B across all test cases.',
    hint: 'Wire A into the top pin (A) and B into the bottom pin (B) of the SUB module (non-commutative).',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b1001n, editable: false },
      { key: 'B', initialValue: 0b0100n, editable: false },
    ],
    targetValue: 0b0101n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b1001n, B: 0b0100n }, target: 0b0101n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b1110n, B: 0b0111n }, target: 0b0111n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b0101n, B: 0b0101n }, target: 0b0000n },
    ],
    inventory: [
      { type: 'SUB', count: 1 },
      { type: 'ADD', count: 1 },
    ],
  },
  {
    id: 'lvl-34',
    chapter: 7,
    chapterTitle: 'ARITHMETIC UNDER THE HOOD',
    number: 34,
    title: 'Multiply & Scale',
    objective: 'Compute 2 * (A * B) across all test cases.',
    hint: 'Multiply A and B with MUL, then feed the product into SHL to double it.',
    bits: 4,
    variables: [
      { key: 'A', initialValue: 0b0011n, editable: false },
      { key: 'B', initialValue: 0b0010n, editable: false },
    ],
    targetValue: 0b1100n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b0011n, B: 0b0010n }, target: 0b1100n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b0010n, B: 0b0010n }, target: 0b1000n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b0101n, B: 0b0001n }, target: 0b1010n },
    ],
    inventory: [
      { type: 'MUL', count: 1 },
      { type: 'SHL', count: 1 },
      { type: 'DIV', count: 1 },
    ],
  },
  {
    id: 'lvl-35',
    chapter: 7,
    chapterTitle: 'ARITHMETIC UNDER THE HOOD',
    number: 35,
    title: 'Three-Register Formula',
    objective:
      'Ch.7 Boss: Compute (A + B) / C across three 8-bit registers. Switch to DEC to verify!',
    hint: 'Wire A and B into ADD, then connect that sum to the top pin (A) of DIV and C to the bottom pin (B).',
    bits: 8,
    variables: [
      { key: 'A', initialValue: 0b00001010n, editable: false },
      { key: 'B', initialValue: 0b00001110n, editable: false },
      { key: 'C', initialValue: 0b00000011n, editable: false },
    ],
    targetValue: 0b00001000n,
    testCases: [
      {
        id: 't1',
        label: 'TEST 1',
        inputs: { A: 0b00001010n, B: 0b00001110n, C: 0b00000011n },
        target: 0b00001000n,
      },
      {
        id: 't2',
        label: 'TEST 2',
        inputs: { A: 0b00011001n, B: 0b00001111n, C: 0b00000101n },
        target: 0b00001000n,
      },
      {
        id: 't3',
        label: 'TEST 3',
        inputs: { A: 0b00010011n, B: 0b00001000n, C: 0b00000100n },
        target: 0b00000110n,
      },
    ],
    inventory: [
      { type: 'ADD', count: 1 },
      { type: 'DIV', count: 1 },
      { type: 'SUB', count: 1 },
      { type: 'MUL', count: 1 },
    ],
  },

  // =========================================================================
  // CHAPTER 8 = SIGNED NUMBERS && TWO'S COMPLEMENT (Levels 36-40)
  // =========================================================================
  {
    id: 'lvl-36',
    chapter: 8,
    chapterTitle: "SIGNED NUMBERS && TWO'S COMPLEMENT",
    number: 36,
    title: 'Sign Bit Detector',
    objective:
      'Extract only the sign bit (MSB) of signed input A. Switch to DEC to see negative numbers!',
    hint: 'Mask A with B (1000) using AND: negative numbers keep 1000 (-8), non-negative numbers yield 0000 (0).',
    bits: 4,
    signed: true,
    variables: [
      { key: 'A', initialValue: 0b0101n, editable: false },
      { key: 'B', initialValue: 0b1000n, editable: false },
    ],
    targetValue: 0b0000n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b0101n, B: 0b1000n }, target: 0b0000n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b1101n, B: 0b1000n }, target: 0b1000n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b1000n, B: 0b1000n }, target: 0b1000n },
    ],
    inventory: [{ type: 'AND', count: 1 }],
  },
  {
    id: 'lvl-37',
    chapter: 8,
    chapterTitle: "SIGNED NUMBERS && TWO'S COMPLEMENT",
    number: 37,
    title: "Two's Complement Negation",
    objective: 'Negate signed input A (turn A into -A).',
    hint: "Two's Complement rule: invert all bits (~A) with NOT and add B (1) using ADD.",
    bits: 4,
    signed: true,
    variables: [
      { key: 'A', initialValue: 0b0011n, editable: false },
      { key: 'B', initialValue: 0b0001n, editable: false },
    ],
    targetValue: 0b1101n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b0011n, B: 0b0001n }, target: 0b1101n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b0101n, B: 0b0001n }, target: 0b1011n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b1110n, B: 0b0001n }, target: 0b0010n },
    ],
    inventory: [
      { type: 'NOT', count: 1 },
      { type: 'ADD', count: 1 },
    ],
    mustUseAllGates: true,
  },
  {
    id: 'lvl-38',
    chapter: 8,
    chapterTitle: "SIGNED NUMBERS && TWO'S COMPLEMENT",
    number: 38,
    title: 'Signed Overflow',
    objective:
      'Trigger signed overflow using editable mask B (max 1 bit) so +7 wraps to -8 and -1 wraps to 0.',
    hint: 'Set B = 0001 (+1) in Variables and wire A and B into ADD: in 4-bit signed arithmetic, 7 + 1 wraps to -8.',
    bits: 4,
    signed: true,
    variables: [
      { key: 'A', initialValue: 0b0111n, editable: false },
      {
        key: 'B',
        initialValue: 0b0000n,
        editable: true,
        constraint: {
          maxOnes: 1,
          description: 'MAX 1 ONE-BIT (popcount <= 1)',
        },
      },
    ],
    targetValue: 0b1000n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b0111n }, target: 0b1000n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b0110n }, target: 0b0111n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b1111n }, target: 0b0000n },
    ],
    inventory: [{ type: 'ADD', count: 1 }],
  },
  {
    id: 'lvl-39',
    chapter: 8,
    chapterTitle: "SIGNED NUMBERS && TWO'S COMPLEMENT",
    number: 39,
    title: 'Subtract via Addition',
    objective: 'Compute signed A - B using only the gates in stock (C = 1).',
    hint: 'Negate B as (~B) + C using NOT and ADD1, then add that result to A with ADD2: A + (~B + 1).',
    bits: 4,
    signed: true,
    variables: [
      { key: 'A', initialValue: 0b0101n, editable: false },
      { key: 'B', initialValue: 0b0011n, editable: false },
      { key: 'C', initialValue: 0b0001n, editable: false },
    ],
    targetValue: 0b0010n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b0101n, B: 0b0011n, C: 0b0001n }, target: 0b0010n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b0010n, B: 0b0101n, C: 0b0001n }, target: 0b1101n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b1110n, B: 0b0011n, C: 0b0001n }, target: 0b1011n },
    ],
    inventory: [
      { type: 'NOT', count: 1 },
      { type: 'ADD', count: 2 },
    ],
    mustUseAllGates: true,
  },
  {
    id: 'lvl-40',
    chapter: 8,
    chapterTitle: "SIGNED NUMBERS && TWO'S COMPLEMENT",
    number: 40,
    title: 'Signed Sum & Mirror',
    objective:
      'Ch.8 Boss: Output A + B to OUT 1 (SUM) and -(A + B) to OUT 2 (NEG) using C = 1.',
    hint: 'Compute S = A + B with ADD1 and send S to OUT 1; branch S into NOT (~S), then ADD2 with C (1) to get -S for OUT 2.',
    bits: 8,
    signed: true,
    variables: [
      { key: 'A', initialValue: 0b00000101n, editable: false },
      { key: 'B', initialValue: 0b00000011n, editable: false },
      { key: 'C', initialValue: 0b00000001n, editable: false },
    ],
    targetValue: 0b00001000n,
    outputs: [
      { id: 'OUT1', label: 'OUT 1 (SUM)', targetValue: 0b00001000n },
      { id: 'OUT2', label: 'OUT 2 (NEG)', targetValue: 0b11111000n },
    ],
    testCases: [
      {
        id: 't1',
        label: 'TEST 1',
        inputs: { A: 0b00000101n, B: 0b00000011n, C: 0b00000001n },
        targets: { OUT1: 0b00001000n, OUT2: 0b11111000n },
      },
      {
        id: 't2',
        label: 'TEST 2',
        inputs: { A: 0b11110110n, B: 0b00000100n, C: 0b00000001n },
        targets: { OUT1: 0b11111010n, OUT2: 0b00000110n },
      },
      {
        id: 't3',
        label: 'TEST 3',
        inputs: { A: 0b00010000n, B: 0b11110000n, C: 0b00000001n },
        targets: { OUT1: 0b00000000n, OUT2: 0b00000000n },
      },
    ],
    inventory: [
      { type: 'ADD', count: 2 },
      { type: 'NOT', count: 1 },
    ],
    mustUseAllGates: true,
  },

  // =========================================================================
  // CHAPTER 9 = CLOCK TICKS && PROPAGATION DELAY (Levels 41-45)
  // =========================================================================
  {
    id: 'lvl-41',
    chapter: 9,
    chapterTitle: 'CLOCK TICKS && PROPAGATION DELAY',
    number: 41,
    title: "De Morgan's Shortcut",
    objective: 'Compute (~A) | (~B) within the 1-tick delay limit.',
    hint: "Apply De Morgan's Law: (~A) | (~B) is equivalent to A NAND B in 1 tick.",
    bits: 4,
    maxDepth: 1,
    variables: [
      { key: 'A', initialValue: 0b1010n, editable: false },
      { key: 'B', initialValue: 0b1100n, editable: false },
    ],
    targetValue: 0b0111n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b1010n, B: 0b1100n }, target: 0b0111n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b1111n, B: 0b0101n }, target: 0b1010n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b0011n, B: 0b0011n }, target: 0b1100n },
    ],
    inventory: [
      { type: 'NOT', count: 2 },
      { type: 'OR', count: 1 },
      { type: 'NAND', count: 1 },
    ],
  },
  {
    id: 'lvl-42',
    chapter: 9,
    chapterTitle: 'CLOCK TICKS && PROPAGATION DELAY',
    number: 42,
    title: "De Morgan's NOR",
    objective: 'Compute (~A) & (~B) within the 1-tick delay limit.',
    hint: "Apply De Morgan's Law: (~A) & (~B) is equivalent to A NOR B, bypassing the 2-tick NOT + AND chain.",
    bits: 4,
    maxDepth: 1,
    variables: [
      { key: 'A', initialValue: 0b1010n, editable: false },
      { key: 'B', initialValue: 0b1100n, editable: false },
    ],
    targetValue: 0b0001n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b1010n, B: 0b1100n }, target: 0b0001n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b0101n, B: 0b0011n }, target: 0b1000n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b0000n, B: 0b0000n }, target: 0b1111n },
    ],
    inventory: [
      { type: 'NOT', count: 2 },
      { type: 'AND', count: 1 },
      { type: 'NOR', count: 1 },
    ],
  },
  {
    id: 'lvl-43',
    chapter: 9,
    chapterTitle: 'CLOCK TICKS && PROPAGATION DELAY',
    number: 43,
    title: 'Parallel Adder Tree',
    objective: 'Compute 2*A + B + C within the 2-tick delay limit.',
    hint: 'Run SHL(A) and ADD(B, C) in parallel (both 1 tick), then combine them in a final ADD (2 ticks total).',
    bits: 4,
    maxDepth: 2,
    variables: [
      { key: 'A', initialValue: 0b0001n, editable: false },
      { key: 'B', initialValue: 0b0010n, editable: false },
      { key: 'C', initialValue: 0b0011n, editable: false },
    ],
    targetValue: 0b0111n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b0001n, B: 0b0010n, C: 0b0011n }, target: 0b0111n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b0010n, B: 0b0001n, C: 0b0100n }, target: 0b1001n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b0011n, B: 0b0011n, C: 0b0010n }, target: 0b1011n },
    ],
    inventory: [
      { type: 'ADD', count: 3 },
      { type: 'SHL', count: 1 },
    ],
  },
  {
    id: 'lvl-44',
    chapter: 9,
    chapterTitle: 'CLOCK TICKS && PROPAGATION DELAY',
    number: 44,
    title: 'Compressed Pipeline',
    objective: 'Compute ~((A -> B) & C) within the 2-tick delay limit.',
    hint: 'Wire A -> B into IMP (1 tick), then merge the final AND + NOT into a single NAND with C (2 ticks total).',
    bits: 4,
    maxDepth: 2,
    variables: [
      { key: 'A', initialValue: 0b1010n, editable: false },
      { key: 'B', initialValue: 0b1100n, editable: false },
      { key: 'C', initialValue: 0b1110n, editable: false },
    ],
    targetValue: 0b0011n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b1010n, B: 0b1100n, C: 0b1110n }, target: 0b0011n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b1100n, B: 0b0101n, C: 0b1011n }, target: 0b1100n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b0110n, B: 0b0011n, C: 0b1111n }, target: 0b0100n },
    ],
    inventory: [
      { type: 'IMP', count: 1 },
      { type: 'AND', count: 1 },
      { type: 'NOT', count: 1 },
      { type: 'NAND', count: 1 },
    ],
  },
  {
    id: 'lvl-45',
    chapter: 9,
    chapterTitle: 'CLOCK TICKS && PROPAGATION DELAY',
    number: 45,
    title: 'Dual Critical Path',
    objective:
      'Boss: OUT 1 = (A ^ B) & (~C), OUT 2 = (A + B) >> 1 within 2 ticks.',
    hint: 'Parallel stage 1 (1T): XOR(A,B), NOT(C), and ADD(A,B). Stage 2 (2T): AND(XOR, NOT) -> OUT 1 and SHR(ADD) -> OUT 2.',
    bits: 8,
    maxDepth: 2,
    variables: [
      { key: 'A', initialValue: 0b00001100n, editable: false },
      { key: 'B', initialValue: 0b00001010n, editable: false },
      { key: 'C', initialValue: 0b00000011n, editable: false },
    ],
    targetValue: 0b00000100n,
    outputs: [
      { id: 'OUT1', label: 'OUT 1 (FILTER)', targetValue: 0b00000100n },
      { id: 'OUT2', label: 'OUT 2 (AVG)', targetValue: 0b00001011n },
    ],
    testCases: [
      {
        id: 't1',
        label: 'TEST 1',
        inputs: { A: 0b00001100n, B: 0b00001010n, C: 0b00000011n },
        targets: { OUT1: 0b00000100n, OUT2: 0b00001011n },
      },
      {
        id: 't2',
        label: 'TEST 2',
        inputs: { A: 0b00101000n, B: 0b00010100n, C: 0b00001111n },
        targets: { OUT1: 0b00110000n, OUT2: 0b00011110n },
      },
    ],
    inventory: [
      { type: 'XOR', count: 1 },
      { type: 'NOT', count: 1 },
      { type: 'AND', count: 1 },
      { type: 'ADD', count: 1 },
      { type: 'SHR', count: 1 },
    ],
    mustUseAllGates: true,
  },

  // =========================================================================
  // CHAPTER 10 = BLACK BOX && CPU ARCHITECTURE (Levels 46-50)
  // =========================================================================
  {
    id: 'lvl-46',
    chapter: 10,
    chapterTitle: 'BLACK BOX && CPU ARCHITECTURE',
    number: 46,
    title: 'Black Box Probe',
    objective:
      'Probe the locked ??? gate to identify it, then build a circuit that matches the target across all tests.',
    hint: 'Wire A and B into ??? to see it behaves like NAND, then invert its output with NOT to get A AND B.',
    bits: 4,
    preplacedGates: [{ id: 'm1', hiddenOperator: 'NAND', x: 340, y: 180 }],
    variables: [
      { key: 'A', initialValue: 0b1101n, editable: false },
      { key: 'B', initialValue: 0b1011n, editable: false },
    ],
    targetValue: 0b1001n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b1101n, B: 0b1011n }, target: 0b1001n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b1010n, B: 0b1100n }, target: 0b1000n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b0111n, B: 0b1110n }, target: 0b0110n },
    ],
    inventory: [
      { type: 'NOT', count: 1 },
      { type: 'OR', count: 1 },
      { type: 'XOR', count: 1 },
    ],
  },
  {
    id: 'lvl-47',
    chapter: 10,
    chapterTitle: 'BLACK BOX && CPU ARCHITECTURE',
    number: 47,
    title: 'Reverse Engineering',
    objective:
      'Deduce the hidden operator inside ??? and combine it with stock gates to match all test cases.',
    hint: 'The ??? block is an OR gate. Synthesize A XOR B using (A OR B) AND (A NAND B).',
    bits: 4,
    preplacedGates: [{ id: 'm2', hiddenOperator: 'OR', x: 340, y: 144 }],
    variables: [
      { key: 'A', initialValue: 0b1100n, editable: false },
      { key: 'B', initialValue: 0b1010n, editable: false },
    ],
    targetValue: 0b0110n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b1100n, B: 0b1010n }, target: 0b0110n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b1111n, B: 0b0101n }, target: 0b1010n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b0011n, B: 0b0011n }, target: 0b0000n },
    ],
    inventory: [
      { type: 'NAND', count: 1 },
      { type: 'AND', count: 1 },
      { type: 'NOT', count: 1 },
    ],
  },
  {
    id: 'lvl-48',
    chapter: 10,
    chapterTitle: 'BLACK BOX && CPU ARCHITECTURE',
    number: 48,
    title: 'Change Detector',
    objective:
      'Compare old state A and new state B: route bits that turned ON to OUT 1 (RISE) and bits that turned OFF to OUT 2 (FALL) within 2 ticks.',
    hint: 'Build (~A) AND B for OUT 1 (RISE) and A AND (~B) for OUT 2 (FALL). Both branches finish in 2 ticks.',
    bits: 8,
    maxDepth: 2,
    variables: [
      { key: 'A', initialValue: 0b10101100n, editable: false },
      { key: 'B', initialValue: 0b11001010n, editable: false },
    ],
    targetValue: 0b01000010n,
    outputs: [
      { id: 'OUT1', label: 'OUT 1 (RISE)', shortLabel: 'RISE', targetValue: 0b01000010n },
      { id: 'OUT2', label: 'OUT 2 (FALL)', shortLabel: 'FALL', targetValue: 0b00100100n },
    ],
    testCases: [
      {
        id: 't1',
        label: 'TEST 1',
        inputs: { A: 0b10101100n, B: 0b11001010n },
        targets: { OUT1: 0b01000010n, OUT2: 0b00100100n },
      },
      {
        id: 't2',
        label: 'TEST 2',
        inputs: { A: 0b00001111n, B: 0b00111100n },
        targets: { OUT1: 0b00110000n, OUT2: 0b00000011n },
      },
    ],
    inventory: [
      { type: 'NOT', count: 2 },
      { type: 'AND', count: 2 },
    ],
    mustUseAllGates: true,
  },
  {
    id: 'lvl-49',
    chapter: 10,
    chapterTitle: 'BLACK BOX && CPU ARCHITECTURE',
    number: 49,
    title: 'Majority Voter',
    objective:
      'Fault-tolerant CPU logic: output 1 in every bit position where at least two of A, B, and C are 1.',
    hint: 'Check all three pairs with AND (A&B, B&C, A&C), then combine the three results using two OR gates.',
    bits: 4,
    maxDepth: 3,
    variables: [
      { key: 'A', initialValue: 0b1100n, editable: false },
      { key: 'B', initialValue: 0b1010n, editable: false },
      { key: 'C', initialValue: 0b1001n, editable: false },
    ],
    targetValue: 0b1000n,
    testCases: [
      { id: 't1', label: 'TEST 1', inputs: { A: 0b1100n, B: 0b1010n, C: 0b1001n }, target: 0b1000n },
      { id: 't2', label: 'TEST 2', inputs: { A: 0b1110n, B: 0b0111n, C: 0b1010n }, target: 0b1110n },
      { id: 't3', label: 'TEST 3', inputs: { A: 0b0101n, B: 0b0011n, C: 0b0110n }, target: 0b0111n },
    ],
    inventory: [
      { type: 'AND', count: 3 },
      { type: 'OR', count: 2 },
    ],
    mustUseAllGates: true,
  },
  {
    id: 'lvl-50',
    chapter: 10,
    chapterTitle: 'BLACK BOX && CPU ARCHITECTURE',
    number: 50,
    title: 'GRAND FINALE: 16-Bit ALU Router',
    objective:
      '16-bit Finale (try HEX!): extract the lower byte of A + B to OUT 1, and the upper byte of A ^ B to OUT 2. Watch the faulty port and 2-tick limit!',
    hint: 'OUT 1 = (A ADD B) AND C. For inverted OUT 2, invert mask C (NOT C = 0xFF00) and combine with (A XOR B) via NAND so the port fault restores the upper byte in 2 ticks.',
    bits: 16,
    maxDepth: 2,
    variables: [
      { key: 'A', initialValue: 0x1234n, editable: false },
      { key: 'B', initialValue: 0x5678n, editable: false },
      { key: 'C', initialValue: 0x00ffn, editable: false },
    ],
    targetValue: 0x00acn,
    outputs: [
      { id: 'OUT1', label: 'OUT 1 (LOW SUM)', shortLabel: 'LOW SUM', targetValue: 0x00acn },
      {
        id: 'OUT2',
        label: 'OUT 2 (HIGH DIFF)',
        shortLabel: 'HIGH DIFF',
        targetValue: 0x4400n,
        outputFault: 'INVERT',
      },
    ],
    testCases: [
      {
        id: 't1',
        label: 'TEST 1',
        inputs: { A: 0x1234n, B: 0x5678n, C: 0x00ffn },
        targets: { OUT1: 0x00acn, OUT2: 0x4400n },
      },
      {
        id: 't2',
        label: 'TEST 2',
        inputs: { A: 0xabcdn, B: 0x1234n, C: 0x00ffn },
        targets: { OUT1: 0x0001n, OUT2: 0xb900n },
      },
    ],
    inventory: [
      { type: 'ADD', count: 1 },
      { type: 'AND', count: 1 },
      { type: 'XOR', count: 1 },
      { type: 'NOT', count: 1 },
      { type: 'NAND', count: 1 },
    ],
    mustUseAllGates: true,
  },
] as const;

export const CHAPTER_GROUPS: readonly ChapterGroup[] = [
  {
    chapter: 1,
    heading: 'CHAPTER 1 = BASICS',
    levels: LEVELS.filter((lvl) => lvl.chapter === 1),
  },
  {
    chapter: 2,
    heading: 'CHAPTER 2 = CHAINS && CONSTRAINTS',
    levels: LEVELS.filter((lvl) => lvl.chapter === 2),
  },
  {
    chapter: 3,
    heading: 'CHAPTER 3 = UNIVERSAL BASES && FAULTS',
    levels: LEVELS.filter((lvl) => lvl.chapter === 3),
  },
  {
    chapter: 4,
    heading: 'CHAPTER 4 = 8-BIT, MULTI-TEST && DUAL OUTPUTS',
    levels: LEVELS.filter((lvl) => lvl.chapter === 4),
  },
  {
    chapter: 5,
    heading: 'CHAPTER 5 = DECOYS && DEDUCTION',
    levels: LEVELS.filter((lvl) => lvl.chapter === 5),
  },
  {
    chapter: 6,
    heading: 'CHAPTER 6 = BITWISE SHIFTS',
    levels: LEVELS.filter((lvl) => lvl.chapter === 6),
  },
  {
    chapter: 7,
    heading: 'CHAPTER 7 = ARITHMETIC UNDER THE HOOD',
    levels: LEVELS.filter((lvl) => lvl.chapter === 7),
  },
  {
    chapter: 8,
    heading: "CHAPTER 8 = SIGNED NUMBERS && TWO'S COMPLEMENT",
    levels: LEVELS.filter((lvl) => lvl.chapter === 8),
  },
  {
    chapter: 9,
    heading: 'CHAPTER 9 = CLOCK TICKS && PROPAGATION DELAY',
    levels: LEVELS.filter((lvl) => lvl.chapter === 9),
  },
  {
    chapter: 10,
    heading: 'CHAPTER 10 = BLACK BOX && CPU ARCHITECTURE',
    levels: LEVELS.filter((lvl) => lvl.chapter === 10),
  },
];

export const LEVELS_BY_ID: Record<string, LevelDefinition> = Object.fromEntries(
  LEVELS.map((lvl) => [lvl.id, lvl])
);
