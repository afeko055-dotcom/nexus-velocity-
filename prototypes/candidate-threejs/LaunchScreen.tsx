import { useEffect, useRef, useState } from 'react';
import nexusTigerUrl from '../../src/assets/images/nexus_tiger_1798043527972.jpg';

interface LaunchScreenProps {
  open: boolean;
  onComplete: () => void;
}

interface Shard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vrot: number;
  tone: string;
  edge: string;
  alpha: number;
  pts: [number, number][];
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

function playIntroAudio(kind: 'scratch' | 'roar' | 'shatter') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (kind === 'scratch') {
      const len = Math.floor(ctx.sampleRate * 0.16);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2400, now);
      bp.frequency.exponentialRampToValueAtTime(680, now + 0.14);
      bp.Q.value = 3.2;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.16);
    } else if (kind === 'roar') {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.65);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.65);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.75);
    } else {
      const len = Math.floor(ctx.sampleRate * 0.55);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1200, now);
      lp.frequency.exponentialRampToValueAtTime(120, now + 0.52);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      src.connect(lp);
      lp.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.56);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Autoplay audio may be blocked until first user gesture
  }
}

export function LaunchScreen({ open, onComplete }: LaunchScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const doneRef = useRef(false);
  const [phaseLabel, setPhaseLabel] = useState<'run' | 'scratch' | 'roar' | 'shatter' | 'reveal'>('run');
  const [fadingOut, setFadingOut] = useState(false);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setFadingOut(true);
    window.setTimeout(() => {
      onComplete();
    }, 360);
  };

  useEffect(() => {
    if (!open) return;
    doneRef.current = false;
    setFadingOut(false);
    setPhaseLabel('run');

    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setPhaseLabel('reveal');
      const t = window.setTimeout(finish, 1200);
      return () => window.clearTimeout(t);
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let W = (canvas.width = window.innerWidth);
    let H = (canvas.height = window.innerHeight);

    const onResize = () => {
      W = canvas.width = window.innerWidth;
      H = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const img = new Image();
    img.src = nexusTigerUrl;

    // Build obsidian wall grid for shattering
    const shards: Shard[] = [];
    const buildShards = () => {
      shards.length = 0;
      const cols = 10;
      const rows = 7;
      const cw = W / cols;
      const ch = H / rows;
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const cx = (c + 0.5) * cw;
          const cy = (r + 0.5) * ch;
          const dx = cx - W * 0.5;
          const dy = cy - H * 0.5;
          const dist = Math.max(40, Math.hypot(dx, dy));
          const speed = 420 + (1 - Math.min(1, dist / (W * 0.7))) * 880 + Math.random() * 280;
          const angle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.45;
          const j = () => (Math.random() - 0.5) * 0.25;
          shards.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 120 - Math.random() * 140,
            w: cw,
            h: ch,
            rot: 0,
            vrot: (Math.random() - 0.5) * 9,
            tone: (r + c) % 2 === 0 ? '#111827' : '#1f2937',
            edge: Math.random() > 0.5 ? '#f59e0b' : '#22d3ee',
            alpha: 1,
            pts: [
              [-0.52 + j(), -0.52 + j()],
              [0.52 + j(), -0.48 + j()],
              [0.48 + j(), 0.52 + j()],
              [-0.5 + j(), 0.5 + j()],
            ],
          });
        }
      }
    };
    buildShards();

    const sparks: Spark[] = [];
    const spawnSparks = (sx: number, sy: number, count: number, color: string) => {
      for (let i = 0; i < count; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = 140 + Math.random() * 520;
        sparks.push({
          x: sx,
          y: sy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.45,
          color,
          size: 2 + Math.random() * 4,
        });
      }
    };

    const startTime = performance.now();
    let lastTime = startTime;
    let scratch1Played = false;
    let scratch2Played = false;
    let scratch3Played = false;
    let roarPlayed = false;
    let shatterPlayed = false;
    let rafId = 0;
    let prevLabel = 'run';

    const setPhaseOnce = (label: 'run' | 'scratch' | 'roar' | 'shatter' | 'reveal') => {
      if (prevLabel !== label) {
        prevLabel = label;
        setPhaseLabel(label);
      }
    };

    const drawCrackLine = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      progress: number,
      glowColor: string,
    ) => {
      if (progress <= 0) return;
      const p = Math.min(1, progress);
      const ex = x1 + (x2 - x1) * p;
      const ey = y1 + (y2 - y1) * p;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 24;
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo((x1 + ex) * 0.5 + 16, (y1 + ey) * 0.5 - 12, ex, ey);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo((x1 + ex) * 0.5 + 16, (y1 + ey) * 0.5 - 12, ex, ey);
      ctx.stroke();
      ctx.restore();
    };

    const render = () => {
      const now = performance.now();
      const t = (now - startTime) / 1000;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Timeline phases (total 5.4s)
      if (t < 1.55) setPhaseOnce('run');
      else if (t < 2.75) setPhaseOnce('scratch');
      else if (t < 3.45) setPhaseOnce('roar');
      else if (t < 4.1) setPhaseOnce('shatter');
      else setPhaseOnce('reveal');

      // Audio cues
      if (t >= 1.95 && !scratch1Played) {
        scratch1Played = true;
        playIntroAudio('scratch');
        spawnSparks(W * 0.52, H * 0.48, 22, '#fbbf24');
      }
      if (t >= 2.16 && !scratch2Played) {
        scratch2Played = true;
        playIntroAudio('scratch');
        spawnSparks(W * 0.46, H * 0.56, 22, '#22d3ee');
      }
      if (t >= 2.36 && !scratch3Played) {
        scratch3Played = true;
        playIntroAudio('scratch');
        spawnSparks(W * 0.57, H * 0.52, 26, '#f97316');
      }
      if (t >= 2.82 && !roarPlayed) {
        roarPlayed = true;
        playIntroAudio('roar');
      }
      if (t >= 3.38 && !shatterPlayed) {
        shatterPlayed = true;
        playIntroAudio('shatter');
        spawnSparks(W * 0.5, H * 0.5, 50, '#fbbf24');
        spawnSparks(W * 0.5, H * 0.5, 40, '#22d3ee');
      }

      // Compute screen shake
      let shakeX = 0;
      let shakeY = 0;
      if ((t >= 1.92 && t <= 2.65) || (t >= 2.82 && t <= 3.75)) {
        const mag = t >= 3.35 ? Math.max(0, 22 * (1 - (t - 3.35) / 0.45)) : t >= 2.82 ? 11 : 14;
        shakeX = (Math.random() - 0.5) * mag * 2;
        shakeY = (Math.random() - 0.5) * mag * 2;
      }

      ctx.save();
      ctx.fillStyle = '#030712';
      ctx.fillRect(0, 0, W, H);
      ctx.translate(shakeX, shakeY);

      // Dramatic deep arena background glow behind wall
      const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      if (t >= 3.38) {
        bgGrad.addColorStop(0, '#172554');
        bgGrad.addColorStop(0.45, '#090f1f');
        bgGrad.addColorStop(1, '#020617');
      } else {
        bgGrad.addColorStop(0, '#1e1b4b');
        bgGrad.addColorStop(0.55, '#090d16');
        bgGrad.addColorStop(1, '#020617');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(-30, -30, W + 60, H + 60);

      // Dynamic speed lines during run & jump
      if (t < 3.45) {
        ctx.save();
        ctx.strokeStyle = t >= 1.55 ? 'rgba(251, 191, 36, 0.25)' : 'rgba(56, 189, 248, 0.18)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 24; i += 1) {
          const seed = i * 97.3;
          const speed = 900 + (i % 5) * 260;
          const y = ((seed * 13) % H);
          const x = W - ((t * speed + seed * 17) % (W + 320));
          const len = 70 + (i % 4) * 55;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + len, y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw intact wall before shatter (t < 3.38)
      if (t < 3.38) {
        const wallAlpha = t < 2.8 ? 0.65 : 0.78;
        ctx.save();
        ctx.globalAlpha = wallAlpha;
        const cols = 10;
        const rows = 7;
        const cw = W / cols;
        const ch = H / rows;
        for (let r = 0; r < rows; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#0f172a' : '#1e293b';
            ctx.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
            ctx.lineWidth = 1;
            ctx.strokeRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
          }
        }
        // Cracks glowing as roar intensifies
        if (t >= 2.75) {
          const crackP = Math.min(1, (t - 2.75) / 0.6);
          ctx.strokeStyle = `rgba(251, 191, 36, ${crackP * 0.85})`;
          ctx.lineWidth = 3;
          ctx.shadowColor = '#f59e0b';
          ctx.shadowBlur = 16;
          for (let k = 0; k < 8; k += 1) {
            const ang = (k / 8) * Math.PI * 2 + 0.25;
            ctx.beginPath();
            ctx.moveTo(W * 0.5, H * 0.5);
            const r1 = 120 * crackP;
            const r2 = Math.max(W, H) * 0.45 * crackP;
            ctx.lineTo(W * 0.5 + Math.cos(ang + 0.08) * r1, H * 0.5 + Math.sin(ang - 0.06) * r1);
            ctx.lineTo(W * 0.5 + Math.cos(ang) * r2, H * 0.5 + Math.sin(ang) * r2);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Draw animated Tiger (Runs in -> Jumps forward -> Scratches -> Roars)
      if (img.complete && img.naturalWidth > 0 && t < 3.65) {
        let tx = W * 0.5;
        let ty = H * 0.54;
        let scale = 0.4;
        let alpha = 1;
        let rot = 0;

        if (t < 1.55) {
          // Run across with galloping stride
          const p = t / 1.55;
          tx = -W * 0.22 + (W * 0.72) * Math.min(1, p * 1.05);
          const strideBounce = Math.abs(Math.sin(t * 14)) * 34;
          ty = H * 0.62 - strideBounce;
          scale = 0.38 + p * 0.42;
          rot = Math.sin(t * 14) * 0.055;
        } else if (t < 2.82) {
          // Jump & pounce right at the screen!
          const p = (t - 1.55) / 1.27;
          const ease = 1 - Math.pow(1 - p, 2.2);
          tx = W * 0.5;
          const arc = Math.sin(p * Math.PI) * -90;
          ty = H * 0.58 + arc - ease * 35;
          scale = 0.8 + ease * 0.58;
          rot = Math.sin(p * Math.PI) * -0.04;
        } else {
          // Roar push-forward & burst fade as wall shatters
          const p = (t - 2.82) / 0.83;
          tx = W * 0.5;
          ty = H * 0.52;
          scale = 1.38 + p * 0.34;
          alpha = Math.max(0, 1 - Math.max(0, (t - 3.32) / 0.33));
        }

        const drawW = Math.min(W * 0.92, H * 1.5) * scale;
        const drawH = drawW * (img.naturalHeight / img.naturalWidth);

        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(rot);
        ctx.globalAlpha = alpha;
        ctx.globalCompositeOperation = 'screen';
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      }

      // Three glowing claw slash marks ripping across screen
      if (t >= 1.92 && t < 3.45) {
        drawCrackLine(W * 0.24, H * 0.16, W * 0.72, H * 0.78, (t - 1.92) / 0.18, '#fbbf24');
        drawCrackLine(W * 0.32, H * 0.12, W * 0.78, H * 0.7, (t - 2.12) / 0.18, '#22d3ee');
        drawCrackLine(W * 0.18, H * 0.26, W * 0.66, H * 0.86, (t - 2.32) / 0.18, '#f97316');
      }

      // Expanding roar shockwave rings
      if (t >= 2.82 && t < 4.1) {
        const rp = (t - 2.82) / 1.28;
        ctx.save();
        for (let r = 0; r < 3; r += 1) {
          const ringP = Math.max(0, rp - r * 0.14);
          if (ringP <= 0 || ringP >= 1) continue;
          const radius = 50 + ringP * Math.max(W, H) * 0.72;
          ctx.strokeStyle = r === 1 ? `rgba(34, 211, 238, ${1 - ringP})` : `rgba(251, 191, 36, ${1 - ringP})`;
          ctx.lineWidth = 10 * (1 - ringP) + 2;
          ctx.shadowColor = r === 1 ? '#22d3ee' : '#f59e0b';
          ctx.shadowBlur = 24;
          ctx.beginPath();
          ctx.arc(W * 0.5, H * 0.5, radius, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Flying wall shatter shards
      if (t >= 3.38) {
        for (const s of shards) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vy += 680 * dt;
          s.rot += s.vrot * dt;
          s.alpha = Math.max(0, 1 - (t - 3.38) / 1.45);
          if (s.alpha <= 0.01) continue;
          ctx.save();
          ctx.globalAlpha = s.alpha;
          ctx.translate(s.x, s.y);
          ctx.rotate(s.rot);
          ctx.fillStyle = s.tone;
          ctx.strokeStyle = s.edge;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(s.pts[0][0] * s.w, s.pts[0][1] * s.h);
          for (let i = 1; i < s.pts.length; i += 1) {
            ctx.lineTo(s.pts[i][0] * s.w, s.pts[i][1] * s.h);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Sparks particles
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 420 * dt;
        const a = 1 - sp.life / sp.maxLife;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = sp.color;
        ctx.shadowColor = sp.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * a, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Bright impact flash right on shatter moment
      if (t >= 3.35 && t <= 3.65) {
        const f = 1 - (t - 3.35) / 0.3;
        ctx.fillStyle = `rgba(255, 251, 235, ${f * 0.65})`;
        ctx.fillRect(-30, -30, W + 60, H + 60);
      }

      ctx.restore();

      if (t >= 5.35) {
        finish();
        return;
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const showTitle = phaseLabel === 'shatter' || phaseLabel === 'reveal';

  return (
    <div
      data-testid="launch-screen"
      onClick={() => {
        if (showTitle) finish();
      }}
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-slate-950 transition-opacity duration-300 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full block" />

      {/* Crisp Title Reveal after wall shatter */}
      <div
        className={`relative z-10 flex flex-col items-center text-center px-6 transition-all duration-500 ${
          showTitle ? 'opacity-100 scale-100' : 'opacity-0 scale-125 pointer-events-none'
        }`}
      >
        <div className="h-[2px] w-48 sm:w-72 bg-gradient-to-r from-transparent via-amber-400 to-transparent mb-4" />
        <h1 className="text-5xl sm:text-7xl md:text-8xl font-black italic tracking-tighter text-white drop-shadow-[0_0_32px_rgba(245,158,11,0.55)]">
          NEXUS <span className="text-amber-400">VELOCITY</span>
        </h1>
        <p className="mt-3 text-xs sm:text-sm font-bold uppercase tracking-[0.38em] text-cyan-300 drop-shadow">
          Multi-Sports &amp; Board Games Arena
        </p>
        <div className="h-[2px] w-48 sm:w-72 bg-gradient-to-r from-transparent via-cyan-400 to-transparent mt-4" />
      </div>

      {/* Phase caption & Skip button */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 text-[11px] font-bold uppercase tracking-[0.3em] text-slate-300/80">
        {phaseLabel === 'run' && 'Incoming...'}
        {phaseLabel === 'scratch' && 'Unleash The Beast'}
        {phaseLabel === 'roar' && 'Roar'}
        {phaseLabel === 'shatter' && 'Breakthrough'}
        {phaseLabel === 'reveal' && 'Tap anywhere to enter'}
      </div>

      <button
        type="button"
        data-testid="skip-launch-btn"
        onClick={(e) => {
          e.stopPropagation();
          finish();
        }}
        className="absolute top-5 right-5 z-20 rounded-lg border border-slate-600/80 bg-slate-950/80 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-200 hover:border-amber-400 hover:text-amber-300 cursor-pointer"
      >
        Skip Intro
      </button>
    </div>
  );
}
