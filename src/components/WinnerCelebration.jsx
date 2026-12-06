import React, { useEffect, useRef } from 'react';
import { STRINGS } from '../strings.sl.js';
import { StationLogo } from './Header.jsx';

const PALETTE = ['#ef4444', '#f97316', '#fbbf24', '#fef08a', '#ffffff', '#22c55e'];

/**
 * Full-screen celebratory winner overlay with custom Canvas confetti & falling firefighter embers.
 * Zero external libraries; skips canvas animation completely when reducedMotion is active.
 */
export function WinnerCelebration({
  open,
  winnerName,
  winnerMembers,
  reducedMotion = false,
  onClose,
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || reducedMotion) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    // Mix of confetti rectangles and glowing circular sparks/embers
    const particleCount = Math.min(95, Math.max(45, Math.floor(width / 14)));
    const particles = Array.from({ length: particleCount }, (_, i) => {
      const isSpark = i % 3 === 0;
      return {
        isSpark,
        x: Math.random() * width,
        y: Math.random() * height - height * 0.4,
        vx: (Math.random() - 0.5) * (isSpark ? 1.4 : 2.1),
        vy: isSpark ? 1.1 + Math.random() * 1.9 : 1.8 + Math.random() * 2.8,
        size: isSpark ? 2.5 + Math.random() * 3.5 : 6 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.14,
        color: PALETTE[i % PALETTE.length],
        alpha: isSpark ? 0.85 : 0.95,
      };
    });

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;

        if (p.y > height + 24) {
          p.y = -18;
          p.x = Math.random() * width;
        }
        if (p.x < -20) p.x = width + 20;
        if (p.x > width + 20) p.x = -20;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);

        if (p.isSpark) {
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
        }

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [open, reducedMotion]);

  if (!open || !winnerName) return null;

  return (
    <div
      className="celebration-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="celebration-winner-title"
    >
      {!reducedMotion && <canvas ref={canvasRef} className="celebration-canvas" />}

      <div className="celebration-card">
        <div className="celebration-logo-wrap">
          <StationLogo className="celebration-logo" decorative />
        </div>
        <div className="celebration-eyebrow">{STRINGS.celebration.eyebrow}</div>
        <h2 id="celebration-winner-title" className="celebration-winner-name">
          {winnerName}
        </h2>

        {winnerMembers && winnerMembers.length > 0 && (
          <>
            <div className="celebration-members-label">
              {STRINGS.celebration.membersHeading}
            </div>
            <div className="celebration-members">
              {winnerMembers.map((member, idx) => (
                <span
                  key={member.id}
                  className="celebration-member-chip"
                  style={{ '--member-i': idx }}
                >
                  {member.name}
                </span>
              ))}
            </div>
          </>
        )}

        <button
          type="button"
          className="btn btn-accent btn-lg"
          onClick={onClose}
          autoFocus
        >
          {STRINGS.celebration.close}
        </button>
      </div>
    </div>
  );
}
