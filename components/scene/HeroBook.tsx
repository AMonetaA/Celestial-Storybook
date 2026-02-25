"use client";

import { HERO_BOOK_IMAGE, asPublicAsset } from "@/lib/assets";

type HeroBookProps = {
  onOpen: () => void;
  t: (key: string) => string;
};

export default function HeroBook({ onOpen, t }: HeroBookProps) {
  const bookImage = asPublicAsset(HERO_BOOK_IMAGE);

  return (
    <button
      type="button"
      className="heroBook"
      onClick={onOpen}
      aria-label={t("landing.openBookAria")}
    >
      <span className="bookShell">
        <span
          className="bookCover"
          style={{
            backgroundImage: `linear-gradient(155deg, rgba(55, 75, 136, 0.9), rgba(27, 32, 72, 0.95), rgba(8, 10, 28, 0.95)), url('${bookImage}')`,
          }}
        />
        <span className="bookSpine" />
        <span className="bookGlow" />
      </span>
      <span className="heroHint">{t("landing.heroHint")}</span>

      <style jsx>{`
        .heroBook {
          position: relative;
          display: inline-flex;
          flex-direction: column;
          align-items: center;
          gap: 0.9rem;
          background: transparent;
          border: none;
          cursor: pointer;
          padding: 1.2rem;
          transform: translateY(0);
          transition: transform 360ms ease;
        }

        .heroBook:hover {
          transform: translateY(-8px);
        }

        .heroBook:focus-visible {
          outline: 2px solid rgba(173, 208, 255, 0.95);
          outline-offset: 6px;
          border-radius: 1.2rem;
        }

        .bookShell {
          position: relative;
          width: min(42vw, 280px);
          aspect-ratio: 3 / 4;
          border-radius: 0.75rem 1.15rem 1.15rem 0.75rem;
          transform-style: preserve-3d;
          filter: drop-shadow(0 18px 38px rgba(48, 82, 171, 0.35));
          animation: breathe 3.3s ease-in-out infinite;
        }

        .bookCover {
          position: absolute;
          inset: 0;
          border-radius: inherit;
          border: 1px solid rgba(178, 204, 255, 0.35);
          background-size: cover;
          background-position: center;
          box-shadow:
            inset -14px 0 24px rgba(0, 0, 0, 0.28),
            inset 1px 0 0 rgba(255, 255, 255, 0.18);
        }

        .bookSpine {
          position: absolute;
          left: -7%;
          top: 2%;
          width: 10%;
          height: 96%;
          border-radius: 0.7rem 0 0 0.7rem;
          background: linear-gradient(180deg, rgba(130, 153, 212, 0.85), rgba(18, 27, 63, 0.95));
        }

        .bookGlow {
          position: absolute;
          inset: -10%;
          border-radius: 1.5rem;
          background: radial-gradient(circle at center, rgba(121, 190, 255, 0.38), rgba(84, 114, 235, 0.12), transparent 72%);
          filter: blur(12px);
          z-index: -1;
          animation: pulse 3.3s ease-in-out infinite;
        }

        .heroHint {
          font-size: 0.95rem;
          color: rgba(220, 233, 255, 0.88);
          letter-spacing: 0.06em;
          text-transform: uppercase;
        }

        @keyframes breathe {
          0% {
            transform: perspective(900px) rotateY(-2deg) rotateX(0deg) scale(1);
          }
          50% {
            transform: perspective(900px) rotateY(2deg) rotateX(1.2deg) scale(1.03);
          }
          100% {
            transform: perspective(900px) rotateY(-2deg) rotateX(0deg) scale(1);
          }
        }

        @keyframes pulse {
          0%,
          100% {
            opacity: 0.6;
          }
          50% {
            opacity: 1;
          }
        }
      `}</style>
    </button>
  );
}

