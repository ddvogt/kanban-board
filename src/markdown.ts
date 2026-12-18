// Renders a ticket description for the panel's Preview and the cards. Everything is HTML-escaped first, so a
// note can never inject markup; web images and links to notes show as text, so nothing loads (constitution IV).
// Images and documents next to the ticket are marked with their file name; the panel shows or opens them (feature 003).
// shortcut: common subset only (no nested lists, tables, raw HTML), upgrade if the user needs more.

import { kindOf } from './attachments';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inline(s: string, links: boolean): string {
  // code and links to files are taken out first, so their text is never read as emphasis
  return s
    .split(/(`[^`]+`|!?\[\[[^\]|#\n]+(?:[|#][^\]\n]*)?\]\])/)
    .map((p, i) =>
      i % 2
        ? p[0] === '`'
          ? `<code>${esc(p.slice(1, -1))}</code>`
          : wikilink(p, links)
        : esc(p)
            .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
            .replace(/\[([^\]]+)\]\(((?:https?:|mailto:)[^)\s]+)\)/g, links ? '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>' : '$1')
            .replace(/\*\*(.+?)\*\*|__(.+?)__/g, (_, a, b) => `<strong>${a ?? b}</strong>`)
            .replace(/(^|[^*\w])[*_]([^*_]+)[*_](?![\w*])/g, '$1<em>$2</em>')
            .replace(/~~(.+?)~~/g, '<del>$1</del>')
            .replace(/==(.+?)==/g, '<mark>$1</mark>'),
    )
    .join('');
}

function wikilink(source: string, links: boolean): string {
  const [, embed, name, rest] = source.match(/^(!?)\[\[([^\]|#]+)(.*)\]\]$/)!;
  const alias = rest.split('|').slice(1).join('|');
  const kind = links && !name.includes('/') ? kindOf(name) : undefined;
  const text = esc(alias || (kind ? name : name + rest.replace(/\|$/, '')));
  if (kind === 'image') return embed ? `<span data-image="${esc(name)}">${text}</span>` : text;
  return kind ? `<button type="button" role="link" class="doc" data-document="${esc(name)}">${text}</button>` : text;
}

const LIST = /^\s*([-*+]|\d+[.)])\s+(.*)$/;

/** `links: false` shows links as text, for places that are themselves clickable (cards). */
export function renderMarkdown(text: string, links = true): string {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  for (let i = 0; i < lines.length; ) {
    const line = lines[i];
    let m: RegExpMatchArray | null;
    if (/^\s*```/.test(line)) {
      const code: string[] = [];
      while (++i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i]);
      i++;
      out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
    } else if ((m = line.match(/^(#{1,6})\s+(.*)$/))) {
      const level = Math.min(m[1].length + 2, 6); // the panel title is h2
      out.push(`<h${level}>${inline(m[2], links)}</h${level}>`);
      i++;
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      out.push('<hr>');
      i++;
    } else if (/^>/.test(line)) {
      const quote: string[] = [];
      for (; i < lines.length && /^>/.test(lines[i]); i++) quote.push(lines[i].replace(/^>\s?/, ''));
      out.push(`<blockquote>${renderMarkdown(quote.join('\n'), links)}</blockquote>`);
    } else if ((m = line.match(LIST))) {
      const tag = /\d/.test(m[1]) ? 'ol' : 'ul';
      const items: string[] = [];
      for (; i < lines.length && (m = lines[i].match(LIST)); i++) {
        const task = m[2].match(/^\[([ xX])\]\s+(.*)$/);
        items.push(task ? `<li class="task">${task[1] === ' ' ? '☐' : '☑'} ${inline(task[2], links)}</li>` : `<li>${inline(m[2], links)}</li>`);
      }
      out.push(`<${tag}>${items.join('')}</${tag}>`);
    } else if (!line.trim()) {
      i++;
    } else {
      const para: string[] = [];
      for (; i < lines.length && lines[i].trim() && !/^(\s*```|#{1,6}\s|>)/.test(lines[i]) && !LIST.test(lines[i]); i++) para.push(inline(lines[i], links));
      out.push(`<p>${para.join('<br>')}</p>`);
    }
  }
  return out.join('');
}
