import { describe, expect, it } from 'vitest';
import { kindOf, MAX_BYTES, numbered, references, renameReference, storedName } from '../../src/attachments';

const at = new Date(2026, 11, 5, 7, 8, 9);
const name = (n: string, type = '') => storedName({ name: n, type }, at);

describe('attachments', () => {
  it('knows images, documents the browser shows, other documents, and nothing else', () => {
    for (const n of ['a.png', 'a.JPG', 'a.jpeg', 'a.gif', 'a.webp']) expect(kindOf(n)).toBe('image');
    for (const n of ['a.pdf', 'a.TXT', 'a.csv']) expect(kindOf(n)).toBe('view');
    for (const n of ['rtf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods', 'odp']) expect(kindOf(`a.b.${n}`)).toBe('download');
    for (const n of ['a.md', 'a.html', 'a.svg', 'a.json', 'a', 'pdf', 'a.constructor', 'a.pdf.exe']) expect(kindOf(n)).toBeUndefined();
    expect(MAX_BYTES).toBe(10 * 1024 * 1024);
  });

  it('names images like Obsidian, with the extension of their type', () => {
    expect(name('image.png', 'image/png')).toBe('Pasted image 20261205070809.png');
    expect(name('x.jpeg', 'image/jpeg')).toBe('Pasted image 20261205070809.jpg');
    expect(name('Photo.WEBP')).toBe('Pasted image 20261205070809.webp'); // no type given
  });

  it('keeps a document name, without what links and file systems cannot hold', () => {
    expect(name('Rechnung März.pdf', 'application/pdf')).toBe('Rechnung März.pdf');
    expect(name('a/b\\c:d*e?f"g<h>i|j#k^l[m]n.pdf')).toBe('abcdefghijklmn.pdf');
    expect(name('..hidden  plan.docx')).toBe('hidden plan.docx');
    expect(name('###.pdf')).toBe('Document.pdf');
    expect(name(`${'x'.repeat(300)}.pdf`)!.length).toBeLessThan(120);
    for (const n of ['a.md', 'a.html', 'a.svg', 'folder']) expect(name(n)).toBeNull();
    expect(name('a.svg', 'image/svg+xml')).toBeNull();
  });

  it('numbers a taken name before the extension', () => {
    expect(numbered('a.b.pdf', 0)).toBe('a.b.pdf');
    expect(numbered('a.b.pdf', 2)).toBe('a.b 2.pdf');
  });

  it('finds the attachments a text refers to: bare names only, each once', () => {
    expect(references('![[a b.png]] [[c.pdf|the plan]] ![[a b.png|300]] [[d.pdf#page=2]] [[Note]] [[x/e.png]] [[f.md]] ![p](g.png)')).toEqual(['a b.png', 'c.pdf', 'd.pdf']);
  });

  it('renames a reference and leaves similar ones', () => {
    expect(renameReference('![[a.png]] ![[a.png|300]] [[a.png#x]] [[aa.png]] a.png', 'a.png', 'a 1.png')).toBe('![[a 1.png]] ![[a 1.png|300]] [[a 1.png#x]] [[aa.png]] a.png');
    expect(renameReference('[[a.pdf]]', 'a.pdf', '$& 1.pdf')).toBe('[[$& 1.pdf]]');
  });
});
