import Link from "next/link";
import { isMasterpiece, scoreName, statusLabel, STATUS_COLORS } from "@/lib/labels";
import { CaseCover } from "./CaseCover";
import { StarScore } from "./StarScore";

type Props = {
  href: string;
  title: string;
  cover: string | null;
  color?: string | null;
  status: string;
  type: string;
  score?: number | null;
  progressText?: string;
  favorite?: boolean;
};

export const SHELF_GRID = "shelf grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5";

export function MediaCard({ href, title, cover, color, status, type, score, progressText, favorite }: Props) {
  const gold = isMasterpiece(score);
  return (
    <Link href={href} className="group">
      <div className="shelf-box pt-4 transition-transform duration-150 group-hover:-translate-y-2">
        <CaseCover src={cover} alt={title} color={color} gold={gold} sizes="(max-width: 640px) 50vw, 220px">
          {gold && <StarScore size={72} className="absolute -right-2.5 -top-3.5" />}
          {score != null && !gold && (
            <span className="sticker absolute -right-2 -top-3 flex h-12 w-12 -rotate-6 items-center justify-center rounded-full text-[17px]">
              {score.toFixed(1).replace(".", ",")}
            </span>
          )}
          <span className={`label absolute bottom-3 left-0 px-2 py-0.5 text-sm ${STATUS_COLORS[status] ?? ""}`}>{statusLabel(status, type)}</span>
        </CaseCover>
      </div>
      <div className={`paper shelf-edge px-3 py-2 ${gold ? "gold-label" : ""}`}>
        <p className="line-clamp-2 font-semibold leading-tight text-ink group-hover:underline">{title}</p>
        {score != null && <p className={gold ? "font-display mt-1 text-[15px] text-ink" : "mt-0.5 text-sm font-semibold text-accent"}>{scoreName(score)}</p>}
        <p className="mt-0.5 text-sm text-faint">
          {progressText}
          {favorite && <span className="text-accent"> ♥ favorito</span>}
        </p>
      </div>
    </Link>
  );
}

export function CardGridSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className={SHELF_GRID} aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i}>
          <div className="shelf-box pt-4"><div className="aspect-[7/10] w-full bg-hole" /></div>
          <div className="paper shelf-edge h-16" />
        </div>
      ))}
    </div>
  );
}
