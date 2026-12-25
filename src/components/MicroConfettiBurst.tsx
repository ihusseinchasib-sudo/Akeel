import React from 'react';

/**
 * Lightweight, elegant micro-confetti burst that springs upward from the checkmark circle,
 * flutters smoothly outward/downward, and softly fades out.
 */
interface ConfettiParticle {
  id: number;
  color: string;
  dx: number;       // horizontal spread (-28px to +28px)
  dy: number;       // peak launch upward (-30px to -45px)
  rotate: number;   // initial rotation
  rotateEnd: number;// spinning rotation
  size: number;     // particle dimension
  isCircle: boolean;
  delay: number;    // tiny stagger in ms
}

const CONFETTI_COLORS = [
  '#10b981', // emerald
  '#34d399', // mint
  '#fbbf24', // amber gold
  '#60a5fa', // soft blue
  '#f472b6', // pink
  '#a78bfa', // purple
];

const PARTICLES: ConfettiParticle[] = [
  { id: 1, color: CONFETTI_COLORS[0], dx: -18, dy: -36, rotate: -20, rotateEnd: 180, size: 5, isCircle: false, delay: 0 },
  { id: 2, color: CONFETTI_COLORS[1], dx: 18, dy: -38, rotate: 30, rotateEnd: -160, size: 6, isCircle: true, delay: 20 },
  { id: 3, color: CONFETTI_COLORS[2], dx: -8, dy: -44, rotate: -45, rotateEnd: 240, size: 5, isCircle: false, delay: 10 },
  { id: 4, color: CONFETTI_COLORS[3], dx: 9, dy: -42, rotate: 50, rotateEnd: -200, size: 4, isCircle: true, delay: 30 },
  { id: 5, color: CONFETTI_COLORS[4], dx: -26, dy: -28, rotate: -70, rotateEnd: 140, size: 5, isCircle: false, delay: 40 },
  { id: 6, color: CONFETTI_COLORS[5], dx: 26, dy: -26, rotate: 60, rotateEnd: -180, size: 5, isCircle: false, delay: 15 },
  { id: 7, color: CONFETTI_COLORS[0], dx: -14, dy: -22, rotate: 15, rotateEnd: -90, size: 4, isCircle: true, delay: 50 },
  { id: 8, color: CONFETTI_COLORS[2], dx: 15, dy: -20, rotate: -35, rotateEnd: 120, size: 5, isCircle: false, delay: 25 },
];

export const MicroConfettiBurst: React.FC = () => {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-visible flex items-center justify-center">
      {PARTICLES.map((p) => (
        <span
          key={p.id}
          className="absolute micro-confetti-piece block"
          style={
            {
              backgroundColor: p.color,
              width: `${p.size}px`,
              height: p.isCircle ? `${p.size}px` : `${p.size * 1.5}px`,
              borderRadius: p.isCircle ? '9999px' : '2px',
              '--target-x': `${p.dx}px`,
              '--target-y': `${p.dy}px`,
              '--fall-y': `${p.dy + 38}px`,
              '--rot-start': `${p.rotate}deg`,
              '--rot-end': `${p.rotateEnd}deg`,
              animationDelay: `${p.delay}ms`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};
