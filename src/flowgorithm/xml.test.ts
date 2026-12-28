import { describe, expect, it } from 'vitest';
import { parseFlowgorithmXml, serializeFlowgorithmXml } from './xml';
import type { FgStatement } from './model';
import { FgRuntimeError } from './values';

function wrapMain(body: string): string {
  return `<?xml version="1.0"?>
<flowgorithm fileversion="4.2">
    <attributes>
        <attribute name="name" value="Test"/>
    </attributes>
    <function name="Main" type="None" variable="">
        <parameters/>
        <body>
${body}
        </body>
    </function>
</flowgorithm>`;
}

function mainBody(xml: string): FgStatement[] {
  const program = parseFlowgorithmXml(xml);
  const main = program.functions.find((fn) => fn.name === 'Main');
  if (main === undefined) throw new Error('Main missing');
  return main.body;
}

describe('Flowgorithm XML parser', () => {
  it('parses legacy and modern declare forms', () => {
    const statements = mainBody(
      wrapMain(`
        <declare variables="area" type="Real"/>
        <declare variables="squares[10]" type="Integer"/>
        <declare name="a, b" type="Boolean" array="False" size=""/>
        <declare name="values" type="Real" array="True" size="n + 1"/>
      `)
    );
    expect(statements[0]).toMatchObject({
      kind: 'declare',
      names: ['area'],
      type: 'Real',
      isArray: false,
      size: '',
    });
    expect(statements[1]).toMatchObject({
      kind: 'declare',
      names: ['squares'],
      type: 'Integer',
      isArray: true,
      size: '10',
    });
    expect(statements[2]).toMatchObject({
      kind: 'declare',
      names: ['a', 'b'],
      type: 'Boolean',
      isArray: false,
    });
    expect(statements[3]).toMatchObject({
      kind: 'declare',
      isArray: true,
      size: 'n + 1',
    });
  });

  it('applies defaults for missing optional attributes', () => {
    const statements = mainBody(
      wrapMain(`
        <output expression="x"/>
        <for variable="i" start="1" end="3">
          <output expression="i"/>
        </for>
        <if expression="x &gt; 0">
          <then><output expression="&quot;yes&quot;"/></then>
        </if>
        <breakpoint/>
      `)
    );
    expect(statements[0]).toMatchObject({ kind: 'output', newline: true });
    expect(statements[1]).toMatchObject({
      kind: 'for',
      direction: 'inc',
      step: '1',
    });
    expect(statements[2]).toMatchObject({ kind: 'if', else: [] });
    expect(statements[3]).toMatchObject({ kind: 'breakpoint', always: true });
  });

  it('parses all Flowgorithm statement shapes and round-trips them', () => {
    const xml = `<?xml version="1.0"?>
<flowgorithm fileversion="4.5">
    <attributes>
        <attribute name="name" value="All shapes"/>
        <attribute name="authors" value="Tester"/>
    </attributes>
    <function name="Main" type="None" variable="">
        <parameters/>
        <body>
            <declare name="x, y" type="Integer" array="False" size=""/>
            <assign variable="x" expression="1" comment="set x"/>
            <input variable="y"/>
            <output expression="x &amp; y" newline="False"/>
            <if expression="x &gt; 0" comment="branch">
                <then><assign variable="x" expression="x - 1"/></then>
                <else><assign variable="x" expression="x + 1"/></else>
            </if>
            <while expression="x &lt; 3">
                <assign variable="x" expression="x + 1"/>
            </while>
            <for variable="x" start="0" end="2" direction="inc" step="1">
                <output expression="x"/>
            </for>
            <do expression="x &lt; 0">
                <assign variable="x" expression="x + 1"/>
            </do>
            <call expression="Helper(y)"/>
            <comment text="note"/>
            <breakpoint expression="x &gt; 1" always="False"/>
            <forward expression="10" pen="up"/>
            <turn expression="90" rotate="left"/>
            <home/>
            <clear/>
            <open expression="&quot;a.txt&quot;" mode="write"/>
            <read variable="y"/>
            <write expression="y"/>
            <close mode="write"/>
            <pen color="blue"/>
        </body>
    </function>
    <function name="Helper" type="Integer" variable="Result">
        <parameters>
            <parameter name="value" type="Integer" array="False"/>
            <parameter name="items" type="String" array="True"/>
        </parameters>
        <body>
            <declare name="Result" type="Integer" array="False" size=""/>
            <assign variable="Result" expression="value"/>
        </body>
    </function>
</flowgorithm>`;
    const parsed = parseFlowgorithmXml(xml);
    const body = parsed.functions[0].body;
    expect(body.map((statement) => statement.kind)).toEqual([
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
      'breakpoint',
      'forward',
      'turn',
      'home',
      'clear',
      'open',
      'read',
      'write',
      'close',
      'pen',
    ]);
    expect(body[1].comment).toBe('set x');
    expect(body[11]).toMatchObject({ kind: 'forward', pen: 'up' });
    expect(body[12]).toMatchObject({ kind: 'turn', rotate: 'left' });
    expect(body[15]).toMatchObject({ kind: 'open', mode: 'write' });
    expect(body[18]).toMatchObject({ kind: 'close', mode: 'write' });
    expect(body[19]).toMatchObject({ kind: 'pen', color: 'blue' });
    expect(parsed.functions[1].parameters).toEqual([
      { name: 'value', type: 'Integer', isArray: false },
      { name: 'items', type: 'String', isArray: true },
    ]);

    const reparsed = parseFlowgorithmXml(serializeFlowgorithmXml(parsed));
    expect(reparsed).toEqual(parsed);
  });

  it('preserves special characters and newlines in attributes', () => {
    const xml = wrapMain(
      '<comment text="a &lt; b &amp; &quot;c&quot;&#13;&#10;line2&#9;end"/>'
    );
    const first = parseFlowgorithmXml(xml);
    const text = first.functions[0].body[0];
    expect(text).toMatchObject({ kind: 'comment', text: 'a < b & "c"\r\nline2\tend' });
    const second = parseFlowgorithmXml(serializeFlowgorithmXml(first));
    expect(second).toEqual(first);
  });

  it('is case-insensitive for tags and attribute names', () => {
    const xml = `<?xml version="1.0"?>
<FLOWGORITHM FILEVERSION="4.2">
    <FUNCTION NAME="Main" TYPE="None" VARIABLE="">
        <PARAMETERS/>
        <BODY>
            <CALL Expression="Ping()"/>
            <OUTPUT Expression="&quot;ok&quot;" NEWLINE="True"/>
        </BODY>
    </FUNCTION>
</FLOWGORITHM>`;
    const program = parseFlowgorithmXml(xml);
    expect(program.functions[0].body[0]).toMatchObject({
      kind: 'call',
      expression: 'Ping()',
    });
    expect(program.functions[0].body[1]).toMatchObject({
      kind: 'output',
      newline: true,
    });
  });

  it('turns unknown shapes into comments', () => {
    const statements = mainBody(wrapMain('<magicShape foo="bar"/>'));
    expect(statements[0]).toMatchObject({
      kind: 'comment',
      text: 'Unsupported shape: magicShape',
    });
  });

  it('rejects invalid XML and wrong roots', () => {
    expect(() => parseFlowgorithmXml('<flowgorithm><function></flowgorithm>')).toThrow(
      FgRuntimeError
    );
    expect(() => parseFlowgorithmXml('<notflowgorithm/>')).toThrow(FgRuntimeError);
    try {
      parseFlowgorithmXml('<notflowgorithm/>');
    } catch (error) {
      expect((error as FgRuntimeError).code).toBe('XmlError');
    }
  });
});
