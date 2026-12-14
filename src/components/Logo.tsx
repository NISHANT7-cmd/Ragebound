import React from 'react';

interface LogoProps {
  compact?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ compact = false }) => {
  return (
    <div className="flex flex-col items-center select-none">
      <h1
        className={`font-display font-bold tracking-tight text-[#0D0D0D] leading-none text-center ${
          compact ? 'text-4xl sm:text-5xl' : 'text-6xl sm:text-7xl md:text-8xl'
        }`}
        style={{ letterSpacing: '-0.03em' }}
      >
        <span>RAGEB</span>
        <span className="text-[#E11D2E] inline-block transform -skew-x-6">O</span>
        <span>UND</span>
      </h1>

      {!compact && (
        <div className="mt-2.5 flex flex-col items-center">
          <p className="font-display font-semibold tracking-[0.14em] text-sm sm:text-base md:text-lg text-[#0D0D0D] uppercase">
            EVERY STEP IS A TRAP.
          </p>
          {/* Hand-drawn sharp red underline accent matching theme sheet */}
          <svg
            viewBox="0 0 240 12"
            className="w-48 sm:w-56 h-3 mt-0.5 text-[#E11D2E]"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M6 7.5 C 72 3.5, 168 3.5, 234 6.5"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}
    </div>
  );
};

export const StickFigureVictorySvg: React.FC<{ className?: string }> = ({ className = 'w-28 h-28' }) => (
  <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
    {/* Red radial celebration burst ticks matching theme sheet */}
    <g stroke="#E11D2E" strokeWidth="3.2" strokeLinecap="round">
      <line x1="22" y1="30" x2="31" y2="38" />
      <line x1="15" y1="54" x2="27" y2="56" />
      <line x1="22" y1="78" x2="33" y2="73" />
      <line x1="98" y1="30" x2="89" y2="38" />
      <line x1="105" y1="54" x2="93" y2="56" />
      <line x1="98" y1="78" x2="87" y2="73" />
    </g>

    {/* Celebratory jumping black stick figure */}
    <circle cx="60" cy="34" r="10.5" fill="#0D0D0D" />
    <g stroke="#0D0D0D" strokeLinecap="round" strokeLinejoin="round">
      {/* Torso */}
      <line x1="60" y1="45" x2="60" y2="72" strokeWidth="7.5" />
      {/* Arms raised high */}
      <path d="M60 52 L44 46 L39 34" strokeWidth="5.5" />
      <path d="M60 52 L76 46 L81 34" strokeWidth="5.5" />
      {/* Joyful dynamic legs */}
      <path d="M60 72 L46 84 L49 98" strokeWidth="5.8" />
      <path d="M60 72 L75 82 L84 94" strokeWidth="5.8" />
    </g>
  </svg>
);
