"use client";

import { useEffect, useRef } from "react";

type Particle = {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
};

const PARTICLE_COUNT = 32;

function randomRange(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

export default function ParticleLayer() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return;
    }

    const context = canvas.getContext("2d");

    if (!context) {
      return;
    }

    let width = 0;
    let height = 0;
    let rafId = 0;
    const particles: Particle[] = [];

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (particles.length === 0) {
        for (let i = 0; i < PARTICLE_COUNT; i += 1) {
          particles.push({
            x: randomRange(0, width),
            y: randomRange(0, height),
            r: randomRange(8, 26),
            vx: randomRange(-0.08, 0.08),
            vy: randomRange(-0.06, 0.06),
            alpha: randomRange(0.08, 0.3),
          });
        }
      }
    };

    const step = () => {
      context.clearRect(0, 0, width, height);

      for (const particle of particles) {
        particle.x += particle.vx;
        particle.y += particle.vy;

        if (particle.x < -particle.r) {
          particle.x = width + particle.r;
        } else if (particle.x > width + particle.r) {
          particle.x = -particle.r;
        }

        if (particle.y < -particle.r) {
          particle.y = height + particle.r;
        } else if (particle.y > height + particle.r) {
          particle.y = -particle.r;
        }

        const gradient = context.createRadialGradient(
          particle.x,
          particle.y,
          0,
          particle.x,
          particle.y,
          particle.r,
        );
        gradient.addColorStop(0, `rgba(224, 240, 255, ${particle.alpha})`);
        gradient.addColorStop(1, "rgba(224, 240, 255, 0)");

        context.beginPath();
        context.fillStyle = gradient;
        context.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2);
        context.fill();
      }

      rafId = window.requestAnimationFrame(step);
    };

    resize();
    step();

    window.addEventListener("resize", resize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 opacity-70"
    />
  );
}

