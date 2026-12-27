import { describe, it, expect } from 'vitest';
import { FprgParser } from './fprgParser';
import { CodeGenerator } from './codeGenerator';
import {
  createTurtleState,
  moveTurtle,
  rotateTurtle,
  homeTurtle,
  clearTurtle,
  setPenColor,
  turtleSvg,
  turtleLogo
} from './turtle';
import { Statement } from '../types/flow';

const QUADRATO_XML = `<?xml version="1.0"?>
<flowgorithm fileversion="4.2">
    <attributes>
        <attribute name="name" value="quadrato"/>
        <attribute name="authors" value="User"/>
    </attributes>
    <function name="Main" type="None" variable="">
        <parameters/>
        <body>
            <declare name="i" type="Integer" array="False" size=""/>
            <for variable="i" start="1" end="4" direction="inc" step="1">
                <forward expression="100" pen="down"/>
                <turn expression="90" rotate="right"/>
            </for>
        </body>
    </function>
</flowgorithm>`;

describe('Turtle Graphics', () => {
  it('parses forward and turn blocks inside a for loop (issue #5 sample)', () => {
    const result = FprgParser.parse(QUADRATO_XML);
    expect(result.title).toBe('quadrato');
    expect(result.statements).toHaveLength(2);
    const loop = result.statements[1];
    expect(loop.type).toBe('for');
    if (loop.type !== 'for') throw new Error('expected a for block');
    expect(loop.body).toHaveLength(2);
    expect(loop.body[0]).toMatchObject({ type: 'forward', expression: '100', pen: 'down' });
    expect(loop.body[1]).toMatchObject({ type: 'turn', expression: '90', rotate: 'right' });
  });

  it('parses home, clear and pen with Flowgorithm defaults', () => {
    const xml = QUADRATO_XML.replace(
      '<forward expression="100" pen="down"/>',
      '<forward expression="" pen="up"/><home/><clear/><pen color="violet"/><pen color="unknown"/>'
    ).replace('<turn expression="90" rotate="right"/>', '<turn expression="" rotate="left"/>');
    const result = FprgParser.parse(xml);
    const loop = result.statements[1];
    if (loop.type !== 'for') throw new Error('expected a for block');
    expect(loop.body).toEqual([
      expect.objectContaining({ type: 'forward', expression: '', pen: 'up' }),
      expect.objectContaining({ type: 'home' }),
      expect.objectContaining({ type: 'clear' }),
      expect.objectContaining({ type: 'pen', color: 'violet' }),
      expect.objectContaining({ type: 'pen', color: 'black' }),
      expect.objectContaining({ type: 'turn', expression: '', rotate: 'left' })
    ]);
  });

  it('serializes all five turtle blocks back to Flowgorithm XML', () => {
    const statements: Statement[] = [
      { id: 'f1', type: 'forward', expression: 'x * 2', pen: 'up' },
      { id: 't1', type: 'turn', expression: '45', rotate: 'left' },
      { id: 'h1', type: 'home' },
      { id: 'c1', type: 'clear' },
      { id: 'p1', type: 'pen', color: 'blue' }
    ];
    const xml = FprgParser.serialize(statements, 'Turtle', 'User');
    expect(xml).toContain('<forward expression="x * 2" pen="up"/>');
    expect(xml).toContain('<turn expression="45" rotate="left"/>');
    expect(xml).toContain('<home/>');
    expect(xml).toContain('<clear/>');
    expect(xml).toContain('<pen color="blue"/>');
  });

  it('draws a closed square starting north with a 90 degree heading', () => {
    const state = createTurtleState();
    expect(state.angle).toBe(90);
    for (let i = 0; i < 4; i++) {
      moveTurtle(state, 100, true);
      rotateTurtle(state, 90, 'right');
    }
    expect(state.segments).toHaveLength(4);
    expect(state.segments[0].x1).toBeCloseTo(0, 6);
    expect(state.segments[0].y1).toBeCloseTo(0, 6);
    expect(state.segments[0].x2).toBeCloseTo(0, 6);
    expect(state.segments[0].y2).toBeCloseTo(-100, 6);
    expect(state.x).toBeCloseTo(0, 6);
    expect(state.y).toBeCloseTo(0, 6);
    expect(state.angle).toBeCloseTo(90, 6);
    expect(state.visible).toBe(true);
  });

  it('lifts the pen when pen is up and turns left counter-clockwise', () => {
    const state = createTurtleState();
    moveTurtle(state, 50, false);
    expect(state.segments).toHaveLength(0);
    expect(state.x).toBeCloseTo(0, 6);
    expect(state.y).toBeCloseTo(-50, 6);
    rotateTurtle(state, 90, 'left');
    expect(state.angle).toBeCloseTo(180, 6);
    rotateTurtle(state, 270, 'right');
    expect(state.angle).toBeCloseTo(270, 6);
  });

  it('home keeps the drawing, clear resets drawing and pen color', () => {
    const state = createTurtleState();
    moveTurtle(state, 100, true);
    setPenColor(state, 'red');
    moveTurtle(state, 50, true);
    rotateTurtle(state, 45, 'left');
    homeTurtle(state);
    expect(state.segments).toHaveLength(2);
    expect(state.x).toBe(0);
    expect(state.y).toBe(0);
    expect(state.angle).toBe(90);
    expect(state.color).toBe('red');
    clearTurtle(state);
    expect(state.segments).toHaveLength(0);
    expect(state.commands).toHaveLength(0);
    expect(state.bounds).toEqual({ left: -50, right: 50, top: -50, bottom: 50 });
    expect(state.color).toBe('black');
    expect(state.penDown).toBe(true);
    expect(state.angle).toBe(90);
  });

  it('records pen colors on segments and exports SVG and Logo', () => {
    const state = createTurtleState();
    setPenColor(state, 'red');
    moveTurtle(state, 100, true);
    rotateTurtle(state, 90, 'right');
    moveTurtle(state, 50, false);
    const svg = turtleSvg(state);
    expect(svg).toContain('<svg');
    expect(svg).toContain('stroke = "#E02030"');
    expect(svg).toContain('d = "M 0 0 L 0 -100"');
    expect(turtleLogo(state)).toBe('pc 2 fd 100 lt 90 pu fd 50 ');
    const leftState = createTurtleState();
    rotateTurtle(leftState, 90, 'left');
    expect(turtleLogo(leftState)).toBe('rt 90 ');

    const merged = createTurtleState();
    moveTurtle(merged, 60, true);
    moveTurtle(merged, 40, true);
    setPenColor(merged, 'red');
    setPenColor(merged, 'blue');
    expect(turtleLogo(merged)).toBe('fd 100 pc 7 ');
  });

  it('generates Flowgorithm-faithful Python turtle code', () => {
    const statements: Statement[] = [
      { id: 'a', type: 'pen', color: 'red' },
      { id: 'b', type: 'forward', expression: '100', pen: 'down' },
      { id: 'c', type: 'turn', expression: '90', rotate: 'right' },
      { id: 'd', type: 'forward', expression: '50', pen: 'up' },
      { id: 'e', type: 'turn', expression: '45', rotate: 'left' },
      { id: 'f', type: 'home' },
      { id: 'g', type: 'clear' }
    ];
    const code = CodeGenerator.generate(statements, 'python');
    expect(code).toContain('import turtle');
    expect(code).toContain('draw = turtle.Turtle()');
    expect(code).toContain('draw.pencolor("red")');
    expect(code).toContain('draw.forward(100)');
    expect(code).toContain('draw.right(90)');
    expect(code).toContain('draw.penup()');
    expect(code).toContain('draw.forward(50)');
    expect(code).toContain('draw.pendown()');
    expect(code).toContain('draw.left(45)');
    expect(code).toContain('draw.home()');
    expect(code).toContain('draw.clearscreen()');
  });

  it('generates QBasic DRAW/CLS/palette code', () => {
    const statements: Statement[] = [
      { id: 'a', type: 'pen', color: 'red' },
      { id: 'b', type: 'forward', expression: '100', pen: 'down' },
      { id: 'c', type: 'forward', expression: '50', pen: 'up' },
      { id: 'd', type: 'turn', expression: '90', rotate: 'right' },
      { id: 'e', type: 'turn', expression: '45', rotate: 'left' },
      { id: 'f', type: 'home' },
      { id: 'g', type: 'clear' }
    ];
    const code = CodeGenerator.generate(statements, 'qbasic');
    expect(code).toContain('DRAW "C4"    \'Red');
    expect(code).toContain('DRAW "N" + STR$(100)');
    expect(code).toContain('DRAW "B" + STR$(50)');
    expect(code).toContain('DRAW "R" + STR$(90)');
    expect(code).toContain('DRAW "L" + STR$(45)');
    expect(code).toContain('DRAW "M320,240 TA90"');
    expect(code).toContain('CLS');
  });

  it('emits comments and warning header for unsupported targets', () => {
    const statements: Statement[] = [
      { id: 'a', type: 'pen', color: 'red' },
      { id: 'b', type: 'forward', expression: '100', pen: 'down' },
      { id: 'c', type: 'turn', expression: '90', rotate: 'left' },
      { id: 'd', type: 'home' },
      { id: 'e', type: 'clear' }
    ];
    const cpp = CodeGenerator.generate(statements, 'cpp');
    expect(cpp).toContain("// Flowgorithm currently doesn't generate code for turtle graphics.");
    expect(cpp).toContain('// Color Red');
    expect(cpp).toContain('// Draw 100');
    expect(cpp).toContain('// Turn Left 90');
    expect(cpp).toContain('// Home');
    expect(cpp).toContain('// Clear screen');
    const ahk = CodeGenerator.generate(statements, 'autohotkey');
    expect(ahk).not.toContain('Flowgorithm currently');
    expect(ahk).toContain('; Draw 100');
    const pas = CodeGenerator.generate(statements, 'pascal');
    expect(pas).toContain('{ Flowgorithm currently doesn\'t generate code for turtle graphics. }');
    expect(pas).toContain('{ Draw 100 }');
    const noTurtle = CodeGenerator.generate([{ id: 'x', type: 'comment', text: 'hi' }], 'cpp');
    expect(noTurtle).not.toContain('turtle graphics');
  });
});
