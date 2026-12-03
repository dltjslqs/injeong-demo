import { company } from "@/components/sites/injeong/data";
import { authorOf, getColumns, getStories } from "@/lib/injeong/content";
import { LIVE, ORIGIN, SITE_NAME } from "@/lib/injeong/site";

export const revalidate = 3600;

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// dates on the site are "2026.05.08" (columns) or "2026-05-08" (stories); RSS wants RFC 822, Korean time
const rfc822 = (d: string) => new Date(`${d.replace(/\./g, "-").slice(0, 10)}T09:00:00+09:00`).toUTCString();

/** RSS 2.0 feed of the technical columns and the 인정 이야기 posts, newest first (네이버 서치어드바이저 RSS 제출용). */
export async function GET() {
  if (!LIVE) return new Response("Not found", { status: 404 });
  const columns = await Promise.all(
    (await getColumns()).filter((c) => c.date).map(async (c) => ({
      title: c.title,
      link: `${ORIGIN}/notes/${c.slug}`,
      desc: c.summary || c.meta || c.sub,
      cat: `기술 칼럼 · ${c.cat}`,
      date: c.date as string,
      author: (await authorOf(c)).name,
    })),
  );
  const stories = (await getStories()).map((x) => ({
    title: x.title,
    link: `${ORIGIN}/about/stories/${x.id}`,
    desc: x.sub || x.body.split(/\n\s*\n/)[0],
    cat: "인정 이야기",
    date: x.date,
    author: SITE_NAME,
  }));
  const items = [...columns, ...stories].sort((a, b) => rfcTime(b.date) - rfcTime(a.date));
  const last = items[0] ? rfc822(items[0].date) : new Date().toUTCString();
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
<title>${xml(SITE_NAME)} 기술 칼럼·소식</title>
<link>${ORIGIN}</link>
<atom:link href="${ORIGIN}/rss.xml" rel="self" type="application/rss+xml"/>
<description>${xml(`충남 홍성 종합건설사 ${company.name}의 기술 칼럼과 현장 소식`)}</description>
<language>ko</language>
<lastBuildDate>${last}</lastBuildDate>
${items
  .map(
    (i) => `<item>
<title>${xml(i.title)}</title>
<link>${i.link}</link>
<guid isPermaLink="true">${i.link}</guid>
<description>${xml(i.desc)}</description>
<category>${xml(i.cat)}</category>
<dc:creator>${xml(i.author)}</dc:creator>
<pubDate>${rfc822(i.date)}</pubDate>
</item>`,
  )
  .join("\n")}
</channel>
</rss>
`;
  return new Response(body, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}

function rfcTime(d: string) { return new Date(`${d.replace(/\./g, "-").slice(0, 10)}T09:00:00+09:00`).getTime(); }
