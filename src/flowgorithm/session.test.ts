import { describe, expect, it } from 'vitest';
import { FlowSession, parseFlowgorithmXml } from './index';
import type { FgProgram } from './model';
import { buildProgramFromStatements, mapMainStatements } from './bridge';
import type { Statement } from '../types/flow';
import { FprgParser } from '../utils/fprgParser';

function mainProgram(body: string): FgProgram {
  return parseFlowgorithmXml(`<?xml version="1.0"?>
<flowgorithm fileversion="4.2">
    <function name="Main" type="None" variable="">
        <parameters/>
        <body>
${body}
        </body>
    </function>
</flowgorithm>`);
}

describe('FlowSession interactive execution', () => {
  it('steps statements, pauses for input and exposes variables, turtle and outputs', () => {
    const program = mainProgram(`
      <declare name="n" type="Integer" array="False" size=""/>
      <input variable="n"/>
      <output expression="n + 1"/>
      <forward expression="n * 10" pen="down"/>
      <turn expression="90" rotate="right"/>
      <output expression="&quot;done&quot;"/>
    `);
    const session = new FlowSession(program);

    const declared = session.step();
    expect(declared.type).toBe('statement');
    if (declared.type !== 'statement') return;
    expect(declared.statement.kind).toBe('declare');
    expect(declared.variables.n).toMatchObject({
      name: 'n',
      type: 'Integer',
      isArray: false,
      value: undefined,
    });

    const inputEvent = session.step();
    expect(inputEvent.type).toBe('input');
    if (inputEvent.type !== 'input') return;
    expect(inputEvent.request).toEqual({ variable: 'n', valueType: 'Integer' });
    expect(() => session.step()).toThrow('waiting for input');

    const inputDone = session.provideInput('4');
    expect(inputDone.type).toBe('statement');
    expect(inputDone.variables.n?.value).toBe(4);

    const outputEvent = session.step();
    expect(outputEvent.type).toBe('statement');
    expect(outputEvent.outputs).toEqual(['5']);

    const forwardEvent = session.step();
    expect(forwardEvent.type).toBe('statement');
    expect(forwardEvent.turtle.segments).toHaveLength(1);
    expect(forwardEvent.turtle.visible).toBe(true);

    const turnEvent = session.step();
    expect(turnEvent.type).toBe('statement');
    expect(turnEvent.turtle.angle).toBeCloseTo(0);

    const lastOutput = session.step();
    expect(lastOutput.type).toBe('statement');
    expect(lastOutput.outputs).toEqual(['done']);

    const finished = session.step();
    expect(finished.type).toBe('finished');
    if (finished.type !== 'finished') return;
    expect(finished.result.output).toBe('5\ndone\n');
    expect(finished.result.outputs).toEqual(['5', 'done']);
    expect(finished.result.turtle.commands).toEqual([
      { action: 'draw', value: 40 },
      { action: 'turn', value: -90 },
    ]);
  });

  it('runs loaded multi-function programs with file I/O through the session', () => {
    const xml = `<?xml version="1.0"?>
<flowgorithm fileversion="4.2">
    <function name="Main" type="None" variable="">
        <parameters/>
        <body>
            <declare name="s" type="String" array="False" size=""/>
            <open expression="&quot;out.txt&quot;" mode="write"/>
            <write expression="&quot;hello&quot;"/>
            <close mode="write"/>
            <call expression="Greet()"/>
            <open expression="&quot;out.txt&quot;" mode="read"/>
            <read variable="s"/>
            <close mode="read"/>
            <output expression="s"/>
        </body>
    </function>
    <function name="Greet" type="None" variable="">
        <parameters/>
        <body>
            <output expression="&quot;from function&quot;"/>
        </body>
    </function>
</flowgorithm>`;
    const parsed = FprgParser.parse(xml);
    expect(parsed.program.functions.map((fn) => fn.name)).toEqual(['Main', 'Greet']);
    const source = mapMainStatements(parsed.program, parsed.statements);
    const mainBody = parsed.program.functions[0].body;
    expect(source.blockIds.get(mainBody[0])).toBe(parsed.statements[0].id);
    expect(source.blockIds.get(mainBody[4])).toBe(parsed.statements[1].id);
    expect(source.blockIds.get(mainBody[8])).toBe(parsed.statements[2].id);

    const session = new FlowSession(source.program);
    let event = session.step();
    const outputs: string[] = [];
    while (event.type !== 'finished') {
      outputs.push(...event.outputs);
      event = session.step();
    }
    outputs.push(...event.outputs);
    expect(outputs).toEqual(['from function', 'hello']);
    expect(event.result.files).toEqual({ 'out.txt': 'hello\n' });
  });
});

describe('UI to core bridge', () => {
  it('converts UI statements, maps block ids and runs turtle output', () => {
    const statements: Statement[] = [
      { id: 'b1', type: 'declare', variableName: 'x', variableType: 'Integer', isArray: false, arraySize: '' },
      { id: 'b2', type: 'assign', variableName: 'x', expression: '2 + 3' },
      { id: 'b3', type: 'output', expression: 'x', newline: true },
      { id: 'b4', type: 'forward', expression: 'x * 10', pen: 'down' },
    ];
    const source = buildProgramFromStatements(statements);
    const mainBody = source.program.functions[0].body;
    expect(source.blockIds.get(mainBody[0])).toBe('b1');
    expect(source.blockIds.get(mainBody[3])).toBe('b4');

    const session = new FlowSession(source.program);
    let event = session.step();
    const outputs: string[] = [];
    while (event.type !== 'finished') {
      outputs.push(...event.outputs);
      event = session.step();
    }
    outputs.push(...event.outputs);
    expect(outputs).toEqual(['5']);
    expect(event.result.turtle.segments).toHaveLength(1);
  });

  it('converts UI newline and string escape syntax to core expressions', () => {
    const statements: Statement[] = [
      { id: 'o1', type: 'output', expression: '"a" & \\n & "b"', newline: true },
      { id: 'o2', type: 'output', expression: '"x\\ny \\"z\\""', newline: false },
    ];
    const source = buildProgramFromStatements(statements);
    const session = new FlowSession(source.program);
    let event = session.step();
    const outputs: string[] = [];
    while (event.type !== 'finished') {
      outputs.push(...event.outputs);
      event = session.step();
    }
    outputs.push(...event.outputs);
    expect(outputs).toEqual(['a\rb', 'x\ny "z"']);
    expect(event.result.output).toBe('a\rb\nx\ny "z"');
  });
});
