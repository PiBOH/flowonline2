/**
 * Turtle Graphics state and geometry, matched to Flowgorithm 4.5.
 *
 * World coordinates use screen orientation: x grows right, y grows down.
 * The initial heading is 90 degrees (north/up). Positive left turns increase the
 * angle and right turns decrease it; the angle is normalized to [0, 360).
 * The state object is mutated in place by the VM helpers so a tight loop does
 * not copy the whole segment list on every step.
 */
import { PenColor } from '../types/flow';

export interface TurtleSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: PenColor;
}

export interface TurtleCommand {
  action: 'draw' | 'move' | 'turn' | 'home' | 'color';
  value: number;
}

export interface TurtleBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface TurtleState {
  x: number;
  y: number;
  angle: number;
  penDown: boolean;
  color: PenColor;
  segments: TurtleSegment[];
  commands: TurtleCommand[];
  bounds: TurtleBounds;
  visible: boolean;
  runId: number;
}

export interface TurtleTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  bounds: TurtleBounds;
}

const MAX_TURTLE_COMMANDS = 20000;
const FENCE_MIN = -1000000;
const FENCE_MAX = 1000000;

/** Flowgorithm palette order: green (5) comes before teal (6). */
export const PEN_COLORS: Array<{ name: PenColor; hex: string; darkHex: string }> = [
  { name: 'black', hex: '#101010', darkHex: '#A0A0A0' },
  { name: 'gray', hex: '#808080', darkHex: '#FFFFFF' },
  { name: 'red', hex: '#E02030', darkHex: '#F090B0' },
  { name: 'orange', hex: '#F07020', darkHex: '#F0B090' },
  { name: 'yellow', hex: '#F0C020', darkHex: '#F0E090' },
  { name: 'green', hex: '#30C080', darkHex: '#80E0A0' },
  { name: 'teal', hex: '#30C0E0', darkHex: '#80E0E0' },
  { name: 'blue', hex: '#2080E0', darkHex: '#A0D0F0' },
  { name: 'violet', hex: '#A060C0', darkHex: '#D0B0E0' },
  { name: 'brown', hex: '#C06C40', darkHex: '#E0C0A0' }
];

export const penColorHex = (color: PenColor, darkMode = false): string => {
  const found = PEN_COLORS.find((c) => c.name === color) ?? PEN_COLORS[0];
  return darkMode ? found.darkHex : found.hex;
};

const penColorIndex = (color: PenColor): number => Math.max(0, PEN_COLORS.findIndex((c) => c.name === color));

export const normalizePenColor = (value: string | null | undefined): PenColor => {
  const found = PEN_COLORS.find((c) => c.name === (value ?? '').toLowerCase());
  return found ? found.name : 'black';
};

const defaultBounds = (): TurtleBounds => ({ left: -50, right: 50, top: -50, bottom: 50 });

export const createTurtleState = (runId = 0): TurtleState => ({
  x: 0,
  y: 0,
  angle: 90,
  penDown: true,
  color: 'black',
  segments: [],
  commands: [],
  bounds: defaultBounds(),
  visible: false,
  runId
});

const clampFence = (value: number): number => Math.max(FENCE_MIN, Math.min(FENCE_MAX, value));

const normalizeAngle = (angle: number): number => ((angle % 360) + 360) % 360;

const pushCommand = (state: TurtleState, action: TurtleCommand['action'], value: number) => {
  const append = () => {
    state.commands.push({ action, value });
    if (state.commands.length > MAX_TURTLE_COMMANDS) state.commands.shift();
  };
  const last = state.commands[state.commands.length - 1];
  if (!last || last.action !== action) {
    append();
    return;
  }
  switch (action) {
    case 'draw':
      if (Math.sign(last.value) === Math.sign(value)) {
        last.value += value;
      } else {
        append();
      }
      return;
    case 'move':
    case 'turn':
      last.value += value;
      return;
    case 'color':
      last.value = value;
      return;
    case 'home':
      return;
  }
};

const updateBounds = (state: TurtleState, x: number, y: number) => {
  const b = state.bounds;
  if (x < b.left) b.left = x - 32;
  if (x > b.right) b.right = x + 32;
  if (y < b.top) b.top = y - 32;
  if (y > b.bottom) b.bottom = y + 32;
};

/** Moves the turtle forward by `distance`; draws a segment when the pen is down. */
export function moveTurtle(state: TurtleState, distance: number, penDown: boolean): TurtleState {
  const radians = (state.angle * Math.PI) / 180;
  const nextX = clampFence(state.x + Math.cos(radians) * distance);
  const nextY = clampFence(state.y - Math.sin(radians) * distance);
  updateBounds(state, nextX, nextY);
  state.penDown = penDown;
  if (penDown) {
    state.segments.push({ x1: state.x, y1: state.y, x2: nextX, y2: nextY, color: state.color });
    if (state.segments.length > MAX_TURTLE_COMMANDS) state.segments.shift();
    pushCommand(state, 'draw', distance);
  } else {
    pushCommand(state, 'move', distance);
  }
  state.x = nextX;
  state.y = nextY;
  state.visible = true;
  return state;
}

/** Rotates the turtle: right decreases the angle, left increases it. */
export function rotateTurtle(state: TurtleState, angle: number, rotate: 'right' | 'left'): TurtleState {
  const delta = rotate === 'left' ? angle : -angle;
  state.angle = normalizeAngle(state.angle + delta);
  pushCommand(state, 'turn', delta);
  state.visible = true;
  return state;
}

/** Sends the turtle to (0, 0) facing north (90 degrees). Keeps the drawing. */
export function homeTurtle(state: TurtleState): TurtleState {
  state.x = 0;
  state.y = 0;
  state.angle = 90;
  pushCommand(state, 'home', 0);
  state.visible = true;
  return state;
}

/** Clears the drawing, command list and bounds, then resets the turtle. */
export function clearTurtle(state: TurtleState): TurtleState {
  state.x = 0;
  state.y = 0;
  state.angle = 90;
  state.penDown = true;
  state.color = 'black';
  state.segments = [];
  state.commands = [];
  state.bounds = defaultBounds();
  state.visible = true;
  return state;
}

export function setPenColor(state: TurtleState, color: PenColor): TurtleState {
  state.color = color;
  pushCommand(state, 'color', penColorIndex(color));
  state.visible = true;
  return state;
}

/** Flowgorithm scale/offset used by TurtleGraphicsView. */
export function getTurtleTransform(state: TurtleState, width = 600, height = 400): TurtleTransform {
  const b = state.bounds;
  const rangeX = b.right - b.left + 1;
  const rangeY = b.bottom - b.top + 1;
  const scale = Math.min((width - 32) / rangeX, (height - 32) / rangeY);
  const offsetX = Math.trunc((width - rangeX * scale) / 2);
  const offsetY = Math.trunc((height - rangeY * scale) / 2);
  return { scale, offsetX, offsetY, bounds: { ...b } };
}

export function turtleToPixel(transform: TurtleTransform, x: number, y: number): { x: number; y: number } {
  return {
    x: transform.offsetX + (x - transform.bounds.left) * transform.scale,
    y: transform.offsetY + (y - transform.bounds.top) * transform.scale
  };
}

const computeBlockValue = (value: number, block: number): number =>
  value % block === 0 ? value : block * (Math.floor(value / block) + 1);

/** Grid spacing in world units, matching Flowgorithm's dashed grid. */
export function turtleGridSize(scale: number): number {
  const raw = Math.trunc(32 / scale);
  if (raw <= 10) return 10;
  if (raw >= 50) return computeBlockValue(raw, 50);
  return computeBlockValue(raw, 25);
}

/** Grid line world coordinates across the visible canvas, matching Flowgorithm. */
export const turtleGridLines = (
  transform: TurtleTransform,
  width = 600,
  height = 400
): { vertical: number[]; horizontal: number[] } => {
  const gridSize = turtleGridSize(transform.scale);
  const left = transform.bounds.left - transform.offsetX / transform.scale;
  const top = transform.bounds.top - transform.offsetY / transform.scale;
  const right = left + width / transform.scale;
  const bottom = top + height / transform.scale;
  const vertical: number[] = [];
  const horizontal: number[] = [];
  for (let x = left - (left % gridSize); x < right; x += gridSize) vertical.push(x);
  for (let y = top - (top % gridSize); y < bottom; y += gridSize) horizontal.push(y);
  return { vertical, horizontal };
};

/** Flowgorithm Logo export format. */
export function turtleLogo(state: TurtleState): string {
  let out = '';
  let penDown = true;
  state.commands.forEach((command, index) => {
    switch (command.action) {
      case 'draw':
        if (!penDown) {
          out += 'pd ';
          penDown = true;
        }
        out += `fd ${command.value}`;
        break;
      case 'move':
        if (penDown) {
          out += 'pu ';
          penDown = false;
        }
        out += `fd ${command.value}`;
        break;
      case 'turn':
        // Flowgorithm writes positive left turns as "rt" and negative right turns as "lt".
        if (command.value > 0) out += `rt ${command.value}`;
        else out += `lt ${Math.abs(command.value)}`;
        break;
      case 'home':
        out += 'home';
        break;
      case 'color':
        out += `pc ${command.value}`;
        break;
    }
    out += index % 10 === 9 ? '\n' : ' ';
  });
  return out;
}

const num = (value: number): string => {
  const fixed = value.toFixed(3).replace(/\.?0+$/, '');
  return fixed === '-0' ? '0' : fixed;
};

/** Flowgorithm SVG export format. */
export function turtleSvg(state: TurtleState, darkMode = false): string {
  const palette = PEN_COLORS.map((c) => (darkMode ? c.darkHex : c.hex));
  const backColor = darkMode ? '#000000' : '#FFFFFF';
  const paths: Array<{ color: string; width: number; commands: string }> = [];
  let current = { color: palette[0], width: 3, commands: '' };
  let colorIndex = 0;
  let degrees = 90;
  let x = 0;
  let y = 0;
  let minX = 0;
  let maxX = 0;
  let minY = 0;
  let maxY = 0;
  let penUp = true;

  const calcForward = (cx: number, cy: number, deg: number, distance: number) => {
    const rad = (Math.PI * deg) / 180;
    return {
      x: clampFence(cx + Math.cos(rad) * distance),
      y: clampFence(cy - Math.sin(rad) * distance)
    };
  };

  for (const command of state.commands) {
    switch (command.action) {
      case 'draw': {
        if (penUp) {
          if (current.commands !== '') paths.push(current);
          current = { color: palette[colorIndex % palette.length], width: 3, commands: ` M ${num(x)} ${num(y)}` };
        }
        const next = calcForward(x, y, degrees, command.value);
        x = next.x;
        y = next.y;
        current.commands += ` L ${num(x)} ${num(y)}`;
        penUp = false;
        break;
      }
      case 'move': {
        const next = calcForward(x, y, degrees, command.value);
        x = next.x;
        y = next.y;
        penUp = true;
        break;
      }
      case 'turn':
        degrees = normalizeAngle(degrees + command.value);
        break;
      case 'home':
        x = 0;
        y = 0;
        degrees = 90;
        penUp = true;
        break;
      case 'color': {
        const previous = colorIndex;
        colorIndex = command.value;
        if (previous !== colorIndex) penUp = true;
        break;
      }
    }
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  if (current.commands !== '') paths.push(current);

  const width = maxX - minX + 20;
  const height = maxY - minY + 20;
  let out = `<svg width="${num(width)}" height="${num(height)}" xmlns="http://www.w3.org/2000/svg">\n`;
  out += '   <rect\n      x = "0"\n      y = "0"\n';
  out += `      width = "${num(width)}"\n      height = "${num(height)}"\n`;
  out += `      fill = "${backColor}"/>\n`;
  for (const path of paths) {
    out += '   <path\n';
    out += `      stroke = "${path.color}"\n`;
    out += `      stroke-width = "${path.width}"\n`;
    out += '      fill = "none"\n';
    out += `      transform = "translate(${num(-minX + 10)} ${num(-minY + 10)})"\n`;
    out += `      d = "${path.commands.trim()}"/>\n`;
  }
  out += '</svg>\n';
  return out;
}
