import Link from "next/link";
import { ScrollRow } from "./ScrollRow";

export function Tabs({ tabs }: { tabs: { href: string; label: string; on?: boolean }[] }) {
  return (
    <ScrollRow className="gap-1 border-b border-line">
      {tabs.map((t) => (
        <Link
          key={t.label}
          href={t.href}
          aria-current={t.on ? "page" : undefined}
          className={`shrink-0 whitespace-nowrap border-b-2 px-4 py-2 text-sm max-sm:py-3 max-sm:text-[15px] ${t.on ? "border-accent text-ink" : "border-transparent text-faint hover:text-soft"}`}
        >
          {t.label}
        </Link>
      ))}
    </ScrollRow>
  );
}

export function Empty({ text }: { text: string }) {
  return <p className="border border-dashed border-line p-10 text-center text-soft">{text}</p>;
}
