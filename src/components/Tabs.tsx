import Link from "next/link";

export function Tabs({ tabs }: { tabs: { href: string; label: string; on?: boolean }[] }) {
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none]">
      {tabs.map((t) => (
        <Link
          key={t.label}
          href={t.href}
          aria-current={t.on ? "page" : undefined}
          className={`shrink-0 whitespace-nowrap border-b-2 px-4 py-2 text-sm ${t.on ? "border-accent text-ink" : "border-transparent text-faint hover:text-soft"}`}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}

export function Empty({ text }: { text: string }) {
  return <p className="border border-dashed border-line p-10 text-center text-soft">{text}</p>;
}
