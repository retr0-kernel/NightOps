import { useEffect, useRef, useState, type ReactNode } from 'react';
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from 'motion/react';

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
