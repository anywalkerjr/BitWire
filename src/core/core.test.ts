import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateOperator,
  getArithmeticExampleRows,
  getShiftExampleRows,
  getTruthTableRows,
  OPERATOR_ORDER,
  OPERATORS,
  bitMask,
} from './operators';
import {
  formatDisplayValue,
  formatValue,
  parseRadixString,
  countOnes,
  validateVariableInput,
} from './radix';
import {
  evaluateCircuit,
  evaluateTestSuite,
  wouldCreateCycle,
  computeOrthogonalPath,
  CircuitNode,
  CircuitWire,
} from './graphEngine';
import {
  clampZoom,
  computeFitViewport,
  DEFAULT_VIEWPORT,
  MAX_ZOOM,
  MIN_ZOOM,
  screenToWorld,
  worldToScreen,
  zoomViewportAtPoint,
} from './viewport';
import {
  CHAPTER_CLEAR_REWARD,
  createDefaultHintProgress,
  INITIAL_HINTS,
  isHintUnlocked,
  loadHintProgress,
  recordLevelCompletion,
  saveHintProgress,
  StorageLike,
  unlockHintForLevel,
} from './hints';
import { CHAPTER_GROUPS, LEVELS } from '../data/levels';
import {
  CHAPTER_HEADINGS,
  formatConstraintDescription,
  formatTestCaseLabel,
  formatValidationError,
  getLevelText,
  LEVEL_TRANSLATIONS_RU,
  OPERATOR_DESCRIPTIONS,
  UI_STRINGS,
} from '../i18n';

test('operators: bitmasking and all 8 gates on 4-bit width', () => {
  assert.equal(bitMask(4), 0b1111n);
  assert.equal(bitMask(8), 0b11111111n);

  assert.equal(evaluateOperator('NOT', [0b0110n], 4), 0b1001n);
  assert.equal(evaluateOperator('AND', [0b1100n, 0b1010n], 4), 0b1000n);
  assert.equal(evaluateOperator('NAND', [0b1101n, 0b0100n], 4), 0b1011n);
  assert.equal(evaluateOperator('OR', [0b1010n, 0b0100n], 4), 0b1110n);
  assert.equal(evaluateOperator('NOR', [0b1001n, 0b0101n], 4), 0b0010n);
  assert.equal(evaluateOperator('XOR', [0b1100n, 0b1010n], 4), 0b0110n);
  assert.equal(evaluateOperator('XNOR', [0b1100n, 0b1010n], 4), 0b1001n);

  assert.equal(OPERATORS.IMP.nonCommutative, true);
  assert.deepEqual(OPERATORS.IMP.inputPinLabels, ['A', 'B']);
  assert.equal(evaluateOperator('IMP', [0b1010n, 0b0010n], 4), 0b0111n);
  assert.equal(evaluateOperator('IMP', [0b0010n, 0b1010n], 4), 0b1111n);

  // Unary shift operators (4-bit and 8-bit width masking)
  assert.equal(OPERATORS.SHL.inputCount, 1);
  assert.equal(OPERATORS.SHR.inputCount, 1);
  assert.equal(evaluateOperator('SHL', [0b0011n], 4), 0b0110n);
  assert.equal(evaluateOperator('SHL', [0b1001n], 4), 0b0010n); // MSB dropped
  assert.equal(evaluateOperator('SHL', [0b10000001n], 8), 0b00000010n);
  assert.equal(evaluateOperator('SHR', [0b1010n], 4), 0b0101n);
  assert.equal(evaluateOperator('SHR', [0b0111n], 4), 0b0011n); // LSB remainder dropped
  assert.equal(evaluateOperator('SHR', [0b10000001n], 8), 0b01000000n);

  // Binary ALU arithmetic operators (masked unsigned wrap + safe division by zero)
  assert.equal(evaluateOperator('ADD', [3n, 5n], 4), 8n);
  assert.equal(evaluateOperator('ADD', [12n, 6n], 4), 2n); // 18 & 0xF = 2
  assert.equal(evaluateOperator('ADD', [3n, 1n], 2), 0n); // 2-bit wrap
  assert.equal(evaluateOperator('SUB', [9n, 4n], 4), 5n);
  assert.equal(evaluateOperator('SUB', [2n, 5n], 4), 13n); // Two's complement wrap (-3 mod 16 = 13)
  assert.equal(OPERATORS.SUB.nonCommutative, true);
  assert.deepEqual(OPERATORS.SUB.inputPinLabels, ['A', 'B']);
  assert.equal(evaluateOperator('MUL', [3n, 5n], 4), 15n);
  assert.equal(evaluateOperator('MUL', [4n, 5n], 4), 4n); // 20 & 0xF = 4
  assert.equal(evaluateOperator('DIV', [27n, 4n], 8), 6n);
  assert.equal(evaluateOperator('DIV', [5n, 0n], 4), 0n); // Safe division by zero
  assert.equal(OPERATORS.DIV.nonCommutative, true);
  assert.deepEqual(OPERATORS.DIV.inputPinLabels, ['A', 'B']);
});

test('radix: formatting, parsing, popcount, and constraint validation', () => {
  assert.equal(formatValue(1n, 'BIN', 2), '01');
  assert.equal(formatValue(null, 'BIN', 2), '--');
  assert.equal(formatValue(5n, 'BIN', 3), '101');
  assert.equal(formatValue(5n, 'OCT', 3), '5');
  assert.equal(formatValue(5n, 'HEX', 3), '5');
  assert.equal(formatValue(null, 'BIN', 3), '---');
  assert.equal(formatValue(6n, 'BIN', 4), '0110');
  assert.equal(formatValue(6n, 'OCT', 4), '6');
  assert.equal(formatValue(6n, 'DEC', 4), '6');
  assert.equal(formatValue(14n, 'HEX', 4), 'E');
  assert.equal(formatValue(null, 'BIN', 4), '----');

  // 16-bit formatting: 4-digit HEX & nibble-grouped display BIN
  assert.equal(formatValue(0x1234n, 'HEX', 16), '1234');
  assert.equal(formatValue(0x00ffn, 'HEX', 16), '00FF');
  assert.equal(formatValue(0xabcdn, 'HEX', 16), 'ABCD');
  assert.equal(formatValue(0x1234n, 'BIN', 16), '0001001000110100');
  assert.equal(formatDisplayValue(0x1234n, 'BIN', 16), '0001 0010 0011 0100');
  assert.equal(formatDisplayValue(null, 'BIN', 16), '---- ---- ---- ----');
  assert.equal(formatDisplayValue(0x00acn, 'HEX', 16), '00AC');
  assert.equal(formatDisplayValue(0b1010n, 'BIN', 4), '1010');

  assert.equal(parseRadixString('0100', 'BIN'), 4n);
  assert.equal(parseRadixString('0b0100', 'BIN'), 4n);
  assert.equal(parseRadixString('14', 'OCT'), 12n);
  assert.equal(parseRadixString('14', 'DEC'), 14n);
  assert.equal(parseRadixString('0xE', 'HEX'), 14n);
  assert.equal(parseRadixString('102', 'BIN'), null);

  assert.equal(countOnes(0b0000n), 0);
  assert.equal(countOnes(0b0100n), 1);
  assert.equal(countOnes(0b1010n), 2);
  assert.equal(countOnes(0b1111n), 4);

  const validRes = validateVariableInput('0100', 'BIN', 4, {
    maxOnes: 1,
    description: 'max 1',
  });
  assert.equal(validRes.valid, true);
  assert.equal(validRes.value, 4n);

  const tooManyOnes = validateVariableInput('1100', 'BIN', 4, {
    maxOnes: 1,
    description: 'max 1',
  });
  assert.equal(tooManyOnes.valid, false);
  assert.match(tooManyOnes.error ?? '', /maxOnes/);

  // Signed Mode (Two's Complement) formatting and editable DEC validation
  assert.equal(formatValue(0b0101n, 'DEC', 4, true), '5');
  assert.equal(formatValue(0b0111n, 'DEC', 4, true), '7');
  assert.equal(formatValue(0b1000n, 'DEC', 4, true), '-8');
  assert.equal(formatValue(0b1101n, 'DEC', 4, true), '-3');
  assert.equal(formatValue(0b1111n, 'DEC', 4, true), '-1');
  // BIN, OCT, HEX remain raw unsigned bit patterns even when signed=true
  assert.equal(formatValue(0b1101n, 'BIN', 4, true), '1101');
  assert.equal(formatValue(0b1101n, 'OCT', 4, true), '15');
  assert.equal(formatValue(0b1101n, 'HEX', 4, true), 'D');
  // 8-bit signed DEC range (-128..+127)
  assert.equal(formatValue(0b11110110n, 'DEC', 8, true), '-10');
  assert.equal(formatValue(0b10000000n, 'DEC', 8, true), '-128');
  assert.equal(formatValue(0b01111111n, 'DEC', 8, true), '127');

  // Editable negative DEC input converted back to masked Two's Complement BigInt
  const signedMinus8 = validateVariableInput(
    '-8',
    'DEC',
    4,
    { maxOnes: 1, description: 'max 1' },
    true
  );
  assert.equal(signedMinus8.valid, true);
  assert.equal(signedMinus8.value, 0b1000n);
  assert.equal(signedMinus8.onesCount, 1);

  const signedMinus1 = validateVariableInput(
    '-1',
    'DEC',
    4,
    { maxOnes: 1, description: 'max 1' },
    true
  );
  assert.equal(signedMinus1.valid, false);
  assert.equal(signedMinus1.value, 0b1111n);
  assert.equal(signedMinus1.onesCount, 4);

  const signedOutOfRangePos = validateVariableInput('8', 'DEC', 4, undefined, true);
  assert.equal(signedOutOfRangePos.valid, false);
  assert.match(signedOutOfRangePos.error ?? '', /-8 to 7/);

  const signedOutOfRangeNeg = validateVariableInput('-9', 'DEC', 4, undefined, true);
  assert.equal(signedOutOfRangeNeg.valid, false);
  assert.match(signedOutOfRangeNeg.error ?? '', /-8 to 7/);
});

test('graphEngine: orthogonal routing produces strict 90-degree segments', () => {
  const forward = computeOrthogonalPath({ x: 100, y: 120 }, { x: 340, y: 260 });
  assert.equal(forward.length, 4);
  for (let i = 0; i < forward.length - 1; i++) {
    assert.ok(forward[i].x === forward[i + 1].x || forward[i].y === forward[i + 1].y);
  }

  const backward = computeOrthogonalPath({ x: 400, y: 200 }, { x: 120, y: 320 });
  assert.equal(backward.length, 6);
  for (let i = 0; i < backward.length - 1; i++) {
    assert.ok(backward[i].x === backward[i + 1].x || backward[i].y === backward[i + 1].y);
  }
});

test('graphEngine: cycle detection catches loops and mustUseAllGates blocks partial solutions', () => {
  const nodes: CircuitNode[] = [
    { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', x: 0, y: 0 },
    { id: 'g1', kind: 'gate', label: 'NOT', operator: 'NOT', x: 200, y: 0 },
    { id: 'g2', kind: 'gate', label: 'NOT', operator: 'NOT', x: 400, y: 0 },
    { id: 'target-OUT', kind: 'target', label: 'OUT', x: 600, y: 0 },
  ];
  const wires: CircuitWire[] = [
    { id: 'w1', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 0 },
  ];

  assert.equal(wouldCreateCycle(nodes, wires, 'g2', 'g1'), true);

  // mustUseAllGates: target matches via direct wire, but inventory gate NOT (x1) is unplaced -> NOT solved!
  const unplaced = evaluateCircuit({
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', x: 0, y: 0 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', x: 400, y: 0 },
    ],
    wires: [{ id: 'w1', fromNodeId: 'source-A', toNodeId: 'target-OUT', toInputIndex: 0 }],
    sourceValues: { A: 0b0111n },
    targetExpected: 0b0111n,
    bits: 4,
    inventory: [{ type: 'NOT', count: 1 }],
    mustUseAllGates: true,
  });
  assert.equal(unplaced.targetMatched, true);
  assert.equal(unplaced.allGatesPlaced, false);
  assert.equal(unplaced.missingMandatoryGates, true);
  assert.equal(unplaced.isSolved, false);

  // mustUseAllGates: gate placed off to the side (unconnected to OUT) -> still NOT solved!
  const unconnected = evaluateCircuit({
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', x: 0, y: 0 },
      { id: 'g1', kind: 'gate', label: 'NOT-1', operator: 'NOT', x: 200, y: 200 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', x: 400, y: 0 },
    ],
    wires: [{ id: 'w1', fromNodeId: 'source-A', toNodeId: 'target-OUT', toInputIndex: 0 }],
    sourceValues: { A: 0b0111n },
    targetExpected: 0b0111n,
    bits: 4,
    inventory: [{ type: 'NOT', count: 1 }],
    mustUseAllGates: true,
  });
  assert.equal(unconnected.targetMatched, true);
  assert.equal(unconnected.allGatesPlaced, true);
  assert.equal(unconnected.allGatesConnectedToOut, false);
  assert.equal(unconnected.missingMandatoryGates, true);
  assert.equal(unconnected.isSolved, false);
});

test('levels: all 50 levels across Chapters 1 through 10 are mathematically solvable', () => {
  assert.equal(LEVELS.length, 50);
  assert.equal(CHAPTER_GROUPS.length, 10);
  assert.equal(CHAPTER_GROUPS[0].levels.length, 5);
  assert.equal(CHAPTER_GROUPS[1].levels.length, 5);
  assert.equal(CHAPTER_GROUPS[2].levels.length, 5);
  assert.equal(CHAPTER_GROUPS[3].levels.length, 5);
  assert.equal(CHAPTER_GROUPS[4].levels.length, 5);
  assert.equal(CHAPTER_GROUPS[5].levels.length, 5);
  assert.equal(CHAPTER_GROUPS[6].levels.length, 5);
  assert.equal(CHAPTER_GROUPS[7].levels.length, 5);
  assert.equal(CHAPTER_GROUPS[8].levels.length, 5);
  assert.equal(CHAPTER_GROUPS[9].levels.length, 5);

  const getVarInit = (lvlIdx: number, key: 'A' | 'B' | 'C') =>
    LEVELS[lvlIdx].variables.find((v) => v.key === key)?.initialValue ?? null;

  // LVL 01: NOT(0110) = 1001
  assert.equal(
    evaluateCircuit({
      nodes: [
        { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', x: 0, y: 0 },
        { id: 'g1', kind: 'gate', label: 'NOT-1', operator: 'NOT', x: 200, y: 0 },
        { id: 'target-OUT', kind: 'target', label: 'OUT', x: 400, y: 0 },
      ],
      wires: [
        { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
        { id: 'w2', fromNodeId: 'g1', toNodeId: 'target-OUT', toInputIndex: 0 },
      ],
      sourceValues: { A: getVarInit(0, 'A') },
      targetExpected: LEVELS[0].targetValue,
      bits: 4,
      inventory: LEVELS[0].inventory,
      mustUseAllGates: LEVELS[0].mustUseAllGates,
    }).isSolved,
    true
  );

  // LVL 05 (Sheffer NAND): 1101 NAND 0100 = 1011
  assert.equal(countOnes(0b0100n), 1);
  assert.equal(
    evaluateCircuit({
      nodes: [
        { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', x: 0, y: 0 },
        { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', x: 0, y: 100 },
        { id: 'g1', kind: 'gate', label: 'NAND-1', operator: 'NAND', x: 200, y: 50 },
        { id: 'target-OUT', kind: 'target', label: 'OUT', x: 400, y: 50 },
      ],
      wires: [
        { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
        { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
        { id: 'w3', fromNodeId: 'g1', toNodeId: 'target-OUT', toInputIndex: 0 },
      ],
      sourceValues: { A: getVarInit(4, 'A'), B: 0b0100n },
      targetExpected: LEVELS[4].targetValue,
      bits: 4,
      inventory: LEVELS[4].inventory,
      mustUseAllGates: LEVELS[4].mustUseAllGates,
    }).isSolved,
    true
  );

  // LVL 06 (Locked Mask): NOT(A AND B) = NOT(1010 & 1100) = NOT(1000) = 0111
  assert.equal(
    evaluateCircuit({
      nodes: [
        { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', x: 0, y: 0 },
        { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', x: 0, y: 100 },
        { id: 'g1', kind: 'gate', label: 'AND-1', operator: 'AND', x: 200, y: 50 },
        { id: 'g2', kind: 'gate', label: 'NOT-1', operator: 'NOT', x: 400, y: 50 },
        { id: 'target-OUT', kind: 'target', label: 'OUT', x: 600, y: 50 },
      ],
      wires: [
        { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
        { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
        { id: 'w3', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 0 },
        { id: 'w4', fromNodeId: 'g2', toNodeId: 'target-OUT', toInputIndex: 0 },
      ],
      sourceValues: { A: getVarInit(5, 'A'), B: getVarInit(5, 'B') },
      targetExpected: LEVELS[5].targetValue,
      bits: 4,
      inventory: LEVELS[5].inventory,
      mustUseAllGates: LEVELS[5].mustUseAllGates,
    }).isSolved,
    true
  );

  // LVL 07 (Three-Way Bus): (A AND B) OR C = (1010 & 1100) | 0011 = 1011
  assert.equal(
    evaluateCircuit({
      nodes: [
        { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', x: 0, y: 0 },
        { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', x: 0, y: 100 },
        { id: 'source-C', kind: 'source', label: 'C', sourceKey: 'C', x: 0, y: 200 },
        { id: 'g1', kind: 'gate', label: 'AND-1', operator: 'AND', x: 200, y: 50 },
        { id: 'g2', kind: 'gate', label: 'OR-1', operator: 'OR', x: 400, y: 100 },
        { id: 'target-OUT', kind: 'target', label: 'OUT', x: 600, y: 100 },
      ],
      wires: [
        { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
        { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
        { id: 'w3', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 0 },
        { id: 'w4', fromNodeId: 'source-C', toNodeId: 'g2', toInputIndex: 1 },
        { id: 'w5', fromNodeId: 'g2', toNodeId: 'target-OUT', toInputIndex: 0 },
      ],
      sourceValues: {
        A: getVarInit(6, 'A'),
        B: getVarInit(6, 'B'),
        C: getVarInit(6, 'C'),
      },
      targetExpected: LEVELS[6].targetValue,
      bits: 4,
      inventory: LEVELS[6].inventory,
      mustUseAllGates: LEVELS[6].mustUseAllGates,
    }).isSolved,
    true
  );

  // LVL 08 (Signal Filter): (A XOR B) AND (NOT C) = 1000
  assert.equal(
    evaluateCircuit({
      nodes: [
        { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', x: 0, y: 0 },
        { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', x: 0, y: 100 },
        { id: 'source-C', kind: 'source', label: 'C', sourceKey: 'C', x: 0, y: 200 },
        { id: 'g1', kind: 'gate', label: 'XOR-1', operator: 'XOR', x: 200, y: 50 },
        { id: 'g2', kind: 'gate', label: 'NOT-1', operator: 'NOT', x: 200, y: 200 },
        { id: 'g3', kind: 'gate', label: 'AND-1', operator: 'AND', x: 400, y: 120 },
        { id: 'target-OUT', kind: 'target', label: 'OUT', x: 600, y: 120 },
      ],
      wires: [
        { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
        { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
        { id: 'w3', fromNodeId: 'source-C', toNodeId: 'g2', toInputIndex: 0 },
        { id: 'w4', fromNodeId: 'g1', toNodeId: 'g3', toInputIndex: 0 },
        { id: 'w5', fromNodeId: 'g2', toNodeId: 'g3', toInputIndex: 1 },
        { id: 'w6', fromNodeId: 'g3', toNodeId: 'target-OUT', toInputIndex: 0 },
      ],
      sourceValues: {
        A: getVarInit(7, 'A'),
        B: getVarInit(7, 'B'),
        C: getVarInit(7, 'C'),
      },
      targetExpected: LEVELS[7].targetValue,
      bits: 4,
      inventory: LEVELS[7].inventory,
      mustUseAllGates: LEVELS[7].mustUseAllGates,
    }).isSolved,
    true
  );

  // LVL 09 (NOR Injection): (A NOR B) OR C = 1010
  assert.equal(countOnes(0b1000n), 1);
  assert.equal(
    evaluateCircuit({
      nodes: [
        { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', x: 0, y: 0 },
        { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', x: 0, y: 100 },
        { id: 'source-C', kind: 'source', label: 'C', sourceKey: 'C', x: 0, y: 200 },
        { id: 'g1', kind: 'gate', label: 'NOR-1', operator: 'NOR', x: 200, y: 50 },
        { id: 'g2', kind: 'gate', label: 'OR-1', operator: 'OR', x: 400, y: 100 },
        { id: 'target-OUT', kind: 'target', label: 'OUT', x: 600, y: 100 },
      ],
      wires: [
        { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
        { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
        { id: 'w3', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 0 },
        { id: 'w4', fromNodeId: 'source-C', toNodeId: 'g2', toInputIndex: 1 },
        { id: 'w5', fromNodeId: 'g2', toNodeId: 'target-OUT', toInputIndex: 0 },
      ],
      sourceValues: {
        A: getVarInit(8, 'A'),
        B: getVarInit(8, 'B'),
        C: 0b1000n,
      },
      targetExpected: LEVELS[8].targetValue,
      bits: 4,
      inventory: LEVELS[8].inventory,
      mustUseAllGates: LEVELS[8].mustUseAllGates,
    }).isSolved,
    true
  );

  // LVL 10 (Ch.2 Boss — Logic Chain): (A IMP B) XOR C = 1101
  assert.equal(
    evaluateCircuit({
      nodes: [
        { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', x: 0, y: 0 },
        { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', x: 0, y: 100 },
        { id: 'source-C', kind: 'source', label: 'C', sourceKey: 'C', x: 0, y: 200 },
        { id: 'g1', kind: 'gate', label: 'IMP-1', operator: 'IMP', x: 200, y: 50 },
        { id: 'g2', kind: 'gate', label: 'XOR-1', operator: 'XOR', x: 400, y: 100 },
        { id: 'target-OUT', kind: 'target', label: 'OUT', x: 600, y: 100 },
      ],
      wires: [
        { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
        { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
        { id: 'w3', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 0 },
        { id: 'w4', fromNodeId: 'source-C', toNodeId: 'g2', toInputIndex: 1 },
        { id: 'w5', fromNodeId: 'g2', toNodeId: 'target-OUT', toInputIndex: 0 },
      ],
      sourceValues: {
        A: getVarInit(9, 'A'),
        B: getVarInit(9, 'B'),
        C: getVarInit(9, 'C'),
      },
      targetExpected: LEVELS[9].targetValue,
      bits: 4,
      inventory: LEVELS[9].inventory,
      mustUseAllGates: LEVELS[9].mustUseAllGates,
    }).isSolved,
    true
  );

  // LVL 11 (Sheffer's Inverter): Fan-out A to BOTH inputs of a single NAND -> ~A = 0101
  const r11 = evaluateCircuit({
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', x: 0, y: 0 },
      { id: 'g1', kind: 'gate', label: 'NAND-1', operator: 'NAND', x: 240, y: 0 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', x: 480, y: 0 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
    sourceValues: { A: getVarInit(10, 'A') },
    targetExpected: LEVELS[10].targetValue,
    bits: 4,
    inventory: LEVELS[10].inventory,
  });
  assert.equal(r11.isSolved, true);
  assert.equal(r11.targetValue, 0b0101n);

  // LVL 12 (Sheffer's AND): NAND(NAND(A, B), NAND(A, B)) = A & B = 1001
  const r12 = evaluateCircuit({
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', x: 0, y: 100 },
      { id: 'g1', kind: 'gate', label: 'NAND-1', operator: 'NAND', x: 240, y: 50 },
      { id: 'g2', kind: 'gate', label: 'NAND-2', operator: 'NAND', x: 480, y: 50 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', x: 720, y: 50 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 1 },
      { id: 'w5', fromNodeId: 'g2', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
    sourceValues: { A: getVarInit(11, 'A'), B: getVarInit(11, 'B') },
    targetExpected: LEVELS[11].targetValue,
    bits: 4,
    inventory: LEVELS[11].inventory,
    mustUseAllGates: LEVELS[11].mustUseAllGates,
  });
  assert.equal(r12.isSolved, true);
  assert.equal(r12.targetValue, 0b1001n);

  // LVL 13 (Peirce's OR): NOR(NOR(A, B), NOR(A, B)) = A | B = 1011
  const r13 = evaluateCircuit({
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', x: 0, y: 100 },
      { id: 'g1', kind: 'gate', label: 'NOR-1', operator: 'NOR', x: 240, y: 50 },
      { id: 'g2', kind: 'gate', label: 'NOR-2', operator: 'NOR', x: 480, y: 50 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', x: 720, y: 50 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 1 },
      { id: 'w5', fromNodeId: 'g2', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
    sourceValues: { A: getVarInit(12, 'A'), B: getVarInit(12, 'B') },
    targetExpected: LEVELS[12].targetValue,
    bits: 4,
    inventory: LEVELS[12].inventory,
    mustUseAllGates: LEVELS[12].mustUseAllGates,
  });
  assert.equal(r13.isSolved, true);
  assert.equal(r13.targetValue, 0b1011n);

  // LVL 14 (Faulty Output Port): XOR(1100, 1010) = 0110 RAW -> INVERT fault -> 1001 === TARGET
  const r14 = evaluateCircuit({
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', x: 0, y: 100 },
      { id: 'g1', kind: 'gate', label: 'XOR-1', operator: 'XOR', x: 240, y: 50 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', outputFault: 'INVERT', x: 480, y: 50 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
    sourceValues: { A: getVarInit(13, 'A'), B: getVarInit(13, 'B') },
    targetExpected: LEVELS[13].targetValue,
    bits: 4,
    inventory: LEVELS[13].inventory,
    outputFault: LEVELS[13].outputFault,
  });
  assert.equal(r14.targetRawValue, 0b0110n);
  assert.equal(r14.targetValue, 0b1001n);
  assert.equal(r14.isSolved, true);

  // LVL 15 (Ch.3 Boss — Universal XOR): 4-NAND XOR(1100, 1010) = 0110
  const r15 = evaluateCircuit({
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', x: 0, y: 200 },
      { id: 'g1', kind: 'gate', label: 'NAND-1', operator: 'NAND', x: 200, y: 100 },
      { id: 'g2', kind: 'gate', label: 'NAND-2', operator: 'NAND', x: 400, y: 20 },
      { id: 'g3', kind: 'gate', label: 'NAND-3', operator: 'NAND', x: 400, y: 180 },
      { id: 'g4', kind: 'gate', label: 'NAND-4', operator: 'NAND', x: 600, y: 100 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', x: 800, y: 100 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'source-A', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 1 },
      { id: 'w5', fromNodeId: 'g1', toNodeId: 'g3', toInputIndex: 0 },
      { id: 'w6', fromNodeId: 'source-B', toNodeId: 'g3', toInputIndex: 1 },
      { id: 'w7', fromNodeId: 'g2', toNodeId: 'g4', toInputIndex: 0 },
      { id: 'w8', fromNodeId: 'g3', toNodeId: 'g4', toInputIndex: 1 },
      { id: 'w9', fromNodeId: 'g4', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
    sourceValues: { A: getVarInit(14, 'A'), B: getVarInit(14, 'B') },
    targetExpected: LEVELS[14].targetValue,
    bits: 4,
    inventory: LEVELS[14].inventory,
    mustUseAllGates: LEVELS[14].mustUseAllGates,
  });
  assert.equal(r15.isSolved, true);
  assert.equal(r15.targetValue, 0b0110n);

  // LVL 16 (Byte Inverter Mask — 8-bit): A XOR (NOT B) = 0xCA ^ 0xF0 = 0x3A
  assert.equal(formatValue(0b10101100n, 'BIN', 8), '10101100');
  assert.equal(formatValue(0b10101100n, 'HEX', 8), 'AC');
  assert.equal(formatValue(0b00000011n, 'HEX', 8), '03');
  const lvl16 = LEVELS[15];
  const s16 = evaluateTestSuite({
    level: lvl16,
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 8, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 8, x: 0, y: 120 },
      { id: 'g1', kind: 'gate', label: 'NOT-1', operator: 'NOT', bits: 8, x: 240, y: 120 },
      { id: 'g2', kind: 'gate', label: 'XOR-1', operator: 'XOR', bits: 8, x: 460, y: 60 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 8, x: 700, y: 60 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-A', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 1 },
      { id: 'w4', fromNodeId: 'g2', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s16.isSolved, true);
  assert.equal(s16.testResults[0].result.targetValue, 0x3an);

  // LVL 17 (Multi-Test Bit Setter): B=0000 passes only TEST 3; B=0001 passes all 3
  const lvl17 = LEVELS[16];
  const nodes17: CircuitNode[] = [
    { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
    { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
    { id: 'g1', kind: 'gate', label: 'OR-1', operator: 'OR', bits: 4, x: 240, y: 60 },
    { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 480, y: 60 },
  ];
  const wires17: CircuitWire[] = [
    { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
    { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
    { id: 'w3', fromNodeId: 'g1', toNodeId: 'target-OUT', toInputIndex: 0 },
  ];
  const s17Partial = evaluateTestSuite({
    level: lvl17,
    editableValues: { B: 0b0000n },
    nodes: nodes17,
    wires: wires17,
  });
  assert.equal(s17Partial.passedCount, 1);
  assert.equal(s17Partial.testResults[0].passed, false);
  assert.equal(s17Partial.testResults[1].passed, false);
  assert.equal(s17Partial.testResults[2].passed, true);
  assert.equal(s17Partial.isSolved, false);

  const s17Solved = evaluateTestSuite({
    level: lvl17,
    editableValues: { B: 0b0001n },
    nodes: nodes17,
    wires: wires17,
  });
  assert.equal(s17Solved.passedCount, 3);
  assert.equal(s17Solved.allTestsPassed, true);
  assert.equal(s17Solved.isSolved, true);

  // LVL 18 (Multi-Test Middle Flip): B=0110 with XOR passes all 3 tests
  const lvl18 = LEVELS[17];
  const s18 = evaluateTestSuite({
    level: lvl18,
    editableValues: { B: 0b0110n },
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'g1', kind: 'gate', label: 'XOR-1', operator: 'XOR', bits: 4, x: 240, y: 60 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 480, y: 60 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s18.passedCount, 3);
  assert.equal(s18.isSolved, true);

  // LVL 19 (Half Adder — Dual Output + Multi-Test): SUM=A^B -> OUT1, CARRY=A&B -> OUT2
  const lvl19 = LEVELS[18];
  const s19 = evaluateTestSuite({
    level: lvl19,
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'g1', kind: 'gate', label: 'XOR-1', operator: 'XOR', bits: 4, x: 240, y: 0 },
      { id: 'g2', kind: 'gate', label: 'AND-1', operator: 'AND', bits: 4, x: 240, y: 120 },
      { id: 'target-OUT1', kind: 'target', label: 'OUT 1 (SUM)', targetKey: 'OUT1', bits: 4, x: 480, y: 0 },
      { id: 'target-OUT2', kind: 'target', label: 'OUT 2 (CARRY)', targetKey: 'OUT2', bits: 4, x: 480, y: 120 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'source-A', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'source-B', toNodeId: 'g2', toInputIndex: 1 },
      { id: 'w5', fromNodeId: 'g1', toNodeId: 'target-OUT1', toInputIndex: 0 },
      { id: 'w6', fromNodeId: 'g2', toNodeId: 'target-OUT2', toInputIndex: 0 },
    ],
  });
  assert.equal(s19.passedCount, 3);
  assert.equal(s19.allGatesConnectedToOut, true);
  assert.equal(s19.isSolved, true);

  // LVL 20 (Ch.4 Boss — Byte Splitter — 8-bit, Dual Output + Multi-Test)
  const lvl20 = LEVELS[19];
  const s20 = evaluateTestSuite({
    level: lvl20,
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 8, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 8, x: 0, y: 120 },
      { id: 'g1', kind: 'gate', label: 'AND-1', operator: 'AND', bits: 8, x: 260, y: 0 },
      { id: 'g2', kind: 'gate', label: 'NOT-1', operator: 'NOT', bits: 8, x: 260, y: 120 },
      { id: 'g3', kind: 'gate', label: 'AND-2', operator: 'AND', bits: 8, x: 480, y: 120 },
      { id: 'target-OUT1', kind: 'target', label: 'OUT 1 (LOW)', targetKey: 'OUT1', bits: 8, x: 720, y: 0 },
      { id: 'target-OUT2', kind: 'target', label: 'OUT 2 (HIGH)', targetKey: 'OUT2', bits: 8, x: 720, y: 120 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'source-B', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'source-A', toNodeId: 'g3', toInputIndex: 0 },
      { id: 'w5', fromNodeId: 'g2', toNodeId: 'g3', toInputIndex: 1 },
      { id: 'w6', fromNodeId: 'g1', toNodeId: 'target-OUT1', toInputIndex: 0 },
      { id: 'w7', fromNodeId: 'g3', toNodeId: 'target-OUT2', toInputIndex: 0 },
    ],
  });
  assert.equal(s20.passedCount, 2);
  assert.equal(s20.testResults[0].result.targetValues.OUT1, 0x0cn);
  assert.equal(s20.testResults[0].result.targetValues.OUT2, 0xa0n);
  assert.equal(s20.testResults[1].result.targetValues.OUT1, 0x03n);
  assert.equal(s20.testResults[1].result.targetValues.OUT2, 0xf0n);
  assert.equal(s20.isSolved, true);

  // LVL 21 (Bitwise Equality): NOT(A XOR B)
  const s21 = evaluateTestSuite({
    level: LEVELS[20],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'g1', kind: 'gate', label: 'XOR-1', operator: 'XOR', bits: 4, x: 240, y: 60 },
      { id: 'g2', kind: 'gate', label: 'NOT-1', operator: 'NOT', bits: 4, x: 460, y: 60 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 680, y: 60 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'g2', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s21.passedCount, 3);
  assert.equal(s21.isSolved, true);

  // LVL 22 (Reverse Implication): IMP(B, A) = ~B | A
  const s22 = evaluateTestSuite({
    level: LEVELS[21],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'g1', kind: 'gate', label: 'IMP-1', operator: 'IMP', bits: 4, x: 240, y: 60 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 480, y: 60 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s22.passedCount, 3);
  assert.equal(s22.isSolved, true);

  // LVL 23 (Selective Clear): A AND (NOT B)
  const s23 = evaluateTestSuite({
    level: LEVELS[22],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'g1', kind: 'gate', label: 'NOT-1', operator: 'NOT', bits: 4, x: 240, y: 120 },
      { id: 'g2', kind: 'gate', label: 'AND-1', operator: 'AND', bits: 4, x: 460, y: 60 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 680, y: 60 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-A', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 1 },
      { id: 'w4', fromNodeId: 'g2', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s23.passedCount, 3);
  assert.equal(s23.isSolved, true);

  // LVL 24 (Bitwise Multiplexer): (A AND C) OR (B AND (NOT C))
  const s24 = evaluateTestSuite({
    level: LEVELS[23],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 100 },
      { id: 'source-C', kind: 'source', label: 'C', sourceKey: 'C', bits: 4, x: 0, y: 200 },
      { id: 'g1', kind: 'gate', label: 'AND-1', operator: 'AND', bits: 4, x: 220, y: 0 },
      { id: 'g2', kind: 'gate', label: 'NOT-1', operator: 'NOT', bits: 4, x: 220, y: 200 },
      { id: 'g3', kind: 'gate', label: 'AND-2', operator: 'AND', bits: 4, x: 420, y: 120 },
      { id: 'g4', kind: 'gate', label: 'OR-1', operator: 'OR', bits: 4, x: 620, y: 60 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 820, y: 60 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-C', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'source-C', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'source-B', toNodeId: 'g3', toInputIndex: 0 },
      { id: 'w5', fromNodeId: 'g2', toNodeId: 'g3', toInputIndex: 1 },
      { id: 'w6', fromNodeId: 'g1', toNodeId: 'g4', toInputIndex: 0 },
      { id: 'w7', fromNodeId: 'g3', toNodeId: 'g4', toInputIndex: 1 },
      { id: 'w8', fromNodeId: 'g4', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s24.passedCount, 3);
  assert.equal(s24.isSolved, true);

  // LVL 25 (Ch.5 Boss — Faulty Dual Decoder): OUT1 = A XOR B, OUT2 (INVERT fault) = ~(A NAND B) = A AND B
  const s25 = evaluateTestSuite({
    level: LEVELS[24],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 8, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 8, x: 0, y: 120 },
      { id: 'g1', kind: 'gate', label: 'XOR-1', operator: 'XOR', bits: 8, x: 260, y: 0 },
      { id: 'g2', kind: 'gate', label: 'NAND-1', operator: 'NAND', bits: 8, x: 260, y: 120 },
      { id: 'target-OUT1', kind: 'target', label: 'OUT 1 (DIFF)', targetKey: 'OUT1', bits: 8, x: 540, y: 0 },
      { id: 'target-OUT2', kind: 'target', label: 'OUT 2 (MASK)', targetKey: 'OUT2', bits: 8, outputFault: 'INVERT', x: 540, y: 120 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'source-A', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'source-B', toNodeId: 'g2', toInputIndex: 1 },
      { id: 'w5', fromNodeId: 'g1', toNodeId: 'target-OUT1', toInputIndex: 0 },
      { id: 'w6', fromNodeId: 'g2', toNodeId: 'target-OUT2', toInputIndex: 0 },
    ],
  });
  assert.equal(s25.passedCount, 2);
  assert.equal(s25.isSolved, true);

  // LVL 26 (Fast Multiply x2): SHL(A)
  const s26 = evaluateTestSuite({
    level: LEVELS[25],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'g1', kind: 'gate', label: 'SHL-1', operator: 'SHL', bits: 4, x: 240, y: 0 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 480, y: 0 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'g1', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s26.passedCount, 3);
  assert.equal(s26.isSolved, true);

  // LVL 27 (Integer Divide /2): SHR(A)
  const s27 = evaluateTestSuite({
    level: LEVELS[26],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'g1', kind: 'gate', label: 'SHR-1', operator: 'SHR', bits: 4, x: 240, y: 0 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 480, y: 0 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'g1', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s27.passedCount, 3);
  assert.equal(s27.isSolved, true);

  // LVL 28 (Make Even): SHL(SHR(A)) with mustUseAllGates
  const s28 = evaluateTestSuite({
    level: LEVELS[27],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'g1', kind: 'gate', label: 'SHR-1', operator: 'SHR', bits: 4, x: 220, y: 0 },
      { id: 'g2', kind: 'gate', label: 'SHL-1', operator: 'SHL', bits: 4, x: 440, y: 0 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 660, y: 0 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w3', fromNodeId: 'g2', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s28.passedCount, 3);
  assert.equal(s28.isSolved, true);

  // LVL 29 (Gray Code Encoder): A XOR (A >> 1) with mustUseAllGates
  const s29 = evaluateTestSuite({
    level: LEVELS[28],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'g1', kind: 'gate', label: 'SHR-1', operator: 'SHR', bits: 4, x: 220, y: 100 },
      { id: 'g2', kind: 'gate', label: 'XOR-1', operator: 'XOR', bits: 4, x: 440, y: 40 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 660, y: 40 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-A', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 1 },
      { id: 'w4', fromNodeId: 'g2', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s29.passedCount, 3);
  assert.equal(s29.isSolved, true);

  // LVL 30 (Ch.6 Boss — Circular Rotate Left): (A << 1) | (A >> 3) using SHL(x1), SHR(x3), OR(x1)
  const s30 = evaluateTestSuite({
    level: LEVELS[29],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 100 },
      { id: 'g1', kind: 'gate', label: 'SHL-1', operator: 'SHL', bits: 4, x: 240, y: 0 },
      { id: 'g2', kind: 'gate', label: 'SHR-1', operator: 'SHR', bits: 4, x: 220, y: 180 },
      { id: 'g3', kind: 'gate', label: 'SHR-2', operator: 'SHR', bits: 4, x: 420, y: 180 },
      { id: 'g4', kind: 'gate', label: 'SHR-3', operator: 'SHR', bits: 4, x: 620, y: 180 },
      { id: 'g5', kind: 'gate', label: 'OR-1', operator: 'OR', bits: 4, x: 840, y: 100 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 1060, y: 100 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-A', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w3', fromNodeId: 'g2', toNodeId: 'g3', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'g3', toNodeId: 'g4', toInputIndex: 0 },
      { id: 'w5', fromNodeId: 'g1', toNodeId: 'g5', toInputIndex: 0 },
      { id: 'w6', fromNodeId: 'g4', toNodeId: 'g5', toInputIndex: 1 },
      { id: 'w7', fromNodeId: 'g5', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s30.passedCount, 3);
  assert.equal(s30.allGatesPlaced, true);
  assert.equal(s30.allGatesConnectedToOut, true);
  assert.equal(s30.isSolved, true);

  // LVL 31 (Build ADD: 2-Bit Adder): (A XOR B) XOR ((A AND B) << 1)
  const s31 = evaluateTestSuite({
    level: LEVELS[30],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 2, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 2, x: 0, y: 120 },
      { id: 'g1', kind: 'gate', label: 'XOR-1', operator: 'XOR', bits: 2, x: 220, y: 0 },
      { id: 'g2', kind: 'gate', label: 'AND-1', operator: 'AND', bits: 2, x: 220, y: 120 },
      { id: 'g3', kind: 'gate', label: 'SHL-1', operator: 'SHL', bits: 2, x: 420, y: 120 },
      { id: 'g4', kind: 'gate', label: 'XOR-2', operator: 'XOR', bits: 2, x: 640, y: 60 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 2, x: 860, y: 60 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'source-A', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'source-B', toNodeId: 'g2', toInputIndex: 1 },
      { id: 'w5', fromNodeId: 'g2', toNodeId: 'g3', toInputIndex: 0 },
      { id: 'w6', fromNodeId: 'g1', toNodeId: 'g4', toInputIndex: 0 },
      { id: 'w7', fromNodeId: 'g3', toNodeId: 'g4', toInputIndex: 1 },
      { id: 'w8', fromNodeId: 'g4', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s31.passedCount, 4);
  assert.equal(s31.isSolved, true);

  // LVL 32 (Build ADD: 3-Bit Cascade): 3-stage carry propagation using XOR(x3), AND(x2), SHL(x2)
  const s32 = evaluateTestSuite({
    level: LEVELS[31],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 3, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 3, x: 0, y: 120 },
      { id: 'x1', kind: 'gate', label: 'XOR-1', operator: 'XOR', bits: 3, x: 200, y: 0 },
      { id: 'a1', kind: 'gate', label: 'AND-1', operator: 'AND', bits: 3, x: 200, y: 120 },
      { id: 's1', kind: 'gate', label: 'SHL-1', operator: 'SHL', bits: 3, x: 380, y: 120 },
      { id: 'x2', kind: 'gate', label: 'XOR-2', operator: 'XOR', bits: 3, x: 560, y: 0 },
      { id: 'a2', kind: 'gate', label: 'AND-2', operator: 'AND', bits: 3, x: 560, y: 120 },
      { id: 's2', kind: 'gate', label: 'SHL-2', operator: 'SHL', bits: 3, x: 740, y: 120 },
      { id: 'x3', kind: 'gate', label: 'XOR-3', operator: 'XOR', bits: 3, x: 920, y: 60 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 3, x: 1120, y: 60 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'x1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'x1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'source-A', toNodeId: 'a1', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'source-B', toNodeId: 'a1', toInputIndex: 1 },
      { id: 'w5', fromNodeId: 'a1', toNodeId: 's1', toInputIndex: 0 },
      { id: 'w6', fromNodeId: 'x1', toNodeId: 'x2', toInputIndex: 0 },
      { id: 'w7', fromNodeId: 's1', toNodeId: 'x2', toInputIndex: 1 },
      { id: 'w8', fromNodeId: 'x1', toNodeId: 'a2', toInputIndex: 0 },
      { id: 'w9', fromNodeId: 's1', toNodeId: 'a2', toInputIndex: 1 },
      { id: 'w10', fromNodeId: 'a2', toNodeId: 's2', toInputIndex: 0 },
      { id: 'w11', fromNodeId: 'x2', toNodeId: 'x3', toInputIndex: 0 },
      { id: 'w12', fromNodeId: 's2', toNodeId: 'x3', toInputIndex: 1 },
      { id: 'w13', fromNodeId: 'x3', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s32.passedCount, 3);
  assert.equal(s32.isSolved, true);

  // LVL 33 (ALU Unlocked: Difference): SUB(A, B)
  const s33 = evaluateTestSuite({
    level: LEVELS[32],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'g1', kind: 'gate', label: 'SUB-1', operator: 'SUB', bits: 4, x: 240, y: 60 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 480, y: 60 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s33.passedCount, 3);
  assert.equal(s33.isSolved, true);

  // LVL 34 (Multiply & Scale): SHL(MUL(A, B))
  const s34 = evaluateTestSuite({
    level: LEVELS[33],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'g1', kind: 'gate', label: 'MUL-1', operator: 'MUL', bits: 4, x: 220, y: 60 },
      { id: 'g2', kind: 'gate', label: 'SHL-1', operator: 'SHL', bits: 4, x: 440, y: 60 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 660, y: 60 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'g2', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s34.passedCount, 3);
  assert.equal(s34.isSolved, true);

  // LVL 35 (Ch.7 Boss — Three-Register Formula): (A + B) / C in 8-bit
  const s35 = evaluateTestSuite({
    level: LEVELS[34],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 8, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 8, x: 0, y: 120 },
      { id: 'source-C', kind: 'source', label: 'C', sourceKey: 'C', bits: 8, x: 0, y: 240 },
      { id: 'g1', kind: 'gate', label: 'ADD-1', operator: 'ADD', bits: 8, x: 240, y: 60 },
      { id: 'g2', kind: 'gate', label: 'DIV-1', operator: 'DIV', bits: 8, x: 480, y: 140 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 8, x: 720, y: 140 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'source-C', toNodeId: 'g2', toInputIndex: 1 },
      { id: 'w5', fromNodeId: 'g2', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s35.passedCount, 3);
  assert.equal(s35.isSolved, true);

  // LVL 36 (Sign Bit Detector — 4-bit Signed): A & B (B = 1000)
  assert.equal(LEVELS[35].signed, true);
  const s36 = evaluateTestSuite({
    level: LEVELS[35],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'g1', kind: 'gate', label: 'AND-1', operator: 'AND', bits: 4, x: 240, y: 60 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 480, y: 60 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s36.passedCount, 3);
  assert.equal(s36.isSolved, true);

  // LVL 37 (Two's Complement Negation — 4-bit Signed): (~A) + B (B = 0001)
  assert.equal(LEVELS[36].signed, true);
  const s37 = evaluateTestSuite({
    level: LEVELS[36],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'g1', kind: 'gate', label: 'NOT-1', operator: 'NOT', bits: 4, x: 220, y: 0 },
      { id: 'g2', kind: 'gate', label: 'ADD-1', operator: 'ADD', bits: 4, x: 440, y: 60 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 660, y: 60 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w3', fromNodeId: 'source-B', toNodeId: 'g2', toInputIndex: 1 },
      { id: 'w4', fromNodeId: 'g2', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s37.passedCount, 3);
  assert.equal(s37.isSolved, true);

  // LVL 38 (Signed Overflow — 4-bit Signed, editable B maxOnes=1): A + 1
  assert.equal(LEVELS[37].signed, true);
  const s38 = evaluateTestSuite({
    level: LEVELS[37],
    editableValues: { B: 0b0001n },
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'g1', kind: 'gate', label: 'ADD-1', operator: 'ADD', bits: 4, x: 240, y: 60 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 480, y: 60 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s38.passedCount, 3);
  assert.equal(s38.isSolved, true);

  // LVL 39 (Subtract via Addition — 4-bit Signed): A + (~B + C) where C = 0001
  assert.equal(LEVELS[38].signed, true);
  const s39 = evaluateTestSuite({
    level: LEVELS[38],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'source-C', kind: 'source', label: 'C', sourceKey: 'C', bits: 4, x: 0, y: 240 },
      { id: 'g1', kind: 'gate', label: 'NOT-1', operator: 'NOT', bits: 4, x: 220, y: 120 },
      { id: 'g2', kind: 'gate', label: 'ADD-1', operator: 'ADD', bits: 4, x: 440, y: 180 },
      { id: 'g3', kind: 'gate', label: 'ADD-2', operator: 'ADD', bits: 4, x: 660, y: 90 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 880, y: 90 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w3', fromNodeId: 'source-C', toNodeId: 'g2', toInputIndex: 1 },
      { id: 'w4', fromNodeId: 'source-A', toNodeId: 'g3', toInputIndex: 0 },
      { id: 'w5', fromNodeId: 'g2', toNodeId: 'g3', toInputIndex: 1 },
      { id: 'w6', fromNodeId: 'g3', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s39.passedCount, 3);
  assert.equal(s39.isSolved, true);

  // LVL 40 (Ch.8 Boss — Signed Sum & Mirror — 8-bit Signed Dual Output):
  // OUT1 = A + B, OUT2 = ~(A + B) + C (C = 1)
  assert.equal(LEVELS[39].signed, true);
  const s40 = evaluateTestSuite({
    level: LEVELS[39],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 8, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 8, x: 0, y: 120 },
      { id: 'source-C', kind: 'source', label: 'C', sourceKey: 'C', bits: 8, x: 0, y: 240 },
      { id: 'g1', kind: 'gate', label: 'ADD-1', operator: 'ADD', bits: 8, x: 220, y: 60 },
      { id: 'g2', kind: 'gate', label: 'NOT-1', operator: 'NOT', bits: 8, x: 440, y: 140 },
      { id: 'g3', kind: 'gate', label: 'ADD-2', operator: 'ADD', bits: 8, x: 660, y: 200 },
      { id: 'target-OUT1', kind: 'target', label: 'OUT 1 (SUM)', targetKey: 'OUT1', bits: 8, x: 880, y: 60 },
      { id: 'target-OUT2', kind: 'target', label: 'OUT 2 (NEG)', targetKey: 'OUT2', bits: 8, x: 880, y: 200 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'target-OUT1', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w5', fromNodeId: 'g2', toNodeId: 'g3', toInputIndex: 0 },
      { id: 'w6', fromNodeId: 'source-C', toNodeId: 'g3', toInputIndex: 1 },
      { id: 'w7', fromNodeId: 'g3', toNodeId: 'target-OUT2', toInputIndex: 0 },
    ],
  });
  assert.equal(s40.passedCount, 3);
  assert.equal(s40.isSolved, true);

  // LVL 41 (De Morgan's Shortcut — 4-bit, maxDepth: 1)
  // First verify the slow 2-tick solution (~A | ~B) passes all tests BUT triggers timingViolated!
  assert.equal(LEVELS[40].maxDepth, 1);
  const s41Slow = evaluateTestSuite({
    level: LEVELS[40],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'g1', kind: 'gate', label: 'NOT-1', operator: 'NOT', bits: 4, x: 200, y: 0 },
      { id: 'g2', kind: 'gate', label: 'NOT-2', operator: 'NOT', bits: 4, x: 200, y: 120 },
      { id: 'g3', kind: 'gate', label: 'OR-1', operator: 'OR', bits: 4, x: 420, y: 60 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 640, y: 60 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'g3', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'g2', toNodeId: 'g3', toInputIndex: 1 },
      { id: 'w5', fromNodeId: 'g3', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s41Slow.allTestsPassed, true);
  assert.equal(s41Slow.nodeDepths['source-A'], 0);
  assert.equal(s41Slow.nodeDepths['g1'], 1);
  assert.equal(s41Slow.nodeDepths['g3'], 2);
  assert.equal(s41Slow.currentDelay, 2);
  assert.equal(s41Slow.timingViolated, true);
  assert.equal(s41Slow.isSolved, false);

  // Fast 1-tick De Morgan solution: NAND(A, B)
  const s41Fast = evaluateTestSuite({
    level: LEVELS[40],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'g1', kind: 'gate', label: 'NAND-1', operator: 'NAND', bits: 4, x: 240, y: 60 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 480, y: 60 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s41Fast.passedCount, 3);
  assert.equal(s41Fast.currentDelay, 1);
  assert.equal(s41Fast.timingViolated, false);
  assert.equal(s41Fast.isSolved, true);

  // LVL 42 (De Morgan's NOR — 4-bit, maxDepth: 1): NOR(A, B)
  assert.equal(LEVELS[41].maxDepth, 1);
  const s42 = evaluateTestSuite({
    level: LEVELS[41],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'g1', kind: 'gate', label: 'NOR-1', operator: 'NOR', bits: 4, x: 240, y: 60 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 480, y: 60 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s42.passedCount, 3);
  assert.equal(s42.currentDelay, 1);
  assert.equal(s42.isSolved, true);

  // LVL 43 (Parallel Adder Tree — 4-bit, maxDepth: 2): SHL(A) + ADD(B, C)
  assert.equal(LEVELS[42].maxDepth, 2);
  const s43Slow = evaluateTestSuite({
    level: LEVELS[42],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'source-C', kind: 'source', label: 'C', sourceKey: 'C', bits: 4, x: 0, y: 240 },
      { id: 'g1', kind: 'gate', label: 'SHL-1', operator: 'SHL', bits: 4, x: 200, y: 0 },
      { id: 'g2', kind: 'gate', label: 'ADD-1', operator: 'ADD', bits: 4, x: 400, y: 60 },
      { id: 'g3', kind: 'gate', label: 'ADD-2', operator: 'ADD', bits: 4, x: 600, y: 140 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 820, y: 140 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w3', fromNodeId: 'source-B', toNodeId: 'g2', toInputIndex: 1 },
      { id: 'w4', fromNodeId: 'g2', toNodeId: 'g3', toInputIndex: 0 },
      { id: 'w5', fromNodeId: 'source-C', toNodeId: 'g3', toInputIndex: 1 },
      { id: 'w6', fromNodeId: 'g3', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s43Slow.allTestsPassed, true);
  assert.equal(s43Slow.currentDelay, 3);
  assert.equal(s43Slow.timingViolated, true);
  assert.equal(s43Slow.isSolved, false);

  const s43Fast = evaluateTestSuite({
    level: LEVELS[42],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'source-C', kind: 'source', label: 'C', sourceKey: 'C', bits: 4, x: 0, y: 240 },
      { id: 'g1', kind: 'gate', label: 'SHL-1', operator: 'SHL', bits: 4, x: 200, y: 0 },
      { id: 'g2', kind: 'gate', label: 'ADD-1', operator: 'ADD', bits: 4, x: 200, y: 180 },
      { id: 'g3', kind: 'gate', label: 'ADD-2', operator: 'ADD', bits: 4, x: 440, y: 90 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 660, y: 90 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w3', fromNodeId: 'source-C', toNodeId: 'g2', toInputIndex: 1 },
      { id: 'w4', fromNodeId: 'g1', toNodeId: 'g3', toInputIndex: 0 },
      { id: 'w5', fromNodeId: 'g2', toNodeId: 'g3', toInputIndex: 1 },
      { id: 'w6', fromNodeId: 'g3', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s43Fast.passedCount, 3);
  assert.equal(s43Fast.currentDelay, 2);
  assert.equal(s43Fast.timingViolated, false);
  assert.equal(s43Fast.isSolved, true);

  // LVL 44 (Compressed Pipeline — 4-bit, maxDepth: 2): NAND(IMP(A, B), C)
  assert.equal(LEVELS[43].maxDepth, 2);
  const s44 = evaluateTestSuite({
    level: LEVELS[43],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'source-C', kind: 'source', label: 'C', sourceKey: 'C', bits: 4, x: 0, y: 240 },
      { id: 'g1', kind: 'gate', label: 'IMP-1', operator: 'IMP', bits: 4, x: 220, y: 60 },
      { id: 'g2', kind: 'gate', label: 'NAND-1', operator: 'NAND', bits: 4, x: 460, y: 140 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 700, y: 140 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'source-C', toNodeId: 'g2', toInputIndex: 1 },
      { id: 'w5', fromNodeId: 'g2', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s44.passedCount, 3);
  assert.equal(s44.currentDelay, 2);
  assert.equal(s44.isSolved, true);

  // LVL 45 (Ch.9 Boss — Dual Critical Path — 8-bit, Dual Output, maxDepth: 2, mustUseAllGates)
  assert.equal(LEVELS[44].maxDepth, 2);
  const s45 = evaluateTestSuite({
    level: LEVELS[44],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 8, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 8, x: 0, y: 120 },
      { id: 'source-C', kind: 'source', label: 'C', sourceKey: 'C', bits: 8, x: 0, y: 240 },
      { id: 'g1', kind: 'gate', label: 'XOR-1', operator: 'XOR', bits: 8, x: 220, y: 0 },
      { id: 'g2', kind: 'gate', label: 'NOT-1', operator: 'NOT', bits: 8, x: 220, y: 120 },
      { id: 'g3', kind: 'gate', label: 'AND-1', operator: 'AND', bits: 8, x: 460, y: 60 },
      { id: 'g4', kind: 'gate', label: 'ADD-1', operator: 'ADD', bits: 8, x: 220, y: 240 },
      { id: 'g5', kind: 'gate', label: 'SHR-1', operator: 'SHR', bits: 8, x: 460, y: 240 },
      { id: 'target-OUT1', kind: 'target', label: 'OUT 1 (FILTER)', targetKey: 'OUT1', bits: 8, x: 700, y: 60 },
      { id: 'target-OUT2', kind: 'target', label: 'OUT 2 (AVG)', targetKey: 'OUT2', bits: 8, x: 700, y: 240 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'source-C', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'g1', toNodeId: 'g3', toInputIndex: 0 },
      { id: 'w5', fromNodeId: 'g2', toNodeId: 'g3', toInputIndex: 1 },
      { id: 'w6', fromNodeId: 'g3', toNodeId: 'target-OUT1', toInputIndex: 0 },
      { id: 'w7', fromNodeId: 'source-A', toNodeId: 'g4', toInputIndex: 0 },
      { id: 'w8', fromNodeId: 'source-B', toNodeId: 'g4', toInputIndex: 1 },
      { id: 'w9', fromNodeId: 'g4', toNodeId: 'g5', toInputIndex: 0 },
      { id: 'w10', fromNodeId: 'g5', toNodeId: 'target-OUT2', toInputIndex: 0 },
    ],
  });
  assert.equal(s45.passedCount, 2);
  assert.equal(s45.currentDelay, 2);
  assert.equal(s45.timingViolated, false);
  assert.equal(s45.missingMandatoryGates, false);
  assert.equal(s45.isSolved, true);

  // LVL 46 (Black Box Probe): Mystery NAND + NOT -> A AND B across all 3 tests
  const lvl46 = LEVELS[45];
  assert.equal(lvl46.preplacedGates?.[0].hiddenOperator, 'NAND');
  const s46 = evaluateTestSuite({
    level: lvl46,
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'mystery-m1', kind: 'gate', label: '???', operator: 'NAND', locked: true, mystery: true, bits: 4, x: 340, y: 180 },
      { id: 'g1', kind: 'gate', label: 'NOT-1', operator: 'NOT', bits: 4, x: 560, y: 180 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 800, y: 180 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'mystery-m1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'mystery-m1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'mystery-m1', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'g1', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s46.passedCount, 3);
  assert.equal(s46.currentDelay, 2);
  assert.equal(s46.isSolved, true);

  // LVL 47 (Reverse Engineering): Mystery OR + NAND + AND -> A XOR B across all 3 tests
  const lvl47 = LEVELS[46];
  assert.equal(lvl47.preplacedGates?.[0].hiddenOperator, 'OR');
  const s47 = evaluateTestSuite({
    level: lvl47,
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'mystery-m2', kind: 'gate', label: '???', operator: 'OR', locked: true, mystery: true, bits: 4, x: 340, y: 144 },
      { id: 'g1', kind: 'gate', label: 'NAND-1', operator: 'NAND', bits: 4, x: 340, y: 280 },
      { id: 'g2', kind: 'gate', label: 'AND-1', operator: 'AND', bits: 4, x: 560, y: 200 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 800, y: 200 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'mystery-m2', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'mystery-m2', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w5', fromNodeId: 'mystery-m2', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w6', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 1 },
      { id: 'w7', fromNodeId: 'g2', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s47.passedCount, 3);
  assert.equal(s47.currentDelay, 2);
  assert.equal(s47.isSolved, true);

  // Verify locked mystery gates do NOT count toward stock inventory placement when mustUseAllGates is active
  const lockedIsolation = evaluateCircuit({
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'mystery-m', kind: 'gate', label: '???', operator: 'NOT', locked: true, mystery: true, bits: 4, x: 200, y: 0 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 400, y: 0 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'mystery-m', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'mystery-m', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
    sourceValues: { A: 0b0110n },
    targetExpected: 0b1001n,
    bits: 4,
    inventory: [{ type: 'NOT', count: 1 }],
    mustUseAllGates: true,
  });
  assert.equal(lockedIsolation.targetMatched, true);
  assert.equal(lockedIsolation.allGatesPlaced, false);
  assert.equal(lockedIsolation.remainingGateCount, 1);

  // LVL 48 (Change Detector — 8-bit, Dual Output, maxDepth 2): OUT1=(~A)&B, OUT2=A&(~B)
  const s48 = evaluateTestSuite({
    level: LEVELS[47],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 8, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 8, x: 0, y: 160 },
      { id: 'g1', kind: 'gate', label: 'NOT-1', operator: 'NOT', bits: 8, x: 240, y: 0 },
      { id: 'g2', kind: 'gate', label: 'NOT-2', operator: 'NOT', bits: 8, x: 240, y: 160 },
      { id: 'g3', kind: 'gate', label: 'AND-1', operator: 'AND', bits: 8, x: 480, y: 0 },
      { id: 'g4', kind: 'gate', label: 'AND-2', operator: 'AND', bits: 8, x: 480, y: 160 },
      { id: 'target-OUT1', kind: 'target', label: 'OUT 1 (RISE)', targetKey: 'OUT1', bits: 8, x: 740, y: 0 },
      { id: 'target-OUT2', kind: 'target', label: 'OUT 2 (FALL)', targetKey: 'OUT2', bits: 8, x: 740, y: 160 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'g3', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'source-B', toNodeId: 'g3', toInputIndex: 1 },
      { id: 'w5', fromNodeId: 'source-A', toNodeId: 'g4', toInputIndex: 0 },
      { id: 'w6', fromNodeId: 'g2', toNodeId: 'g4', toInputIndex: 1 },
      { id: 'w7', fromNodeId: 'g3', toNodeId: 'target-OUT1', toInputIndex: 0 },
      { id: 'w8', fromNodeId: 'g4', toNodeId: 'target-OUT2', toInputIndex: 0 },
    ],
  });
  assert.equal(s48.passedCount, 2);
  assert.equal(s48.currentDelay, 2);
  assert.equal(s48.timingViolated, false);
  assert.equal(s48.isSolved, true);

  // LVL 49 (Majority Voter — 3 inputs, maxDepth 3): (A&B) | (B&C) | (A&C)
  const s49 = evaluateTestSuite({
    level: LEVELS[48],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 4, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 4, x: 0, y: 120 },
      { id: 'source-C', kind: 'source', label: 'C', sourceKey: 'C', bits: 4, x: 0, y: 240 },
      { id: 'g1', kind: 'gate', label: 'AND-1', operator: 'AND', bits: 4, x: 240, y: 0 },
      { id: 'g2', kind: 'gate', label: 'AND-2', operator: 'AND', bits: 4, x: 240, y: 120 },
      { id: 'g3', kind: 'gate', label: 'AND-3', operator: 'AND', bits: 4, x: 240, y: 240 },
      { id: 'g4', kind: 'gate', label: 'OR-1', operator: 'OR', bits: 4, x: 460, y: 60 },
      { id: 'g5', kind: 'gate', label: 'OR-2', operator: 'OR', bits: 4, x: 680, y: 140 },
      { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', bits: 4, x: 900, y: 140 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'source-B', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'source-C', toNodeId: 'g2', toInputIndex: 1 },
      { id: 'w5', fromNodeId: 'source-A', toNodeId: 'g3', toInputIndex: 0 },
      { id: 'w6', fromNodeId: 'source-C', toNodeId: 'g3', toInputIndex: 1 },
      { id: 'w7', fromNodeId: 'g1', toNodeId: 'g4', toInputIndex: 0 },
      { id: 'w8', fromNodeId: 'g2', toNodeId: 'g4', toInputIndex: 1 },
      { id: 'w9', fromNodeId: 'g4', toNodeId: 'g5', toInputIndex: 0 },
      { id: 'w10', fromNodeId: 'g3', toNodeId: 'g5', toInputIndex: 1 },
      { id: 'w11', fromNodeId: 'g5', toNodeId: 'target-OUT', toInputIndex: 0 },
    ],
  });
  assert.equal(s49.passedCount, 3);
  assert.equal(s49.currentDelay, 3);
  assert.equal(s49.timingViolated, false);
  assert.equal(s49.isSolved, true);

  // LVL 50 (GRAND FINALE: 16-Bit ALU Router — 16-bit, Dual Output, maxDepth 2, Faulty OUT2, mustUseAllGates)
  const s50 = evaluateTestSuite({
    level: LEVELS[49],
    editableValues: {},
    nodes: [
      { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', bits: 16, x: 0, y: 0 },
      { id: 'source-B', kind: 'source', label: 'B', sourceKey: 'B', bits: 16, x: 0, y: 120 },
      { id: 'source-C', kind: 'source', label: 'C', sourceKey: 'C', bits: 16, x: 0, y: 240 },
      { id: 'g1', kind: 'gate', label: 'ADD-1', operator: 'ADD', bits: 16, x: 320, y: 0 },
      { id: 'g2', kind: 'gate', label: 'AND-1', operator: 'AND', bits: 16, x: 640, y: 0 },
      { id: 'g3', kind: 'gate', label: 'XOR-1', operator: 'XOR', bits: 16, x: 320, y: 120 },
      { id: 'g4', kind: 'gate', label: 'NOT-1', operator: 'NOT', bits: 16, x: 320, y: 240 },
      { id: 'g5', kind: 'gate', label: 'NAND-1', operator: 'NAND', bits: 16, x: 640, y: 180 },
      { id: 'target-OUT1', kind: 'target', label: 'OUT 1 (LOW SUM)', targetKey: 'OUT1', bits: 16, x: 960, y: 0 },
      { id: 'target-OUT2', kind: 'target', label: 'OUT 2 (HIGH DIFF)', targetKey: 'OUT2', bits: 16, outputFault: 'INVERT', x: 960, y: 180 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'source-A', toNodeId: 'g1', toInputIndex: 0 },
      { id: 'w2', fromNodeId: 'source-B', toNodeId: 'g1', toInputIndex: 1 },
      { id: 'w3', fromNodeId: 'g1', toNodeId: 'g2', toInputIndex: 0 },
      { id: 'w4', fromNodeId: 'source-C', toNodeId: 'g2', toInputIndex: 1 },
      { id: 'w5', fromNodeId: 'g2', toNodeId: 'target-OUT1', toInputIndex: 0 },
      { id: 'w6', fromNodeId: 'source-A', toNodeId: 'g3', toInputIndex: 0 },
      { id: 'w7', fromNodeId: 'source-B', toNodeId: 'g3', toInputIndex: 1 },
      { id: 'w8', fromNodeId: 'source-C', toNodeId: 'g4', toInputIndex: 0 },
      { id: 'w9', fromNodeId: 'g3', toNodeId: 'g5', toInputIndex: 0 },
      { id: 'w10', fromNodeId: 'g4', toNodeId: 'g5', toInputIndex: 1 },
      { id: 'w11', fromNodeId: 'g5', toNodeId: 'target-OUT2', toInputIndex: 0 },
    ],
  });
  assert.equal(s50.passedCount, 2);
  assert.equal(s50.currentDelay, 2);
  assert.equal(s50.timingViolated, false);
  assert.equal(s50.missingMandatoryGates, false);
  assert.equal(s50.testResults[0].result.targetValues.OUT1, 0x00acn);
  assert.equal(s50.testResults[0].result.targetValues.OUT2, 0x4400n);
  assert.equal(s50.testResults[1].result.targetValues.OUT1, 0x0001n);
  assert.equal(s50.testResults[1].result.targetValues.OUT2, 0xb900n);
  assert.equal(s50.isSolved, true);
});

test('i18n: EN and RU cover all 50 levels, 10 chapters, synced headings, constraints, and validation errors', () => {
  for (const level of LEVELS) {
    assert.ok(LEVEL_TRANSLATIONS_RU[level.id], `Missing RU translation for ${level.id}`);
    const enText = getLevelText(level, 'en');
    const ruText = getLevelText(level, 'ru');
    assert.ok(
      enText.title.length > 0 && enText.objective.length > 0 && enText.hint.length > 0,
      `Missing EN text/hint for ${level.id}`
    );
    assert.ok(
      ruText.title.length > 0 && ruText.objective.length > 0 && ruText.hint.length > 0,
      `Missing RU text/hint for ${level.id}`
    );
    assert.notEqual(enText.objective, enText.hint, `EN objective and hint identical for ${level.id}`);
    assert.notEqual(ruText.objective, ruText.hint, `RU objective and hint identical for ${level.id}`);
  }

  for (const group of CHAPTER_GROUPS) {
    assert.equal(group.heading, CHAPTER_HEADINGS.en[group.chapter]);
    assert.ok(CHAPTER_HEADINGS.ru[group.chapter].length > 0);
    for (const lvl of group.levels) {
      assert.equal(group.heading, `CHAPTER ${group.chapter} = ${lvl.chapterTitle}`);
    }
  }

  for (const [key, value] of Object.entries(UI_STRINGS.ru)) {
    if (typeof value === 'string') {
      assert.ok(value.trim().length > 0, `Empty RU string for key ${key}`);
    }
  }

  assert.equal(formatTestCaseLabel(0, 'en'), 'TEST 1');
  assert.equal(formatTestCaseLabel(0, 'ru'), 'ТЕСТ 1');
  assert.equal(UI_STRINGS.ru.testFailBadge, '[ОШИБКА]');
  assert.match(UI_STRINGS.ru.victoryAllTests(2), /ВСЕ 2 ТЕСТА ПРОЙДЕНЫ/);
  assert.match(UI_STRINGS.ru.victoryAllTests(3), /ВСЕ 3 ТЕСТА ПРОЙДЕНЫ/);

  const constraint = { maxOnes: 1, description: 'MAX 1 ONE (popcount <= 1)' };
  assert.match(formatConstraintDescription(constraint, 'ru'), /МАКС\. 1 ЕДИНИЦА/);

  const badOnes = validateVariableInput('1100', 'BIN', 4, constraint);
  const ruErr = formatValidationError(badOnes, '1100', 'BIN', 4, constraint, 'ru');
  assert.ok(ruErr && /превышает лимит/.test(ruErr));

  const badSignedRange = validateVariableInput('9', 'DEC', 4, undefined, true);
  const ruSignedErr = formatValidationError(badSignedRange, '9', 'DEC', 4, undefined, 'ru', true);
  assert.ok(ruSignedErr && /-8 до 7/.test(ruSignedErr));
});

test('viewport: strict [0.5, 1.0] zoom clamping, screen<->world round-trip, anchor invariance, and fit framing', () => {
  assert.equal(clampZoom(0.1), MIN_ZOOM);
  assert.equal(clampZoom(0.5), 0.5);
  assert.equal(clampZoom(0.75), 0.75);
  assert.equal(clampZoom(1.0), MAX_ZOOM);
  assert.equal(clampZoom(1.5), MAX_ZOOM);
  assert.equal(clampZoom(2.2), MAX_ZOOM);

  const rect = { left: 120, top: 64 };
  const vp = { panX: -140, panY: 88, zoom: 0.5 };
  const clientPt = { x: 420, y: 264 };
  const worldPt = screenToWorld(clientPt, rect, vp);
  assert.equal(worldPt.x, (420 - 120 - -140) / 0.5);
  assert.equal(worldPt.y, (264 - 64 - 88) / 0.5);
  const roundTrip = worldToScreen(worldPt, rect, vp);
  assert.equal(roundTrip.x, clientPt.x);
  assert.equal(roundTrip.y, clientPt.y);

  // Cursor-anchored zoom keeps the world point beneath the anchor invariant
  const anchor = { x: 500, y: 300 };
  const beforeWorld = screenToWorld(anchor, { left: 0, top: 0 }, DEFAULT_VIEWPORT);
  const zoomedOut = zoomViewportAtPoint(DEFAULT_VIEWPORT, 0.5, anchor);
  assert.equal(zoomedOut.zoom, 0.5);
  const afterWorld = screenToWorld(anchor, { left: 0, top: 0 }, zoomedOut);
  assert.ok(Math.abs(beforeWorld.x - afterWorld.x) <= 2);
  assert.ok(Math.abs(beforeWorld.y - afterWorld.y) <= 2);

  // Attempting to zoom above 1.0 returns the unchanged viewport
  const overZoom = zoomViewportAtPoint(DEFAULT_VIEWPORT, 1.25, anchor);
  assert.equal(overZoom.zoom, 1.0);
  assert.equal(overZoom.panX, 0);
  assert.equal(overZoom.panY, 0);

  // Fit viewport zooms out (clamped >= 0.5, <= 1.0) when circuit spans wider than canvas
  const wideNodes: CircuitNode[] = [
    { id: 'source-A', kind: 'source', label: 'A', sourceKey: 'A', x: 0, y: 100 },
    { id: 'target-OUT', kind: 'target', label: 'OUT', targetKey: 'OUT', x: 1800, y: 100 },
  ];
  const fitWide = computeFitViewport(wideNodes, 1200, 600, false);
  assert.ok(fitWide.zoom >= MIN_ZOOM && fitWide.zoom < 1.0);
});

test('operator reference: truth tables for boolean gates, 4-bit shift & arithmetic examples, and EN/RU descriptions', () => {
  assert.equal(OPERATOR_ORDER.length, 14);

  const notRows = getTruthTableRows('NOT');
  assert.deepEqual(
    notRows.map((r) => [r.inputs, r.output]),
    [
      [[0], 1],
      [[1], 0],
    ]
  );

  // Verify IMP non-commutativity: (1, 0) -> 0, (0, 1) -> 1
  const impRows = getTruthTableRows('IMP');
  assert.deepEqual(
    impRows.map((r) => [...r.inputs, r.output]),
    [
      [0, 0, 1],
      [0, 1, 1],
      [1, 0, 0],
      [1, 1, 1],
    ]
  );

  const expectedOutputs: Record<string, (0 | 1)[]> = {
    AND: [0, 0, 0, 1],
    OR: [0, 1, 1, 1],
    XOR: [0, 1, 1, 0],
    NAND: [1, 1, 1, 0],
    NOR: [1, 0, 0, 0],
    XNOR: [1, 0, 0, 1],
  };

  for (const [op, outs] of Object.entries(expectedOutputs)) {
    const rows = getTruthTableRows(op as keyof typeof OPERATORS);
    assert.deepEqual(
      rows.map((r) => r.output),
      outs,
      `Unexpected truth table for ${op}`
    );
  }

  // Verify 4-bit shift examples for SHL and SHR
  const shlExamples = getShiftExampleRows('SHL');
  assert.deepEqual(
    shlExamples.map((r) => [r.inputBin, r.outputBin]),
    [
      ['0011', '0110'],
      ['0101', '1010'],
      ['1001', '0010'],
    ]
  );

  const shrExamples = getShiftExampleRows('SHR');
  assert.deepEqual(
    shrExamples.map((r) => [r.inputBin, r.outputBin]),
    [
      ['1010', '0101'],
      ['0111', '0011'],
      ['1000', '0100'],
    ]
  );

  // Verify 4-bit arithmetic examples for ADD, SUB, MUL, DIV
  assert.deepEqual(
    getArithmeticExampleRows('ADD').map((r) => [r.aDec, r.bDec, r.outputDec]),
    [
      [3, 5, 8],
      [6, 6, 12],
      [12, 6, 2],
    ]
  );
  assert.deepEqual(
    getArithmeticExampleRows('SUB').map((r) => [r.aDec, r.bDec, r.outputDec]),
    [
      [9, 4, 5],
      [5, 5, 0],
      [2, 5, 13],
    ]
  );
  assert.deepEqual(
    getArithmeticExampleRows('MUL').map((r) => [r.aDec, r.bDec, r.outputDec]),
    [
      [3, 2, 6],
      [3, 5, 15],
      [4, 5, 4],
    ]
  );
  assert.deepEqual(
    getArithmeticExampleRows('DIV').map((r) => [r.aDec, r.bDec, r.outputDec]),
    [
      [8, 2, 4],
      [7, 2, 3],
      [5, 0, 0],
    ]
  );

  for (const op of OPERATOR_ORDER) {
    assert.ok(OPERATORS[op].formula.length > 0, `Missing formula for ${op}`);
    assert.ok(OPERATOR_DESCRIPTIONS.en[op].length > 0, `Missing EN description for ${op}`);
    assert.ok(OPERATOR_DESCRIPTIONS.ru[op].length > 0, `Missing RU description for ${op}`);
  }
});

test('hints: economy, per-level permanent unlock, chapter clear +2 reward, and storage persistence', () => {
  let state = createDefaultHintProgress();
  assert.equal(state.hintsRemaining, INITIAL_HINTS);
  assert.equal(INITIAL_HINTS, 2);
  assert.equal(CHAPTER_CLEAR_REWARD, 2);

  // Spend 1 hint to unlock lvl-06
  const u1 = unlockHintForLevel(state, 'lvl-06');
  assert.equal(u1.unlockedNow, true);
  assert.equal(u1.nextState.hintsRemaining, 1);
  assert.equal(isHintUnlocked(u1.nextState, 'lvl-06'), true);
  state = u1.nextState;

  // Re-unlocking an already unlocked level is a free no-op
  const u1Repeat = unlockHintForLevel(state, 'lvl-06');
  assert.equal(u1Repeat.unlockedNow, false);
  assert.equal(u1Repeat.nextState.hintsRemaining, 1);

  // Spend the 2nd hint to unlock lvl-15 -> balance reaches 0
  const u2 = unlockHintForLevel(state, 'lvl-15');
  assert.equal(u2.unlockedNow, true);
  assert.equal(u2.nextState.hintsRemaining, 0);
  state = u2.nextState;

  // Attempting to unlock lvl-29 with 0 hints is blocked
  const u3 = unlockHintForLevel(state, 'lvl-29');
  assert.equal(u3.unlockedNow, false);
  assert.equal(u3.nextState.hintsRemaining, 0);
  assert.equal(isHintUnlocked(u3.nextState, 'lvl-29'), false);

  // Completing 4 out of 5 levels in Chapter 1 does NOT award chapter reward yet
  for (const lvlId of ['lvl-01', 'lvl-02', 'lvl-03', 'lvl-04']) {
    const res = recordLevelCompletion(state, lvlId, CHAPTER_GROUPS);
    assert.equal(res.newlyClearedChapter, null);
    assert.equal(res.nextState.hintsRemaining, 0);
    state = res.nextState;
  }

  // Completing the 5th level in Chapter 1 awards +2 hints and marks chapter 1 rewarded
  const clearCh1 = recordLevelCompletion(state, 'lvl-05', CHAPTER_GROUPS);
  assert.equal(clearCh1.newlyClearedChapter, 1);
  assert.equal(clearCh1.nextState.hintsRemaining, 2);
  assert.deepEqual(clearCh1.nextState.rewardedChapters, [1]);
  state = clearCh1.nextState;

  // Re-solving a Chapter 1 level does NOT double-award hints
  const replayCh1 = recordLevelCompletion(state, 'lvl-05', CHAPTER_GROUPS);
  assert.equal(replayCh1.newlyClearedChapter, null);
  assert.equal(replayCh1.nextState.hintsRemaining, 2);

  // Completing all 5 levels in Chapter 10 awards +2 hints as well
  let ch10State = createDefaultHintProgress();
  for (const lvlId of ['lvl-46', 'lvl-47', 'lvl-48', 'lvl-49']) {
    const res = recordLevelCompletion(ch10State, lvlId, CHAPTER_GROUPS);
    assert.equal(res.newlyClearedChapter, null);
    ch10State = res.nextState;
  }
  const clearCh10 = recordLevelCompletion(ch10State, 'lvl-50', CHAPTER_GROUPS);
  assert.equal(clearCh10.newlyClearedChapter, 10);
  assert.equal(clearCh10.nextState.hintsRemaining, INITIAL_HINTS + CHAPTER_CLEAR_REWARD);
  assert.deepEqual(clearCh10.nextState.rewardedChapters, [10]);

  // Storage persistence round-trip & corrupt JSON safety
  const mem = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
  };
  saveHintProgress(state, mockStorage);
  const loaded = loadHintProgress(mockStorage);
  assert.deepEqual(loaded, state);

  const brokenStorage: StorageLike = {
    getItem: () => '{bad-json',
    setItem: () => {},
  };
  assert.deepEqual(loadHintProgress(brokenStorage), createDefaultHintProgress());

  // Verify EN & RU hint UI strings
  assert.equal(UI_STRINGS.en.hintBtnLocked(2), '[ ? HINT (2) ]');
  assert.equal(UI_STRINGS.ru.hintBtnLocked(2), '[ ? ПОДСКАЗКА (2) ]');
  assert.equal(UI_STRINGS.en.hintBtnUnlockedOn, '[ ? HINT: ON ]');
  assert.equal(UI_STRINGS.ru.hintBtnUnlockedOn, '[ ? ПОДСКАЗКА ]');
  assert.equal(
    UI_STRINGS.en.chapterClearedRewardToast(1, 2),
    '[+] CHAPTER 1 CLEARED: +2 HINTS AWARDED'
  );
  assert.equal(
    UI_STRINGS.ru.chapterClearedRewardToast(1, 2),
    '[+] ГЛАВА 1 ПРОЙДЕНА: +2 ПОДСКАЗКИ'
  );
});



