import type { FgArray, FgScalar, FgValue } from './values';
import {
  FgRuntimeError,
  booleanScalar,
  integerScalar,
  realScalar,
  stringScalar,
  valueToString,
} from './values';

const BUILTINS = new Set([
  'pi',
  'π',
  'lf',
  'abs',
  'arcsin',
  'arccos',
  'arctan',
  'char',
  'cos',
  'int',
  'len',
  'log',
  'ln',
  'log10',
  'tofixed',
  'random',
  'sin',
  'size',
  'sgn',
  'sqrt',
  'tan',
  'tochar',
  'tocode',
  'tointeger',
  'toreal',
  'tostring',
  'eof',
]);

export function isBuiltinFunction(name: string): boolean {
  return BUILTINS.has(name.toLowerCase());
}

function expectArgCount(name: string, args: FgValue[], count: number): void {
  if (args.length !== count) {
    throw new FgRuntimeError(
      'ArgCountMismatch',
      `${name} requires ${count} argument(s), got ${args.length}`
    );
  }
}

function expectScalar(name: string, arg: FgValue, position: number): FgScalar {
  if (arg.kind !== 'scalar' || !arg.initialized) {
    throw new FgRuntimeError(
      'ArgTypeMismatch',
      `${name} argument ${position} must be an initialized scalar`
    );
  }
  return arg;
}

function numberArg(name: string, args: FgValue[], position: number): number {
  const arg = expectScalar(name, args[position], position + 1);
  if (arg.type !== 'Integer' && arg.type !== 'Real') {
    throw new FgRuntimeError('ArgTypeMismatch', `${name} argument ${position + 1} must be a number`);
  }
  return Number(arg.value);
}

function stringArg(name: string, args: FgValue[], position: number): string {
  const arg = expectScalar(name, args[position], position + 1);
  if (arg.type !== 'String') {
    throw new FgRuntimeError('ArgTypeMismatch', `${name} argument ${position + 1} must be a String`);
  }
  return String(arg.value);
}

function arrayArg(name: string, args: FgValue[], position: number): FgArray {
  const arg = args[position];
  if (arg.kind !== 'array') {
    throw new FgRuntimeError(
      'ArgTypeMismatch',
      `${name} argument ${position + 1} must be an Array`
    );
  }
  return arg;
}

export function canConvertRealText(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed === '') return false;
  let dots = 0;
  let digits = 0;
  let middleSigns = 0;
  let invalid = 0;
  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (ch === '.') {
      dots += 1;
    } else if (ch === '+' || ch === '-') {
      if (i !== 0) middleSigns += 1;
    } else if (/[0-9]/.test(ch)) {
      digits += 1;
    } else {
      invalid += 1;
    }
  }
  return digits > 0 && dots <= 1 && middleSigns === 0 && invalid === 0;
}

export function convertRealText(text: string): number {
  const parsed = Number(text.trim());
  return Number.isNaN(parsed) ? 0 : parsed;
}

export interface BuiltinOptions {
  random: () => number;
  endOfFile: () => boolean;
}

export function evaluateBuiltin(
  rawName: string,
  args: FgValue[],
  options: BuiltinOptions
): FgValue {
  const name = rawName.toLowerCase();
  if (!BUILTINS.has(name)) {
    throw new FgRuntimeError('MethodNotDefined', `Function not defined: ${rawName}`);
  }
  switch (name) {
    case 'pi':
    case 'π':
      expectArgCount(rawName, args, 0);
      return realScalar(Math.PI);
    case 'lf':
      expectArgCount(rawName, args, 0);
      return stringScalar('\n');
    case 'abs':
      expectArgCount(rawName, args, 1);
      return realScalar(Math.abs(numberArg(rawName, args, 0)));
    case 'arcsin':
      expectArgCount(rawName, args, 1);
      return realScalar(Math.asin(numberArg(rawName, args, 0)));
    case 'arccos':
      expectArgCount(rawName, args, 1);
      return realScalar(Math.acos(numberArg(rawName, args, 0)));
    case 'arctan':
      expectArgCount(rawName, args, 1);
      return realScalar(Math.atan(numberArg(rawName, args, 0)));
    case 'sin':
      expectArgCount(rawName, args, 1);
      return realScalar(Math.sin(numberArg(rawName, args, 0)));
    case 'cos':
      expectArgCount(rawName, args, 1);
      return realScalar(Math.cos(numberArg(rawName, args, 0)));
    case 'tan':
      expectArgCount(rawName, args, 1);
      return realScalar(Math.tan(numberArg(rawName, args, 0)));
    case 'char': {
      expectArgCount(rawName, args, 2);
      const text = stringArg(rawName, args, 0);
      const index = Math.trunc(numberArg(rawName, args, 1));
      if (index < 0 || index >= text.length) {
        throw new FgRuntimeError('IllegalValue', `Char index ${index} is out of range`);
      }
      return stringScalar(text.substring(index, index + 1));
    }
    case 'int':
      expectArgCount(rawName, args, 1);
      return integerScalar(Math.trunc(numberArg(rawName, args, 0)));
    case 'len':
      expectArgCount(rawName, args, 1);
      return integerScalar(stringArg(rawName, args, 0).length);
    case 'log':
    case 'ln': {
      expectArgCount(rawName, args, 1);
      const value = numberArg(rawName, args, 0);
      if (value <= 0) {
        throw new FgRuntimeError('IllegalValue', `${rawName} requires a positive number`);
      }
      return realScalar(Math.log(value));
    }
    case 'log10': {
      expectArgCount(rawName, args, 1);
      const value = numberArg(rawName, args, 0);
      if (value <= 0) {
        throw new FgRuntimeError('IllegalValue', 'Log10 requires a positive number');
      }
      return realScalar(Math.log10(value));
    }
    case 'tofixed': {
      expectArgCount(rawName, args, 2);
      const first = expectScalar(rawName, args[0], 1);
      if (first.type !== 'Real') {
        throw new FgRuntimeError('ArgTypeMismatch', 'ToFixed argument 1 must be a Real');
      }
      const second = expectScalar(rawName, args[1], 2);
      if (second.type !== 'Integer') {
        throw new FgRuntimeError('ArgTypeMismatch', 'ToFixed argument 2 must be an Integer');
      }
      const digits = Number(second.value);
      if (digits < 1 || digits > 100) {
        throw new FgRuntimeError('IllegalValue', `ToFixed digits ${digits} is out of range`);
      }
      return stringScalar(Number(first.value).toFixed(digits));
    }
    case 'random': {
      expectArgCount(rawName, args, 1);
      const maxValue = numberArg(rawName, args, 0);
      if (maxValue < 1 || maxValue > 2147483647) {
        throw new FgRuntimeError('IllegalValue', `Random argument ${maxValue} is out of range`);
      }
      const max = Math.trunc(maxValue);
      const sample = options.random();
      const normalized = Number.isFinite(sample)
        ? Math.min(Math.max(sample, 0), 0.9999999999999999)
        : 0;
      return integerScalar(Math.floor(normalized * max));
    }
    case 'size':
      expectArgCount(rawName, args, 1);
      return integerScalar(arrayArg(rawName, args, 0).elements.length);
    case 'sgn':
      expectArgCount(rawName, args, 1);
      return integerScalar(Math.sign(numberArg(rawName, args, 0)));
    case 'sqrt': {
      expectArgCount(rawName, args, 1);
      const value = numberArg(rawName, args, 0);
      if (value < 0) {
        throw new FgRuntimeError('IllegalValue', 'Sqrt requires a non-negative number');
      }
      return realScalar(Math.sqrt(value));
    }
    case 'tochar': {
      expectArgCount(rawName, args, 1);
      const value = numberArg(rawName, args, 0);
      if (value < 0 || value > 2147483647) {
        throw new FgRuntimeError('IllegalValue', `ToChar argument ${value} is out of range`);
      }
      const code = Math.trunc(value);
      if (code < 0 || code > 1114111 || (code >= 0xd800 && code <= 0xdfff)) {
        throw new FgRuntimeError('IllegalValue', `ToChar code ${code} is invalid`);
      }
      return stringScalar(String.fromCodePoint(code));
    }
    case 'tocode': {
      expectArgCount(rawName, args, 1);
      const text = stringArg(rawName, args, 0);
      if (text.length !== 1) {
        throw new FgRuntimeError('IllegalValue', 'ToCode requires a single character');
      }
      const code = text.codePointAt(0);
      if (code === undefined) {
        throw new FgRuntimeError('IllegalValue', 'ToCode requires a single character');
      }
      return integerScalar(code);
    }
    case 'tostring':
      expectArgCount(rawName, args, 1);
      return stringScalar(valueToString(args[0]));
    case 'toreal': {
      expectArgCount(rawName, args, 1);
      const text = stringArg(rawName, args, 0);
      if (!canConvertRealText(text)) {
        throw new FgRuntimeError('IllegalValue', `Cannot convert "${text}" to Real`);
      }
      return realScalar(convertRealText(text));
    }
    case 'tointeger': {
      expectArgCount(rawName, args, 1);
      const text = stringArg(rawName, args, 0);
      if (!canConvertRealText(text)) {
        throw new FgRuntimeError('IllegalValue', `Cannot convert "${text}" to Integer`);
      }
      return integerScalar(Math.trunc(convertRealText(text)));
    }
    case 'eof':
      expectArgCount(rawName, args, 0);
      return booleanScalar(options.endOfFile());
  }
  throw new FgRuntimeError('MethodNotDefined', `Function not defined: ${rawName}`);
}
