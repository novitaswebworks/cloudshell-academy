'use client';

import { useEffect, useRef, useState } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { Eraser, RotateCw } from 'lucide-react';
import { useLesson } from '@/context/LessonContext';

// The student's lab terminal, docked in the lesson's lab panel; it fills whatever height the panel gives it
export function InteractiveTerminal({ lessonId, className = '' }: { lessonId: string; className?: string }) {
  const terminalRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<XTerm | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const { appendTerminalOutput } = useLesson();
  const [isReady, setIsReady] = useState(false);
  const [isRestarting, setIsRestarting] = useState(false);

  // Silent reconnects in a row; online, connections end every few minutes at the server's time limit
  const reconnects = useRef(0);

  const initSession = async (force = false, quiet = false) => {
    if (!xtermRef.current) return;
    const term = xtermRef.current;

    try {
      setIsReady(false);
      const previous = wsRef.current;
      wsRef.current = null;
      previous?.close();

      if (!quiet) term.writeln(force ? '\r\n\x1b[33mHard resetting environment...\x1b[0m' : '\x1b[38;5;63mBooting learning environment...\x1b[0m');
      
      const res = await fetch('/api/session/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lessonId, force }),
      });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.error);

      // Use relative path for production (proxied via Nginx) or direct port for local dev
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsHost = window.location.hostname === 'localhost' ? 'localhost:3005' : window.location.host;
      const wsPath = window.location.hostname === 'localhost' ? '' : '/terminal';
      
      const ws = new WebSocket(`${protocol}//${wsHost}${wsPath}?containerId=${data.containerId}`, [data.terminalToken]);
      wsRef.current = ws;

      ws.onopen = () => {
        // Tell the lab the real terminal size, or the shell wraps long commands at 80 columns
        ws.send('\u0000' + JSON.stringify({ cols: term.cols, rows: term.rows }));
        reconnects.current = 0;
        // A quiet reconnect keeps the screen: the lab re-attaches to the same shell
        if (!quiet) {
          term.clear();
          term.writeln('\x1b[38;5;40mSystem ready. Connection secured.\x1b[0m\r\n');
        }
        setIsReady(true);
        setIsRestarting(false);
      };

      // The gateway only listens once the shell has started, so (re)send the size with the first output too
      let sized = false;
      ws.onmessage = (event) => {
        if (!sized) {
          sized = true;
          ws.send('\u0000' + JSON.stringify({ cols: term.cols, rows: term.rows }));
        }
        term.write(event.data);
        appendTerminalOutput(event.data);
      };

      ws.onclose = () => {
        // Ignore the close of a socket we replaced on purpose (restart / reconnect)
        if (wsRef.current !== ws) return;
        // Reconnect by ourselves a few times (1s, 2s, 4s...) before asking the student
        if (reconnects.current < 5) {
          setIsReady(false);
          const delay = 1000 * 2 ** reconnects.current++;
          setTimeout(() => { if (wsRef.current === ws) initSession(false, true); }, delay);
          return;
        }
        term.writeln('\r\n\x1b[31mConnection lost.\x1b[0m Press \x1b[1mEnter\x1b[0m to reconnect.');
      };
    } catch (e) {
      term.writeln(`\r\n\x1b[31mError: ${(e as Error).message}\x1b[0m`);
      term.writeln('Press \x1b[1mRestart Lab\x1b[0m above to try again.');
      setIsRestarting(false);
    }
  };

  useEffect(() => {
    if (!terminalRef.current) return;

    const term = new XTerm({
      cursorBlink: true,
      theme: {
        background: '#111111',
        foreground: '#f8fafc',
        cursor: '#2ea28f',
        selectionBackground: '#0c786655',
        black: '#000000',
        red: '#ef4444',
        green: '#10b981',
        yellow: '#f59e0b',
        blue: '#3b82f6',
        magenta: '#8b5cf6',
        cyan: '#06b6d4',
        white: '#ffffff',
      },
      fontSize: 14,
      fontFamily: 'Geist Mono, monospace',
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(terminalRef.current);
    fitAddon.fit();

    xtermRef.current = term;

    // Registered once: earlier versions added a new listener on every restart
    const input = term.onData((data) => {
      const ws = wsRef.current;
      if (ws?.readyState === WebSocket.OPEN) {
        ws.send(data);
      } else if (data === '\r' && ws?.readyState === WebSocket.CLOSED) {
        initSession();
      }
    });

    // Keep the terminal sized to its box as the panel or window changes, and tell the lab each new size
    const resizer = new ResizeObserver(() => fitAddon.fit());
    resizer.observe(terminalRef.current);
    const sizeSub = term.onResize(({ cols, rows }) => {
      const ws = wsRef.current;
      if (ws?.readyState === WebSocket.OPEN) ws.send('\u0000' + JSON.stringify({ cols, rows }));
    });

    // Reading the lesson counts as activity: while the tab is visible and the student has scrolled,
    // clicked or typed in the last 5 minutes, send an empty keep-alive so the lab isn't reaped mid-lesson.
    let lastActivity = Date.now();
    const markActive = () => { lastActivity = Date.now(); };
    const activityEvents = ['pointerdown', 'keydown', 'scroll', 'wheel'] as const;
    activityEvents.forEach((e) => window.addEventListener(e, markActive, { passive: true, capture: true }));
    const keepAlive = window.setInterval(() => {
      const ws = wsRef.current;
      if (ws?.readyState === WebSocket.OPEN && document.visibilityState === 'visible' && Date.now() - lastActivity < 5 * 60_000) {
        ws.send('');
      }
    }, 60_000);

    initSession();

    return () => {
      resizer.disconnect();
      sizeSub.dispose();
      activityEvents.forEach((e) => window.removeEventListener(e, markActive, { capture: true }));
      window.clearInterval(keepAlive);
      input.dispose();
      const ws = wsRef.current;
      wsRef.current = null;
      ws?.close();
      term.dispose();
    };
  }, [lessonId]);

  const status = isReady ? 'Ready' : isRestarting ? 'Restarting…' : 'Starting…';

  return (
    <div className={`flex min-h-0 flex-col bg-[#111111] ${className}`}>
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
        <div className="flex items-center gap-2.5 text-sm">
          <span className={`h-2 w-2 rounded-full ${isReady ? 'bg-emerald-400' : 'bg-amber-400'}`} aria-hidden="true" />
          <span className="font-medium text-white">Your lab</span>
          <span className="text-neutral-400" role="status">{status}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send('\x0c'); // Ctrl+L
            }}
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[13px] text-neutral-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Eraser size={14} aria-hidden="true" /> Clear
          </button>
          <button
            onClick={() => {
              setIsRestarting(true);
              initSession(true);
            }}
            disabled={isRestarting}
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[13px] text-neutral-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
            title="Start a fresh lab container (your /workspace files are kept)"
          >
            <RotateCw size={14} aria-hidden="true" /> Restart lab
          </button>
        </div>
      </div>
      <div ref={terminalRef} className="min-h-0 flex-1 px-2 pt-2" />
    </div>
  );
}
