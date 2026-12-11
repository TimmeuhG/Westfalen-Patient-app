import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Paardenspel voor de demo: het rode paard met zuurstoffles springt over hekjes.
 * Springen met de spatiebalk, pijltje omhoog, of tikken/klikken op het speelveld.
 * De zuurstofmeter loopt langzaam leeg; vang O₂-bubbels om bij te vullen.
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
const O2_DRAIN = 4.5; // procent per seconde
const O2_BUBBLE = 22; // procent per gevangen bubbel
const O2_LOW = 25;
const RECORD_KEY = 'westfalen-paardenspel-record';
const BRAND = '#DA0025';
const O2_BLUE = '#1f6fd1';

type Phase = 'ready' | 'playing' | 'over';
type Reason = 'hekje' | 'zuurstof';

interface Fence {
  x: number;
  w: number;
  h: number;
  passed: boolean;
}

interface Bubble {
  x: number;
  y: number; // middelpunt
  r: number;
  phase: number;
}

interface Pop {
  x: number;
  y: number;
  t: number;
}

interface State {
  y: number; // onderkant van het paard (hoeven), 0 = op de grond
  vy: number;
  speed: number;
  dist: number;
  time: number;
  fences: Fence[];
  bubbles: Bubble[];
  pops: Pop[];
  nextGap: number;
  nextBubble: number;
  score: number;
  o2: number;
  liters: number;
  frameTime: number;
}

function newState(): State {
  return {
    y: 0,
    vy: 0,
    speed: START_SPEED,
    dist: 0,
    time: 0,
    fences: [],
    bubbles: [],
    pops: [],
    nextGap: 500,
    nextBubble: 300,
    score: 0,
    o2: 100,
    liters: 0,
    frameTime: 0,
  };
}

function readRecord() {
  return Number(localStorage.getItem(RECORD_KEY)) || 0;
}

/** Botsing met een hekje: alleen lijf en benen van het paard tellen. */
function hitsFence(s: State, f: Fence) {
  const top = GROUND - s.y - HORSE_H;
  const box = {
    x0: HORSE_X + HORSE_W * 0.28,
    x1: HORSE_X + HORSE_W * 0.82,
    y0: top + HORSE_H * 0.5,
    y1: GROUND - s.y - HORSE_H * 0.04,
  };
  return box.x1 > f.x + 4 && box.x0 < f.x + f.w - 4 && box.y1 > GROUND - f.h + 4;
}

/** Een bubbel vangen mag met het hele paard en de ruiter: ruim, zodat het leuk blijft. */
function catches(s: State, b: Bubble) {
  const top = GROUND - s.y - HORSE_H;
  const cx = Math.max(HORSE_X + HORSE_W * 0.15, Math.min(b.x, HORSE_X + HORSE_W * 0.95));
  const cy = Math.max(top, Math.min(b.y, GROUND - s.y));
  return (b.x - cx) ** 2 + (b.y - cy) ** 2 < (b.r + 6) ** 2;
}

/** Zuurstofbusje van de leverancier dat over de heuvels rijdt. */
function drawVan(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#3d4750';
  ctx.lineWidth = 2;
  // Laadruimte en cabine
  ctx.beginPath();
  ctx.roundRect(0, -46, 92, 38, 6);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(92, -8);
  ctx.lineTo(92, -36);
  ctx.lineTo(112, -36);
  ctx.lineTo(124, -20);
  ctx.lineTo(124, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#bfe3ff';
  ctx.fillRect(97, -32, 13, 11);
  // Rode streep en O₂-logo
  ctx.fillStyle = BRAND;
  ctx.fillRect(2, -22, 120, 6);
  ctx.beginPath();
  ctx.arc(30, -33, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('O₂', 30, -33);
  // Wielen
  ctx.fillStyle = '#23272c';
  for (const wx of [22, 102]) {
    ctx.beginPath();
    ctx.arc(wx, -6, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBackground(ctx: CanvasRenderingContext2D, s: State) {
  const { dist, time } = s;
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, '#bfe3ff');
  sky.addColorStop(1, '#eef8ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GROUND);

  // Kleine belletjes die opstijgen, zoals in een bevochtiger
  ctx.strokeStyle = 'rgb(31 111 209 / 25%)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const x = ((i * 137 - dist * 0.05) % W + W) % W;
    const y = GROUND - 40 - ((time * (18 + (i % 4) * 6) + i * 53) % (GROUND - 40));
    ctx.beginPath();
    ctx.arc(x + Math.sin(time * 2 + i) * 4, y, 3 + (i % 3) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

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
  const hill = (x: number) => {
    const t = (x + dist * 0.25) / 180;
    return GROUND - 60 - Math.sin(t) * 22 - Math.sin(t * 0.37) * 18;
  };
  ctx.fillStyle = '#a8d08d';
  ctx.beginPath();
  ctx.moveTo(0, GROUND);
  for (let x = 0; x <= W; x += 16) ctx.lineTo(x, hill(x));
  ctx.lineTo(W, GROUND);
  ctx.fill();

  // Zuurstofbusje rijdt af en toe over de heuvels
  const loop = 2600;
  const vx = W + 200 - ((dist * 0.32) % loop);
  if (vx > -140 && vx < W + 20) drawVan(ctx, vx, hill(vx + 62) + 4);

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

function drawBubble(ctx: CanvasRenderingContext2D, b: Bubble, time: number) {
  const y = b.y + Math.sin(time * 3 + b.phase) * 5;
  const g = ctx.createRadialGradient(b.x - b.r * 0.35, y - b.r * 0.35, b.r * 0.1, b.x, y, b.r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.5, '#cfe5ff');
  g.addColorStop(1, '#7fb2ee');
  ctx.fillStyle = g;
  ctx.strokeStyle = O2_BLUE;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(b.x, y, b.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = O2_BLUE;
  ctx.font = `bold ${Math.round(b.r * 0.85)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('O₂', b.x, y + 1);
}

export default function HorseGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sprite = useRef<HTMLImageElement | null>(null);
  const state = useRef<State>(newState());
  const phaseRef = useRef<Phase>('ready');
  const [phase, setPhase] = useState<Phase>('ready');
  const [reason, setReason] = useState<Reason>('hekje');
  const [score, setScore] = useState(0);
  const [liters, setLiters] = useState(0);
  const [o2, setO2] = useState(100);
  const [record, setRecord] = useState(readRecord);

  const draw = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const s = state.current;
    drawBackground(ctx, s);
    for (const f of s.fences) drawFence(ctx, f);
    for (const b of s.bubbles) drawBubble(ctx, b, s.time);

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

    // "+O₂" bij een gevangen bubbel
    for (const p of s.pops) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / 0.8);
      ctx.fillStyle = O2_BLUE;
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('+O₂', p.x, p.y - p.t * 60);
      ctx.globalAlpha = 1;
    }

    // Rode rand als de zuurstof bijna op is
    if (phaseRef.current === 'playing' && s.o2 < O2_LOW) {
      ctx.strokeStyle = `rgb(218 0 37 / ${35 + Math.sin(s.time * 10) * 30}%)`;
      ctx.lineWidth = 14;
      ctx.strokeRect(0, 0, W, H);
    }
  }, []);

  const finish = useCallback((why: Reason) => {
    const s = state.current;
    phaseRef.current = 'over';
    setPhase('over');
    setReason(why);
    if (s.score > readRecord()) {
      localStorage.setItem(RECORD_KEY, String(s.score));
      setRecord(s.score);
    }
  }, []);

  const start = useCallback(() => {
    state.current = newState();
    setScore(0);
    setLiters(0);
    setO2(100);
    phaseRef.current = 'playing';
    setPhase('playing');
  }, []);

  const jump = useCallback(() => {
    if (phaseRef.current !== 'playing') return start();
    const s = state.current;
    if (s.y === 0) s.vy = JUMP_V;
  }, [start]);

  // Testhaak tijdens ontwikkelen: spelstatus uitlezen en zuurstof instellen
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const w = window as unknown as { __horseGame?: () => unknown; __horseSetO2?: (v: number) => void };
    w.__horseGame = () => ({ ...state.current, phase: phaseRef.current, horseX: HORSE_X, horseW: HORSE_W });
    w.__horseSetO2 = (v) => (state.current.o2 = v);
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
    let shownO2 = 100;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = state.current;
      s.time += dt;
      for (const p of s.pops) p.t += dt;
      s.pops = s.pops.filter((p) => p.t < 0.8);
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

        // O₂-bubbels: laag (al rennend te vangen) of hoog (springen)
        for (const b of s.bubbles) b.x -= dx;
        s.bubbles = s.bubbles.filter((b) => b.x > -40);
        s.nextBubble -= dx;
        if (s.nextBubble <= 0) {
          const high = Math.random() < 0.55;
          s.bubbles.push({
            x: W + 40,
            y: high ? GROUND - 190 - Math.random() * 40 : GROUND - 70 - Math.random() * 30,
            r: 20,
            phase: Math.random() * 6,
          });
          s.nextBubble = s.speed * (1.3 + Math.random() * 1.2);
        }
        s.bubbles = s.bubbles.filter((b) => {
          if (!catches(s, b)) return true;
          s.o2 = Math.min(100, s.o2 + O2_BUBBLE);
          s.liters += 2;
          s.pops.push({ x: b.x, y: b.y, t: 0 });
          setLiters(s.liters);
          return false;
        });

        // Zuurstof loopt langzaam leeg
        s.o2 = Math.max(0, s.o2 - O2_DRAIN * dt);
        if (Math.abs(s.o2 - shownO2) >= 1 || s.o2 === 0) {
          shownO2 = s.o2;
          setO2(Math.round(s.o2));
        }

        for (const f of s.fences) {
          if (!f.passed && f.x + f.w < HORSE_X + HORSE_W * 0.28) {
            f.passed = true;
            s.score++;
            setScore(s.score);
          }
          if (hitsFence(s, f)) finish('hekje');
        }
        if (s.o2 === 0 && phaseRef.current === 'playing') finish('zuurstof');
      } else if (phaseRef.current === 'ready') {
        s.frameTime += dt;
      }
      draw();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [draw, finish]);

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

  const low = phase === 'playing' && o2 < O2_LOW;

  return (
    <div className="horse-game">
      <div className="game-head">
        <h1 className="game-title">Spring over de hekjes</h1>
        <div className="game-score" aria-live="off">
          <div className={`o2-meter${low ? ' is-low' : ''}`}>
            <span className="o2-label">Zuurstof</span>
            <span
              className="o2-bar"
              role="meter"
              aria-label="Zuurstof"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={o2}
            >
              <span className="o2-fill" style={{ width: `${o2}%` }} />
            </span>
            <strong data-testid="game-o2">{o2}%</strong>
          </div>
          <span>
            O₂ <strong data-testid="game-liters">{liters}</strong> L
          </span>
          <span>
            Hekjes <strong data-testid="game-score">{score}</strong>
          </span>
          <span>
            Record <strong data-testid="game-record">{record}</strong>
          </span>
        </div>
      </div>
      <div className="game-field">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="game-canvas"
          aria-label="Speelveld: het paard springt over hekjes en vangt zuurstofbubbels"
          role="img"
          onPointerDown={(e) => {
            e.preventDefault();
            jump();
          }}
        />
        {low && (
          <p className="game-warn" aria-hidden="true">
            Zuurstof bijna op! Vang een O₂-bubbel
          </p>
        )}
        {phase !== 'playing' && (
          <div className="game-overlay" role="status">
            {phase === 'over' ? (
              <>
                <p className="game-overlay-title">{reason === 'zuurstof' ? 'Oei, de zuurstof is op!' : 'Au, het hekje!'}</p>
                <p>
                  U sprong over {score} {score === 1 ? 'hekje' : 'hekjes'} en ving {liters} liter zuurstof.
                  {score > 0 && score >= record ? ' Nieuw record!' : ''}
                </p>
              </>
            ) : (
              <>
                <p className="game-overlay-title">Klaar voor de start?</p>
                <p>
                  Spring met de spatiebalk over de hekjes. Uw zuurstof raakt langzaam op: vang de blauwe O₂-bubbels om
                  bij te vullen. Op een tablet tikt u op het veld.
                </p>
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
