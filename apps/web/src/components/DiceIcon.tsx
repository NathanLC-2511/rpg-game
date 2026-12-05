import type { QuickDiceType } from '../utils/quickDice';

interface DiceIconProps {
  type: QuickDiceType;
  className?: string;
}

export function DiceIcon({ type, className = 'h-12 w-12' }: DiceIconProps) {
  switch (type) {
    case 'd4':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <polygon points="32,7 58,54 6,54" fill="currentColor" stroke="#1c1917" strokeWidth="2.5" strokeLinejoin="round" />
          <text x="32" y="29" textAnchor="middle" fill="#1c1917" fontSize="12" fontWeight="800" fontFamily="ui-sans-serif, system-ui">
            4
          </text>
          <text
            x="19"
            y="49"
            textAnchor="middle"
            fill="#1c1917"
            fontSize="10"
            fontWeight="800"
            fontFamily="ui-sans-serif, system-ui"
            transform="rotate(-55 19 49)"
          >
            1
          </text>
          <text
            x="45"
            y="49"
            textAnchor="middle"
            fill="#1c1917"
            fontSize="10"
            fontWeight="800"
            fontFamily="ui-sans-serif, system-ui"
            transform="rotate(55 45 49)"
          >
            2
          </text>
        </svg>
      );

    case 'd6':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <polygon points="32,7 56,19 32,31 8,19" fill="currentColor" stroke="#1c1917" strokeWidth="2.4" strokeLinejoin="round" />
          <polygon points="8,19 32,31 32,57 8,45" fill="currentColor" stroke="#1c1917" strokeWidth="2.4" strokeLinejoin="round" />
          <polygon points="56,19 32,31 32,57 56,45" fill="currentColor" stroke="#1c1917" strokeWidth="2.4" strokeLinejoin="round" />
          {/* Topo (3) */}
          <circle cx="24" cy="19" r="2.6" fill="#1c1917" />
          <circle cx="32" cy="19" r="2.6" fill="#1c1917" />
          <circle cx="40" cy="19" r="2.6" fill="#1c1917" />
          {/* Esquerda (5) */}
          <circle cx="14" cy="28" r="2.3" fill="#1c1917" />
          <circle cx="25" cy="34" r="2.3" fill="#1c1917" />
          <circle cx="20" cy="38" r="2.3" fill="#1c1917" />
          <circle cx="14" cy="42" r="2.3" fill="#1c1917" />
          <circle cx="25" cy="48" r="2.3" fill="#1c1917" />
          {/* Direita (4) */}
          <circle cx="39" cy="34" r="2.3" fill="#1c1917" />
          <circle cx="49" cy="28" r="2.3" fill="#1c1917" />
          <circle cx="39" cy="48" r="2.3" fill="#1c1917" />
          <circle cx="49" cy="42" r="2.3" fill="#1c1917" />
        </svg>
      );

    case 'd8':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <polygon points="32,6 56,22 56,44 32,58 8,44 8,22" fill="currentColor" stroke="#1c1917" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="32,8 54,43 10,43" fill="currentColor" stroke="#1c1917" strokeWidth="2.3" strokeLinejoin="round" />
          <line x1="8" y1="22" x2="32" y2="8" stroke="#1c1917" strokeWidth="2" />
          <line x1="56" y1="22" x2="32" y2="8" stroke="#1c1917" strokeWidth="2" />
          <line x1="8" y1="44" x2="32" y2="58" stroke="#1c1917" strokeWidth="2" />
          <line x1="56" y1="44" x2="32" y2="58" stroke="#1c1917" strokeWidth="2" />
          <text x="32" y="35" textAnchor="middle" fill="#1c1917" fontSize="14" fontWeight="800" fontFamily="ui-sans-serif, system-ui">
            8
          </text>
          <text x="32" y="53" textAnchor="middle" fill="#1c1917" fontSize="9" fontWeight="700" fontFamily="ui-sans-serif, system-ui">
            7
          </text>
        </svg>
      );

    case 'd10':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <polygon points="32,6 57,30 32,58 7,30" fill="currentColor" stroke="#1c1917" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="32,20 46,35 32,54 18,35" fill="currentColor" stroke="#1c1917" strokeWidth="2.2" strokeLinejoin="round" />
          <line x1="32" y1="6" x2="32" y2="20" stroke="#1c1917" strokeWidth="2.2" />
          <line x1="7" y1="30" x2="18" y2="35" stroke="#1c1917" strokeWidth="2.2" />
          <line x1="57" y1="30" x2="46" y2="35" stroke="#1c1917" strokeWidth="2.2" />
          <text x="21" y="27" textAnchor="middle" fill="#1c1917" fontSize="10" fontWeight="800" fontFamily="ui-sans-serif, system-ui">
            7
          </text>
          <text x="43" y="27" textAnchor="middle" fill="#1c1917" fontSize="10" fontWeight="800" fontFamily="ui-sans-serif, system-ui">
            3
          </text>
          <text x="32" y="42" textAnchor="middle" fill="#1c1917" fontSize="15" fontWeight="800" fontFamily="ui-sans-serif, system-ui">
            0
          </text>
        </svg>
      );

    case 'd12':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <polygon
            points="32,6 47,11 57,24 57,40 47,53 32,58 17,53 7,40 7,24 17,11"
            fill="currentColor"
            stroke="#1c1917"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polygon points="32,19 45,28 40,43 24,43 19,28" fill="currentColor" stroke="#1c1917" strokeWidth="2.2" strokeLinejoin="round" />
          <line x1="32" y1="6" x2="32" y2="19" stroke="#1c1917" strokeWidth="2" />
          <line x1="57" y1="24" x2="45" y2="28" stroke="#1c1917" strokeWidth="2" />
          <line x1="47" y1="53" x2="40" y2="43" stroke="#1c1917" strokeWidth="2" />
          <line x1="17" y1="53" x2="24" y2="43" stroke="#1c1917" strokeWidth="2" />
          <line x1="7" y1="24" x2="19" y2="28" stroke="#1c1917" strokeWidth="2" />
          <text x="32" y="36" textAnchor="middle" fill="#1c1917" fontSize="12" fontWeight="800" fontFamily="ui-sans-serif, system-ui">
            12
          </text>
          <text x="23" y="18" textAnchor="middle" fill="#1c1917" fontSize="8.5" fontWeight="800" fontFamily="ui-sans-serif, system-ui">
            2
          </text>
          <text x="41" y="18" textAnchor="middle" fill="#1c1917" fontSize="8.5" fontWeight="800" fontFamily="ui-sans-serif, system-ui">
            8
          </text>
          <text x="32" y="53" textAnchor="middle" fill="#1c1917" fontSize="9" fontWeight="800" fontFamily="ui-sans-serif, system-ui">
            6
          </text>
        </svg>
      );

    case 'd20':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <polygon points="32,6 56,19 56,45 32,58 8,45 8,19" fill="currentColor" stroke="#1c1917" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="32,17 48,43 16,43" fill="currentColor" stroke="#1c1917" strokeWidth="2.2" strokeLinejoin="round" />
          <line x1="32" y1="6" x2="32" y2="17" stroke="#1c1917" strokeWidth="2" />
          <line x1="8" y1="19" x2="32" y2="17" stroke="#1c1917" strokeWidth="2" />
          <line x1="56" y1="19" x2="32" y2="17" stroke="#1c1917" strokeWidth="2" />
          <line x1="8" y1="19" x2="16" y2="43" stroke="#1c1917" strokeWidth="2" />
          <line x1="56" y1="19" x2="48" y2="43" stroke="#1c1917" strokeWidth="2" />
          <line x1="8" y1="45" x2="16" y2="43" stroke="#1c1917" strokeWidth="2" />
          <line x1="56" y1="45" x2="48" y2="43" stroke="#1c1917" strokeWidth="2" />
          <line x1="32" y1="58" x2="16" y2="43" stroke="#1c1917" strokeWidth="2" />
          <line x1="32" y1="58" x2="48" y2="43" stroke="#1c1917" strokeWidth="2" />
          <text x="32" y="38" textAnchor="middle" fill="#1c1917" fontSize="12" fontWeight="800" fontFamily="ui-sans-serif, system-ui">
            20
          </text>
          <text x="19" y="31" textAnchor="middle" fill="#1c1917" fontSize="8.5" fontWeight="800" fontFamily="ui-sans-serif, system-ui">
            6
          </text>
          <text x="45" y="31" textAnchor="middle" fill="#1c1917" fontSize="8" fontWeight="800" fontFamily="ui-sans-serif, system-ui">
            10
          </text>
          <text x="32" y="52" textAnchor="middle" fill="#1c1917" fontSize="8.5" fontWeight="800" fontFamily="ui-sans-serif, system-ui">
            15
          </text>
        </svg>
      );

    case 'd100':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          {/* Dado traseiro superior direito */}
          <g transform="translate(20, 4) rotate(16 18 18)">
            <polygon points="18,2 34,17 18,34 2,17" fill="currentColor" stroke="#1c1917" strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="18,10 27,20 18,31 9,20" fill="currentColor" stroke="#1c1917" strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="18" y1="2" x2="18" y2="10" stroke="#1c1917" strokeWidth="1.8" />
            <line x1="2" y1="17" x2="9" y2="20" stroke="#1c1917" strokeWidth="1.8" />
            <line x1="34" y1="17" x2="27" y2="20" stroke="#1c1917" strokeWidth="1.8" />
            <text x="18" y="24" textAnchor="middle" fill="#1c1917" fontSize="9.5" fontWeight="800" fontFamily="ui-sans-serif, system-ui">
              0
            </text>
          </g>
          {/* Dado frontal inferior esquerdo */}
          <g transform="translate(4, 20) rotate(-14 19 19)">
            <polygon points="19,2 36,18 19,36 2,18" fill="currentColor" stroke="#1c1917" strokeWidth="2.3" strokeLinejoin="round" />
            <polygon points="19,11 29,21 19,33 9,21" fill="currentColor" stroke="#1c1917" strokeWidth="1.9" strokeLinejoin="round" />
            <line x1="19" y1="2" x2="19" y2="11" stroke="#1c1917" strokeWidth="1.9" />
            <line x1="2" y1="18" x2="9" y2="21" stroke="#1c1917" strokeWidth="1.9" />
            <line x1="36" y1="18" x2="29" y2="21" stroke="#1c1917" strokeWidth="1.9" />
            <text x="19" y="26" textAnchor="middle" fill="#1c1917" fontSize="11" fontWeight="800" fontFamily="ui-sans-serif, system-ui">
              0
            </text>
          </g>
        </svg>
      );
  }
}
