import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Paardenspel voor de demo: het rode paard springt over hekjes.
 * Springen met de spatiebalk, pijltje omhoog, of tikken/klikken op het speelveld.
 */

const W = 960; // logische breedte van het speelveld
const H = 400; // logische hoogte
const GROUND = 330; // y van de grond
const FRAME_W = 251; // één frame in paard-sprite.png
const FRAME_H = 220;
const HORSE_H = 150; // getekende hoogte van het paard
const HORSE_W = (FRAME_W / FRAME_H) * HORSE_H;
const HORSE_X = 90;
const GRAVITY = 2800;
const JUMP_V = 1000;
const START_SPEED = 380;
const MAX_SPEED = 900;
const RECORD_KEY = 'westfalen-paardenspel-record';
const BRAND = '#DA0025';

type Phase = 'ready' | 'playing' | 'over';

interface Fence {
  x: number;
  w: number;
  h: number;
  passed: boolean;
}

interface State {
  y: number; // onderkant van het paard (hoeven), 0 = op de grond
  vy: number;
  speed: number;
  dist: number;
  fences: Fence[];
  nextGap: number;
  score: number;
  frameTime: number;
}

function newState(): State {
  return { y: 0, vy: 0, speed: START_SPEED, dist: 0, fences: [], nextGap: 500, score: 0, frameTime: 0 };
}

function readRecord() {
  return Number(localStorage.getItem(RECORD_KEY)) || 0;
}

/** Botsing: alleen het lijf en de benen van het paard tellen, niet de staart of het hoofd van de ruiter. */
function hits(s: State, f: Fence) {
  const top = GROUND - s.y - HORSE_H;
  const box = {
    x0: HORSE_X + HORSE_W * 0.28,
    x1: HORSE_X + HORSE_W * 0.82,
    y0: top + HORSE_H * 0.5,
    y1: GROUND - s.y - HORSE_H * 0.04,
  };
  return box.x1 > f.x + 4 && box.x0 < f.x + f.w - 4 && box.y1 > GROUND - f.h + 4;
}

function drawBackground(ctx: CanvasRenderingContext2D, dist: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, '#bfe3ff');
  sky.addColorStop(1, '#eef8ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GROUND);

  // Wolken (langzaam)
  ctx.fillStyle = 'rgb(255 255 255 / 85%)';
  for (let i = 0; i < 4; i++) {
    const x = ((i * 300 - dist * 0.08) % (W + 300) + W + 300) % (W + 300) - 150;
    const y = 50 + (i % 2) * 40;
    ctx.beginPath();
    ctx.ellipse(x, y, 60, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 35, y - 12, 40, 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Heuvels (middelsnel)
  ctx.fillStyle = '#a8d08d';
  ctx.beginPath();
  ctx.moveTo(0, GROUND);
  for (let x = 0; x <= W; x += 16) {
    const t = (x + dist * 0.25) / 180;
    ctx.lineTo(x, GROUND - 60 - Math.sin(t) * 22 - Math.sin(t * 0.37) * 18);
  }
  ctx.lineTo(W, GROUND);
  ctx.fill();

  // Gras
  ctx.fillStyle = '#6fb34f';
  ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.fillStyle = '#5d9c41';
  for (let i = 0; i < 24; i++) {
    const x = ((i * 64 - dist) % W + W) % W;
    ctx.fillRect(x, GROUND + 18 + (i % 3) * 14, 26, 4);
  }
  ctx.fillStyle = '#8a6a43';
  ctx.fillRect(0, GROUND, W, 6);
}

function drawFence(ctx: CanvasRenderingContext2D, f: Fence) {
  const top = GROUND - f.h;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#3d4750';
  ctx.lineWidth = 2;
  for (const px of [f.x, f.x + f.w - 8]) {
    ctx.fillRect(px, top - 6, 8, f.h + 6);
    ctx.strokeRect(px, top - 6, 8, f.h + 6);
  }
  // Twee balken, rood-wit gestreept
  for (const by of [top + 4, top + f.h * 0.5]) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(f.x - 6, by, f.w + 12, 9);
    ctx.fillStyle = BRAND;
    for (let x = f.x - 6; x < f.x + f.w + 6; x += 16) ctx.fillRect(x, by, 8, 9);
    ctx.strokeRect(f.x - 6, by, f.w + 12, 9);
  }
}

export default function HorseGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sprite = useRef<HTMLImageElement | null>(null);
  const state = useRef<State>(newState());
  const phaseRef = useRef<Phase>('ready');
  const [phase, setPhase] = useState<Phase>('ready');
  const [score, setScore] = useState(0);
  const [record, setRecord] = useState(readRecord);

  const draw = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const s = state.current;
    drawBackground(ctx, s.dist);
    for (const f of s.fences) drawFence(ctx, f);

    // Schaduw
    const lift = Math.min(1, s.y / 200);
    ctx.fillStyle = `rgb(0 0 0 / ${18 - lift * 10}%)`;
    ctx.beginPath();
    ctx.ellipse(HORSE_X + HORSE_W * 0.5, GROUND + 4, HORSE_W * 0.35 * (1 - lift * 0.4), 7, 0, 0, Math.PI * 2);
    ctx.fill();

    const img = sprite.current;
    if (img?.complete && img.naturalWidth) {
      // In de lucht: gestrekte sprong-pose; op de grond: galop
      const frame = s.y > 0 ? 1 : Math.floor(s.frameTime / 0.09) % 4;
      ctx.drawImage(img, frame * FRAME_W, 0, FRAME_W, FRAME_H, HORSE_X, GROUND - s.y - HORSE_H + 6, HORSE_W, HORSE_H);
    }
  }, []);

  const start = useCallback(() => {
    state.current = newState();
    setScore(0);
    phaseRef.current = 'playing';
    setPhase('playing');
  }, []);

  const jump = useCallback(() => {
    if (phaseRef.current !== 'playing') return start();
    const s = state.current;
    if (s.y === 0) s.vy = JUMP_V;
  }, [start]);

  // Testhaak tijdens ontwikkelen: spelstatus uitlezen
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __horseGame?: () => unknown }).__horseGame = () => ({
      ...state.current,
      phase: phaseRef.current,
      horseX: HORSE_X,
      horseW: HORSE_W,
    });
  }, []);

  // Sprite laden
  useEffect(() => {
    const img = new Image();
    img.src = `${import.meta.env.BASE_URL}img/game/paard-sprite.png`;
    img.onload = draw;
    sprite.current = img;
  }, [draw]);

  // Spelronde
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = state.current;
      if (phaseRef.current === 'playing') {
        s.speed = Math.min(MAX_SPEED, s.speed + 12 * dt);
        const dx = s.speed * dt;
        s.dist += dx;
        s.frameTime += dt * (s.speed / START_SPEED);

        // Springen
        if (s.y > 0 || s.vy > 0) {
          s.vy -= GRAVITY * dt;
          s.y = Math.max(0, s.y + s.vy * dt);
          if (s.y === 0) s.vy = 0;
        }

        // Hekjes
        for (const f of s.fences) f.x -= dx;
        s.fences = s.fences.filter((f) => f.x + f.w > -20);
        s.nextGap -= dx;
        if (s.nextGap <= 0) {
          const h = 40 + Math.random() * (s.speed > 600 ? 45 : 30);
          s.fences.push({ x: W + 20, w: 34 + Math.random() * 16, h, passed: false });
          // Afstand groeit mee met de snelheid, zodat er altijd tijd is om te landen
          s.nextGap = s.speed * (0.95 + Math.random() * 0.9);
        }
        for (const f of s.fences) {
          if (!f.passed && f.x + f.w < HORSE_X + HORSE_W * 0.28) {
            f.passed = true;
            s.score++;
            setScore(s.score);
          }
          if (hits(s, f)) {
            phaseRef.current = 'over';
            setPhase('over');
            if (s.score > readRecord()) {
              localStorage.setItem(RECORD_KEY, String(s.score));
              setRecord(s.score);
            }
          }
        }
      } else if (phaseRef.current === 'ready') {
        s.frameTime += dt;
      }
      draw();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [draw]);

  // Toetsenbord: spatie of pijltje omhoog
  useEffect(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.code !== 'ArrowUp') return;
      // Niet springen als iemand een knop met het toetsenbord bedient
      if (e.target instanceof HTMLElement && e.target.closest('button') && e.code === 'Space') return;
      e.preventDefault();
      if (!e.repeat) jump();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [jump]);

  return (
    <div className="horse-game">
      <div className="game-head">
        <h1 className="game-title">Spring over de hekjes</h1>
        <p className="game-score" aria-live="off">
          <span>
            Hekjes <strong data-testid="game-score">{score}</strong>
          </span>
          <span>
            Record <strong data-testid="game-record">{record}</strong>
          </span>
        </p>
      </div>
      <div className="game-field">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="game-canvas"
          aria-label="Speelveld: het paard springt over hekjes"
          role="img"
          onPointerDown={(e) => {
            e.preventDefault();
            jump();
          }}
        />
        {phase !== 'playing' && (
          <div className="game-overlay" role="status">
            {phase === 'over' ? (
              <>
                <p className="game-overlay-title">Au, het hekje!</p>
                <p>
                  U sprong over {score} {score === 1 ? 'hekje' : 'hekjes'}.{score > 0 && score >= record ? ' Nieuw record!' : ''}
                </p>
              </>
            ) : (
              <>
                <p className="game-overlay-title">Klaar voor de start?</p>
                <p>Spring met de spatiebalk over de hekjes. Op een tablet tikt u op het veld.</p>
              </>
            )}
            <button type="button" className="btn btn-primary" onClick={start}>
              {phase === 'over' ? 'Nog een keer' : 'Start'}
            </button>
            <p className="game-hint">
              of druk op <kbd>spatie</kbd>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
