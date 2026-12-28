import type { PenColor } from '../types/flow';

export type FgType = 'None' | 'Integer' | 'Real' | 'Boolean' | 'String';
export type FgScalarType = Exclude<FgType, 'None'>;

export interface FgAttribute {
  name: string;
  value: string;
}

export interface FgParameter {
  name: string;
  type: FgType;
  isArray: boolean;
}

interface FgStatementBase {
  comment?: string;
}

export interface FgDeclareStatement extends FgStatementBase {
  kind: 'declare';
  names: string[];
  type: FgType;
  isArray: boolean;
  size: string;
}

export interface FgAssignStatement extends FgStatementBase {
  kind: 'assign';
  variable: string;
  expression: string;
}

export interface FgInputStatement extends FgStatementBase {
  kind: 'input';
  variable: string;
}

export interface FgOutputStatement extends FgStatementBase {
  kind: 'output';
  expression: string;
  newline: boolean;
}

export interface FgIfStatement extends FgStatementBase {
  kind: 'if';
  expression: string;
  then: FgStatement[];
  else: FgStatement[];
}

export interface FgWhileStatement extends FgStatementBase {
  kind: 'while';
  expression: string;
  body: FgStatement[];
}

export interface FgForStatement extends FgStatementBase {
  kind: 'for';
  variable: string;
  start: string;
  end: string;
  direction: 'inc' | 'dec';
  step: string;
  body: FgStatement[];
}

export interface FgDoStatement extends FgStatementBase {
  kind: 'do';
  expression: string;
  body: FgStatement[];
}

export interface FgCallStatement extends FgStatementBase {
  kind: 'call';
  expression: string;
}

export interface FgCommentStatement extends FgStatementBase {
  kind: 'comment';
  text: string;
}

export interface FgBreakpointStatement extends FgStatementBase {
  kind: 'breakpoint';
  expression: string;
  always: boolean;
}

export interface FgForwardStatement extends FgStatementBase {
  kind: 'forward';
  expression: string;
  pen: 'down' | 'up';
}

export interface FgTurnStatement extends FgStatementBase {
  kind: 'turn';
  expression: string;
  rotate: 'left' | 'right';
}

export interface FgHomeStatement extends FgStatementBase {
  kind: 'home';
}

export interface FgClearStatement extends FgStatementBase {
  kind: 'clear';
}

export interface FgOpenStatement extends FgStatementBase {
  kind: 'open';
  expression: string;
  mode: 'read' | 'write';
}

export interface FgCloseStatement extends FgStatementBase {
  kind: 'close';
  mode: 'read' | 'write';
}

export interface FgReadStatement extends FgStatementBase {
  kind: 'read';
  variable: string;
}

export interface FgWriteStatement extends FgStatementBase {
  kind: 'write';
  expression: string;
}

export interface FgPenStatement extends FgStatementBase {
  kind: 'pen';
  color: PenColor;
}

export type FgStatement =
  | FgDeclareStatement
  | FgAssignStatement
  | FgInputStatement
  | FgOutputStatement
  | FgIfStatement
  | FgWhileStatement
  | FgForStatement
  | FgDoStatement
  | FgCallStatement
  | FgCommentStatement
  | FgBreakpointStatement
  | FgForwardStatement
  | FgTurnStatement
  | FgHomeStatement
  | FgClearStatement
  | FgOpenStatement
  | FgCloseStatement
  | FgReadStatement
  | FgWriteStatement
  | FgPenStatement;

export interface FgFunction {
  name: string;
  returnType: FgType;
  returnVariable: string;
  parameters: FgParameter[];
  body: FgStatement[];
}

export interface FgProgram {
  fileVersion: string;
  attributes: FgAttribute[];
  functions: FgFunction[];
}

export function isFgScalarType(type: FgType): type is FgScalarType {
  return type !== 'None';
}
