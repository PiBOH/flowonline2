import type {
  FgAttribute,
  FgFunction,
  FgParameter,
  FgProgram,
  FgStatement,
  FgType,
} from './model';
import { FgRuntimeError } from './values';
import { normalizePenColor } from '../utils/turtle';

function xmlError(message: string): FgRuntimeError {
  return new FgRuntimeError('XmlError', message);
}

function getAttrCI(element: Element, name: string): string | undefined {
  const lower = name.toLowerCase();
  for (const attribute of Array.from(element.attributes)) {
    if (attribute.name.toLowerCase() === lower) {
      return attribute.value;
    }
  }
  return undefined;
}

function hasAttrCI(element: Element, name: string): boolean {
  return getAttrCI(element, name) !== undefined;
}

function attrOr(element: Element, names: readonly string[], fallback: string): string {
  for (const name of names) {
    const value = getAttrCI(element, name);
    if (value !== undefined) return value;
  }
  return fallback;
}

function toBoolean(text: string | undefined, fallback: boolean): boolean {
  if (text === undefined) return fallback;
  return text.trim().toLowerCase() === 'true';
}

function parseType(text: string | undefined): FgType {
  switch ((text ?? '').trim().toLowerCase()) {
    case 'boolean':
      return 'Boolean';
    case 'integer':
      return 'Integer';
    case 'real':
      return 'Real';
    case 'string':
      return 'String';
    default:
      return 'None';
  }
}

function typeToName(type: FgType): string {
  return type;
}

function childElements(element: Element): Element[] {
  return Array.from(element.children);
}

function childCI(element: Element, name: string): Element | undefined {
  const lower = name.toLowerCase();
  return childElements(element).find((child) => child.nodeName.toLowerCase() === lower);
}

function attachComment(statement: FgStatement, element: Element): FgStatement {
  const comment = getAttrCI(element, 'comment');
  if (comment !== undefined) {
    statement.comment = comment;
  }
  return statement;
}

function parseDeclareStatement(element: Element): FgStatement {
  let nameText: string;
  let sizeText: string;
  let legacyArray = false;
  if (hasAttrCI(element, 'name')) {
    nameText = getAttrCI(element, 'name') ?? '';
    sizeText = getAttrCI(element, 'size') ?? '';
  } else {
    const variables = getAttrCI(element, 'variables') ?? '';
    const open = variables.indexOf('[');
    const close = variables.indexOf(']');
    if (open !== -1) {
      nameText = variables.slice(0, open);
      legacyArray = close > open;
      sizeText = close > open ? variables.slice(open + 1, close) : '';
    } else {
      nameText = variables;
      sizeText = '';
    }
  }
  const names = nameText
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name.length > 0);
  const arrayAttribute = toBoolean(getAttrCI(element, 'array'), false);
  const isArray = arrayAttribute || legacyArray || sizeText.trim() !== '';
  return attachComment(
    {
      kind: 'declare',
      names,
      type: parseType(getAttrCI(element, 'type')),
      isArray,
      size: sizeText.trim(),
    },
    element
  );
}

function parseStatements(parent: Element | undefined): FgStatement[] {
  if (parent === undefined) return [];
  const statements: FgStatement[] = [];
  for (const child of childElements(parent)) {
    statements.push(parseStatement(child));
  }
  return statements;
}

function parseParameter(element: Element): FgParameter {
  return {
    name: (getAttrCI(element, 'name') ?? '').trim(),
    type: parseType(getAttrCI(element, 'type')),
    isArray: toBoolean(getAttrCI(element, 'array'), false),
  };
}

function parseFunction(element: Element): FgFunction {
  const name = getAttrCI(element, 'name');
  if (name === undefined) {
    throw xmlError('Function is missing the name attribute');
  }
  const parametersElement = childCI(element, 'parameters');
  const parameters: FgParameter[] = [];
  if (parametersElement !== undefined) {
    for (const child of childElements(parametersElement)) {
      if (child.nodeName.toLowerCase() === 'parameter') {
        parameters.push(parseParameter(child));
      }
    }
  }
  return {
    name: name.trim(),
    returnType: parseType(getAttrCI(element, 'type')),
    returnVariable: (getAttrCI(element, 'variable') ?? '').trim(),
    parameters,
    body: parseStatements(childCI(element, 'body')),
  };
}

function parseStatement(element: Element): FgStatement {
  const tag = element.nodeName.toLowerCase();
  switch (tag) {
    case 'input':
      return attachComment(
        { kind: 'input', variable: (getAttrCI(element, 'variable') ?? '').trim() },
        element
      );
    case 'output':
      return attachComment(
        {
          kind: 'output',
          expression: attrOr(element, ['expression', 'value'], ''),
          newline: toBoolean(getAttrCI(element, 'newline'), true),
        },
        element
      );
    case 'declare':
      return parseDeclareStatement(element);
    case 'assign':
      return attachComment(
        {
          kind: 'assign',
          variable: (getAttrCI(element, 'variable') ?? '').trim(),
          expression: attrOr(element, ['expression', 'value'], ''),
        },
        element
      );
    case 'call':
      return attachComment(
        {
          kind: 'call',
          expression: attrOr(element, ['expression', 'value'], ''),
        },
        element
      );
    case 'if':
      return attachComment(
        {
          kind: 'if',
          expression: getAttrCI(element, 'expression') ?? '',
          then: parseStatements(childCI(element, 'then')),
          else: parseStatements(childCI(element, 'else')),
        },
        element
      );
    case 'while':
      return attachComment(
        {
          kind: 'while',
          expression: getAttrCI(element, 'expression') ?? '',
          body: parseStatements(element),
        },
        element
      );
    case 'for': {
      const direction = (getAttrCI(element, 'direction') ?? 'inc').trim().toLowerCase();
      return attachComment(
        {
          kind: 'for',
          variable: (getAttrCI(element, 'variable') ?? '').trim(),
          start: getAttrCI(element, 'start') ?? '',
          end: getAttrCI(element, 'end') ?? '',
          direction: direction === 'dec' ? 'dec' : 'inc',
          step: getAttrCI(element, 'step') ?? '1',
          body: parseStatements(element),
        },
        element
      );
    }
    case 'do':
      return attachComment(
        {
          kind: 'do',
          expression: getAttrCI(element, 'expression') ?? '',
          body: parseStatements(element),
        },
        element
      );
    case 'comment':
      return {
        kind: 'comment',
        text: getAttrCI(element, 'text') ?? '',
      };
    case 'breakpoint':
      return {
        kind: 'breakpoint',
        expression: getAttrCI(element, 'expression') ?? '',
        always: toBoolean(getAttrCI(element, 'always'), true),
      };
    case 'forward': {
      const pen = (getAttrCI(element, 'pen') ?? 'down').trim().toLowerCase();
      return {
        kind: 'forward',
        expression: getAttrCI(element, 'expression') ?? '',
        pen: pen === 'up' ? 'up' : 'down',
      };
    }
    case 'turn': {
      const rotate = (getAttrCI(element, 'rotate') ?? 'right').trim().toLowerCase();
      return {
        kind: 'turn',
        expression: getAttrCI(element, 'expression') ?? '',
        rotate: rotate === 'left' ? 'left' : 'right',
      };
    }
    case 'home':
      return attachComment({ kind: 'home' }, element);
    case 'clear':
      return attachComment({ kind: 'clear' }, element);
    case 'open': {
      const mode = (getAttrCI(element, 'mode') ?? 'read').trim().toLowerCase();
      return {
        kind: 'open',
        expression: getAttrCI(element, 'expression') ?? '',
        mode: mode === 'write' ? 'write' : 'read',
      };
    }
    case 'close': {
      const mode = (getAttrCI(element, 'mode') ?? 'read').trim().toLowerCase();
      return { kind: 'close', mode: mode === 'write' ? 'write' : 'read' };
    }
    case 'read':
      return {
        kind: 'read',
        variable: (getAttrCI(element, 'variable') ?? '').trim(),
      };
    case 'write':
      return {
        kind: 'write',
        expression: attrOr(element, ['expression', 'value'], ''),
      };
    case 'pen':
      return {
        kind: 'pen',
        color: normalizePenColor(getAttrCI(element, 'color')),
      };
    default:
      return {
        kind: 'comment',
        text: `Unsupported shape: ${element.nodeName}`,
      };
  }
}

export function parseFlowgorithmXml(xml: string): FgProgram {
  const parser = new DOMParser();
  const document = parser.parseFromString(xml, 'application/xml');
  const parseError = document.querySelector('parsererror');
  if (parseError !== null) {
    throw xmlError(`Invalid Flowgorithm XML: ${parseError.textContent ?? 'parse error'}`);
  }
  const root = document.documentElement;
  if (root === null || root.nodeName.toLowerCase() !== 'flowgorithm') {
    throw xmlError('Root element must be <flowgorithm>');
  }
  const attributes: FgAttribute[] = [];
  const attributesElement = childCI(root, 'attributes');
  if (attributesElement !== undefined) {
    for (const child of childElements(attributesElement)) {
      if (child.nodeName.toLowerCase() === 'attribute') {
        attributes.push({
          name: getAttrCI(child, 'name') ?? '',
          value: getAttrCI(child, 'value') ?? '',
        });
      }
    }
  }
  const functions: FgFunction[] = [];
  for (const child of childElements(root)) {
    if (child.nodeName.toLowerCase() === 'function') {
      functions.push(parseFunction(child));
    }
  }
  return {
    fileVersion: getAttrCI(root, 'fileversion') ?? '4.2',
    attributes,
    functions,
  };
}

function escapeXmlAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\r/g, '&#13;')
    .replace(/\n/g, '&#10;')
    .replace(/\t/g, '&#9;');
}

function pad(level: number): string {
  return '    '.repeat(level);
}

function attr(name: string, value: string): string {
  return ` ${name}="${escapeXmlAttribute(value)}"`;
}

function boolText(value: boolean): string {
  return value ? 'True' : 'False';
}

function commentAttribute(statement: FgStatement): string {
  return statement.comment !== undefined ? attr('comment', statement.comment) : '';
}

function serializeStatements(statements: readonly FgStatement[], level: number): string {
  return statements.map((statement) => serializeStatement(statement, level)).join('');
}

function serializeContainer(
  tag: string,
  attributes: string,
  body: readonly FgStatement[],
  level: number
): string {
  const linePad = pad(level);
  if (body.length === 0) {
    return `${linePad}<${tag}${attributes}/>\n`;
  }
  return (
    `${linePad}<${tag}${attributes}>\n` +
    serializeStatements(body, level + 1) +
    `${linePad}</${tag}>\n`
  );
}

function serializeStatement(statement: FgStatement, level: number): string {
  const linePad = pad(level);
  const comment = commentAttribute(statement);
  switch (statement.kind) {
    case 'declare':
      return (
        `${linePad}<declare` +
        attr('name', statement.names.join(', ')) +
        attr('type', typeToName(statement.type)) +
        attr('array', boolText(statement.isArray)) +
        attr('size', statement.size) +
        `${comment}/>\n`
      );
    case 'assign':
      return (
        `${linePad}<assign` +
        attr('variable', statement.variable) +
        attr('expression', statement.expression) +
        `${comment}/>\n`
      );
    case 'input':
      return `${linePad}<input${attr('variable', statement.variable)}${comment}/>\n`;
    case 'output':
      return (
        `${linePad}<output` +
        attr('expression', statement.expression) +
        attr('newline', boolText(statement.newline)) +
        `${comment}/>\n`
      );
    case 'if':
      return (
        `${linePad}<if${attr('expression', statement.expression)}${comment}>\n` +
        serializeContainer('then', '', statement.then, level + 1) +
        serializeContainer('else', '', statement.else, level + 1) +
        `${linePad}</if>\n`
      );
    case 'while':
      return serializeContainer(
        'while',
        attr('expression', statement.expression) + comment,
        statement.body,
        level
      );
    case 'for':
      return serializeContainer(
        'for',
        attr('variable', statement.variable) +
          attr('start', statement.start) +
          attr('end', statement.end) +
          attr('direction', statement.direction) +
          attr('step', statement.step) +
          comment,
        statement.body,
        level
      );
    case 'do':
      return serializeContainer(
        'do',
        attr('expression', statement.expression) + comment,
        statement.body,
        level
      );
    case 'call':
      return `${linePad}<call${attr('expression', statement.expression)}${comment}/>\n`;
    case 'comment':
      return `${linePad}<comment${attr('text', statement.text)}/>\n`;
    case 'breakpoint':
      return (
        `${linePad}<breakpoint` +
        attr('expression', statement.expression) +
        attr('always', boolText(statement.always)) +
        `${comment}/>\n`
      );
    case 'forward':
      return (
        `${linePad}<forward` +
        attr('expression', statement.expression) +
        attr('pen', statement.pen) +
        `${comment}/>\n`
      );
    case 'turn':
      return (
        `${linePad}<turn` +
        attr('expression', statement.expression) +
        attr('rotate', statement.rotate) +
        `${comment}/>\n`
      );
    case 'home':
      return `${linePad}<home${comment}/>\n`;
    case 'clear':
      return `${linePad}<clear${comment}/>\n`;
    case 'open':
      return (
        `${linePad}<open` +
        attr('expression', statement.expression) +
        attr('mode', statement.mode) +
        `${comment}/>\n`
      );
    case 'close':
      return `${linePad}<close${attr('mode', statement.mode)}${comment}/>\n`;
    case 'read':
      return `${linePad}<read${attr('variable', statement.variable)}${comment}/>\n`;
    case 'write':
      return `${linePad}<write${attr('expression', statement.expression)}${comment}/>\n`;
    case 'pen':
      return `${linePad}<pen${attr('color', statement.color)}${comment}/>\n`;
  }
  return '';
}

function serializeFunction(fn: FgFunction, level: number): string {
  const linePad = pad(level);
  let result =
    `${linePad}<function` +
    attr('name', fn.name) +
    attr('type', typeToName(fn.returnType)) +
    attr('variable', fn.returnVariable) +
    '>\n';
  if (fn.parameters.length === 0) {
    result += `${pad(level + 1)}<parameters/>\n`;
  } else {
    result += `${pad(level + 1)}<parameters>\n`;
    for (const parameter of fn.parameters) {
      result +=
        `${pad(level + 2)}<parameter` +
        attr('name', parameter.name) +
        attr('type', typeToName(parameter.type)) +
        attr('array', boolText(parameter.isArray)) +
        '/>\n';
    }
    result += `${pad(level + 1)}</parameters>\n`;
  }
  result += serializeContainer('body', '', fn.body, level + 1);
  result += `${linePad}</function>\n`;
  return result;
}

export function serializeFlowgorithmXml(program: FgProgram): string {
  let xml = '<?xml version="1.0"?>\n';
  xml += `<flowgorithm${attr('fileversion', program.fileVersion)}>\n`;
  if (program.attributes.length === 0) {
    xml += '    <attributes/>\n';
  } else {
    xml += '    <attributes>\n';
    for (const attribute of program.attributes) {
      xml += `        <attribute${attr('name', attribute.name)}${attr('value', attribute.value)}/>\n`;
    }
    xml += '    </attributes>\n';
  }
  for (const fn of program.functions) {
    xml += serializeFunction(fn, 1);
  }
  xml += '</flowgorithm>\n';
  return xml;
}
