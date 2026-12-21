import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { AnimatePresence, animate, motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform, type Variants } from 'motion/react';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Low-cost "matrix rain" behind the UI: ~16fps, paused when the iframe is hidden, off for reduced motion. */
export function MatrixRain() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || prefersReducedMotion()) return;

    const glyphs = 'アイウエオカキクケコサシスセソ01ABCDEF<>/{}[]#$%=+*'.split('');
    const size = 14;
    let drops: number[] = [];
    let raf = 0;
    let last = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cols = Math.ceil(window.innerWidth / size);
      drops = Array.from({ length: cols }, (_, i) => drops[i] ?? Math.random() * -50);
    };

    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      if (document.hidden || t - last < 60) return;
      last = t;
      ctx.fillStyle = 'rgba(4, 7, 11, 0.12)';
      ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.font = `${size}px ui-monospace, Menlo, monospace`;
      for (let i = 0; i < drops.length; i++) {
        const y = drops[i] * size;
        ctx.fillStyle = Math.random() > 0.975 ? '#d7ffe9' : i % 7 === 0 ? '#22e4ff' : '#39ff88';
        ctx.fillText(glyphs[(Math.random() * glyphs.length) | 0], i * size, y);
        if (y > window.innerHeight && Math.random() > 0.975) drops[i] = 0;
        drops[i] += 0.6 + (i % 3) * 0.2;
      }
    };

    resize();
    window.addEventListener('resize', resize);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={ref} className="no-matrix" aria-hidden />;
}

/** Title that "decrypts" from random glyphs into its real text, with a glitch layer. */
export function GlitchTitle({ text, as: Tag = 'h1', className = 'no-page-title' }: { text: string; as?: 'h1' | 'h2'; className?: string }) {
  const [shown, setShown] = useState(text);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce) {
      setShown(text);
      return;
    }
    const chars = '!<>-_\\/[]{}=+*^?#01';
    let frame = 0;
    const total = 18;
    const id = window.setInterval(() => {
      frame++;
      const reveal = Math.floor((frame / total) * text.length);
      setShown(
        text
          .split('')
          .map((c, i) => (i < reveal || c === ' ' ? c : chars[(Math.random() * chars.length) | 0]))
          .join(''),
      );
      if (frame >= total) {
        window.clearInterval(id);
        setShown(text);
      }
    }, 40);
    return () => window.clearInterval(id);
  }, [text, reduce]);

  return (
    <Tag className={className} aria-label={text}>
      <span className="no-glitch" data-text={text} aria-hidden>
        {shown}
      </span>
      <span className="no-cursor" aria-hidden />
    </Tag>
  );
}

/** Animated number that counts up to `value` when it scrolls into view or changes. */
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true });
  const mv = useMotionValue(0);
  const rounded = useTransform(mv, (v) => Math.round(v).toString());

  useEffect(() => {
    if (!inView) return;
    const controls = animate(mv, value, { duration: 0.9, ease: [0.16, 1, 0.3, 1] });
    return () => controls.stop();
  }, [inView, value, mv]);

  return (
    <motion.strong ref={ref} aria-label={String(value)}>
      {rounded}
    </motion.strong>
  );
}

/** Ticking UTC clock + session uptime for the HUD status bar. */
export function StatusBar({ items }: { items: { label: string; value: ReactNode }[] }) {
  const [now, setNow] = useState(() => new Date());
  const start = useRef(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const up = Math.floor((now.getTime() - start.current) / 1000);
  const uptime = `${String(Math.floor(up / 60)).padStart(2, '0')}:${String(up % 60).padStart(2, '0')}`;
  return (
    <div className="no-statusbar">
      <span>
        UTC <b>{now.toISOString().slice(11, 19)}</b>
      </span>
      <span>
        SESSION <b>{uptime}</b>
      </span>
      {items.map((i) => (
        <span key={i.label}>
          {i.label} <b>{i.value}</b>
        </span>
      ))}
    </div>
  );
}

const BOOT_LINES = ['mount /nightops', 'handshake forge.bridge', 'load runbooks', 'sync incident bus'];

/** Terminal-style boot log used as the loading indicator. */
export function BootLog({ label }: { label: string }) {
  return (
    <div className="no-stack tight" style={{ alignItems: 'flex-start' }}>
      <pre className="no-boot-lines" aria-hidden>
        {BOOT_LINES.map((l, i) => (
          <motion.div
            key={l}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.12, duration: 0.25 }}
          >
            {'$ '}
            {l} <span className="ok">[ok]</span>
          </motion.div>
        ))}
      </pre>
      <span>
        {label}
        <span className="no-cursor" aria-hidden />
      </span>
    </div>
  );
}

/** Shared list-item motion: slide/fade in, collapse out, smooth reflow. */
export const listItemMotion = {
  layout: 'position' as const,
  initial: { opacity: 0, x: -12, filter: 'blur(4px)' },
  animate: { opacity: 1, x: 0, filter: 'blur(0px)' },
  exit: { opacity: 0, x: 12, height: 0, paddingTop: 0, paddingBottom: 0, transition: { duration: 0.25 } },
  transition: { type: 'spring' as const, stiffness: 380, damping: 32 },
};

/* ------------------------------------------------------------------ */
/* Click sparks: neon burst + ring at every button/link click.         */
/* ------------------------------------------------------------------ */
interface Spark {
  id: number;
  x: number;
  y: number;
  hue: string;
}

const SPARK_COLORS = ['#39ff88', '#22e4ff', '#ff3dcb'];

export function ClickSparks() {
  const [sparks, setSparks] = useState<Spark[]>([]);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce) return;
    let id = 0;
    const onDown = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.('button, a, [role="button"], [role="option"]');
      if (!el || (el as HTMLButtonElement).disabled) return;
      const spark = { id: ++id, x: e.clientX, y: e.clientY, hue: SPARK_COLORS[id % SPARK_COLORS.length] };
      setSparks((s) => [...s.slice(-6), spark]);
      window.setTimeout(() => setSparks((s) => s.filter((p) => p.id !== spark.id)), 700);
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [reduce]);

  return (
    <div className="no-sparks" aria-hidden>
      {sparks.map((s) => (
        <div key={s.id} style={{ position: 'fixed', left: s.x, top: s.y }}>
          <motion.span
            className="no-spark-ring"
            style={{ borderColor: s.hue }}
            initial={{ scale: 0, opacity: 0.9 }}
            animate={{ scale: 1, opacity: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
          />
          {Array.from({ length: 10 }, (_, i) => {
            const a = (i / 10) * Math.PI * 2;
            const d = 26 + (i % 3) * 10;
            return (
              <motion.span
                key={i}
                className="no-spark"
                style={{ background: s.hue, boxShadow: `0 0 8px ${s.hue}` }}
                initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                animate={{ x: Math.cos(a) * d, y: Math.sin(a) * d, scale: 0, opacity: 0 }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Full-screen scan sweep used on page transitions and chaos events.   */
/* ------------------------------------------------------------------ */
export function ScanSweep({ tone = 'green' }: { tone?: 'green' | 'red' }) {
  return (
    <motion.div
      className={`no-sweep ${tone}`}
      aria-hidden
      initial={{ top: '-45%' }}
      animate={{ top: '110%' }}
      transition={{ duration: 0.85, ease: [0.65, 0, 0.35, 1] }}
    />
  );
}

/** Page-level transition: blur/scale in, with a scan sweep over the top. */
export function PageTransition({ id, children }: { id: string; children: ReactNode }) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={id}
        initial={{ opacity: 0, scale: 0.985, filter: 'blur(12px)', clipPath: 'inset(0 0 100% 0)' }}
        animate={{ opacity: 1, scale: 1, filter: 'blur(0px)', clipPath: 'inset(0 0 0% 0)' }}
        exit={{ opacity: 0, scale: 1.015, filter: 'blur(10px)', transition: { duration: 0.28 } }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      >
        <ScanSweep />
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/** Directional slide for wizard steps (custom = +1 forward, -1 back). */
export const stepVariants: Variants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 80, rotateY: dir * -12, filter: 'blur(8px)' }),
  center: {
    opacity: 1,
    x: 0,
    rotateY: 0,
    filter: 'blur(0px)',
    transition: { type: 'spring', stiffness: 220, damping: 26 },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir * -80,
    rotateY: dir * 12,
    filter: 'blur(8px)',
    transition: { duration: 0.22, ease: 'easeIn' },
  }),
};

/* ------------------------------------------------------------------ */
/* Neon stepper with a travelling glow and drawn checkmarks.           */
/* ------------------------------------------------------------------ */
export function NeonStepper({ steps, current }: { steps: string[]; current: number }) {
  const pct = steps.length > 1 ? (current / (steps.length - 1)) * 100 : 0;
  return (
    <ol className="no-stepper" aria-label="Setup progress">
      <div className="no-stepper-track" aria-hidden>
        <motion.div
          className="no-stepper-beam"
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
        />
      </div>
      {steps.map((label, i) => {
        const state = i < current ? 'done' : i === current ? 'current' : 'todo';
        return (
          <li key={label} className={`no-step ${state}`} aria-current={state === 'current' ? 'step' : undefined}>
            <motion.span
              className="no-step-node"
              initial={false}
              animate={{ scale: state === 'current' ? 1.15 : 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 18 }}
            >
              {state === 'current' && (
                <motion.span layoutId="no-step-glow" className="no-step-glow" transition={{ type: 'spring', stiffness: 260, damping: 24 }} />
              )}
              {state === 'done' ? (
                <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
                  <motion.path
                    d="M5 12.5l4.5 4.5L19 7.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.4, ease: 'easeOut' }}
                  />
                </svg>
              ) : (
                <span>{String(i + 1).padStart(2, '0')}</span>
              )}
            </motion.span>
            <span className="no-step-label">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------------ */
/* 3D tilt + cursor spotlight, used by Card.                           */
/* ------------------------------------------------------------------ */
export function useTilt(max = 3) {
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const cfg = { stiffness: 200, damping: 22, mass: 0.6 };
  const rotateX = useSpring(useTransform(py, [0, 1], [max, -max]), cfg);
  const rotateY = useSpring(useTransform(px, [0, 1], [-max, max]), cfg);
  const reduce = useReducedMotion();

  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    e.currentTarget.style.setProperty('--mx', `${x * 100}%`);
    e.currentTarget.style.setProperty('--my', `${y * 100}%`);
    if (!reduce) {
      px.set(x);
      py.set(y);
    }
  };
  const onPointerLeave = () => {
    px.set(0.5);
    py.set(0.5);
  };
  return { style: { rotateX, rotateY, transformPerspective: 1200 }, onPointerMove, onPointerLeave };
}

/* ------------------------------------------------------------------ */
/* "Incident injected" glitch flash, triggered from anywhere.          */
/* ------------------------------------------------------------------ */
const ALERT_EVENT = 'nightops:alert-flash';

export function flashAlert(text: string) {
  window.dispatchEvent(new CustomEvent(ALERT_EVENT, { detail: text }));
}

export function AlertFlash() {
  const [flash, setFlash] = useState<{ id: number; text: string }>();
  const reduce = useReducedMotion();

  useEffect(() => {
    let id = 0;
    let t = 0;
    const on = (e: Event) => {
      if (reduce) return;
      setFlash({ id: ++id, text: String((e as CustomEvent).detail ?? '') });
      window.clearTimeout(t);
      t = window.setTimeout(() => setFlash(undefined), 1100);
    };
    window.addEventListener(ALERT_EVENT, on);
    return () => {
      window.removeEventListener(ALERT_EVENT, on);
      window.clearTimeout(t);
    };
  }, [reduce]);

  return (
    <AnimatePresence>
      {flash && (
        <motion.div
          key={flash.id}
          className="no-alert-flash"
          aria-hidden
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0.6, 1, 0] }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.05, times: [0, 0.08, 0.2, 0.3, 1] }}
        >
          <ScanSweep tone="red" />
          <motion.div
            className="no-alert-text"
            initial={{ scale: 1.4, letterSpacing: '0.6em', opacity: 0 }}
            animate={{ scale: 1, letterSpacing: '0.18em', opacity: 1, x: [0, -6, 5, -3, 0] }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            ⚠ {flash.text}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Slides a new value in from below whenever `value` changes. */
export function SwapText({ value, children }: { value: string | number; children?: ReactNode }) {
  return (
    <span className="no-swap">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={String(value)}
          initial={{ y: '100%', opacity: 0, filter: 'blur(4px)' }}
          animate={{ y: '0%', opacity: 1, filter: 'blur(0px)' }}
          exit={{ y: '-100%', opacity: 0, filter: 'blur(4px)' }}
          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          style={{ display: 'inline-block' }}
        >
          {children ?? value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
