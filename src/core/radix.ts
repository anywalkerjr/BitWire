import { bitMask } from './operators';

export type Radix = 'BIN' | 'OCT' | 'DEC' | 'HEX';

export const RADIX_OPTIONS: readonly Radix[] = ['BIN', 'OCT', 'DEC', 'HEX'] as const;

export const RADIX_BASE: Record<Radix, number> = {
  BIN: 2,
  OCT: 8,
  DEC: 10,
  HEX: 16,
};

export const RADIX_PREFIX: Record<Radix, string> = {
  BIN: '0b',
  OCT: '0o',
  DEC: '',
  HEX: '0x',
};

const RADIX_REGEX: Record<Radix, RegExp> = {
  BIN: /^[01]+$/,
  OCT: /^[0-7]+$/,
  DEC: /^[0-9]+$/,
  HEX: /^[0-9a-fA-F]+$/,
};

const SIGNED_DEC_REGEX = /^[+-]?[0-9]+$/;

export interface VariableConstraint {
  maxOnes?: number;
  maxBits?: number;
  description: string;
}

export interface VariableValidationResult {
  valid: boolean;
  value: bigint | null;
  onesCount: number | null;
  error: string | null;
}

/** Minimum signed Two's Complement integer for the given bit width (e.g. -8 for 4-bit). */
export function signedMin(bits: number): bigint {
  return -(1n << BigInt(bits - 1));
}

/** Maximum signed Two's Complement integer for the given bit width (e.g. +7 for 4-bit). */
export function signedMax(bits: number): bigint {
  return (1n << BigInt(bits - 1)) - 1n;
}

/** Interprets the low `bits` of `value` as a signed Two's Complement BigInt. */
export function toSignedBigInt(value: bigint, bits: number): bigint {
  const masked = value & bitMask(bits);
  const signBit = 1n << BigInt(bits - 1);
  return (masked & signBit) !== 0n ? masked - (1n << BigInt(bits)) : masked;
}

/**
 * Formats a BigInt value in the requested radix, zero-padding BIN to `bits` width.
 * When `signed` is true and `radix === 'DEC'`, interprets the bit pattern as Two's Complement.
 * BIN, OCT, and HEX always render the raw unsigned bit pattern.
 */
export function formatValue(
  value: bigint | null,
  radix: Radix,
  bits: number,
  signed = false
): string {
  if (value === null) {
    return radix === 'BIN' ? '-'.repeat(bits) : '--';
  }
  const masked = value & bitMask(bits);
  switch (radix) {
    case 'BIN':
      return masked.toString(2).padStart(bits, '0');
    case 'OCT':
      return masked.toString(8);
    case 'DEC':
      return signed ? toSignedBigInt(masked, bits).toString(10) : masked.toString(10);
    case 'HEX':
      return masked.toString(16).toUpperCase().padStart(Math.ceil(bits / 4), '0');
  }
}

/**
 * Formats a value for compact UI display (nodes, wire badges, drawer readouts).
 * For 16-bit BIN mode, groups bits into 4-bit nibbles (e.g. `0001 0010 0011 0100`
 * or `---- ---- ---- ----`) for readability and zero overflow.
 */
export function formatDisplayValue(
  value: bigint | null,
  radix: Radix,
  bits: number,
  signed = false
): string {
  const raw = formatValue(value, radix, bits, signed);
  if (radix === 'BIN' && bits >= 16) {
    return raw.replace(/(.{4})(?=.)/g, '$1 ');
  }
  return raw;
}


/** Counts the number of `1` bits (Hamming weight / popcount) in a non-negative BigInt. */
export function countOnes(value: bigint): number {
  let n = value < 0n ? 0n : value;
  let count = 0;
  while (n > 0n) {
    if ((n & 1n) === 1n) count += 1;
    n >>= 1n;
  }
  return count;
}

/** Returns minimum number of bits required to represent `value` (0 takes 0 bits). */
export function bitLength(value: bigint): number {
  if (value <= 0n) return 0;
  return value.toString(2).length;
}

/** Parses a string in the specified radix into a BigInt, or returns null if invalid syntax. */
export function parseRadixString(
  raw: string,
  radix: Radix,
  signed = false
): bigint | null {
  let cleaned = raw.trim().replace(/[\s_]/g, '');
  if (!cleaned) return null;

  // Strip optional standard radix prefix if user typed it
  if (radix === 'BIN' && /^0[bB]/.test(cleaned)) cleaned = cleaned.slice(2);
  if (radix === 'OCT' && /^0[oO]/.test(cleaned)) cleaned = cleaned.slice(2);
  if (radix === 'HEX' && /^0[xX]/.test(cleaned)) cleaned = cleaned.slice(2);

  const regex = radix === 'DEC' && signed ? SIGNED_DEC_REGEX : RADIX_REGEX[radix];
  if (!cleaned || !regex.test(cleaned)) {
    return null;
  }

  try {
    if (radix === 'BIN') return BigInt('0b' + cleaned);
    if (radix === 'OCT') return BigInt('0o' + cleaned);
    if (radix === 'HEX') return BigInt('0x' + cleaned);
    return BigInt(cleaned);
  } catch {
    return null;
  }
}

/**
 * Validates player input for editable variables against radix syntax, bit-width, and constraints.
 * When `signed` is true and `radix === 'DEC'`, accepts negative Two's Complement decimals and
 * converts them to the masked unsigned bit-pattern BigInt.
 */
export function validateVariableInput(
  raw: string,
  radix: Radix,
  bits: number,
  constraint?: VariableConstraint,
  signed = false
): VariableValidationResult {
  const isSignedDec = signed && radix === 'DEC';
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      valid: false,
      value: null,
      onesCount: null,
      error: isSignedDec
        ? `Enter a signed DEC value (${signedMin(bits)} to ${signedMax(bits)}).`
        : `Enter a ${radix} value (0 to ${formatValue(bitMask(bits), radix, bits)}).`,
    };
  }

  const parsed = parseRadixString(trimmed, radix, signed);
  if (parsed === null) {
    const allowed: Record<Radix, string> = {
      BIN: '0-1',
      OCT: '0-7',
      DEC: isSignedDec ? 'optional +/- and 0-9' : '0-9',
      HEX: '0-9, A-F',
    };
    return {
      valid: false,
      value: null,
      onesCount: null,
      error: `Invalid ${radix} syntax. Allowed digits: ${allowed[radix]}.`,
    };
  }

  const mask = bitMask(bits);
  let bitPattern: bigint;

  if (isSignedDec) {
    const minVal = signedMin(bits);
    const maxVal = signedMax(bits);
    if (parsed < minVal || parsed > maxVal) {
      return {
        valid: false,
        value: null,
        onesCount: null,
        error: `Out of ${bits}-bit signed range (${minVal} to ${maxVal} in DEC).`,
      };
    }
    bitPattern = parsed & mask;
  } else {
    if (parsed < 0n || parsed > mask) {
      return {
        valid: false,
        value: null,
        onesCount: null,
        error: `Out of ${bits}-bit range (max ${formatValue(mask, radix, bits)} in ${radix}).`,
      };
    }
    bitPattern = parsed;
  }

  const ones = countOnes(bitPattern);

  if (constraint?.maxBits !== undefined && bitLength(bitPattern) > constraint.maxBits) {
    return {
      valid: false,
      value: bitPattern,
      onesCount: ones,
      error: `Constraint violated: exceeds ${constraint.maxBits}-bit limit (max ${formatValue(bitMask(constraint.maxBits), radix, bits)}).`,
    };
  }

  if (constraint?.maxOnes !== undefined && ones > constraint.maxOnes) {
    return {
      valid: false,
      value: bitPattern,
      onesCount: ones,
      error: `Constraint violated: ${ones} active 1-bits exceeds maxOnes (${constraint.maxOnes}).`,
    };
  }

  return {
    valid: true,
    value: bitPattern,
    onesCount: ones,
    error: null,
  };
}
