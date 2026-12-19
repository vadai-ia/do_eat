import { parseGuide } from "@/lib/app/guide";

/** Renders guide text: one paragraph per line; lines starting with "- " become a list. */
export function GuideBody({ text }: { text: string }) {
  return (
    <div className="space-y-2 text-[14px] leading-relaxed">
      {parseGuide(text).map((b, i) => b.kind === "p"
        ? <p key={i}>{b.text}</p>
        : <ul key={i} className="list-disc space-y-1 pl-5 marker:text-sage">{b.items.map((t, j) => <li key={j}>{t}</li>)}</ul>)}
    </div>
  );
}
