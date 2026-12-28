import type { FgScalar, FgValue } from './values';
import {
  FgRuntimeError,
  booleanScalar,
  cloneScalar,
  integerScalar,
  realScalar,
  requireBoolean,
  requireNumber,
  stringScalar,
  valueToString,
} from './values';

export type UnaryOperator = 'neg' | 'not';

export type BinaryOperator =
  | 'or'
  | 'and'
  | 'eq'
  | 'ne'
  | 'lt'
  | 'le'
  | 'gt'
  | 'ge'
  | 'concat'
  | 'add'
  | 'sub'
  | 'mul'
  | 'div'
  | 'mod'
  | 'pow';

export type Expression =
  | { kind: 'literal'; value: FgScalar }
  | { kind: 'variable'; name: string }
  | { kind: 'index'; name: string; index: Expression }
  | { kind: 'call'; name: string; args: Expression[] }
  | { kind: 'unary'; op: UnaryOperator; operand: Expression }
  | { kind: 'binary'; op: BinaryOperator; left: Expression; right: Expression };

export interface ExpressionValueContext {
  getVariable(name: string): FgValue | undefined;
}

export interface ExpressionContext extends ExpressionValueContext {
  callFunction(name: string, args: FgValue[]): FgValue;
}

export interface ExpressionCallEffect {
  name: string;
  args: FgValue[];
}

type Token =
  | { kind: 'number'; value: number; isReal: boolean }
  | { kind: 'string'; value: string }
  | { kind: 'ident'; value: string }
  | { kind: 'op'; value: string }
  | { kind: 'lparen' }
  | { kind: 'rparen' }
  | { kind: 'lbracket' }
  | { kind: 'rbracket' }
  | { kind: 'comma' }
  | { kind: 'eof' };

const WORD_OPERATORS: Record<string, BinaryOperator | 'not'> = {
  or: 'or',
  and: 'and',
  not: 'not',
  mod: 'mod',
};

const SINGLE_OPERATORS: Record<string, string> = {
  '+': 'add',
  '-': 'sub',
  '−': 'sub',
  '*': 'mul',
  '×': 'mul',
  '∗': 'mul',
  '/': 'div',
  '÷': 'div',
  '⁄': 'div',
  '∕': 'div',
  '%': 'mod',
  '^': 'pow',
  '↑': 'pow',
  '&': 'concat',
  '<': 'lt',
  '>': 'gt',
  '=': 'eq',
  '!': 'not',
  '≤': 'le',
  '≥': 'ge',
  '≠': 'ne',
  '∨': 'or',
  '∧': 'and',
  '¬': 'not',
};

const MULTI_OPERATORS: Record<string, string> = {
  '<=': 'le',
  '>=': 'ge',
  '<>': 'ne',
  '!=': 'ne',
  '==': 'eq',
  '&&': 'and',
  '||': 'or',
};

const IDENTIFIER_START = /[\p{L}_$]/u;
const IDENTIFIER_PART = /[\p{L}\p{N}_$]/u;
const DIGIT = /[0-9]/;

function syntaxError(message: string): FgRuntimeError {
  return new FgRuntimeError('SyntaxError', message);
}

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '"') {
      i += 1;
      const start = i;
      while (i < source.length && source[i] !== '"') {
        i += 1;
      }
      if (i >= source.length) {
        throw syntaxError('Unterminated string literal');
      }
      tokens.push({ kind: 'string', value: source.slice(start, i) });
      i += 1;
      continue;
    }
    if (DIGIT.test(ch) || (ch === '.' && i + 1 < source.length && DIGIT.test(source[i + 1]))) {
      const start = i;
      while (i < source.length && DIGIT.test(source[i])) i += 1;
      let isReal = false;
      if (source[i] === '.') {
        isReal = true;
        i += 1;
        while (i < source.length && DIGIT.test(source[i])) i += 1;
      }
      const text = source.slice(start, i);
      const value = Number(text);
      if (!Number.isFinite(value)) {
        throw syntaxError(`Invalid number literal: ${text}`);
      }
      tokens.push({ kind: 'number', value, isReal });
      continue;
    }
    if (IDENTIFIER_START.test(ch)) {
      const start = i;
      i += 1;
      while (i < source.length && IDENTIFIER_PART.test(source[i])) i += 1;
      const word = source.slice(start, i);
      const op = WORD_OPERATORS[word.toLowerCase()];
      if (op !== undefined) {
        tokens.push({ kind: 'op', value: op });
      } else {
        tokens.push({ kind: 'ident', value: word });
      }
      continue;
    }
    const two = source.slice(i, i + 2);
    if (Object.prototype.hasOwnProperty.call(MULTI_OPERATORS, two)) {
      tokens.push({ kind: 'op', value: MULTI_OPERATORS[two] });
      i += 2;
      continue;
    }
    if (ch === '(') {
      tokens.push({ kind: 'lparen' });
      i += 1;
      continue;
    }
    if (ch === ')') {
      tokens.push({ kind: 'rparen' });
      i += 1;
      continue;
    }
    if (ch === '[') {
      tokens.push({ kind: 'lbracket' });
      i += 1;
      continue;
    }
    if (ch === ']') {
      tokens.push({ kind: 'rbracket' });
      i += 1;
      continue;
    }
    if (ch === ',') {
      tokens.push({ kind: 'comma' });
      i += 1;
      continue;
    }
    const single = SINGLE_OPERATORS[ch];
    if (single !== undefined) {
      tokens.push({ kind: 'op', value: single });
      i += 1;
      continue;
    }
    throw syntaxError(`Unexpected character: ${ch}`);
  }
  tokens.push({ kind: 'eof' });
  return tokens;
}

function isOneOf<T extends string>(value: string, options: readonly T[]): value is T {
  return (options as readonly string[]).includes(value);
}

class ExpressionParser {
  private pos = 0;

  constructor(private readonly tokens: Token[]) {}

  parse(): Expression {
    if (this.peek().kind === 'eof') {
      throw syntaxError('Incomplete expression');
    }
    const expression = this.parseOr();
    if (this.peek().kind !== 'eof') {
      throw syntaxError('Unexpected token after expression');
    }
    return expression;
  }

  private peek(): Token {
    return this.tokens[this.pos];
  }

  private next(): Token {
    const token = this.tokens[this.pos];
    this.pos += 1;
    return token;
  }

  private matchOp(...ops: string[]): string | undefined {
    const token = this.peek();
    if (token.kind === 'op' && isOneOf(token.value, ops)) {
      this.pos += 1;
      return token.value;
    }
    return undefined;
  }

  private expect(kind: Token['kind']): void {
    const token = this.next();
    if (token.kind !== kind) {
      throw syntaxError(`Expected ${kind} but found ${token.kind}`);
    }
  }

  private parseOr(): Expression {
    let left = this.parseAnd();
    while (this.matchOp('or') !== undefined) {
      left = { kind: 'binary', op: 'or', left, right: this.parseAnd() };
    }
    return left;
  }

  private parseAnd(): Expression {
    let left = this.parseCompare();
    while (this.matchOp('and') !== undefined) {
      left = { kind: 'binary', op: 'and', left, right: this.parseCompare() };
    }
    return left;
  }

  private parseCompare(): Expression {
    let left = this.parseConcat();
    let op: string | undefined;
    while ((op = this.matchOp('lt', 'le', 'gt', 'ge', 'eq', 'ne')) !== undefined) {
      const right = this.parseConcat();
      left = { kind: 'binary', op: op as 'lt' | 'le' | 'gt' | 'ge' | 'eq' | 'ne', left, right };
    }
    return left;
  }

  private parseConcat(): Expression {
    let left = this.parseAdd();
    while (this.matchOp('concat') !== undefined) {
      left = { kind: 'binary', op: 'concat', left, right: this.parseAdd() };
    }
    return left;
  }

  private parseAdd(): Expression {
    let left = this.parseMul();
    let op: string | undefined;
    while ((op = this.matchOp('add', 'sub')) !== undefined) {
      const right = this.parseMul();
      left = { kind: 'binary', op: op as 'add' | 'sub', left, right };
    }
    return left;
  }

  private parseMul(): Expression {
    let left = this.parsePower();
    let op: string | undefined;
    while ((op = this.matchOp('mul', 'div', 'mod')) !== undefined) {
      const right = this.parsePower();
      left = { kind: 'binary', op: op as 'mul' | 'div' | 'mod', left, right };
    }
    return left;
  }

  private parsePower(): Expression {
    let left = this.parseUnary();
    while (this.matchOp('pow') !== undefined) {
      left = { kind: 'binary', op: 'pow', left, right: this.parseUnary() };
    }
    return left;
  }

  private parseUnary(): Expression {
    if (this.matchOp('sub') !== undefined) {
      return { kind: 'unary', op: 'neg', operand: this.parseUnary() };
    }
    if (this.matchOp('not') !== undefined) {
      return { kind: 'unary', op: 'not', operand: this.parseUnary() };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): Expression {
    const token = this.next();
    switch (token.kind) {
      case 'number':
        return {
          kind: 'literal',
          value: token.isReal ? realScalar(token.value) : integerScalar(token.value),
        };
      case 'string':
        return { kind: 'literal', value: stringScalar(token.value) };
      case 'lparen': {
        const expression = this.parseOr();
        this.expect('rparen');
        return expression;
      }
      case 'ident':
        return this.parseIdentifier(token.value);
      default:
        throw syntaxError(`Unexpected token: ${token.kind}`);
    }
  }

  private parseIdentifier(name: string): Expression {
    const lower = name.toLowerCase();
    if (lower === 'true' || lower === 'false') {
      return { kind: 'literal', value: booleanScalar(lower === 'true') };
    }
    if (this.peek().kind === 'lparen') {
      this.next();
      const args: Expression[] = [];
      if (this.peek().kind !== 'rparen') {
        for (;;) {
          args.push(this.parseOr());
          if (this.peek().kind !== 'comma') break;
          this.next();
        }
      }
      this.expect('rparen');
      return { kind: 'call', name, args };
    }
    if (this.peek().kind === 'lbracket') {
      this.next();
      const index = this.parseOr();
      this.expect('rbracket');
      if (this.peek().kind === 'lbracket') {
        throw syntaxError('Only single-dimensional arrays are supported');
      }
      return { kind: 'index', name, index };
    }
    if (lower === 'pi' || name === 'π') {
      return { kind: 'literal', value: realScalar(Math.PI) };
    }
    if (lower === 'lf') {
      return { kind: 'literal', value: stringScalar('\n') };
    }
    return { kind: 'variable', name };
  }
}

export function parseExpression(source: string): Expression {
  return new ExpressionParser(tokenize(source)).parse();
}

function evaluateBinary(op: BinaryOperator, left: FgValue, right: FgValue): FgValue {
  switch (op) {
    case 'or':
      return booleanScalar(
        requireBoolean(left, 'BooleanTypeMismatch') || requireBoolean(right, 'BooleanTypeMismatch')
      );
    case 'and':
      return booleanScalar(
        requireBoolean(left, 'BooleanTypeMismatch') && requireBoolean(right, 'BooleanTypeMismatch')
      );
    case 'eq':
    case 'ne': {
      const equal = valuesEqual(left, right, op === 'eq' ? 'Equal' : 'Not Equal');
      return booleanScalar(op === 'eq' ? equal : !equal);
    }
    case 'lt':
    case 'le':
    case 'gt':
    case 'ge':
      return booleanScalar(compareValues(op, left, right));
    case 'concat':
      if (
        (left.kind === 'array' || (left.kind === 'scalar' && !left.initialized)) ||
        (right.kind === 'array' || (right.kind === 'scalar' && !right.initialized))
      ) {
        throw new FgRuntimeError('MathTypeMismatch', 'Cannot concatenate this value');
      }
      return stringScalar(valueToString(left) + valueToString(right));
    case 'add':
    case 'sub':
    case 'mul':
    case 'div':
    case 'mod':
    case 'pow':
      return evaluateArithmetic(op, left, right);
  }
}

function valuesEqual(left: FgValue, right: FgValue, name: string): boolean {
  if (left.kind === 'scalar' && right.kind === 'scalar') {
    if (
      (left.type === 'Integer' || left.type === 'Real') &&
      (right.type === 'Integer' || right.type === 'Real')
    ) {
      return Number(left.value) === Number(right.value);
    }
    if (left.type === 'String' && right.type === 'String') {
      return String(left.value) === String(right.value);
    }
    if (left.type === 'Boolean' && right.type === 'Boolean') {
      return left.value === right.value;
    }
  }
  throw new FgRuntimeError('EqualityTypeMismatch', `${name} requires matching scalar types`);
}

function compareValues(
  op: 'lt' | 'le' | 'gt' | 'ge',
  left: FgValue,
  right: FgValue
): boolean {
  let a: number | string;
  let b: number | string;
  if (left.kind === 'scalar' && right.kind === 'scalar') {
    if (
      (left.type === 'Integer' || left.type === 'Real') &&
      (right.type === 'Integer' || right.type === 'Real')
    ) {
      a = Number(left.value);
      b = Number(right.value);
    } else if (left.type === 'String' && right.type === 'String') {
      a = String(left.value);
      b = String(right.value);
    } else {
      throw new FgRuntimeError('CompareTypeMismatch', 'Comparison requires matching scalar types');
    }
  } else {
    throw new FgRuntimeError('CompareTypeMismatch', 'Comparison requires matching scalar types');
  }
  switch (op) {
    case 'lt':
      return a < b;
    case 'le':
      return a <= b;
    case 'gt':
      return a > b;
    case 'ge':
      return a >= b;
  }
}

function evaluateArithmetic(
  op: 'add' | 'sub' | 'mul' | 'div' | 'mod' | 'pow',
  left: FgValue,
  right: FgValue
): FgValue {
  const a = requireNumber(left, 'MathTypeMismatch', `${op} left operand`);
  const b = requireNumber(right, 'MathTypeMismatch', `${op} right operand`);
  switch (op) {
    case 'add':
      return realScalar(a + b);
    case 'sub':
      return realScalar(a - b);
    case 'mul':
      return realScalar(a * b);
    case 'div':
      if (b === 0) {
        throw new FgRuntimeError('DivideByZero', `Division by zero: ${a} / ${b}`);
      }
      return realScalar(a / b);
    case 'mod':
      if (b === 0) {
        throw new FgRuntimeError('ModulusByZero', `Modulus by zero: ${a} mod ${b}`);
      }
      if (a < 0 || b < 0) {
        throw new FgRuntimeError('IllegalValue', 'Mod requires non-negative numbers');
      }
      return realScalar(a % b);
    case 'pow':
      return realScalar(Math.pow(a, b));
  }
}

export function* evaluateExpressionSteps(
  expression: Expression,
  context: ExpressionValueContext
): Generator<ExpressionCallEffect, FgValue, FgValue> {
  switch (expression.kind) {
    case 'literal':
      return cloneScalar(expression.value);
    case 'variable': {
      const value = context.getVariable(expression.name);
      if (value === undefined) {
        throw new FgRuntimeError('VarNotDeclared', `Variable not declared: ${expression.name}`);
      }
      if (value.kind === 'scalar' && !value.initialized) {
        throw new FgRuntimeError('VarNotInitialized', `Variable not initialized: ${expression.name}`);
      }
      return value;
    }
    case 'index': {
      const value = context.getVariable(expression.name);
      if (value === undefined) {
        throw new FgRuntimeError('VarNotDeclared', `Variable not declared: ${expression.name}`);
      }
      if (value.kind !== 'array') {
        throw new FgRuntimeError('NotAnArray', `Variable is not an array: ${expression.name}`);
      }
      const indexValue = yield* evaluateExpressionSteps(expression.index, context);
      const rawIndex = requireNumber(indexValue, 'SubscriptTypeMismatch', 'Array index');
      const index = Math.trunc(rawIndex);
      if (index < 0 || index >= value.elements.length) {
        throw new FgRuntimeError(
          'BadSubscript',
          `Array index ${index} out of bounds for ${expression.name} (max ${value.elements.length - 1})`
        );
      }
      const element = value.elements[index];
      if (!element.initialized) {
        throw new FgRuntimeError(
          'VarNotInitialized',
          `Array element not initialized: ${expression.name}[${index}]`
        );
      }
      return element;
    }
    case 'call': {
      const args: FgValue[] = [];
      for (const arg of expression.args) {
        args.push(yield* evaluateExpressionSteps(arg, context));
      }
      return yield { name: expression.name, args };
    }
    case 'unary': {
      const operand = yield* evaluateExpressionSteps(expression.operand, context);
      if (expression.op === 'neg') {
        const value = requireNumber(operand, 'NegateTypeMismatch', 'Negate operand');
        return realScalar(0 - value);
      }
      return booleanScalar(!requireBoolean(operand, 'NotTypeMismatch'));
    }
    case 'binary': {
      const left = yield* evaluateExpressionSteps(expression.left, context);
      const right = yield* evaluateExpressionSteps(expression.right, context);
      return evaluateBinary(expression.op, left, right);
    }
  }
}

export function evaluateExpression(expression: Expression, context: ExpressionContext): FgValue {
  const steps = evaluateExpressionSteps(expression, context);
  let next = steps.next();
  while (!next.done) {
    next = steps.next(context.callFunction(next.value.name, next.value.args));
  }
  return next.value;
}
