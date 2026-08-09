/* ═══════════════════════════════════════════════════════════════
   Decap CMS-innehåll — content/blog/*.md är nu källan för bloggen.
   Filerna läses in vid byggtid (Vite import.meta.glob) så redigeringar
   som görs i Decap CMS (→ push till main → ny build) syns på sajten.
   ═══════════════════════════════════════════════════════════════ */

export interface MdPost {
  slug: string;
  title: string;
  description: string;
  date: string;
  tags: string[];
  categories: string[];
  canonicalUrl: string;
  metaTitle: string;
  metaDescription: string;
  featuredImage: string;
  draft: boolean;
  body: string;
}

// Sätt till false när utkasten (draft: true) är granskade — då visas
// bara validerade inlägg på sajten. Standard: bevara nuvarande beteende.
export const SHOW_DRAFTS = false;

const mdFiles = import.meta.glob('../content/blog/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function parseValue(raw: string): string | string[] | boolean {
  const v = raw.trim();
  if (v === '') return '';
  if (v.startsWith('[')) {
    const end = v.lastIndexOf(']');
    const inner = end > 0 ? v.slice(1, end) : '';
    if (inner.trim() === '') return [];
    return inner.split(',').map(s => {
      const t = s.trim();
      if (t.startsWith('"')) {
        try { return JSON.parse(t); } catch { return t.replace(/^"|"$/g, ''); }
      }
      return t;
    });
  }
  if (v.startsWith('"')) {
    try { return JSON.parse(v); } catch { return v.replace(/^"|"$/g, ''); }
  }
  if (v === 'true' || v === 'false') return v === 'true';
  return v;
}

function parseMdFile(raw: string): MdPost | null {
  const lines = raw.split('\n');
  if (!lines[0]?.trim().startsWith('---')) return null;
  let i = 1;
  const fm: Record<string, string> = {};
  for (; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === '---') break;
    const m = line.match(/^([a-z_]+):\s*(.*)$/);
    if (m) fm[m[1]] = m[2];
  }
  const body = lines.slice(i + 1).join('\n').replace(/^\n+|\n+$/g, '');
  // Slug måste gå genom parseValue — annars behålls citattecken från
  // frontmatter (`slug: "x"` → `"x"`) och URL:en blir /blogg/%22x%22/.
  const slug = String(parseValue(fm.slug ?? '') || '').trim();
  if (!slug) return null;

  const draftRaw = (fm.draft ?? 'true').trim();
  const draft = draftRaw === 'true' || draftRaw === '"true"';

  const str = (key: string): string => String(parseValue(fm[key] ?? '') || '');
  const arr = (key: string): string[] => {
    const val = parseValue(fm[key] ?? '[]');
    return Array.isArray(val) ? val.map(String) : [];
  };

  return {
    slug,
    title: str('title') || slug,
    description: str('description'),
    date: str('date'),
    tags: arr('tags'),
    categories: arr('categories'),
    canonicalUrl: str('canonical_url'),
    metaTitle: str('meta_title'),
    metaDescription: str('meta_description'),
    featuredImage: str('featured_image'),
    draft,
    body,
  };
}

export const mdPosts: MdPost[] = Object.values(mdFiles)
  .map(parseMdFile)
  .filter((p): p is MdPost => p !== null);

export const mdBySlug: Record<string, MdPost> = Object.fromEntries(
  mdPosts.map(p => [p.slug, p])
);

export const mdContent: Record<string, string> = Object.fromEntries(
  mdPosts.map(p => [p.slug, p.body])
);
