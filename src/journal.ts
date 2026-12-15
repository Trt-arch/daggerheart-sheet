/** Journal data model (OneNote-style: sections → pages → rich text) plus safe-HTML helpers. */

export const SECTION_COLORS = ['gold', 'rose', 'teal', 'violet', 'sky', 'green', 'slate'] as const;
export type SectionColor = (typeof SECTION_COLORS)[number];

export type JournalPage = { id: string; title: string; summary: string; body: string; createdAt: number; updatedAt: number };
export type JournalSection = { id: string; name: string; color: SectionColor; pages: JournalPage[] };
export type Journal = { sections: JournalSection[]; activeSectionId: string; activePageId: string | null };

export const JOURNAL_LIMITS = { sections: 30, pages: 300, name: 40, title: 120, summary: 160, body: 100_000 } as const;

export function createPage(): JournalPage {
  const now = Date.now();
  return { id: crypto.randomUUID(), title: '', summary: '', body: '', createdAt: now, updatedAt: now };
}

export function createSection(existingCount: number, name?: string): JournalSection {
  return {
    id: crypto.randomUUID(),
    name: name ?? `Section ${existingCount + 1}`,
    color: SECTION_COLORS[existingCount % SECTION_COLORS.length],
    pages: [],
  };
}

export function emptyJournal(): Journal {
  const section = createSection(0, 'Notes');
  return { sections: [section], activeSectionId: section.id, activePageId: null };
}

/* ---------- Safe HTML ---------- */

/** Tags a page may contain, mapped to the one tag we keep. Everything else is unwrapped or dropped. */
const KEEP: Record<string, string> = {
  b: 'b', strong: 'b', i: 'i', em: 'i', u: 'u', s: 's', strike: 's', del: 's',
  h2: 'h2', h3: 'h3', ul: 'ul', ol: 'ol', li: 'li', p: 'p', div: 'div', br: 'br', blockquote: 'blockquote',
};
/** Elements removed together with their content. */
const DROP = new Set([
  'script', 'style', 'iframe', 'object', 'embed', 'template', 'noscript', 'svg', 'math', 'link', 'meta',
  'head', 'title', 'textarea', 'select', 'button', 'input', 'form', 'audio', 'video', 'img', 'canvas',
]);

/**
 * Rebuilds `html` from a whitelist: only the tags above, and never any attributes. The input is parsed
 * into an inert document (no scripts run, nothing loads), so imported or pasted content cannot inject code.
 */
export function sanitizeHtml(html: string): string {
  if (!html) return '';
  const parsed = new DOMParser().parseFromString(html.slice(0, JOURNAL_LIMITS.body * 2), 'text/html');
  const out = document.createElement('div');
  const copy = (from: Node, to: Node, depth: number) => {
    if (depth > 24) return;
    from.childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        to.appendChild(document.createTextNode(node.nodeValue ?? ''));
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const tag = (node as Element).tagName.toLowerCase();
      if (DROP.has(tag)) return;
      const keep = KEEP[tag];
      if (!keep) { copy(node, to, depth + 1); return; }
      const element = document.createElement(keep);
      to.appendChild(element);
      if (keep !== 'br') copy(node, element, depth + 1);
    });
  };
  copy(parsed.body, out, 0);
  while (out.innerHTML.length > JOURNAL_LIMITS.body && out.lastChild) out.removeChild(out.lastChild);
  return out.innerHTML;
}

const textCache = new Map<string, string>();

/** Plain text of a (sanitized) page body, with a space at every block boundary. */
export function htmlToText(html: string): string {
  if (!html) return '';
  const cached = textCache.get(html);
  if (cached !== undefined) return cached;
  const spaced = html.replace(/<\/(?:div|p|li|h2|h3|blockquote|ul|ol)>|<br\s*\/?>/gi, ' ');
  const text = (new DOMParser().parseFromString(spaced, 'text/html').body.textContent ?? '').replace(/\s+/g, ' ').trim();
  if (textCache.size > 600) textCache.clear();
  textCache.set(html, text);
  return text;
}

export const countWords = (text: string) => (text ? text.split(/\s+/).length : 0);

/* ---------- Loading saved / imported data ---------- */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : '');
const time = (value: unknown, fallback: number) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);

/** Turns anything (older saves, hand-edited or imported JSON) into a valid, sanitized Journal. */
export function normalizeJournal(value: unknown): Journal {
  const source = isRecord(value) ? value : {};
  const now = Date.now();
  const seen = new Set<string>();
  const uniqueId = (candidate: unknown) => {
    let id = typeof candidate === 'string' && candidate ? candidate.slice(0, 64) : crypto.randomUUID();
    while (seen.has(id)) id = crypto.randomUUID();
    seen.add(id);
    return id;
  };

  const rawSections = Array.isArray(source.sections) ? source.sections.slice(0, JOURNAL_LIMITS.sections) : [];
  const sections: JournalSection[] = rawSections.filter(isRecord).map((raw, index) => ({
    id: uniqueId(raw.id),
    name: text(raw.name, JOURNAL_LIMITS.name).trim() || `Section ${index + 1}`,
    color: SECTION_COLORS.includes(raw.color as SectionColor) ? (raw.color as SectionColor) : SECTION_COLORS[index % SECTION_COLORS.length],
    pages: (Array.isArray(raw.pages) ? raw.pages.slice(0, JOURNAL_LIMITS.pages) : []).filter(isRecord).map((page) => {
      const createdAt = time(page.createdAt, now);
      return {
        id: uniqueId(page.id),
        title: text(page.title, JOURNAL_LIMITS.title),
        summary: text(page.summary, JOURNAL_LIMITS.summary).replace(/\s+/g, ' ').trim(),
        body: sanitizeHtml(text(page.body, JOURNAL_LIMITS.body * 2)),
        createdAt,
        updatedAt: time(page.updatedAt, createdAt),
      };
    }),
  }));
  if (!sections.length) return emptyJournal();

  const active = sections.find((section) => section.id === source.activeSectionId) ?? sections[0];
  const activePageId = active.pages.some((page) => page.id === source.activePageId) ? (source.activePageId as string) : null;
  return { sections, activeSectionId: active.id, activePageId };
}
