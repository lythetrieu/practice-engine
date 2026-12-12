// Markdown → HTML for the pack's guide pages (pages/*.md), at build time only. Headings get ids for #links, tables get a
// scrolling wrapper on phones, and links that leave the site open with rel="noopener".
import { Marked, type Tokens } from 'marked';

export const slugify = (t: string) => t.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export interface Heading { depth: number; text: string; id: string }

/** The page's HTML and its ## and ### headings (for a table of contents). */
export function renderMarkdown(src: string): { html: string; headings: Heading[] } {
  const headings: Heading[] = [];
  const seen = new Map<string, number>();
  const md = new Marked({ gfm: true });
  md.use({
    renderer: {
      heading(this: any, t: Tokens.Heading) {
        const inner = this.parser.parseInline(t.tokens);
        let id = slugify(t.text) || 'section';
        const n = seen.get(id) ?? 0;
        seen.set(id, n + 1);
        if (n) id = `${id}-${n + 1}`;
        if (t.depth <= 3) headings.push({ depth: t.depth, text: t.text.replace(/[*_`]/g, ''), id });
        return `<h${t.depth} id="${id}">${inner}</h${t.depth}>\n`;
      },
      table(this: any, t: Tokens.Table) {
        const cell = (c: Tokens.TableCell, tag: string, i: number) => {
          const align = t.align[i] ? ` style="text-align:${t.align[i]}"` : '';
          return `<${tag}${align}>${this.parser.parseInline(c.tokens)}</${tag}>`;
        };
        const head = `<tr>${t.header.map((c, i) => cell(c, 'th', i)).join('')}</tr>`;
        const rows = t.rows.map((r) => `<tr>${r.map((c, i) => cell(c, 'td', i)).join('')}</tr>`).join('');
        return `<div class="tablewrap"><table><thead>${head}</thead><tbody>${rows}</tbody></table></div>\n`;
      },
      link(this: any, t: Tokens.Link) {
        const inner = this.parser.parseInline(t.tokens);
        const out = /^https?:\/\//.test(t.href);
        const title = t.title ? ` title="${t.title.replace(/"/g, '&quot;')}"` : '';
        return `<a href="${t.href}"${title}${out ? ' rel="noopener"' : ''}>${inner}</a>`;
      },
    },
  });
  const html = md.parse(src, { async: false }) as string;
  return { html, headings };
}
