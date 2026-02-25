import { BG_MAIN_IMAGE, asPublicAsset } from "@/lib/assets";

export default function BackgroundLayer() {
  const backgroundImage = asPublicAsset(BG_MAIN_IMAGE);

  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden">
      <div className="base" />
      <div className="gradientA" />
      <div className="gradientB" />
      <div
        className="assetLayer"
        style={{ backgroundImage: `url('${backgroundImage}')` }}
      />
      <div className="vignette" />
      <style jsx>{`
        .base {
          position: absolute;
          inset: 0;
          background: #050710;
        }

        .gradientA {
          position: absolute;
          inset: -18%;
          background: radial-gradient(circle at 18% 20%, rgba(108, 153, 255, 0.36), transparent 55%),
            radial-gradient(circle at 78% 16%, rgba(156, 103, 255, 0.28), transparent 50%),
            radial-gradient(circle at 42% 82%, rgba(95, 186, 255, 0.2), transparent 60%);
          filter: blur(12px);
          animation: swirlA 20s ease-in-out infinite alternate;
        }

        .gradientB {
          position: absolute;
          inset: -12%;
          background: linear-gradient(130deg, rgba(8, 17, 36, 0.95), rgba(26, 18, 52, 0.78), rgba(4, 12, 28, 0.94));
          mix-blend-mode: screen;
          opacity: 0.82;
          animation: swirlB 24s ease-in-out infinite alternate;
        }

        .assetLayer {
          position: absolute;
          inset: 0;
          background-size: cover;
          background-position: center;
          opacity: 0.33;
          filter: saturate(1.1) contrast(1.03);
        }

        .vignette {
          position: absolute;
          inset: 0;
          background: radial-gradient(circle at center, transparent 28%, rgba(2, 4, 12, 0.84) 100%);
        }

        @keyframes swirlA {
          0% {
            transform: translate3d(-1.5%, -2.5%, 0) scale(1);
          }
          100% {
            transform: translate3d(2%, 1.5%, 0) scale(1.05);
          }
        }

        @keyframes swirlB {
          0% {
            transform: translate3d(1.5%, -1%, 0) scale(1.04);
          }
          100% {
            transform: translate3d(-1.5%, 2%, 0) scale(1);
          }
        }
      `}</style>
    </div>
  );
}

