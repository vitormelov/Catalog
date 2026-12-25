/** Nota das obras-primas: o 10 dentro de uma estrela dourada */
export function StarScore({ size = 64, fill = "#ffd45c", className = "" }: { size?: number; fill?: string; className?: string }) {
  return (
    <span role="img" aria-label="Nota 10, obra-prima" className={`inline-block shrink-0 ${className}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible" aria-hidden>
        <path d="M50.0 4.5L66.2 30.3L95.7 37.7L76.2 61.0L78.2 91.3L50.0 80.0L21.8 91.3L23.8 61.0L4.3 37.7L33.8 30.3Z" fill={fill} stroke="#221e34" strokeWidth="5" strokeLinejoin="round" />
        {size >= 36 && (
          <text x="49.9" y="62.6" textAnchor="middle" fontSize="27" fill="#221e34" className="font-display">10</text>
        )}
      </svg>
    </span>
  );
}
