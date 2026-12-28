import { describe, expect, it } from 'vitest';
import { executeFlowProgram, parseFlowgorithmXml } from './index';
import type { FlowExecutionOptions } from './interpreter';
import type { FgProgram } from './model';
import { FgRuntimeError } from './values';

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

function run(body: string, options?: FlowExecutionOptions) {
  return executeFlowProgram(mainProgram(body), options);
}

function expectError(action: () => unknown, code: string): void {
  let caught: unknown;
  try {
    action();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(FgRuntimeError);
  expect((caught as FgRuntimeError).code).toBe(code);
}

describe('Flowgorithm file I/O parity', () => {
  it('writes lines, closes, reads them back and checks Eof', () => {
    const result = run(`
      <open expression="&quot;notes.txt&quot;" mode="write"/>
      <write expression="&quot;first&quot;"/>
      <write expression="42"/>
      <write expression="3 / 2"/>
      <write expression="true"/>
      <close mode="write"/>
      <declare name="line" type="String" array="False" size=""/>
      <declare name="count" type="Integer" array="False" size=""/>
      <assign variable="count" expression="0"/>
      <output expression="Eof()"/>
      <open expression="&quot;notes.txt&quot;" mode="read"/>
      <while expression="not Eof()">
          <read variable="line"/>
          <output expression="line"/>
          <assign variable="count" expression="count + 1"/>
      </while>
      <close mode="read"/>
      <output expression="Eof()"/>
      <output expression="count"/>
    `);
    expect(result.outputs).toEqual(['true', 'first', '42', '1.5', 'true', 'true', '4']);
    expect(result.files).toEqual({ 'notes.txt': 'first\n42\n1.5\ntrue\n' });
  });

  it('reads typed values from seeded files with folder and CRLF newlines', () => {
    const result = run(
      `
      <declare name="n" type="Integer" array="False" size=""/>
      <declare name="r" type="Real" array="False" size=""/>
      <declare name="b" type="Boolean" array="False" size=""/>
      <declare name="s" type="String" array="False" size=""/>
      <declare name="arr" type="String" array="True" size="2"/>
      <open expression="&quot;data.txt&quot;" mode="read"/>
      <read variable="n"/>
      <read variable="r"/>
      <read variable="b"/>
      <read variable="s"/>
      <read variable="arr[1]"/>
      <close mode="read"/>
      <output expression="n"/>
      <output expression="r"/>
      <output expression="b"/>
      <output expression="s"/>
      <output expression="arr[1]"/>
      <output expression="Eof()"/>
      `,
      {
        folder: 'docs',
        files: { 'docs/data.txt': '3.9\r\n2.5\r\nTRUE\r\nhello world\r\nlast line' },
      }
    );
    expect(result.outputs).toEqual(['3', '2.5', 'true', 'hello world', 'last line', 'true']);
    expect(result.files).toEqual({
      'docs/data.txt': '3.9\r\n2.5\r\nTRUE\r\nhello world\r\nlast line',
    });
  });

  it('flushes queued writes on program end and truncates on write open', () => {
    const unclosed = run(`
      <open expression="&quot;log.txt&quot;" mode="write"/>
      <write expression="&quot;unclosed&quot;"/>
      <output expression="Eof()"/>
    `);
    expect(unclosed.outputs).toEqual(['true']);
    expect(unclosed.files).toEqual({ 'log.txt': 'unclosed\n' });

    const reopened = run(`
      <open expression="&quot;a.txt&quot;" mode="write"/>
      <write expression="&quot;one&quot;"/>
      <close mode="write"/>
      <open expression="&quot;a.txt&quot;" mode="write"/>
      <write expression="&quot;two&quot;"/>
      <close mode="write"/>
      <open expression="&quot;a.txt&quot;" mode="read"/>
      <declare name="s" type="String" array="False" size=""/>
      <read variable="s"/>
      <close mode="read"/>
      <output expression="s"/>
      <output expression="Eof()"/>
    `);
    expect(reopened.outputs).toEqual(['two', 'true']);
    expect(reopened.files).toEqual({ 'a.txt': 'two\n' });

    const truncatedOnOpen = run(
      `
      <open expression="&quot;a.txt&quot;" mode="write"/>
      <open expression="&quot;a.txt&quot;" mode="read"/>
      <output expression="Eof()"/>
      <close mode="read"/>
      <close mode="write"/>
      `,
      { files: { 'a.txt': 'old\n' } }
    );
    expect(truncatedOnOpen.outputs).toEqual(['true']);
    expect(truncatedOnOpen.files).toEqual({ 'a.txt': '' });
  });

  it('reports Flowgorithm stream error codes', () => {
    expectError(() => run('<open expression="&quot;missing.txt&quot;" mode="read"/>'), 'FileNotFound');
    expectError(
      () =>
        run(
          `
        <open expression="&quot;a.txt&quot;" mode="read"/>
        <open expression="&quot;a.txt&quot;" mode="read"/>
      `,
          { files: { 'a.txt': '' } }
        ),
      'FileAlreadyOpen'
    );
    expectError(
      () =>
        run(`
        <open expression="&quot;a.txt&quot;" mode="write"/>
        <open expression="&quot;b.txt&quot;" mode="write"/>
      `),
      'FileAlreadyOpen'
    );
    expectError(() => run('<close mode="read"/>'), 'FileInvalidMode');
    expectError(() => run('<close mode="write"/>'), 'FileInvalidMode');
    expectError(
      () =>
        run(`
        <open expression="&quot;a.txt&quot;" mode="write"/>
        <close mode="read"/>
      `),
      'FileInvalidMode'
    );
    expectError(
      () =>
        run(`
        <declare name="s" type="String" array="False" size=""/>
        <read variable="s"/>
      `),
      'FileNotOpen'
    );
    expectError(() => run('<write expression="&quot;x&quot;"/>'), 'FileNotOpen');
    expectError(
      () =>
        run(
          `
        <declare name="s" type="String" array="False" size=""/>
        <open expression="&quot;a.txt&quot;" mode="read"/>
        <read variable="s"/>
        <read variable="s"/>
      `,
          { files: { 'a.txt': 'only\n' } }
        ),
      'FileReadPastEnd'
    );
    expectError(
      () =>
        run(
          `
        <declare name="n" type="Integer" array="False" size=""/>
        <open expression="&quot;a.txt&quot;" mode="read"/>
        <read variable="n"/>
      `,
          { files: { 'a.txt': 'abc\n' } }
        ),
      'AssignTypeMismatch'
    );
  });

  it('validates open, write and eof arguments', () => {
    expectError(() => run('<open expression="5" mode="read"/>'), 'ShapeTypeMismatch');
    expectError(
      () => run('<open expression="&quot;bad:name.txt&quot;" mode="read"/>'),
      'IllegalValue'
    );
    expectError(
      () => run('<open expression="&quot;book.exe&quot;" mode="read"/>'),
      'IllegalValue'
    );
    expectError(
      () => run('<open expression="&quot;notes.fprg&quot;" mode="read"/>'),
      'IllegalValue'
    );
    expectError(
      () =>
        run(`
        <declare name="arr" type="Integer" array="True" size="2"/>
        <write expression="arr"/>
      `),
      'ShapeTypeMismatch'
    );
    expectError(() => run('<output expression="Eof(1)"/>'), 'ArgCountMismatch');
  });
});

describe('Flowgorithm turtle parity', () => {
  it('draws a square with Forward and Turn statements', () => {
    const result = run(`
      <declare name="i" type="Integer" array="False" size=""/>
      <for variable="i" start="1" end="4" step="1">
          <forward expression="100" pen="down"/>
          <turn expression="90" rotate="right"/>
      </for>
    `);
    expect(result.turtle.commands).toEqual([
      { action: 'draw', value: 100 },
      { action: 'turn', value: -90 },
      { action: 'draw', value: 100 },
      { action: 'turn', value: -90 },
      { action: 'draw', value: 100 },
      { action: 'turn', value: -90 },
      { action: 'draw', value: 100 },
      { action: 'turn', value: -90 },
    ]);
    expect(result.turtle.segments).toHaveLength(4);
    expect(result.turtle.segments[0]).toEqual({
      x1: 0,
      y1: 0,
      x2: expect.closeTo(0),
      y2: -100,
      color: 'black',
    });
    expect(result.turtle.segments[1].x2).toBeCloseTo(100);
    expect(result.turtle.segments[1].y2).toBeCloseTo(-100);
    expect(result.turtle.segments[3].x2).toBeCloseTo(0);
    expect(result.turtle.segments[3].y2).toBeCloseTo(0);
    expect(result.turtle.x).toBeCloseTo(0);
    expect(result.turtle.y).toBeCloseTo(0);
    expect(result.turtle.angle).toBeCloseTo(90);
  });

  it('handles pen up, left turns, colors, home and clear', () => {
    const result = run(`
      <forward expression="50" pen="down"/>
      <turn expression="90" rotate="left"/>
      <forward expression="25" pen="up"/>
      <pen color="red"/>
      <forward expression="10" pen="down"/>
      <home/>
      <forward expression="5" pen="down"/>
    `);
    expect(result.turtle.commands).toEqual([
      { action: 'draw', value: 50 },
      { action: 'turn', value: 90 },
      { action: 'move', value: 25 },
      { action: 'color', value: 2 },
      { action: 'draw', value: 10 },
      { action: 'home', value: 0 },
      { action: 'draw', value: 5 },
    ]);
    expect(result.turtle.segments).toHaveLength(3);
    expect(result.turtle.segments[1].color).toBe('red');
    expect(result.turtle.segments[2].color).toBe('red');
    expect(result.turtle.segments[2].x1).toBe(0);
    expect(result.turtle.segments[2].y1).toBe(0);
    expect(result.turtle.segments[2].y2).toBeCloseTo(-5);
    expect(result.turtle.color).toBe('red');
    expect(result.turtle.angle).toBeCloseTo(90);

    const merged = run(`
      <pen color="brown"/>
      <pen color="green"/>
      <forward expression="1" pen="down"/>
    `);
    expect(merged.turtle.commands).toEqual([
      { action: 'color', value: 5 },
      { action: 'draw', value: 1 },
    ]);

    const cleared = run(`
      <forward expression="100" pen="down"/>
      <pen color="blue"/>
      <turn expression="45" rotate="right"/>
      <clear/>
    `);
    expect(cleared.turtle.commands).toEqual([]);
    expect(cleared.turtle.segments).toEqual([]);
    expect(cleared.turtle.x).toBe(0);
    expect(cleared.turtle.y).toBe(0);
    expect(cleared.turtle.angle).toBe(90);
    expect(cleared.turtle.color).toBe('black');
    expect(cleared.turtle.bounds).toEqual({ left: -50, right: 50, top: -50, bottom: 50 });
  });

  it('normalizes angles and expands drawing bounds', () => {
    const result = run(`
      <forward expression="100" pen="down"/>
      <turn expression="400" rotate="left"/>
      <forward expression="10" pen="up"/>
    `);
    expect(result.turtle.angle).toBeCloseTo(130);
    expect(result.turtle.commands).toEqual([
      { action: 'draw', value: 100 },
      { action: 'turn', value: 400 },
      { action: 'move', value: 10 },
    ]);
    expect(result.turtle.bounds).toEqual({ left: -50, right: 50, top: -132, bottom: 50 });
  });

  it('rejects non-numeric turtle expressions', () => {
    expectError(() => run('<forward expression="&quot;abc&quot;" pen="down"/>'), 'ShapeTypeMismatch');
    expectError(() => run('<turn expression="true" rotate="left"/>'), 'ShapeTypeMismatch');
    expectError(
      () =>
        run(`
        <declare name="arr" type="Integer" array="True" size="2"/>
        <forward expression="arr" pen="down"/>
      `),
      'ShapeTypeMismatch'
    );
  });
});
