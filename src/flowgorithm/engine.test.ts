import { describe, expect, it } from 'vitest';
import { executeFlowProgram, parseFlowgorithmXml } from './index';
import type { FlowExecutionOptions } from './interpreter';
import type { FgProgram } from './model';
import { FgRuntimeError } from './values';

function mainProgram(body: string, functions = ''): FgProgram {
  return parseFlowgorithmXml(`<?xml version="1.0"?>
<flowgorithm fileversion="4.2">
    <function name="Main" type="None" variable="">
        <parameters/>
        <body>
${body}
        </body>
    </function>
${functions}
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

describe('Flowgorithm expressions and values', () => {
  it('uses Flowgorithm operator precedence and Real arithmetic results', () => {
    const result = run(`
      <output expression="7 / 2" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="-2 ^ 2" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="2 ^ 3 ^ 2" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="2 + 3 * 4" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="10 mod 4" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="true or false and false"/>
    `);
    expect(result.output).toBe('3.5|4|64|14|2|true\n');
  });

  it('truncates Real assignments to Integer and formats Real with 15 digits', () => {
    const result = run(`
      <declare name="a, b" type="Integer" array="False" size=""/>
      <declare name="r" type="Real" array="False" size=""/>
      <assign variable="a" expression="7 / 2"/>
      <assign variable="b" expression="0 - 7 / 2"/>
      <assign variable="r" expression="1 / 3"/>
      <output expression="a" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="b" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="r" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="Pi"/>
    `);
    expect(result.output).toBe('3|-3|0.333333333333333|3.14159265358979\n');
  });

  it('concatenates scalars with & and handles string comparisons', () => {
    const result = run(`
      <output expression="&quot;x&quot; &amp; 1 &amp; true &amp; (1 / 3)" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="&quot;Z&quot; &lt; &quot;a&quot;" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="&quot;b&quot; &gt;= &quot;a&quot; and not false" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="Lf" newline="False"/>
      <output expression="&quot;end&quot;"/>
    `);
    expect(result.output).toBe('x1true0.333333333333333|true|true|\nend\n');
  });

  it('reports Flowgorithm error codes', () => {
    expectError(
      () => run('<output expression="1 / 0"/>'),
      'DivideByZero'
    );
    expectError(() => run('<output expression="5 mod 0"/>'), 'ModulusByZero');
    expectError(() => run('<output expression="-5 mod 3"/>'), 'IllegalValue');
    expectError(() => run('<output expression="1 == &quot;1&quot;"/>'), 'EqualityTypeMismatch');
    expectError(() => run('<output expression="1 &lt; &quot;1&quot;"/>'), 'CompareTypeMismatch');
    expectError(() => run('<output expression="true and 1"/>'), 'BooleanTypeMismatch');
    expectError(() => run('<output expression="not 1"/>'), 'NotTypeMismatch');
    expectError(() => run('<output expression="(1 + 2"/>'), 'SyntaxError');
  });

  it('evaluates both operands of and/or eagerly like Flowgorithm', () => {
    expectError(() => run('<output expression="false and (1 / 0 = 1)"/>'), 'DivideByZero');
  });

  it('implements built-in functions', () => {
    const result = run(
      `
      <declare name="arr" type="Integer" array="True" size="3"/>
      <output expression="Char(&quot;hello&quot;, 1)" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="Len(&quot;abc&quot;)" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="Size(arr)" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="ToString(12.5)" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="ToReal(&quot;3.5&quot;) / 2" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="ToInteger(&quot;3.9&quot;)" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="ToChar(65) &amp; ToCode(&quot;A&quot;)" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="ToFixed(3.14159, 2)" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="Abs(0 - 5)" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="Int(2.9)" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="Sgn(0 - 4)" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="Sqrt(9)" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="Log(1) + Log10(100) + Ln(1)" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="Random(10)"/>
      `,
      { random: () => 0.95 }
    );
    expect(result.output).toBe(
      'e|3|3|12.5|1.75|3|A65|3.14|5|2|-1|3|2|9\n'
    );
  });

  it('rejects invalid built-in arguments', () => {
    expectError(() => run('<output expression="Sqrt(0 - 1)"/>'), 'IllegalValue');
    expectError(() => run('<output expression="Log(0)"/>'), 'IllegalValue');
    expectError(() => run('<output expression="ToFixed(3.14, 0)"/>'), 'IllegalValue');
    expectError(() => run('<output expression="ToFixed(3, 2)"/>'), 'ArgTypeMismatch');
    expectError(() => run('<output expression="ToReal(&quot;abc&quot;)"/>'), 'IllegalValue');
    expectError(() => run('<output expression="ToReal(&quot;+&quot;)"/>'), 'IllegalValue');
    expectError(() => run('<output expression="ToInteger(&quot;1.2.3&quot;)"/>'), 'IllegalValue');
    expectError(() => run('<output expression="ToInteger(&quot;.&quot;)"/>'), 'IllegalValue');
    expectError(() => run('<output expression="Char(&quot;abc&quot;, 3)"/>'), 'IllegalValue');
    expectError(() => run('<output expression="ToCode(&quot;AB&quot;)"/>'), 'IllegalValue');
    expectError(() => run('<output expression="Size(5)"/>'), 'ArgTypeMismatch');
    expectError(() => run('<output expression="Sqrt(1, 2)"/>'), 'ArgCountMismatch');
    expectError(() => run('<output expression="Eof(1)"/>'), 'ArgCountMismatch');
  });
});

describe('Flowgorithm arrays, functions and scopes', () => {
  it('passes arrays by reference and scalar parameters by value', () => {
    const program = mainProgram(
      `
      <declare name="arr" type="Integer" array="True" size="4"/>
      <declare name="i" type="Integer" array="False" size=""/>
      <assign variable="arr[0]" expression="1"/>
      <assign variable="i" expression="5"/>
      <call expression="fill(arr)"/>
      <call expression="bump(i)"/>
      <output expression="arr[2]"/>
      <output expression="arr[0]"/>
      <output expression="i"/>
      `,
      `
      <function name="fill" type="None" variable="">
          <parameters><parameter name="data" type="Integer" array="True"/></parameters>
          <body>
              <assign variable="data[2]" expression="42"/>
              <assign variable="data[3]" expression="7"/>
          </body>
      </function>
      <function name="bump" type="None" variable="">
          <parameters><parameter name="x" type="Integer" array="False"/></parameters>
          <body><assign variable="x" expression="x + 1"/></body>
      </function>
      `
    );
    const result = executeFlowProgram(program);
    expect(result.outputs).toEqual(['42', '1', '5']);
  });

  it('converts return variables to the function return type', () => {
    const program = mainProgram(
      `<output expression="Half(7)"/>`,
      `
      <function name="Half" type="Integer" variable="Result">
          <parameters><parameter name="n" type="Real" array="False"/></parameters>
          <body>
              <declare name="Result" type="Integer" array="False" size=""/>
              <assign variable="Result" expression="n / 2"/>
          </body>
      </function>
      `
    );
    expect(executeFlowProgram(program).output).toBe('3\n');
  });

  it('supports recursion through return variables', () => {
    const program = mainProgram(
      `<output expression="Fact(5)"/>`,
      `
      <function name="Fact" type="Integer" variable="Result">
          <parameters><parameter name="n" type="Integer" array="False"/></parameters>
          <body>
              <declare name="Result" type="Integer" array="False" size=""/>
              <if expression="n &lt;= 1">
                  <then><assign variable="Result" expression="1"/></then>
                  <else><assign variable="Result" expression="n * Fact(n - 1)"/></else>
              </if>
          </body>
      </function>
      `
    );
    expect(executeFlowProgram(program).output).toBe('120\n');
  });

  it('isolates function scopes from Main and caller variables', () => {
    const program = mainProgram(
      `
      <declare name="secret" type="Integer" array="False" size=""/>
      <assign variable="secret" expression="5"/>
      <call expression="Leak()"/>
      `,
      `
      <function name="Leak" type="None" variable="">
          <parameters/>
          <body><output expression="secret"/></body>
      </function>
      `
    );
    expectError(() => executeFlowProgram(program), 'VarNotDeclared');
  });

  it('validates call statements, arity, parameter types and missing return values', () => {
    const program = mainProgram(
      `
      <call expression="Ping"/>
      <output expression="Ping()"/>
      `,
      `
      <function name="Ping" type="None" variable="">
          <parameters/>
          <body><output expression="&quot;pong&quot;"/></body>
      </function>
      `
    );
    expectError(() => executeFlowProgram(program), 'FuncReturnsNoValue');

    const arity = mainProgram(
      `<output expression="Sum(1)"/>`,
      `
      <function name="Sum" type="Integer" variable="Result">
          <parameters>
              <parameter name="a" type="Integer" array="False"/>
              <parameter name="b" type="Integer" array="False"/>
          </parameters>
          <body>
              <declare name="Result" type="Integer" array="False" size=""/>
              <assign variable="Result" expression="a + b"/>
          </body>
      </function>
      `
    );
    expectError(() => executeFlowProgram(arity), 'ArgCountMismatch');

    const unknown = mainProgram(`<call expression="Missing()"/>`);
    expectError(() => executeFlowProgram(unknown), 'MethodNotDefined');

    const arrayMismatch = mainProgram(
      `<declare name="arr" type="Real" array="True" size="2"/><call expression="Use(arr)"/>`,
      `
      <function name="Use" type="None" variable="">
          <parameters><parameter name="data" type="Integer" array="True"/></parameters>
          <body/>
      </function>
      `
    );
    expectError(() => executeFlowProgram(arrayMismatch), 'ArgTypeMismatch');
  });

  it('reports array errors for bounds, uninitialized elements and missing subscripts', () => {
    expectError(
      () =>
        run(`
        <declare name="arr" type="Integer" array="True" size="2"/>
        <output expression="arr[0]"/>
      `),
      'VarNotInitialized'
    );
    expectError(
      () =>
        run(`
        <declare name="arr" type="Integer" array="True" size="2"/>
        <assign variable="arr[2]" expression="1"/>
      `),
      'BadSubscript'
    );
    expectError(
      () =>
        run(`
        <declare name="arr" type="Integer" array="True" size="2"/>
        <assign variable="arr" expression="1"/>
      `),
      'MissingSubscripts'
    );
    expectError(
      () =>
        run(`
        <declare name="arr" type="Integer" array="True" size="2"/>
        <assign variable="arr[0]" expression="&quot;x&quot;"/>
      `),
      'AssignTypeMismatch'
    );
    expectError(
      () =>
        run(`
        <declare name="x" type="Integer" array="False" size=""/>
        <assign variable="x[0]" expression="1"/>
      `),
      'NotAnArray'
    );
    expectError(() => run('<declare name="arr" type="Integer" array="True" size="0"/>'), 'IllegalValue');
  });
});

describe('Flowgorithm control flow', () => {
  it('executes a Do loop body at least once (post-test)', () => {
    const result = run(`
      <declare name="n" type="Integer" array="False" size=""/>
      <assign variable="n" expression="5"/>
      <do expression="n &lt; 3">
          <assign variable="n" expression="n + 1"/>
          <output expression="n"/>
      </do>
      <output expression="n"/>
    `);
    expect(result.outputs).toEqual(['6', '6']);
  });

  it('runs While loops and skips when the condition is initially false', () => {
    const result = run(`
      <declare name="n" type="Integer" array="False" size=""/>
      <assign variable="n" expression="0"/>
      <while expression="n &lt; 3">
          <assign variable="n" expression="n + 1"/>
          <output expression="n"/>
      </while>
      <while expression="n &lt; 0">
          <output expression="&quot;never&quot;"/>
      </while>
    `);
    expect(result.outputs).toEqual(['1', '2', '3']);
  });

  it('runs For loops inclusively in both directions and keeps exit value', () => {
    const result = run(`
      <declare name="i" type="Integer" array="False" size=""/>
      <for variable="i" start="1" end="3" direction="inc" step="1">
          <output expression="i"/>
      </for>
      <output expression="i"/>
      <for variable="i" start="3" end="1" direction="dec" step="1">
          <output expression="i"/>
      </for>
      <output expression="i"/>
    `);
    expect(result.outputs).toEqual(['1', '2', '3', '4', '3', '2', '1', '0']);
  });

  it('validates For loop steps', () => {
    expectError(
      () =>
        run(`
        <declare name="i" type="Integer" array="False" size=""/>
        <for variable="i" start="1" end="3" step="0"><output expression="i"/></for>
      `),
      'StepIsZero'
    );
    expectError(
      () =>
        run(`
        <declare name="i" type="Integer" array="False" size=""/>
        <for variable="i" start="1" end="3" step="0 - 1"><output expression="i"/></for>
      `),
      'StepIsNegative'
    );
    expectError(() => run('<for variable="missing" start="1" end="2" step="1"/>'), 'VarNotDeclared');
  });

  it('uses child scopes for If and loops and rejects duplicate declarations', () => {
    expectError(
      () =>
        run(`
        <if expression="true">
            <then><declare name="inside" type="Integer" array="False" size=""/></then>
        </if>
        <output expression="inside"/>
      `),
      'VarNotDeclared'
    );
    expectError(
      () =>
        run(`
        <declare name="x" type="Integer" array="False" size=""/>
        <if expression="true">
            <then><declare name="x" type="Integer" array="False" size=""/></then>
        </if>
      `),
      'DuplicateDef'
    );
    expectError(
      () =>
        run(`
        <declare name="x" type="Integer" array="False" size=""/>
        <declare name="x" type="Integer" array="False" size=""/>
      `),
      'DuplicateDef'
    );
  });

  it('requires Boolean conditions and enforces the step limit', () => {
    expectError(() => run('<if expression="1"><then/></if>'), 'ShapeTypeMismatch');
    expectError(() => run('<while expression="1"><output expression="x"/></while>'), 'ShapeTypeMismatch');
    expectError(
      () => run('<while expression="true"><assign variable="x" expression="1"/></while>'),
      'VarNotDeclared'
    );
    expectError(
      () =>
        run(
          `
        <declare name="x" type="Integer" array="False" size=""/>
        <while expression="true"><assign variable="x" expression="1"/></while>
      `,
          { maxSteps: 20 }
        ),
      'StepLimitExceeded'
    );
  });

  it('ignores comment and breakpoint statements', () => {
    const result = run(`
      <comment text="hello"/>
      <breakpoint expression="1 / 0 = 1"/>
      <output expression="&quot;ok&quot;"/>
    `);
    expect(result.output).toBe('ok\n');
  });
});

describe('Flowgorithm input', () => {
  it('converts input strings into the target variable types', () => {
    const result = run(
      `
      <declare name="i" type="Integer" array="False" size=""/>
      <declare name="r" type="Real" array="False" size=""/>
      <declare name="b" type="Boolean" array="False" size=""/>
      <declare name="s" type="String" array="False" size=""/>
      <declare name="arr" type="Integer" array="True" size="2"/>
      <input variable="i"/>
      <input variable="r"/>
      <input variable="b"/>
      <input variable="s"/>
      <input variable="arr[1]"/>
      <output expression="i" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="r" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="b" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="s" newline="False"/>
      <output expression="&quot;|&quot;" newline="False"/>
      <output expression="arr[1]"/>
      `,
      { inputs: ['3.9', '2.5', 'TRUE', '  hi ', '9'] }
    );
    expect(result.output).toBe('3|2.5|true|  hi |9\n');
  });

  it('reports invalid or missing input', () => {
    expectError(
      () =>
        run(
          `
        <declare name="i" type="Integer" array="False" size=""/>
        <input variable="i"/>
      `,
          { inputs: ['abc'] }
        ),
      'InputTypeMismatch'
    );
    expectError(
      () =>
        run(
          `
        <declare name="b" type="Boolean" array="False" size=""/>
        <input variable="b"/>
      `,
          { inputs: ['yes'] }
        ),
      'InputTypeMismatch'
    );
    expectError(
      () =>
        run(`
        <declare name="x" type="Integer" array="False" size=""/>
        <input variable="x"/>
      `),
      'InputRequired'
    );
    expectError(() => run('<input variable="missing"/>'), 'VarNotDeclared');
  });
});
