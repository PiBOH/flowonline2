import React, { useEffect, useMemo, useState } from 'react';
import { Save, Copy, Play, SkipForward, Pause, Square } from 'lucide-react';
import { useFlow } from '../context/FlowContext';
import { translations } from '../utils/translations';
import {
  TurtleState,
  TurtleTransform,
  getTurtleTransform,
  penColorHex,
  turtleGridLines,
  turtleGridSize,
  turtleLogo,
  turtleSvg,
  turtleToPixel
} from '../utils/turtle';

const CANVAS_W = 600;
const CANVAS_H = 400;
const PEN_SIZES = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20];

const downloadText = (filename: string, content: string, mime: string) => {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const drawCanvas = (
  target: HTMLCanvasElement,
  turtle: TurtleState,
  transform: TurtleTransform,
  darkMode: boolean,
  showTurtle: boolean,
  showGrid: boolean,
  penWidth: number
) => {
  const ctx = target.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = darkMode ? '#000000' : '#FFFFFF';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  if (showGrid) {
    const { vertical, horizontal } = turtleGridLines(transform, CANVAS_W, CANVAS_H);
    ctx.save();
    ctx.strokeStyle = '#808080';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 8]);
    for (const x of vertical) {
      const px = turtleToPixel(transform, x, transform.bounds.top).x;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, CANVAS_H);
      ctx.stroke();
    }
    for (const y of horizontal) {
      const py = turtleToPixel(transform, transform.bounds.left, y).y;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(CANVAS_W, py);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const segment of turtle.segments) {
    const p1 = turtleToPixel(transform, segment.x1, segment.y1);
    const p2 = turtleToPixel(transform, segment.x2, segment.y2);
    ctx.strokeStyle = penColorHex(segment.color, darkMode);
    ctx.lineWidth = penWidth;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }
  if (showTurtle) {
    const p = turtleToPixel(transform, turtle.x, turtle.y);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate((-turtle.angle * Math.PI) / 180);
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-8, 8);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, -8);
    ctx.closePath();
    ctx.fillStyle = darkMode ? 'rgb(128,255,160)' : 'rgb(32,192,128)';
    ctx.fill();
    ctx.restore();
  }
};

/**
 * Floating Turtle Graphics window that reproduces the Flowgorithm 4.5 window:
 * 600x400 canvas, toolbar (show turtle, dark mode, grid, pen size, save, copy,
 * clear, run, step, pause, stop), SVG/Logo export and PNG clipboard copy.
 */
export const TurtleWindow: React.FC = () => {
  const {
    turtle, closeTurtle, clearTurtleView, language, programTitle,
    executionStatus, startRun, stepRun, pauseRun, stopRun
  } = useFlow();
  const t = translations[language];

  const [showTurtle, setShowTurtle] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [penIndex, setPenIndex] = useState(2);
  const [saveMenu, setSaveMenu] = useState(false);
  const [toast, setToast] = useState('');

  // Each new run/step resets the window preferences, like Flowgorithm's window.
  useEffect(() => {
    setShowTurtle(true);
    setDarkMode(false);
    setShowGrid(false);
    setPenIndex(2);
    setSaveMenu(false);
    setToast('');
  }, [turtle.runId]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 2500);
    return () => clearTimeout(timer);
  }, [toast]);

  const transform = useMemo(() => getTurtleTransform(turtle, CANVAS_W, CANVAS_H), [turtle]);
  const gridSize = useMemo(() => turtleGridSize(transform.scale), [transform.scale]);
  const penWidth = PEN_SIZES[penIndex];

  if (!turtle.visible) return null;

  const status = executionStatus || 'idle';
  const isRunning = status === 'running';
  const isActive = status === 'running' || status === 'paused' || status === 'input_pause';
  const baseName = (programTitle || 'turtle').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'turtle';

  const exportSvg = () => {
    downloadText(`${baseName}.svg`, turtleSvg(turtle, darkMode), 'image/svg+xml');
    setSaveMenu(false);
  };
  const exportLogo = () => {
    downloadText(`${baseName}.txt`, turtleLogo(turtle), 'text/plain');
    setSaveMenu(false);
  };

  const copyImage = async () => {
    try {
      if (!navigator.clipboard || typeof ClipboardItem === 'undefined') throw new Error('Clipboard unavailable');
      const canvas = document.createElement('canvas');
      canvas.width = CANVAS_W;
      canvas.height = CANVAS_H;
      drawCanvas(canvas, turtle, transform, darkMode, showTurtle, showGrid, penWidth);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => (result ? resolve(result) : reject(new Error('No image'))), 'image/png');
      });
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setToast(t.turtle.copySuccess);
    } catch {
      setToast(t.turtle.copyError);
    }
  };

  const gridLines: React.ReactNode[] = [];
  if (showGrid) {
    const { vertical, horizontal } = turtleGridLines(transform, CANVAS_W, CANVAS_H);
    for (const x of vertical) {
      const px = turtleToPixel(transform, x, transform.bounds.top).x;
      gridLines.push(<line key={`gx-${x}`} x1={px} y1={0} x2={px} y2={CANVAS_H} stroke="#808080" strokeWidth={1} strokeDasharray="2 8" vectorEffect="non-scaling-stroke" />);
    }
    for (const y of horizontal) {
      const py = turtleToPixel(transform, transform.bounds.left, y).y;
      gridLines.push(<line key={`gy-${y}`} x1={0} y1={py} x2={CANVAS_W} y2={py} stroke="#808080" strokeWidth={1} strokeDasharray="2 8" vectorEffect="non-scaling-stroke" />);
    }
  }

  const turtlePoint = turtleToPixel(transform, turtle.x, turtle.y);
  const toolbarButton = (active: boolean) =>
    `h-9 min-w-9 px-1.5 flex items-center justify-center gap-1 border rounded-sm text-[11px] font-semibold transition ${
      active
        ? 'bg-[#CDE4F7] border-[#5B9BD5] text-slate-900'
        : 'bg-transparent border-transparent text-slate-700 hover:bg-[#E5F1FB] hover:border-[#A9CCE3]'
    } disabled:opacity-35 disabled:cursor-not-allowed`;

  return (
    <div
      className="fixed right-2 bottom-2 sm:right-3 sm:bottom-3 z-40 flex flex-col rounded-md shadow-2xl border border-slate-400 bg-[#F0F0F0] overflow-hidden select-none max-h-[calc(100vh-16px)]"
      style={{ width: 'min(767px, calc(100vw - 16px))' }}
      role="dialog"
      aria-label={t.turtle.title}
    >
      <div
        style={{ background: 'linear-gradient(to right, #3E6FA8 0%, #7AAFE0 100%)' }}
        className="h-[26px] shrink-0 px-2 flex items-center justify-between text-white"
      >
        <span className="text-[11px] font-bold tracking-wide">{t.turtle.title}</span>
        <button
          type="button"
          onClick={closeTurtle}
          aria-label={t.turtle.close}
          className="w-[16px] h-[16px] bg-[#E81123]/80 hover:bg-[#E81123] rounded-sm flex items-center justify-center text-[11px] font-bold leading-none"
        >
          ×
        </button>
      </div>

      <div className="min-h-12 shrink-0 flex flex-wrap items-center gap-0.5 px-1.5 py-1 bg-[#F0F0F0] border-b border-[#C8C8C8]">
        <button type="button" onClick={() => setShowTurtle((v) => !v)} title={t.turtle.showTurtle} aria-label={t.turtle.showTurtle} aria-pressed={showTurtle} className={toolbarButton(showTurtle)}>
          <svg width="17" height="17" viewBox="0 0 17 17" aria-hidden="true">
            <polygon points="8.5,1 15,15 8.5,11 2,15" fill={showTurtle ? '#20C080' : '#9CA3AF'} stroke="#147A50" strokeWidth="0.9" />
          </svg>
        </button>
        <button type="button" onClick={() => setDarkMode((v) => !v)} title={t.turtle.darkMode} aria-label={t.turtle.darkMode} aria-pressed={darkMode} className={toolbarButton(darkMode)}>
          <svg width="17" height="17" viewBox="0 0 17 17" aria-hidden="true">
            <rect x="1" y="1" width="15" height="15" rx="1" fill="#111827" />
            <polygon points="8.5,3 12.5,12.5 8.5,10 4.5,12.5" fill="#20C080" />
          </svg>
        </button>
        <button type="button" onClick={() => setShowGrid((v) => !v)} title={t.turtle.showGrid} aria-label={t.turtle.showGrid} aria-pressed={showGrid} className={toolbarButton(showGrid)}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <rect x="2" y="2" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.2" />
            <path d="M6 2v12M10 2v12M2 6h12M2 10h12" stroke="currentColor" strokeWidth="1" />
          </svg>
          {showGrid && <span className="whitespace-nowrap">{gridSize} × {gridSize}</span>}
        </button>

        <span className="w-px h-6 bg-[#B8B8B8] mx-0.5" />

        <button type="button" disabled={penIndex === 0} onClick={() => setPenIndex((i) => Math.max(0, i - 1))} title={t.turtle.thinnerPen} aria-label={t.turtle.thinnerPen} className={toolbarButton(false)}>
          <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true">
            <path d="M5 13 L14 4 L17 7 L8 16 Z" fill="#5B9BD5" stroke="#2060A0" strokeWidth="1" />
            <line x1="2" y1="16" x2="16" y2="16" stroke="#2060A0" strokeWidth="2" />
            <rect x="16" y="5" width="6" height="1.6" fill="#C02020" />
          </svg>
        </button>
        <button type="button" disabled={penIndex === PEN_SIZES.length - 1} onClick={() => setPenIndex((i) => Math.min(PEN_SIZES.length - 1, i + 1))} title={t.turtle.thickerPen} aria-label={t.turtle.thickerPen} className={toolbarButton(false)}>
          <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true">
            <path d="M5 13 L14 4 L17 7 L8 16 Z" fill="#5B9BD5" stroke="#2060A0" strokeWidth="1" />
            <line x1="2" y1="16" x2="16" y2="16" stroke="#2060A0" strokeWidth="2" />
            <rect x="16" y="5" width="6" height="1.6" fill="#208040" />
            <rect x="18.2" y="2.8" width="1.6" height="6" fill="#208040" />
          </svg>
        </button>

        <span className="w-px h-6 bg-[#B8B8B8] mx-0.5" />

        <div className="relative">
          <button type="button" disabled={isRunning} onClick={() => setSaveMenu((v) => !v)} title={t.turtle.save} aria-label={t.turtle.save} className={toolbarButton(saveMenu)}>
            <Save size={17} />
          </button>
          {saveMenu && (
            <div className="absolute left-0 top-full mt-0.5 z-50 min-w-[160px] bg-white border border-slate-400 shadow-lg py-0.5 text-[11px] text-slate-800">
              <button type="button" onClick={exportSvg} className="block w-full text-left px-3 py-1.5 hover:bg-[#CDE4F7]">{t.turtle.saveSvg}</button>
              <button type="button" onClick={exportLogo} className="block w-full text-left px-3 py-1.5 hover:bg-[#CDE4F7]">{t.turtle.saveLogo}</button>
            </div>
          )}
        </div>
        <button type="button" onClick={copyImage} title={t.turtle.copy} aria-label={t.turtle.copy} className={toolbarButton(false)}>
          <Copy size={16} />
        </button>
        <button type="button" disabled={isRunning} onClick={clearTurtleView} title={t.turtle.clearWindow} aria-label={t.turtle.clearWindow} className={toolbarButton(false)}>
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <g transform="rotate(-40 9 9)">
              <rect x="2" y="5" width="14" height="8" rx="1" fill="#F2A6C4" stroke="#4B5563" strokeWidth="1" />
              <rect x="2" y="5" width="5" height="8" rx="1" fill="#FFFFFF" stroke="#4B5563" strokeWidth="1" />
            </g>
          </svg>
        </button>

        <span className="w-px h-6 bg-[#B8B8B8] mx-0.5" />

        <button type="button" disabled={isRunning || status === 'input_pause'} onClick={startRun} title={t.turtle.run} aria-label={t.turtle.run} className={toolbarButton(false)}>
          <Play size={17} />
        </button>
        <button type="button" disabled={isRunning || status === 'input_pause'} onClick={stepRun} title={t.turtle.step} aria-label={t.turtle.step} className={toolbarButton(false)}>
          <SkipForward size={17} />
        </button>
        <button type="button" disabled={status !== 'running'} onClick={pauseRun} title={t.turtle.pause} aria-label={t.turtle.pause} className={toolbarButton(false)}>
          <Pause size={17} />
        </button>
        <button type="button" disabled={!isActive} onClick={stopRun} title={t.turtle.stop} aria-label={t.turtle.stop} className={toolbarButton(false)}>
          <Square size={15} />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-auto bg-[#F0F0F0] p-2 flex justify-center items-start">
        <div className="relative w-full" style={{ maxWidth: CANVAS_W }}>
          <svg
            viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
            className="block w-full h-auto border border-[#A0A0A0]"
            style={{ aspectRatio: '3 / 2', background: darkMode ? '#000000' : '#FFFFFF' }}
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect x={0} y={0} width={CANVAS_W} height={CANVAS_H} fill={darkMode ? '#000000' : '#FFFFFF'} />
            {gridLines}
            {turtle.segments.map((segment, index) => {
              const p1 = turtleToPixel(transform, segment.x1, segment.y1);
              const p2 = turtleToPixel(transform, segment.x2, segment.y2);
              return (
                <line
                  key={index}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={penColorHex(segment.color, darkMode)}
                  strokeWidth={penWidth}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
            {showTurtle && (
              <polygon
                points="10,0 -8,8 -4,0 -8,-8"
                transform={`translate(${turtlePoint.x} ${turtlePoint.y}) rotate(${-turtle.angle})`}
                fill={darkMode ? 'rgb(128,255,160)' : 'rgb(32,192,128)'}
              />
            )}
          </svg>
          {toast && (
            <div className="absolute left-1/2 bottom-3 -translate-x-1/2 bg-slate-900/85 text-white text-[11px] px-3 py-1.5 rounded shadow pointer-events-none whitespace-nowrap">
              {toast}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TurtleWindow;
