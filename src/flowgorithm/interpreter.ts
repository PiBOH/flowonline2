import type {
  FgFunction,
  FgForStatement,
  FgProgram,
  FgScalarType,
  FgStatement,
} from './model';
import { isFgScalarType } from './model';
import type { Expression } from './expressions';
import { evaluateExpressionSteps as evaluateSteps, parseExpression } from './expressions';
import type { BuiltinOptions } from './builtins';
import {
  canConvertRealText,
  convertRealText,
  evaluateBuiltin,
  isBuiltinFunction,
} from './builtins';
import { FileStreams, combineFolderPath, isValidFileName } from './streams';
import type { TurtleState } from '../utils/turtle';
import {
  clearTurtle,
  createTurtleState,
  homeTurtle,
  moveTurtle,
  rotateTurtle,
  setPenColor,
} from '../utils/turtle';
import type { FgArray, FgScalar, FgValue } from './values';
import {
  FgRuntimeError,
  assignScalar,
  booleanScalar,
  createArray,
  integerScalar,
  realScalar,
  requireBoolean,
  requireNumber,
  requireString,
  stringScalar,
  uninitializedScalar,
  valueToString,
} from './values';

export interface FlowExecutionOptions {
  inputs?: readonly string[];
  random?: () => number;
  maxSteps?: number;
  folder?: string;
  files?: Record<string, string>;
  turtleRunId?: number;
}

export interface FlowExecutionResult {
  outputs: string[];
  output: string;
  steps: number;
  files: Record<string, string>;
  turtle: TurtleState;
}

export interface FlowVariableView {
  name: string;
  type: FgScalarType;
  isArray: boolean;
  arraySize?: number;
  value: unknown;
}

export interface FlowInputRequest {
  variable: string;
  valueType: FgScalarType;
}

interface FlowSessionEventBase {
  variables: Record<string, FlowVariableView>;
  turtle: TurtleState;
  outputs: string[];
}

export type FlowSessionEvent =
  | ({ type: 'statement'; statement: FgStatement } & FlowSessionEventBase)
  | ({ type: 'input'; request: FlowInputRequest; statement: FgStatement } & FlowSessionEventBase)
  | ({ type: 'finished'; result: FlowExecutionResult } & FlowSessionEventBase);

type FlowYield =
  | { type: 'statement'; statement: FgStatement }
  | { type: 'input'; statement: FgStatement; variable: string; valueType: FgScalarType };

type FlowGenerator<T = void> = Generator<FlowYield, T, string | undefined>;

interface VariableBinding {
  name: string;
  value: FgValue;
}

class Scope {
  private readonly locals = new Map<string, VariableBinding>();

  constructor(private readonly parent: Scope | null = null) {}

  resolve(name: string): VariableBinding | undefined {
    const key = name.trim().toLowerCase();
    const own = this.locals.get(key);
    if (own !== undefined) return own;
    if (this.parent !== null) return this.parent.resolve(name);
    return undefined;
  }

  hasVariable(name: string): boolean {
    return this.resolve(name) !== undefined;
  }

  declare(binding: VariableBinding): void {
    if (this.hasVariable(binding.name)) {
      throw new FgRuntimeError('DuplicateDef', `Variable already declared: ${binding.name}`);
    }
    this.locals.set(binding.name.trim().toLowerCase(), binding);
  }

  visibleBindings(): VariableBinding[] {
    const inherited = this.parent === null ? [] : this.parent.visibleBindings();
    return inherited.concat(Array.from(this.locals.values()));
  }
}

interface AssignTarget {
  name: string;
  index?: Expression;
}

interface AssignSlot {
  binding: VariableBinding;
  array?: FgArray;
  index: number;
  type: FgScalarType;
}

const MAX_CALL_DEPTH = 500;
const DEFAULT_MAX_STEPS = 1_000_000;

function toVariableView(binding: VariableBinding): FlowVariableView {
  if (binding.value.kind === 'array') {
    return {
      name: binding.name,
      type: binding.value.elementType,
      isArray: true,
      arraySize: binding.value.elements.length,
      value: binding.value.elements.map((element) =>
        element.initialized ? element.value : undefined
      ),
    };
  }
  return {
    name: binding.name,
    type: binding.value.type,
    isArray: false,
    value: binding.value.initialized ? binding.value.value : undefined,
  };
}

export function isValidFlowInput(raw: string, type: FgScalarType): boolean {
  switch (type) {
    case 'String':
      return true;
    case 'Boolean': {
      const lower = raw.toLowerCase();
      return lower === 'true' || lower === 'false';
    }
    case 'Integer':
    case 'Real':
      return canConvertRealText(raw);
  }
}

class FlowInterpreter {
  private readonly functions = new Map<string, FgFunction>();
  private readonly expressionCache = new Map<string, Expression>();
  private readonly targetCache = new Map<string, AssignTarget>();
  private readonly random: () => number;
  private readonly maxSteps: number;
  private readonly folder: string;
  private readonly streams: FileStreams;
  private turtle: TurtleState;
  private activeScope: Scope | null = null;
  private steps = 0;
  private depth = 0;
  private readonly outputs: string[] = [];
  private readonly outputParts: string[] = [];

  constructor(program: FgProgram, options: FlowExecutionOptions) {
    for (const fn of program.functions) {
      const key = fn.name.trim().toLowerCase();
      if (this.functions.has(key)) {
        throw new FgRuntimeError('DuplicateDef', `Function already defined: ${fn.name}`);
      }
      this.functions.set(key, fn);
    }
    this.random = options.random ?? Math.random;
    this.maxSteps = options.maxSteps ?? DEFAULT_MAX_STEPS;
    this.folder = options.folder ?? '';
    this.streams = new FileStreams(options.files ?? {});
    this.turtle = createTurtleState(options.turtleRunId ?? 0);
  }

  *createRun(): Generator<FlowYield, FlowExecutionResult | undefined, string | undefined> {
    const main = this.functions.get('main');
    if (main === undefined) {
      throw new FgRuntimeError('MethodNotDefined', 'Main function not found');
    }
    const scope = new Scope(null);
    try {
      yield* this.executeBlock(main.body, scope);
    } finally {
      this.streams.closeAll();
    }
    return {
      outputs: this.outputs.slice(),
      output: this.outputParts.join(''),
      steps: this.steps,
      files: this.streams.snapshot(),
      turtle: this.turtle,
    };
  }

  outputsSnapshot(): string[] {
    return this.outputs.slice();
  }

  filesSnapshot(): Record<string, string> {
    return this.streams.snapshot();
  }

  turtleState(): TurtleState {
    return this.turtle;
  }

  variablesSnapshot(): Record<string, FlowVariableView> {
    const result: Record<string, FlowVariableView> = {};
    if (this.activeScope === null) return result;
    const byKey = new Map<string, FlowVariableView>();
    for (const binding of this.activeScope.visibleBindings()) {
      byKey.set(binding.name.trim().toLowerCase(), toVariableView(binding));
    }
    for (const view of byKey.values()) {
      result[view.name] = view;
    }
    return result;
  }

  private tick(): void {
    this.steps += 1;
    if (this.steps > this.maxSteps) {
      throw new FgRuntimeError('StepLimitExceeded', 'Execution step limit exceeded');
    }
  }

  private getExpression(source: string): Expression {
    const cached = this.expressionCache.get(source);
    if (cached !== undefined) return cached;
    const expression = parseExpression(source);
    this.expressionCache.set(source, expression);
    return expression;
  }

  private getTarget(source: string): AssignTarget {
    const cached = this.targetCache.get(source);
    if (cached !== undefined) return cached;
    const expression = parseExpression(source);
    let target: AssignTarget;
    if (expression.kind === 'variable') {
      target = { name: expression.name };
    } else if (expression.kind === 'index') {
      target = { name: expression.name, index: expression.index };
    } else {
      throw new FgRuntimeError('SyntaxError', `Invalid variable reference: ${source}`);
    }
    this.targetCache.set(source, target);
    return target;
  }

  private *evaluate(expression: Expression, scope: Scope): FlowGenerator<FgValue> {
    const steps = evaluateSteps(expression, {
      getVariable: (name) => {
        const binding = scope.resolve(name);
        return binding === undefined ? undefined : binding.value;
      },
    });
    let next = steps.next();
    while (!next.done) {
      const call = next.value;
      const value = yield* this.resolveCall(call.name, call.args);
      next = steps.next(value);
    }
    return next.value;
  }

  private *evaluateSource(source: string, scope: Scope): FlowGenerator<FgValue> {
    return yield* this.evaluate(this.getExpression(source), scope);
  }

  private *resolveCall(name: string, args: FgValue[]): FlowGenerator<FgValue> {
    if (isBuiltinFunction(name)) {
      return evaluateBuiltin(name, args, this.builtinOptions());
    }
    const value = yield* this.invokeUserFunction(name, args, true);
    if (value === undefined) {
      throw new FgRuntimeError('FuncReturnsNoValue', `Function ${name} returns no value`);
    }
    return value;
  }

  private *executeBlock(statements: readonly FgStatement[], scope: Scope): FlowGenerator {
    for (const statement of statements) {
      yield* this.executeStatement(statement, scope);
    }
  }

  private *executeStatement(statement: FgStatement, scope: Scope): FlowGenerator {
    this.tick();
    this.activeScope = scope;
    switch (statement.kind) {
      case 'declare':
        yield* this.executeDeclare(statement, scope);
        break;
      case 'assign':
        yield* this.executeAssign(statement, scope);
        break;
      case 'input':
        yield* this.executeInput(statement, scope);
        return;
      case 'output':
        yield* this.executeOutput(statement, scope);
        break;
      case 'if':
        yield* this.executeIf(statement, scope);
        return;
      case 'while':
        yield* this.executeWhile(statement, scope);
        return;
      case 'do':
        yield* this.executeDo(statement, scope);
        return;
      case 'for':
        yield* this.executeFor(statement, scope);
        return;
      case 'call':
        yield* this.executeCall(statement, scope);
        break;
      case 'comment':
      case 'breakpoint':
        break;
      case 'forward':
        yield* this.executeForward(statement, scope);
        break;
      case 'turn':
        yield* this.executeTurn(statement, scope);
        break;
      case 'home':
        this.turtle = homeTurtle(this.turtle);
        break;
      case 'clear':
        this.turtle = clearTurtle(this.turtle);
        break;
      case 'pen':
        this.turtle = setPenColor(this.turtle, statement.color);
        break;
      case 'open':
        yield* this.executeOpen(statement, scope);
        break;
      case 'close':
        this.streams.close(statement.mode);
        break;
      case 'read':
        yield* this.executeRead(statement, scope);
        break;
      case 'write':
        yield* this.executeWrite(statement, scope);
        break;
    }
    this.activeScope = scope;
    yield { type: 'statement', statement };
  }

  private *executeForward(
    statement: Extract<FgStatement, { kind: 'forward' }>,
    scope: Scope
  ): FlowGenerator {
    const distance = requireNumber(
      yield* this.evaluateSource(statement.expression, scope),
      'ShapeTypeMismatch',
      'Expression'
    );
    this.turtle = moveTurtle(this.turtle, distance, statement.pen === 'down');
  }

  private *executeTurn(
    statement: Extract<FgStatement, { kind: 'turn' }>,
    scope: Scope
  ): FlowGenerator {
    const angle = requireNumber(
      yield* this.evaluateSource(statement.expression, scope),
      'ShapeTypeMismatch',
      'Expression'
    );
    this.turtle = rotateTurtle(this.turtle, angle, statement.rotate);
  }

  private *executeOpen(
    statement: Extract<FgStatement, { kind: 'open' }>,
    scope: Scope
  ): FlowGenerator {
    const value = yield* this.evaluateSource(statement.expression, scope);
    const fileName = requireString(value, 'ShapeTypeMismatch', 'Open expression');
    if (!isValidFileName(fileName)) {
      throw new FgRuntimeError('IllegalValue', `Invalid file name: ${fileName}`);
    }
    this.streams.open(combineFolderPath(this.folder, fileName), statement.mode);
  }

  private *executeRead(
    statement: Extract<FgStatement, { kind: 'read' }>,
    scope: Scope
  ): FlowGenerator {
    const slot = yield* this.resolveAssignSlot(statement.variable, scope);
    const raw = this.streams.readLine();
    const value = this.parseTextValue(raw, slot.type, statement.variable, 'AssignTypeMismatch');
    this.storeAssignSlot(slot, value);
  }

  private *executeWrite(
    statement: Extract<FgStatement, { kind: 'write' }>,
    scope: Scope
  ): FlowGenerator {
    const value = yield* this.evaluateSource(statement.expression, scope);
    if (value.kind === 'array' || (value.kind === 'scalar' && !value.initialized)) {
      throw new FgRuntimeError('ShapeTypeMismatch', 'Write expression cannot be an array');
    }
    this.streams.write(valueToString(value));
  }

  private *executeDeclare(
    statement: Extract<FgStatement, { kind: 'declare' }>,
    scope: Scope
  ): FlowGenerator {
    if (!isFgScalarType(statement.type)) {
      throw new FgRuntimeError('ShapeTypeMismatch', `Invalid declaration type: ${statement.type}`);
    }
    const variableType: FgScalarType = statement.type;
    const names = statement.names.map((name) => name.trim()).filter((name) => name.length > 0);
    if (names.length === 0) {
      throw new FgRuntimeError('SyntaxError', 'Declaration has no variable name');
    }
    let arraySize = 0;
    if (statement.isArray) {
      if (statement.size.trim() === '') {
        throw new FgRuntimeError('IllegalValue', `Array ${names.join(', ')} has no size`);
      }
      const rawSize = requireNumber(
        yield* this.evaluateSource(statement.size, scope),
        'ShapeTypeMismatch',
        'Array size'
      );
      arraySize = Math.trunc(rawSize);
      if (arraySize <= 0) {
        throw new FgRuntimeError('IllegalValue', `Invalid array size: ${arraySize}`);
      }
    }
    for (const name of names) {
      const value = statement.isArray
        ? createArray(variableType, arraySize)
        : uninitializedScalar(variableType);
      scope.declare({ name, value });
    }
  }

  private *evaluateArrayIndex(
    index: Expression,
    array: FgArray,
    scope: Scope
  ): FlowGenerator<number> {
    const rawIndex = requireNumber(
      yield* this.evaluate(index, scope),
      'SubscriptTypeMismatch',
      'Array index'
    );
    const value = Math.trunc(rawIndex);
    if (value < 0 || value >= array.elements.length) {
      throw new FgRuntimeError(
        'BadSubscript',
        `Array index ${value} out of bounds (max ${array.elements.length - 1})`
      );
    }
    return value;
  }

  private *assignTarget(target: AssignTarget, value: FgValue, scope: Scope): FlowGenerator {
    const binding = scope.resolve(target.name);
    if (binding === undefined) {
      throw new FgRuntimeError('VarNotDeclared', `Variable not declared: ${target.name}`);
    }
    if (target.index === undefined) {
      if (binding.value.kind !== 'scalar') {
        throw new FgRuntimeError(
          'MissingSubscripts',
          `Array variable requires a subscript: ${target.name}`
        );
      }
      binding.value = assignScalar(binding.value.type, value);
      return;
    }
    if (binding.value.kind !== 'array') {
      throw new FgRuntimeError('NotAnArray', `Variable is not an array: ${target.name}`);
    }
    const index = yield* this.evaluateArrayIndex(target.index, binding.value, scope);
    binding.value.elements[index] = assignScalar(binding.value.elementType, value);
  }

  private *executeAssign(
    statement: Extract<FgStatement, { kind: 'assign' }>,
    scope: Scope
  ): FlowGenerator {
    const target = this.getTarget(statement.variable);
    const value = yield* this.evaluateSource(statement.expression, scope);
    yield* this.assignTarget(target, value, scope);
  }

  private parseTextValue(
    raw: string,
    type: FgScalarType,
    variableName: string,
    mismatchCode: string
  ): FgScalar {
    switch (type) {
      case 'String':
        return stringScalar(raw);
      case 'Boolean': {
        const lower = raw.toLowerCase();
        if (lower !== 'true' && lower !== 'false') {
          throw new FgRuntimeError(
            mismatchCode,
            `Invalid Boolean input for ${variableName}: ${raw}`
          );
        }
        return booleanScalar(lower === 'true');
      }
      case 'Integer': {
        if (!canConvertRealText(raw)) {
          throw new FgRuntimeError(
            mismatchCode,
            `Invalid Integer input for ${variableName}: ${raw}`
          );
        }
        return integerScalar(Math.trunc(convertRealText(raw)));
      }
      case 'Real': {
        if (!canConvertRealText(raw)) {
          throw new FgRuntimeError(
            mismatchCode,
            `Invalid Real input for ${variableName}: ${raw}`
          );
        }
        return realScalar(convertRealText(raw));
      }
    }
  }

  private *resolveAssignSlot(variableText: string, scope: Scope): FlowGenerator<AssignSlot> {
    const target = this.getTarget(variableText);
    const binding = scope.resolve(target.name);
    if (binding === undefined) {
      throw new FgRuntimeError('VarNotDeclared', `Variable not declared: ${target.name}`);
    }
    if (target.index === undefined) {
      if (binding.value.kind === 'array') {
        throw new FgRuntimeError(
          'MissingSubscripts',
          `Array variable requires a subscript: ${target.name}`
        );
      }
      return { binding, index: 0, type: binding.value.type };
    }
    if (binding.value.kind !== 'array') {
      throw new FgRuntimeError('NotAnArray', `Variable is not an array: ${target.name}`);
    }
    const array = binding.value;
    const index = yield* this.evaluateArrayIndex(target.index, array, scope);
    return { binding, array, index, type: array.elementType };
  }

  private storeAssignSlot(slot: AssignSlot, value: FgScalar): void {
    if (slot.array !== undefined) {
      slot.array.elements[slot.index] = value;
    } else {
      slot.binding.value = value;
    }
  }

  private *executeInput(
    statement: Extract<FgStatement, { kind: 'input' }>,
    scope: Scope
  ): FlowGenerator {
    const slot = yield* this.resolveAssignSlot(statement.variable, scope);
    this.activeScope = scope;
    const raw = yield {
      type: 'input',
      statement,
      variable: statement.variable,
      valueType: slot.type
    };
    if (typeof raw !== 'string') {
      throw new FgRuntimeError('InputRequired', `Input required for ${statement.variable}`);
    }
    const value = this.parseTextValue(raw, slot.type, statement.variable, 'InputTypeMismatch');
    this.storeAssignSlot(slot, value);
    this.activeScope = scope;
    yield { type: 'statement', statement };
  }

  private *executeOutput(
    statement: Extract<FgStatement, { kind: 'output' }>,
    scope: Scope
  ): FlowGenerator {
    const value = yield* this.evaluateSource(statement.expression, scope);
    if (value.kind === 'array' || (value.kind === 'scalar' && !value.initialized)) {
      throw new FgRuntimeError('ShapeTypeMismatch', 'Output expression cannot be an array');
    }
    const text = valueToString(value);
    this.outputs.push(text);
    this.outputParts.push(statement.newline ? `${text}\n` : text);
  }

  private *executeIf(
    statement: Extract<FgStatement, { kind: 'if' }>,
    scope: Scope
  ): FlowGenerator {
    const condition = requireBoolean(
      yield* this.evaluateSource(statement.expression, scope),
      'ShapeTypeMismatch'
    );
    this.activeScope = scope;
    yield { type: 'statement', statement };
    const branch = condition ? statement.then : statement.else;
    yield* this.executeBlock(branch, new Scope(scope));
  }

  private *executeWhile(
    statement: Extract<FgStatement, { kind: 'while' }>,
    scope: Scope
  ): FlowGenerator {
    for (;;) {
      this.tick();
      this.activeScope = scope;
      const condition = requireBoolean(
        yield* this.evaluateSource(statement.expression, scope),
        'ShapeTypeMismatch'
      );
      this.activeScope = scope;
      yield { type: 'statement', statement };
      if (!condition) return;
      yield* this.executeBlock(statement.body, new Scope(scope));
    }
  }

  private *executeDo(statement: Extract<FgStatement, { kind: 'do' }>, scope: Scope): FlowGenerator {
    for (;;) {
      yield* this.executeBlock(statement.body, new Scope(scope));
      this.tick();
      this.activeScope = scope;
      const condition = requireBoolean(
        yield* this.evaluateSource(statement.expression, scope),
        'ShapeTypeMismatch'
      );
      this.activeScope = scope;
      yield { type: 'statement', statement };
      if (!condition) return;
    }
  }

  private *executeFor(statement: FgForStatement, scope: Scope): FlowGenerator {
    const binding = scope.resolve(statement.variable);
    if (binding === undefined) {
      throw new FgRuntimeError('VarNotDeclared', `Variable not declared: ${statement.variable}`);
    }
    if (
      binding.value.kind !== 'scalar' ||
      (binding.value.type !== 'Integer' && binding.value.type !== 'Real')
    ) {
      throw new FgRuntimeError(
        'ShapeTypeMismatch',
        `For variable must be numeric: ${statement.variable}`
      );
    }
    const startExpression = this.getExpression(statement.start);
    const endExpression = this.getExpression(statement.end);
    const stepExpression = this.getExpression(statement.step);
    let evaluateCount = 0;
    for (;;) {
      this.tick();
      this.activeScope = scope;
      const start = requireNumber(
        yield* this.evaluate(startExpression, scope),
        'ShapeTypeMismatch',
        'For start'
      );
      const end = requireNumber(
        yield* this.evaluate(endExpression, scope),
        'ShapeTypeMismatch',
        'For end'
      );
      const step = requireNumber(
        yield* this.evaluate(stepExpression, scope),
        'ShapeTypeMismatch',
        'For step'
      );
      let current: number;
      if (evaluateCount === 0) {
        current = start;
      } else {
        const previous = Number(binding.value.value);
        current = statement.direction === 'dec' ? previous - step : previous + step;
      }
      const inRange = statement.direction === 'dec' ? current >= end : current <= end;
      binding.value = assignScalar(binding.value.type, realScalar(current));
      if (step === 0) {
        throw new FgRuntimeError('StepIsZero', 'For loop step must not be zero');
      }
      if (step < 0) {
        throw new FgRuntimeError('StepIsNegative', 'For loop step must be positive');
      }
      this.activeScope = scope;
      yield { type: 'statement', statement };
      if (!inRange) return;
      evaluateCount += 1;
      yield* this.executeBlock(statement.body, new Scope(scope));
    }
  }

  private *executeCall(
    statement: Extract<FgStatement, { kind: 'call' }>,
    scope: Scope
  ): FlowGenerator {
    let source = statement.expression.trim();
    if (source === '') {
      throw new FgRuntimeError('SyntaxError', 'Incomplete call statement');
    }
    if (!source.includes('(')) {
      source = `${source}()`;
    }
    const expression = this.getExpression(source);
    if (expression.kind !== 'call') {
      throw new FgRuntimeError('SyntaxError', `Call statement requires a function call: ${source}`);
    }
    const args: FgValue[] = [];
    for (const arg of expression.args) {
      args.push(yield* this.evaluate(arg, scope));
    }
    if (isBuiltinFunction(expression.name)) {
      evaluateBuiltin(expression.name, args, this.builtinOptions());
      return;
    }
    yield* this.invokeUserFunction(expression.name, args, false);
  }

  private builtinOptions(): BuiltinOptions {
    return {
      random: this.random,
      endOfFile: () => this.streams.endOfFile(),
    };
  }

  private *invokeUserFunction(
    rawName: string,
    args: FgValue[],
    valueRequired: boolean
  ): FlowGenerator<FgValue | undefined> {
    const fn = this.functions.get(rawName.trim().toLowerCase());
    if (fn === undefined) {
      throw new FgRuntimeError('MethodNotDefined', `Function not defined: ${rawName}`);
    }
    if (fn.returnType === 'None' && valueRequired) {
      throw new FgRuntimeError('FuncReturnsNoValue', `Function ${fn.name} returns no value`);
    }
    if (args.length !== fn.parameters.length) {
      throw new FgRuntimeError(
        'ArgCountMismatch',
        `${fn.name} requires ${fn.parameters.length} argument(s), got ${args.length}`
      );
    }
    this.depth += 1;
    if (this.depth > MAX_CALL_DEPTH) {
      this.depth -= 1;
      throw new FgRuntimeError('StackOverflow', `Maximum call depth exceeded in ${fn.name}`);
    }
    try {
      const scope = new Scope(null);
      for (let i = 0; i < fn.parameters.length; i += 1) {
        const parameter = fn.parameters[i];
        const arg = args[i];
        if (!isFgScalarType(parameter.type)) {
          throw new FgRuntimeError(
            'ShapeTypeMismatch',
            `Invalid parameter type for ${parameter.name}: ${parameter.type}`
          );
        }
        if (parameter.isArray) {
          if (arg.kind !== 'array' || arg.elementType !== parameter.type) {
            throw new FgRuntimeError(
              'ArgTypeMismatch',
              `${fn.name} parameter ${parameter.name} requires a ${parameter.type} Array`
            );
          }
          scope.declare({ name: parameter.name, value: arg });
        } else {
          if (arg.kind !== 'scalar') {
            throw new FgRuntimeError(
              'ArgTypeMismatch',
              `${fn.name} parameter ${parameter.name} requires a scalar`
            );
          }
          scope.declare({
            name: parameter.name,
            value: assignScalar(parameter.type, arg),
          });
        }
      }
      this.tick();
      yield* this.executeBlock(fn.body, scope);
      if (fn.returnType === 'None') return undefined;
      if (!isFgScalarType(fn.returnType)) {
        throw new FgRuntimeError('ShapeTypeMismatch', `Invalid return type for ${fn.name}`);
      }
      if (fn.returnVariable.trim() === '') {
        throw new FgRuntimeError('FuncMissingReturnVar', `Function ${fn.name} has no return variable`);
      }
      const returnBinding = scope.resolve(fn.returnVariable);
      if (returnBinding === undefined) {
        throw new FgRuntimeError(
          'VarNotDeclared',
          `Return variable not declared: ${fn.returnVariable}`
        );
      }
      if (returnBinding.value.kind !== 'scalar') {
        throw new FgRuntimeError(
          'AssignTypeMismatch',
          `Return variable must be a scalar: ${fn.returnVariable}`
        );
      }
      if (!returnBinding.value.initialized) {
        throw new FgRuntimeError(
          'VarNotInitialized',
          `Return variable not initialized: ${fn.returnVariable}`
        );
      }
      return assignScalar(fn.returnType, returnBinding.value);
    } finally {
      this.depth -= 1;
    }
  }
}

export function executeFlowProgram(
  program: FgProgram,
  options: FlowExecutionOptions = {}
): FlowExecutionResult {
  const interpreter = new FlowInterpreter(program, options);
  const inputs = options.inputs ?? [];
  let inputIndex = 0;
  const run = interpreter.createRun();
  let step: IteratorResult<FlowYield, FlowExecutionResult | undefined> = run.next(undefined);
  while (!step.done) {
    if (step.value.type === 'input') {
      if (inputIndex >= inputs.length) {
        run.throw(new FgRuntimeError('InputRequired', `Input required for ${step.value.variable}`));
        throw new FgRuntimeError('InternalError', 'Interpreter did not stop after InputRequired');
      }
      step = run.next(inputs[inputIndex]);
      inputIndex += 1;
    } else {
      step = run.next(undefined);
    }
  }
  if (step.value === undefined) {
    throw new FgRuntimeError('InternalError', 'Interpreter ended without a result');
  }
  return step.value;
}

export class FlowSession {
  private readonly interpreter: FlowInterpreter;
  private readonly run: Generator<FlowYield, FlowExecutionResult | undefined, string | undefined>;
  private deliveredOutputs = 0;
  private awaitingInput = false;
  private closed = false;
  private finishedEvent: FlowSessionEvent | null = null;

  constructor(program: FgProgram, options: FlowExecutionOptions = {}) {
    this.interpreter = new FlowInterpreter(program, options);
    this.run = this.interpreter.createRun();
  }

  step(): FlowSessionEvent {
    if (this.closed) {
      if (this.finishedEvent !== null) return this.finishedEvent;
      throw new FgRuntimeError('InternalError', 'Flow session is closed');
    }
    if (this.awaitingInput) {
      throw new FgRuntimeError('InputRequired', 'Flow session is waiting for input');
    }
    return this.advance(undefined);
  }

  provideInput(value: string): FlowSessionEvent {
    if (this.closed) {
      throw new FgRuntimeError('InternalError', 'Flow session is closed');
    }
    if (!this.awaitingInput) {
      throw new FgRuntimeError('InputError', 'Flow session is not waiting for input');
    }
    this.awaitingInput = false;
    return this.advance(value);
  }

  cancel(): void {
    if (this.closed) return;
    this.closed = true;
    this.awaitingInput = false;
    this.finishedEvent = null;
    this.run.return(undefined);
  }

  filesSnapshot(): Record<string, string> {
    return this.interpreter.filesSnapshot();
  }

  private advance(input: string | undefined): FlowSessionEvent {
    let result: IteratorResult<FlowYield, FlowExecutionResult | undefined>;
    try {
      result = this.run.next(input);
    } catch (error: unknown) {
      this.closed = true;
      this.awaitingInput = false;
      throw error;
    }
    if (result.done) {
      this.closed = true;
      this.awaitingInput = false;
      if (result.value === undefined) {
        throw new FgRuntimeError('InternalError', 'Interpreter ended without a result');
      }
      const event: FlowSessionEvent = {
        type: 'finished',
        result: result.value,
        variables: this.interpreter.variablesSnapshot(),
        turtle: this.interpreter.turtleState(),
        outputs: this.collectOutputs(),
      };
      this.finishedEvent = event;
      return event;
    }
    const yielded = result.value;
    const base: FlowSessionEventBase = {
      variables: this.interpreter.variablesSnapshot(),
      turtle: this.interpreter.turtleState(),
      outputs: this.collectOutputs(),
    };
    if (yielded.type === 'input') {
      this.awaitingInput = true;
      return {
        type: 'input',
        request: { variable: yielded.variable, valueType: yielded.valueType },
        statement: yielded.statement,
        ...base,
      };
    }
    return { type: 'statement', statement: yielded.statement, ...base };
  }

  private collectOutputs(): string[] {
    const all = this.interpreter.outputsSnapshot();
    const fresh = all.slice(this.deliveredOutputs);
    this.deliveredOutputs = all.length;
    return fresh;
  }
}
