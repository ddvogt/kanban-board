import { describe, expect, it } from 'vitest';
import { renderMarkdown } from '../../src/markdown';

describe('renderMarkdown', () => {
  it('renders the common subset', () => {
    expect(renderMarkdown('# Title\n\nSome **bold**, *em*, `code` and ~~gone~~\nnext line')).toBe(
      '<h3>Title</h3><p>Some <strong>bold</strong>, <em>em</em>, <code>code</code> and <del>gone</del><br>next line</p>',
    );
    expect(renderMarkdown('- a\n- [x] done\n- [ ] open\n\n1. one\n2. two')).toBe(
      '<ul><li>a</li><li class="task">☑ done</li><li class="task">☐ open</li></ul><ol><li>one</li><li>two</li></ol>',
    );
    expect(renderMarkdown('```\nlet a = 1 < 2;\n```\n> quoted\n---')).toBe(
      '<pre><code>let a = 1 &lt; 2;</code></pre><blockquote><p>quoted</p></blockquote><hr>',
    );
    expect(renderMarkdown('snake_case_word')).toBe('<p>snake_case_word</p>');
  });

  it('links only http(s) and mailto; wikilinks and images stay text', () => {
    expect(renderMarkdown('[site](https://x.org/a?b=1&c=2) [[Login flow]] [[Note|alias]] ![[sub/diagram.png]] ![pic](https://x.org/p.png)')).toBe(
      '<p><a href="https://x.org/a?b=1&amp;c=2" target="_blank" rel="noopener noreferrer">site</a> Login flow alias sub/diagram.png pic</p>',
    );
    expect(renderMarkdown('[x](javascript:alert(1))')).not.toContain('<a');
    expect(renderMarkdown('> see [site](https://x.org)', false)).toBe('<blockquote><p>see site</p></blockquote>'); // cards
  });

  it('marks embedded images and linked documents next to the ticket for the panel; the text stays (feature 003)', () => {
    expect(renderMarkdown('![[my_photo_1.png]] ![[a.png|300]]')).toBe('<p><span data-image="my_photo_1.png">my_photo_1.png</span> <span data-image="a.png">300</span></p>');
    const doc = (name: string, label = name) => `<p><button type="button" role="link" class="doc" data-document="${name}">${label}</button></p>`;
    expect(renderMarkdown('[[a b.pdf]]')).toBe(doc('a b.pdf'));
    expect(renderMarkdown('![[a.docx|The *plan*]]')).toBe(doc('a.docx', 'The *plan*'));
    expect(renderMarkdown('[[a.pdf#page=2]]')).toBe(doc('a.pdf'));
    expect(renderMarkdown('![[a"b_c_ ==d==.png]]')).toBe('<p><span data-image="a&quot;b_c_ ==d==.png">a&quot;b_c_ ==d==.png</span></p>');
  });

  it('leaves notes, other types, folder paths, code and cards as text (feature 003)', () => {
    expect(renderMarkdown('[[Note]] [[x.html]] ![[sub/a.png]] [[a.png]]')).toBe('<p>Note x.html sub/a.png a.png</p>');
    expect(renderMarkdown('`![[a.png]]`')).toBe('<p><code>![[a.png]]</code></p>');
    expect(renderMarkdown('![[a.png]] [[b.pdf|plan]]', false)).toBe('<p>a.png plan</p>');
  });

  it('never lets markup through', () => {
    const html = renderMarkdown('<img src=x onerror=alert(1)> [a](https://x.org/"onclick="y) `<b>`');
    expect(html).not.toMatch(/<img|<b>|"onclick/);
  });
});
