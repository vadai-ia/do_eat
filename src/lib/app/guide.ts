// Guide text format (no imports: unit-tested with node --test).
export type GuideBlock = { kind: "p"; text: string } | { kind: "ul"; items: string[] };

/** One paragraph per non-empty line; consecutive lines starting with "- " become one list. */
export function parseGuide(text: string): GuideBlock[] {
  const blocks: GuideBlock[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const last = blocks.at(-1);
    if (line.startsWith("- ")) {
      if (last?.kind === "ul") last.items.push(line.slice(2).trim());
      else blocks.push({ kind: "ul", items: [line.slice(2).trim()] });
    } else blocks.push({ kind: "p", text: line });
  }
  return blocks;
}
