import type { FgScalarType } from './model';

export class FgRuntimeError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'FgRuntimeError';
    this.code = code;
  }
}

export interface FgScalar {
  kind: 'scalar';
  type: FgScalarType;
  initialized: boolean;
  value: number | string | boolean;
}

export interface FgArray {
  kind: 'array';
  elementType: FgScalarType;
  elements: FgScalar[];
}

export type FgValue = FgScalar | FgArray;

const LONG_LIMIT = 9223372036854775808;

function defaultScalarData(type: FgScalarType): number | string | boolean {
  switch (type) {
    case 'Boolean':
      return false;
    case 'String':
      return '';
    case 'Integer':
    case 'Real':
      return 0;
  }
}

export function uninitializedScalar(type: FgScalarType): FgScalar {
  return {
    kind: 'scalar',
    type,
    initialized: false,
    value: defaultScalarData(type),
  };
}

function checkedNumber(value: number, type: FgScalarType): number {
  if (!Number.isFinite(value)) {
    throw new FgRuntimeError('Overflow', `${type} value is out of range`);
  }
  if (type === 'Integer' && Math.abs(value) > LONG_LIMIT) {
    throw new FgRuntimeError('Overflow', `Integer value ${value} is out of range`);
  }
  return value;
}

export function integerScalar(value: number): FgScalar {
  return {
    kind: 'scalar',
    type: 'Integer',
    initialized: true,
    value: checkedNumber(value, 'Integer'),
  };
}

export function realScalar(value: number): FgScalar {
  return {
    kind: 'scalar',
    type: 'Real',
    initialized: true,
    value: checkedNumber(value, 'Real'),
  };
}

export function booleanScalar(value: boolean): FgScalar {
  return {
    kind: 'scalar',
    type: 'Boolean',
    initialized: true,
    value,
  };
}

export function stringScalar(value: string): FgScalar {
  return {
    kind: 'scalar',
    type: 'String',
    initialized: true,
    value,
  };
}

export function createArray(elementType: FgScalarType, size: number): FgArray {
  if (!Number.isFinite(size) || size <= 0) {
    throw new FgRuntimeError('IllegalValue', `Invalid array size: ${size}`);
  }
  const length = Math.trunc(size);
  return {
    kind: 'array',
    elementType,
    elements: Array.from({ length }, () => uninitializedScalar(elementType)),
  };
}

export function assignScalar(targetType: FgScalarType, source: FgValue): FgScalar {
  if (source.kind !== 'scalar') {
    throw new FgRuntimeError('AssignTypeMismatch', `Cannot assign an array to ${targetType}`);
  }
  if (!source.initialized) {
    throw new FgRuntimeError('ArgTypeMismatch', 'Cannot assign an uninitialized value');
  }
  switch (targetType) {
    case 'Boolean':
      if (source.type !== 'Boolean') {
        throw new FgRuntimeError('AssignTypeMismatch', `Cannot assign ${source.type} to Boolean`);
      }
      return booleanScalar(source.value === true);
    case 'String':
      if (source.type !== 'String') {
        throw new FgRuntimeError('AssignTypeMismatch', `Cannot assign ${source.type} to String`);
      }
      return stringScalar(String(source.value));
    case 'Integer': {
      if (source.type !== 'Integer' && source.type !== 'Real') {
        throw new FgRuntimeError('AssignTypeMismatch', `Cannot assign ${source.type} to Integer`);
      }
      const numeric = Number(source.value);
      if (!Number.isFinite(numeric) || Math.abs(numeric) > LONG_LIMIT) {
        throw new FgRuntimeError('Overflow', `Integer value ${numeric} is out of range`);
      }
      return integerScalar(Math.trunc(numeric));
    }
    case 'Real': {
      if (source.type !== 'Integer' && source.type !== 'Real') {
        throw new FgRuntimeError('AssignTypeMismatch', `Cannot assign ${source.type} to Real`);
      }
      return realScalar(Number(source.value));
    }
  }
}

export function requireNumber(value: FgValue, code: string, label: string): number {
  if (value.kind !== 'scalar' || (value.type !== 'Integer' && value.type !== 'Real')) {
    throw new FgRuntimeError(code, `${label} must be a number`);
  }
  if (!value.initialized) {
    throw new FgRuntimeError('VarNotInitialized', `${label} is not initialized`);
  }
  return Number(value.value);
}

export function requireBoolean(value: FgValue, code: string): boolean {
  if (value.kind !== 'scalar' || value.type !== 'Boolean') {
    throw new FgRuntimeError(code, 'Value must be Boolean');
  }
  if (!value.initialized) {
    throw new FgRuntimeError('VarNotInitialized', 'Boolean value is not initialized');
  }
  return value.value === true;
}

export function requireString(value: FgValue, code: string, label: string): string {
  if (value.kind !== 'scalar' || value.type !== 'String') {
    throw new FgRuntimeError(code, `${label} must be a String`);
  }
  if (!value.initialized) {
    throw new FgRuntimeError('VarNotInitialized', `${label} is not initialized`);
  }
  return String(value.value);
}

export function formatRealValue(value: number): string {
  if (value === 0) return '0';
  const rounded = Number(value.toPrecision(15));
  return rounded.toString();
}

export function valueToString(value: FgValue): string {
  if (value.kind === 'array') return '[...]';
  if (!value.initialized) {
    throw new FgRuntimeError('VarNotInitialized', 'Value is not initialized');
  }
  switch (value.type) {
    case 'Boolean':
      return value.value === true ? 'true' : 'false';
    case 'Integer':
      return String(value.value);
    case 'Real':
      return formatRealValue(Number(value.value));
    case 'String':
      return String(value.value);
  }
}

export function cloneScalar(value: FgScalar): FgScalar {
  return { ...value };
}
