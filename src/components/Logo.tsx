/** Letreiro do site: o O é a lua cheia, com um cometa sublinhando. カタログ = "catálogo" em japonês. O tamanho segue o da fonte */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span role="img" aria-label="Catalog" className={`logo font-display inline-flex select-none items-center whitespace-nowrap ${className}`}>
      <span aria-hidden className="relative inline-flex items-center">
        <span className="logo-letters">CATAL</span>
        <Moon />
        <span className="logo-letters">G</span>
        <svg viewBox="0 0 200 14" preserveAspectRatio="none" className="absolute -bottom-[0.3em] left-0 h-[0.24em] w-full">
          <defs>
            <linearGradient id="logo-cauda">
              <stop offset="0" stopColor="#8ad0fa" />
              <stop offset="0.5" stopColor="#5b8fd6" stopOpacity="0.8" />
              <stop offset="1" stopColor="#5b8fd6" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M5 2 H200 L5 12 Q0 7 5 2 Z" fill="url(#logo-cauda)" />
        </svg>
      </span>
      <span aria-hidden className="ml-[0.55em] text-[0.3em] leading-none text-comet [writing-mode:vertical-rl]">カタログ</span>
    </span>
  );
}

function Moon() {
  return (
    <svg viewBox="0 0 40 40" className="logo-moon mx-[0.03em] h-[0.92em] w-[0.92em] shrink-0">
      <circle cx="20" cy="20" r="19" fill="#f6bd94" />
      <path d="M20 1 a19 19 0 1 0 0 38 a24 24 0 0 1 0 -38 Z" fill="#ffe0c4" />
      <circle cx="26" cy="12" r="4" fill="#dd9a6e" />
      <circle cx="14" cy="24" r="5" fill="#eebb93" />
      <circle cx="28" cy="27" r="3" fill="#dd9a6e" />
      <circle cx="17" cy="10" r="2" fill="#eebb93" />
    </svg>
  );
}
