import { describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { FlowProvider, useFlow } from './FlowContext';
import type { Statement } from '../types/flow';
import { FprgParser } from '../utils/fprgParser';

type FlowApi = ReturnType<typeof useFlow>;

function renderFlow(): { api: () => FlowApi; unmount: () => void } {
  let current: FlowApi | null = null;
  const Capture: React.FC = () => {
    current = useFlow();
    return null;
  };
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  act(() => {
    root.render(React.createElement(FlowProvider, null, React.createElement(Capture)));
  });
  return {
    api: () => {
      if (current === null) throw new Error('FlowContext not mounted');
      return current;
    },
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

describe('FlowContext core engine integration', () => {
  it('runs, highlights blocks and updates console, variables and turtle', () => {
    const flow = renderFlow();
    const statements: Statement[] = [
      { id: 'b1', type: 'declare', variableName: 'x', variableType: 'Integer', isArray: false, arraySize: '' },
      { id: 'b2', type: 'assign', variableName: 'x', expression: '2 + 3' },
      { id: 'b3', type: 'output', expression: 'x', newline: true },
      { id: 'b4', type: 'forward', expression: 'x * 10', pen: 'down' },
    ];
    act(() => flow.api().loadProgram(statements, 'Test', 'Tester'));
    act(() => flow.api().startRun());

    const state = flow.api();
    expect(state.executionStatus).toBe('finished');
    expect(state.consoleMessages.filter((message) => message.type === 'output').map((message) => message.text)).toEqual(['5']);
    expect(state.variables.x.value).toBe(5);
    expect(state.turtle.segments).toHaveLength(1);
    expect(state.currentBlockId).toBeNull();
    flow.unmount();
  });

  it('pauses for input, validates it and resumes execution', () => {
    const flow = renderFlow();
    const statements: Statement[] = [
      { id: 'i1', type: 'declare', variableName: 'n', variableType: 'Integer', isArray: false, arraySize: '' },
      { id: 'i2', type: 'input', variableName: 'n' },
      { id: 'i3', type: 'output', expression: 'n * 2', newline: true },
    ];
    act(() => flow.api().loadProgram(statements, 'Input', 'Tester'));
    act(() => flow.api().startRun());
    expect(flow.api().executionStatus).toBe('input_pause');
    expect(flow.api().currentBlockId).toBe('i2');

    act(() => flow.api().submitInput('abc'));
    expect(flow.api().executionStatus).toBe('input_pause');
    expect(flow.api().consoleMessages.some((message) => message.type === 'error')).toBe(true);

    act(() => flow.api().submitInput('+'));
    expect(flow.api().executionStatus).toBe('input_pause');
    expect(flow.api().consoleMessages.filter((message) => message.type === 'error')).toHaveLength(2);

    act(() => flow.api().submitInput('4'));
    const state = flow.api();
    expect(state.executionStatus).toBe('finished');
    expect(state.variables.n.value).toBe(4);
    expect(state.consoleMessages.filter((message) => message.type === 'output').map((message) => message.text)).toEqual(['8']);
    flow.unmount();
  });

  it('steps one statement at a time and stops execution', () => {
    const flow = renderFlow();
    const statements: Statement[] = [
      { id: 's1', type: 'declare', variableName: 'n', variableType: 'Integer', isArray: false, arraySize: '' },
      { id: 's2', type: 'assign', variableName: 'n', expression: '7' },
      { id: 's3', type: 'output', expression: 'n', newline: true },
      { id: 's4', type: 'output', expression: '"end"', newline: true },
    ];
    act(() => flow.api().loadProgram(statements, 'Step', 'Tester'));
    act(() => flow.api().stepRun());
    expect(flow.api().executionStatus).toBe('paused');
    expect(flow.api().currentBlockId).toBe('s1');

    act(() => flow.api().stepRun());
    expect(flow.api().currentBlockId).toBe('s2');
    expect(flow.api().variables.n.value).toBe(7);

    act(() => flow.api().stopRun());
    expect(flow.api().executionStatus).toBe('stopped');
    expect(flow.api().currentBlockId).toBeNull();
    flow.unmount();
  });

  it('runs a loaded .fprg program with functions on the core interpreter', () => {
    const xml = `<?xml version="1.0"?>
<flowgorithm fileversion="4.2">
  <function name="Main" type="None" variable="">
    <parameters/>
    <body><output expression="Double(5)"/></body>
  </function>
  <function name="Double" type="Integer" variable="Result">
    <parameters><parameter name="n" type="Integer" array="False"/></parameters>
    <body>
      <declare name="Result" type="Integer" array="False" size=""/>
      <assign variable="Result" expression="n * 2"/>
    </body>
  </function>
</flowgorithm>`;
    const parsed = FprgParser.parse(xml);
    const flow = renderFlow();
    act(() => flow.api().loadProgram(parsed.statements, parsed.title, parsed.author, parsed.program));
    act(() => flow.api().startRun());
    expect(flow.api().executionStatus).toBe('finished');
    expect(flow.api().consoleMessages.filter((message) => message.type === 'output').map((message) => message.text)).toEqual(['10']);
    flow.unmount();
  });

  it('keeps newline expressions working after editing a loaded .fprg', () => {
    const xml = `<?xml version="1.0"?>
<flowgorithm fileversion="4.2">
  <function name="Main" type="None" variable="">
    <parameters/>
    <body><output expression="&quot;a&quot; &amp; ToChar(13) &amp; &quot;b&quot;" newline="False"/></body>
  </function>
</flowgorithm>`;
    const parsed = FprgParser.parse(xml);
    expect(parsed.statements[0]).toMatchObject({ type: 'output', expression: '"a" & \\n & "b"' });
    const flow = renderFlow();
    act(() => flow.api().loadProgram(parsed.statements, parsed.title, parsed.author, parsed.program));
    act(() => flow.api().updateBlock(parsed.statements[0].id, { newline: true }));
    act(() => flow.api().startRun());
    const state = flow.api();
    expect(state.executionStatus).toBe('finished');
    expect(state.consoleMessages.filter((message) => message.type === 'output').map((message) => message.text)).toEqual(['a\rb']);
    flow.unmount();
  });

  it('clears the Main highlight while a called function runs', () => {
    const xml = `<?xml version="1.0"?>
<flowgorithm fileversion="4.2">
  <function name="Main" type="None" variable="">
    <parameters/>
    <body>
      <declare name="x" type="Integer" array="False" size=""/>
      <call expression="Greet()"/>
      <output expression="&quot;after&quot;"/>
    </body>
  </function>
  <function name="Greet" type="None" variable="">
    <parameters/>
    <body><output expression="&quot;inside&quot;"/></body>
  </function>
</flowgorithm>`;
    const parsed = FprgParser.parse(xml);
    const flow = renderFlow();
    act(() => flow.api().loadProgram(parsed.statements, parsed.title, parsed.author, parsed.program));

    act(() => flow.api().stepRun());
    expect(flow.api().currentBlockId).toBe(parsed.statements[0].id);

    act(() => flow.api().stepRun());
    expect(flow.api().currentBlockId).toBeNull();
    expect(flow.api().consoleMessages.filter((message) => message.type === 'output').map((message) => message.text)).toEqual(['inside']);

    act(() => flow.api().stepRun());
    expect(flow.api().currentBlockId).toBe(parsed.statements[1].id);

    act(() => flow.api().stepRun());
    expect(flow.api().currentBlockId).toBe(parsed.statements[2].id);
    flow.unmount();
  });

  it('starts a newly loaded program with a fresh virtual file store', () => {
    const writer = FprgParser.parse(`<?xml version="1.0"?>
<flowgorithm fileversion="4.2">
  <function name="Main" type="None" variable="">
    <parameters/>
    <body>
      <open expression="&quot;a.txt&quot;" mode="write"/>
      <write expression="&quot;stale&quot;"/>
      <close mode="write"/>
    </body>
  </function>
</flowgorithm>`);
    const reader = FprgParser.parse(`<?xml version="1.0"?>
<flowgorithm fileversion="4.2">
  <function name="Main" type="None" variable="">
    <parameters/>
    <body>
      <declare name="s" type="String" array="False" size=""/>
      <open expression="&quot;a.txt&quot;" mode="read"/>
      <read variable="s"/>
      <close mode="read"/>
      <output expression="s"/>
    </body>
  </function>
</flowgorithm>`);
    const flow = renderFlow();
    act(() => flow.api().loadProgram(writer.statements, 'Writer', 'Tester', writer.program));
    act(() => flow.api().startRun());
    expect(flow.api().executionStatus).toBe('finished');

    act(() => flow.api().loadProgram(reader.statements, 'Reader', 'Tester', reader.program));
    act(() => flow.api().startRun());
    const state = flow.api();
    expect(state.executionStatus).toBe('error');
    expect(
      state.consoleMessages.some(
        (message) => message.type === 'error' && message.text.includes('File not found: a.txt')
      )
    ).toBe(true);
    flow.unmount();
  });

  it('reports a loaded .fprg session construction error without throwing', () => {
    const xml = `<?xml version="1.0"?>
<flowgorithm fileversion="4.2">
  <function name="Main" type="None" variable="">
    <parameters/>
    <body><call expression="Greet()"/></body>
  </function>
  <function name="Greet" type="None" variable="">
    <parameters/>
    <body/>
  </function>
  <function name="Greet" type="None" variable="">
    <parameters/>
    <body/>
  </function>
</flowgorithm>`;
    const parsed = FprgParser.parse(xml);
    const flow = renderFlow();
    act(() => flow.api().loadProgram(parsed.statements, parsed.title, parsed.author, parsed.program));
    act(() => flow.api().startRun());
    const state = flow.api();
    expect(state.executionStatus).toBe('error');
    expect(
      state.consoleMessages.some(
        (message) => message.type === 'error' && message.text.includes('Function already defined: Greet')
      )
    ).toBe(true);
    flow.unmount();
  });
});
