import type { Statement } from '../types/flow';
import type { FgFunction, FgProgram, FgStatement } from './model';

export interface ProgramExecutionSource {
  program: FgProgram;
  blockIds: WeakMap<FgStatement, string>;
}

function toFgStatements(
  statements: readonly Statement[],
  blockIds: WeakMap<FgStatement, string>
): FgStatement[] {
  return statements.map((statement) => toFgStatement(statement, blockIds));
}

function toFgStatement(statement: Statement, blockIds: WeakMap<FgStatement, string>): FgStatement {
  const comment = statement.comment;
  const commentField = comment !== undefined ? { comment } : {};
  let result: FgStatement;
  switch (statement.type) {
    case 'declare':
      result = {
        kind: 'declare',
        names: statement.variableName
          .split(',')
          .map((name) => name.trim())
          .filter((name) => name.length > 0),
        type: statement.variableType,
        isArray: statement.isArray,
        size: statement.arraySize,
        ...commentField,
      };
      break;
    case 'assign':
      result = {
        kind: 'assign',
        variable: statement.variableName.trim(),
        expression: statement.expression,
        ...commentField,
      };
      break;
    case 'input':
      result = {
        kind: 'input',
        variable: statement.variableName.trim(),
        ...commentField,
      };
      break;
    case 'output':
      result = {
        kind: 'output',
        expression: statement.expression,
        newline: statement.newline,
        ...commentField,
      };
      break;
    case 'if':
      result = {
        kind: 'if',
        expression: statement.condition,
        then: toFgStatements(statement.thenBranch, blockIds),
        else: toFgStatements(statement.elseBranch, blockIds),
        ...commentField,
      };
      break;
    case 'while':
      result = {
        kind: 'while',
        expression: statement.condition,
        body: toFgStatements(statement.body, blockIds),
        ...commentField,
      };
      break;
    case 'for':
      result = {
        kind: 'for',
        variable: statement.variableName.trim(),
        start: statement.startValue,
        end: statement.endValue,
        direction: statement.direction,
        step: statement.stepValue,
        body: toFgStatements(statement.body, blockIds),
        ...commentField,
      };
      break;
    case 'do':
      result = {
        kind: 'do',
        expression: statement.condition,
        body: toFgStatements(statement.body, blockIds),
        ...commentField,
      };
      break;
    case 'call': {
      const functionName = statement.functionName.trim();
      const args = statement.arguments.trim();
      const expression = functionName.includes('(')
        ? functionName
        : args.length > 0
          ? `${functionName}(${args})`
          : `${functionName}()`;
      result = { kind: 'call', expression, ...commentField };
      break;
    }
    case 'comment':
      result = { kind: 'comment', text: statement.text };
      break;
    case 'forward':
      result = {
        kind: 'forward',
        expression: statement.expression,
        pen: statement.pen,
        ...commentField,
      };
      break;
    case 'turn':
      result = {
        kind: 'turn',
        expression: statement.expression,
        rotate: statement.rotate,
        ...commentField,
      };
      break;
    case 'home':
      result = { kind: 'home', ...commentField };
      break;
    case 'clear':
      result = { kind: 'clear', ...commentField };
      break;
    case 'pen':
      result = { kind: 'pen', color: statement.color, ...commentField };
      break;
  }
  blockIds.set(result, statement.id);
  return result;
}

export function buildProgramFromStatements(
  statements: readonly Statement[],
  template?: FgProgram | null
): ProgramExecutionSource {
  const blockIds = new WeakMap<FgStatement, string>();
  const main: FgFunction = {
    name: 'Main',
    returnType: 'None',
    returnVariable: '',
    parameters: [],
    body: toFgStatements(statements, blockIds),
  };
  const functions: FgFunction[] = [main];
  if (template !== undefined && template !== null) {
    for (const fn of template.functions) {
      if (fn.name.trim().toLowerCase() !== 'main') {
        functions.push(fn);
      }
    }
  }
  const program: FgProgram = {
    fileVersion: template?.fileVersion ?? '4.2',
    attributes: template?.attributes.map((attribute) => ({ ...attribute })) ?? [],
    functions,
  };
  return { program, blockIds };
}

const UI_STATEMENT_KINDS = new Set<FgStatement['kind']>([
  'declare',
  'assign',
  'input',
  'output',
  'if',
  'while',
  'for',
  'do',
  'call',
  'comment',
  'forward',
  'turn',
  'home',
  'clear',
  'pen',
]);

function mapStatementList(
  fgStatements: readonly FgStatement[],
  uiStatements: readonly Statement[],
  blockIds: WeakMap<FgStatement, string>
): void {
  let uiIndex = 0;
  for (const fg of fgStatements) {
    if (!UI_STATEMENT_KINDS.has(fg.kind)) continue;
    const ui = uiStatements[uiIndex];
    uiIndex += 1;
    if (ui === undefined) continue;
    blockIds.set(fg, ui.id);
    if (fg.kind === 'if' && ui.type === 'if') {
      mapStatementList(fg.then, ui.thenBranch, blockIds);
      mapStatementList(fg.else, ui.elseBranch, blockIds);
    } else if (
      (fg.kind === 'while' || fg.kind === 'for' || fg.kind === 'do') &&
      (ui.type === 'while' || ui.type === 'for' || ui.type === 'do')
    ) {
      mapStatementList(fg.body, ui.body, blockIds);
    }
  }
}

export function mapMainStatements(
  program: FgProgram,
  statements: readonly Statement[]
): ProgramExecutionSource {
  const blockIds = new WeakMap<FgStatement, string>();
  const main =
    program.functions.find((fn) => fn.name === 'Main') ??
    program.functions.find((fn) => fn.name.trim().toLowerCase() === 'main');
  if (main !== undefined) {
    mapStatementList(main.body, statements, blockIds);
  }
  return { program, blockIds };
}
