import React, { useEffect } from 'react';
import { FlowProvider, useFlow } from './context/FlowContext';
import { Header } from './components/Header';
import { FlowchartCanvas } from './components/FlowchartCanvas';
import { Console } from './components/Console';
import { Sidebar } from './components/Sidebar';
import { Modals } from './components/Modals';
import { TurtleWindow } from './components/TurtleWindow';
import { useViewport } from './mobile/useViewport';

const MainLayout: React.FC = () => {
  const { layout } = useFlow();

  // Dynamic tab title: show estimated CPU usage & JS heap RAM
  useEffect(() => {
    let lastFrame = performance.now();
    let frameDeltas: number[] = [];
    let lastTitleUpdate = 0;
    const TARGET_FRAME = 1000 / 60;
    let running = true;

    const measureCPU = () => {
      if (!running) return;
      const now = performance.now();
      const delta = now - lastFrame;
      lastFrame = now;

      frameDeltas.push(Math.min(delta, 100));
      if (frameDeltas.length > 30) frameDeltas.shift();

      if (now - lastTitleUpdate > 1000) {
        lastTitleUpdate = now;
        const avgDelta = frameDeltas.reduce((a, b) => a + b, 0) / frameDeltas.length;
        const cpuPct = Math.min(100, Math.max(0, ((avgDelta - TARGET_FRAME) / TARGET_FRAME) * 100));

        let ramStr = '';
        const mem = (performance as any).memory;
        if (mem) {
          const ramMB = Math.round(mem.usedJSHeapSize / 1048576);
          ramStr = ` | RAM ${ramMB}MB`;
        }

        document.title = `Flowonline2 | CPU ${cpuPct.toFixed(1)}%${ramStr}`;
      }

      requestAnimationFrame(measureCPU);
    };

    requestAnimationFrame(measureCPU);
    return () => { running = false; };
  }, []);

  return (
    <div className="desktop-layout-root flex flex-col h-screen w-screen overflow-hidden bg-[#F0F0F0] font-sans antialiased text-slate-800">
      <Header />
      <div className="desktop-workspace flex-1 flex flex-col md:flex-row overflow-hidden p-0 bg-[#D4D0C8] gap-0 relative safe-bottom">
        {layout === 'flowchart_only' && (
          <div className="flex-1 flex h-full overflow-hidden border border-slate-300 md:border-2 rounded bg-white m-0 md:m-0.5 shadow">
            <FlowchartCanvas />
          </div>
        )}

        {layout === 'flow_console' && (
          <div className="desktop-layout-row flex-1 flex flex-col md:flex-row h-full overflow-hidden gap-0">
            <div className="flex-[3] md:flex-1 h-full overflow-hidden border border-slate-300 md:border-2 rounded bg-white m-0 shadow min-h-0">
              <FlowchartCanvas />
            </div>
            <div className="desktop-side-panel desktop-side-panel--console md:w-[360px] md:shrink-0 h-[40%] md:h-full flex flex-col min-h-0 p-0 box-border">
              <Console />
            </div>
          </div>
        )}

        {layout === 'flow_variables' && (
          <div className="desktop-layout-row flex-1 flex flex-col md:flex-row h-full overflow-hidden gap-0">
            <div className="flex-[3] md:flex-1 h-full overflow-hidden border border-slate-300 md:border-2 rounded bg-white m-0 shadow min-h-0">
              <FlowchartCanvas />
            </div>
            <div className="desktop-side-panel desktop-side-panel--variables md:w-[300px] md:shrink-0 h-[35%] md:h-full flex flex-col min-h-0 p-0 box-border">
              <Sidebar />
            </div>
          </div>
        )}

        {layout === 'flow_code' && (
          <div className="desktop-layout-row flex-1 flex flex-col md:flex-row h-full overflow-hidden gap-0">
            <div className="flex-[3] md:flex-1 h-full overflow-hidden border border-slate-300 md:border-2 rounded bg-white m-0 shadow min-h-0">
              <FlowchartCanvas />
            </div>
            <div className="desktop-side-panel desktop-side-panel--code md:w-[320px] md:shrink-0 h-[40%] md:h-full flex flex-col min-h-0 p-0 box-border">
              <Sidebar />
            </div>
          </div>
        )}

        {layout === 'triple_split' && (
          <div className="desktop-layout-row flex-1 flex flex-col md:flex-row h-full overflow-hidden gap-0">
            <div className="flex-[3] md:flex-1 h-full overflow-hidden border border-slate-300 md:border-2 rounded bg-white m-0 shadow min-h-0">
              <FlowchartCanvas />
            </div>
            <div className="desktop-side-panel desktop-side-panel--triple md:w-[320px] md:shrink-0 h-[45%] md:h-full flex flex-col gap-0 p-0 box-border min-h-0">
              <div className="flex-1 min-h-[45%] flex flex-col">
                <Sidebar />
              </div>
              <div className="flex-1 min-h-[45%] flex flex-col">
                <Console />
              </div>
            </div>
          </div>
        )}
      </div>
      <Modals />
      <TurtleWindow />
    </div>
  );
};

// Mobile uses the same desktop surface in a landscape-oriented viewport.
// MainLayout remains the single source of truth; this wrapper only changes
// presentation when the viewport is narrow.
const AppShell: React.FC = () => {
  const { isMobile } = useViewport();
  return (
    <div className={isMobile ? 'desktop-mobile-mode' : undefined}>
      <MainLayout />
    </div>
  );
};

function App() {
  return (
    <FlowProvider>
      <AppShell />
    </FlowProvider>
  );
}

export default App;
