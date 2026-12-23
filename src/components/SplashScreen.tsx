import React, { useEffect } from 'react';

interface SplashScreenProps {
  visible: boolean;
  onExited: () => void;
}

/**
 * Full-screen motion-graphic launch splash for GridKraft:
 * 1) A glowing cyan -> blue -> magenta brush ring sweeps around with a pencil tip
 * 2) The pencil traces the letter "G" (metallic white) and "K" (cyan -> magenta)
 * 3) The full high-resolution /logo.png blooms seamlessly over the drawn emblem
 * No "Offline Studio" label — clean GridKraft brand + progress bar only.
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({ visible, onExited }) => {
  useEffect(() => {
    if (visible) return;
    const timer = window.setTimeout(onExited, 380);
    return () => window.clearTimeout(timer);
  }, [visible, onExited]);

  // Exact SVG stroke paths used both for stroke-draw AND pencil <animateMotion>
  const ringPath = 'M 110 22 A 88 88 0 1 1 109.9 22';
  const letterGPath =
    'M 96 86 C 90 72, 62 72, 50 96 C 38 122, 48 150, 74 150 C 90 150, 96 140, 98 118 L 74 118';
  const letterKStemPath = 'M 118 76 L 106 150';
  const letterKArmPath = 'M 164 78 L 114 115 L 154 150';

  return (
    <div
      className={`splash-screen${visible ? '' : ' splash-screen-hidden'}`}
      role="status"
      aria-label="Loading GridKraft"
      aria-hidden={!visible}
    >
      {/* Ambient cyan/blue/magenta studio glow */}
      <div className="splash-glow" aria-hidden="true" />

      <div className="splash-center">
        {/* Stage container layering SVG drawing graphic -> final /logo.png reveal */}
        <div className="splash-graphic-stage" aria-hidden="true">
          <svg
            viewBox="0 0 220 220"
            className="splash-svg"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="gkRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#00E5FF" />
                <stop offset="52%" stopColor="#2583F5" />
                <stop offset="100%" stopColor="#D946EF" />
              </linearGradient>
              <linearGradient id="gkWhiteGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor="#C8D6EA" />
              </linearGradient>
              <filter id="gkGlow" x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="3.2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Subtle sketchbook grid circle inside ring */}
            <g className="splash-grid-fade" opacity="0.22" stroke="#60A5FA" strokeWidth="0.7">
              <circle cx="110" cy="110" r="88" stroke="#1E3A5F" strokeWidth="1" />
              <line x1="64" y1="36" x2="64" y2="184" />
              <line x1="110" y1="22" x2="110" y2="198" />
              <line x1="156" y1="36" x2="156" y2="184" />
              <line x1="36" y1="68" x2="184" y2="68" />
              <line x1="22" y1="110" x2="198" y2="110" />
              <line x1="36" y1="152" x2="184" y2="152" />
            </g>

            {/* Outer brush ring sweeping clockwise (0.00s - 0.90s) */}
            <path
              d={ringPath}
              stroke="url(#gkRingGrad)"
              strokeWidth="6.5"
              strokeLinecap="round"
              filter="url(#gkGlow)"
              className="splash-stroke-ring"
            />
            <path
              d={ringPath}
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="1.6"
              strokeLinecap="round"
              className="splash-stroke-ring-highlight"
            />

            {/* Paint splash droplets popping around the ring */}
            <circle cx="176" cy="44" r="3.6" fill="#00E5FF" className="splash-dot splash-dot-1" />
            <circle cx="198" cy="126" r="4.2" fill="#D946EF" className="splash-dot splash-dot-2" />
            <circle cx="42" cy="176" r="3.4" fill="#00E5FF" className="splash-dot splash-dot-3" />
            <circle cx="28" cy="82" r="3.0" fill="#2583F5" className="splash-dot splash-dot-4" />
            <circle cx="152" cy="196" r="3.2" fill="#D946EF" className="splash-dot splash-dot-5" />
            <circle cx="62" cy="30" r="2.8" fill="#00E5FF" className="splash-dot splash-dot-6" />

            {/* Letter "G" drawn in metallic white (0.85s - 1.40s) */}
            <path
              d={letterGPath}
              stroke="url(#gkWhiteGrad)"
              strokeWidth="11.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              filter="url(#gkGlow)"
              className="splash-stroke-g"
            />

            {/* Letter "K" stem drawn in cyan->blue->magenta (1.35s - 1.62s) */}
            <path
              d={letterKStemPath}
              stroke="url(#gkRingGrad)"
              strokeWidth="11.5"
              strokeLinecap="round"
              filter="url(#gkGlow)"
              className="splash-stroke-k-stem"
            />

            {/* Letter "K" arms drawn in cyan->blue->magenta (1.58s - 1.98s) */}
            <path
              d={letterKArmPath}
              stroke="url(#gkRingGrad)"
              strokeWidth="11.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              filter="url(#gkGlow)"
              className="splash-stroke-k-arm"
            />

            {/* Animated Pencil #1 passing around the outer ring (0.00s - 0.90s) */}
            <g opacity="0">
              <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.04;0.92;1" begin="0s" dur="0.92s" fill="freeze" />
              <animateMotion path={ringPath} begin="0s" dur="0.90s" fill="freeze" calcMode="spline" keySplines="0.4 0 0.2 1" />
              <g transform="rotate(-35)">
                <path d="M 0 0 L 6 -16 L -6 -16 Z" fill="#FDE68A" stroke="#080F1C" strokeWidth="1" />
                <path d="M 0 0 L 2.2 -6 L -2.2 -6 Z" fill="#1E293B" />
                <rect x="-6" y="-44" width="12" height="28" rx="1.5" fill="url(#gkRingGrad)" stroke="#FFFFFF" strokeWidth="0.9" />
                <rect x="-6" y="-50" width="12" height="6" rx="1.5" fill="#E2E8F0" />
              </g>
            </g>

            {/* Animated Pencil #2 drawing letter "G" (0.85s - 1.40s) */}
            <g opacity="0">
              <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.05;0.93;1" begin="0.85s" dur="0.56s" fill="freeze" />
              <animateMotion path={letterGPath} begin="0.85s" dur="0.55s" fill="freeze" calcMode="spline" keySplines="0.4 0 0.2 1" />
              <g transform="rotate(-28)">
                <path d="M 0 0 L 5.5 -15 L -5.5 -15 Z" fill="#FDE68A" stroke="#080F1C" strokeWidth="1" />
                <path d="M 0 0 L 2 -5.5 L -2 -5.5 Z" fill="#0F172A" />
                <rect x="-5.5" y="-42" width="11" height="27" rx="1.5" fill="#FFFFFF" stroke="#2583F5" strokeWidth="1" />
                <rect x="-5.5" y="-47" width="11" height="5" rx="1.5" fill="#00E5FF" />
              </g>
            </g>

            {/* Animated Pencil #3 drawing letter "K" stem & arms (1.35s - 1.98s) */}
            <g opacity="0">
              <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.06;0.9;1" begin="1.35s" dur="0.28s" fill="freeze" />
              <animateMotion path={letterKStemPath} begin="1.35s" dur="0.27s" fill="freeze" />
              <g transform="rotate(-26)">
                <path d="M 0 0 L 5.5 -15 L -5.5 -15 Z" fill="#FDE68A" stroke="#080F1C" strokeWidth="1" />
                <path d="M 0 0 L 2 -5.5 L -2 -5.5 Z" fill="#0F172A" />
                <rect x="-5.5" y="-42" width="11" height="27" rx="1.5" fill="url(#gkRingGrad)" stroke="#FFFFFF" strokeWidth="0.9" />
              </g>
            </g>
            <g opacity="0">
              <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.05;0.92;1" begin="1.58s" dur="0.42s" fill="freeze" />
              <animateMotion path={letterKArmPath} begin="1.58s" dur="0.40s" fill="freeze" calcMode="spline" keySplines="0.4 0 0.2 1" />
              <g transform="rotate(-26)">
                <path d="M 0 0 L 5.5 -15 L -5.5 -15 Z" fill="#FDE68A" stroke="#080F1C" strokeWidth="1" />
                <path d="M 0 0 L 2 -5.5 L -2 -5.5 Z" fill="#0F172A" />
                <rect x="-5.5" y="-42" width="11" height="27" rx="1.5" fill="url(#gkRingGrad)" stroke="#FFFFFF" strokeWidth="0.9" />
              </g>
            </g>
          </svg>

          {/* Real high-res GridKraft logo blooms smoothly over the finished GK drawing */}
          <img
            src="/logo.png"
            alt="GridKraft Logo"
            className="splash-logo-reveal"
            draggable={false}
          />
        </div>

        <div className="splash-brand-text">
          <h1 className="splash-title">GridKraft</h1>
          <p className="splash-subtitle">Grid Drawing &amp; Kraft Sketching</p>
        </div>
      </div>

      {/* Clean animated loading bar (no "Offline Studio" text) */}
      <div className="splash-footer">
        <div className="splash-progress-track" aria-hidden="true">
          <div className="splash-progress-bar" />
        </div>
      </div>
    </div>
  );
};
