// Side panel for creating, viewing and editing a ticket (contracts/ui.md "Side panel", FR-032).
import { extension, kindOf, MAX_BYTES, numbered, references, storedName, TOO_LARGE } from './attachments';
import { renderMarkdown } from './markdown';
import type { Settings } from './settings';
import { isPriorityTag, type Fields, type Ticket } from './ticket';

export type FormValues = Fields & {
  body: string;
  priority: number;
  created: string;
  /** Pasted or dropped files not stored yet, by the name the body uses; storing one takes it out (feature 003). */
  files: Map<string, File>;
};
/** changed = the file changed in Obsidian, "Save anyway" may replace it; gone = there is nothing to replace. */
export type SaveResult = 'saved' | 'failed' | 'changed' | 'gone';

export interface PanelOptions {
  ticket?: Ticket; // edit mode when set
  copyOf?: Ticket; // create mode, prefilled from this ticket (FR-037)
  path?: string;
  settings: Settings;
  requesters: string[];
  tags: string[]; // every tag already used, offered while typing
  today: string;
  obsidianUrl?: string;
  /** 'saved' closes the panel. v.body may come back changed (a stored file got another name). */
  onSave(v: FormValues, anyway: boolean): Promise<SaveResult>;
  readAttachment(name: string): Promise<Blob | null>;
  onClone?(): void; // edit mode: the panel's Clone and Delete (feature 002, phones have no hover tools)
  onDelete?(): void;
  onClose(): void;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
let dirty = false;
let saving = false;
const PANEL_KEY = 'kanban-board.panel';
let closeOutside: (() => void) | null = null;

/** Pinned, the panel always stays on the right beside the board, empty when no ticket is open;
 *  unpinned, it floats over the board while a ticket is open and goes away after. Remembered. */
function setDocked(docked: boolean) {
  $('panel').classList.toggle('docked', docked);
  $('panel-pin').setAttribute('aria-pressed', String(docked));
  $('panel-pin').title = docked ? 'Pinned: always shown (Alt+D)' : 'Unpinned: shown while a ticket is open (Alt+D)';
  syncSpace();
  try {
    localStorage.setItem(PANEL_KEY, docked ? 'docked' : 'floating');
  } catch {} // browser storage is only a convenience
}
/** With no ticket open, the form stays as a greyed-out outline that cannot be used or focused. */
const setEmpty = (on: boolean) =>
  $('ticket-form').querySelectorAll(':scope > :not(.panel-head)').forEach((e) => e.toggleAttribute('inert', on));
setEmpty(true);
const syncSpace = () => $('panel-space').classList.toggle('open', $('panel').classList.contains('docked'));
$('panel-pin').onclick = () => setDocked(!$('panel').classList.contains('docked'));
/** Dragging the panel's left edge (or arrow keys on it) sets its width; remembered after a reload. */
const WIDTH_KEY = 'kanban-board.panel-width';
const setWidth = (px: number, save = true) => {
  const w = Math.round(Math.min(Math.max(px, 360), Math.max(360, innerWidth - 80)));
  document.documentElement.style.setProperty('--panel-w', `${w}px`);
  $('panel-resize').setAttribute('aria-valuenow', String(w));
  if (save) try { localStorage.setItem(WIDTH_KEY, String(w)); } catch {}
};
try {
  const saved = Number(localStorage.getItem(WIDTH_KEY));
  if (saved) setWidth(saved, false);
} catch {}
$('panel-resize').onpointerdown = (e) => {
  e.preventDefault();
  const handle = $('panel-resize');
  handle.setPointerCapture(e.pointerId);
  handle.classList.add('dragging');
  const move = (ev: PointerEvent) => setWidth($('panel').getBoundingClientRect().right - ev.clientX);
  const up = () => {
    handle.classList.remove('dragging');
    handle.removeEventListener('pointermove', move);
    handle.removeEventListener('pointerup', up);
    handle.removeEventListener('pointercancel', up);
  };
  handle.addEventListener('pointermove', move);
  handle.addEventListener('pointerup', up);
  handle.addEventListener('pointercancel', up);
};
$('panel-resize').onkeydown = (e) => {
  const step = e.key === 'ArrowLeft' ? 24 : e.key === 'ArrowRight' ? -24 : 0;
  if (!step) return;
  e.preventDefault();
  setWidth($('panel').getBoundingClientRect().width + step);
};
try {
  setDocked(localStorage.getItem(PANEL_KEY) === 'docked');
} catch {
  setDocked(false);
}

// A click on the board (not on a card, which opens one) closes the ticket in both modes, like Cancel.
document.addEventListener('click', (e) => {
  const target = e.target as Element;
  if (closeOutside && target.closest?.('.main') && !target.closest('.card')) closeOutside();
});

// A file dropped beside the description box would replace the board in this tab, and with it an unsaved edit.
const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes('Files') ?? false;
window.addEventListener('dragover', (e) => {
  if (!hasFiles(e) || e.defaultPrevented) return;
  e.preventDefault();
  e.dataTransfer!.dropEffect = 'none';
});
window.addEventListener('drop', (e) => hasFiles(e) && e.preventDefault());

export function openPanel(o: PanelOptions): void {
  const panel = $('panel');
  const form = $<HTMLFormElement>('ticket-form');
  const f = form.elements as unknown as Record<string, HTMLInputElement>;
  const message = $('panel-message');
  const t = o.ticket;
  if (saving) return;
  if (panel.classList.contains('open') && dirty) {
    message.textContent = 'You have unsaved changes. Save or cancel them before opening another ticket.';
    return;
  }

  const label = (x: Ticket) => (x.id !== undefined ? `#${x.id}` : x.title);
  $('panel-title').textContent = t ? `Edit ${label(t)}` : o.copyOf ? `Clone ${label(o.copyOf)}` : 'New ticket';
  $('panel-file').textContent = o.path ?? '';
  form.reset();
  const src = t ?? o.copyOf;
  f.title.value = src?.title ?? '';
  f.requester.value = src?.requester ?? '';
  f.priority.value = String(src?.priority ?? 2);
  f.created.value = t?.created ?? o.today;
  f.due.value = src?.due ?? '';
  f.tags.value = src?.tags.filter((x) => !isPriorityTag(x)).join(', ') ?? '';
  f.body.value = src?.body.replace(/\r\n/g, '\n') ?? '';
  // Pasted and dropped files wait here until Save; the description refers to them by the name they will get.
  const pending = new Map<string, File>();
  const addFiles = (files: File[]) => {
    const names: string[] = [];
    const refused: string[] = [];
    for (const file of files) {
      const name = storedName(file, new Date());
      if (!name)
        refused.push(`${file.name} was not added: only images (PNG, JPEG, GIF, WebP) and documents (PDF, text, CSV, RTF, Office, OpenDocument) can be added.`);
      else if (file.size > MAX_BYTES) refused.push(`${file.name} was not added: ${TOO_LARGE}`);
      else {
        const taken = [...references(f.body.value), ...names].map((x) => x.toLowerCase());
        let n = 0;
        while (taken.includes(numbered(name, n).toLowerCase())) n++;
        names.push(numbered(name, n));
        pending.set(numbered(name, n), file);
      }
    }
    f.body.focus();
    // not setRangeText: this way Cmd+Z takes the reference back and the form notices the change
    if (names.length) document.execCommand('insertText', false, names.map((x) => `${kindOf(x) === 'image' ? '!' : ''}[[${x}]]`).join('\n'));
    if (refused.length) message.textContent = refused.join(' ');
  };
  f.body.onpaste = (e) => {
    const files = [...(e.clipboardData?.files ?? [])];
    const nfc = (s: string) => s.normalize('NFC').trim();
    const lines = e.clipboardData!.getData('text/plain').split(/[\r\n]+/).map(nfc).filter(Boolean);
    // text wins, unless it only names the copied files, as Finder adds it
    if (!files.length || !lines.every((l) => files.some((x) => nfc(x.name) === l))) return;
    e.preventDefault();
    addFiles(files);
  };
  const rendered = $('body-rendered');
  for (const box of [f.body, rendered]) {
    const over = (on: boolean) => box.classList.toggle('drop-zone', on);
    box.ondragover = (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      e.dataTransfer!.dropEffect = 'copy';
      over(true);
    };
    box.ondragleave = () => over(false);
    box.ondrop = (e) => {
      over(false);
      if (!hasFiles(e)) return;
      e.preventDefault();
      addFiles([...e.dataTransfer!.files]);
    };
  }
  const load = async (name: string) => pending.get(name) ?? o.readAttachment(name);
  const openDocument = async (name: string) => {
    const inTab = kindOf(name) === 'view';
    const tab = inTab ? window.open('') : null; // during the click, or a slow read runs into the pop-up blocker
    try {
      if (inTab && !tab) throw new Error('the browser blocked the new tab.');
      const file = await load(name);
      if (!file) throw new Error('it is not in the ticket folder.');
      // the type comes from our list, never from the file: an opened file belongs to the board's origin
      const type = !inTab ? 'application/octet-stream' : extension(name) === 'pdf' ? 'application/pdf' : 'text/plain;charset=utf-8';
      // shortcut: the copy stays in memory until the board is reloaded, so the tab can be reloaded; release it if many large files are opened.
      const url = URL.createObjectURL(new Blob([file], { type }));
      if (tab) tab.location.href = url;
      else Object.assign(document.createElement('a'), { href: url, download: name }).click();
    } catch (e) {
      tab?.close();
      message.textContent = `${name} could not be opened: ${(e as Error).message}`;
    }
  };
  // The textarea keeps the raw Markdown; whenever it has no focus, the preview shows it formatted
  const preview = $('body-preview');
  /** Puts the picture in place of its name; a missing or broken one keeps the name. */
  const showImage = async (span: HTMLElement) => {
    const file = await load(span.dataset.image!).catch(() => null);
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.alt = span.dataset.image!;
    img.onload = () => {
      span.replaceWith(img);
      URL.revokeObjectURL(url);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };
  const showPreview = (on: boolean) => {
    preview.setAttribute('aria-pressed', String(on));
    rendered.hidden = !on;
    if (!on) return;
    rendered.innerHTML = renderMarkdown(f.body.value) || '<p class="note">No description.</p>';
    for (const b of rendered.querySelectorAll<HTMLElement>('[data-document]')) b.onclick = () => void openDocument(b.dataset.document!);
    for (const span of rendered.querySelectorAll<HTMLElement>('[data-image]')) void showImage(span);
  };
  showPreview(true);
  f.body.onfocus = () => showPreview(false);
  // switching to another window keeps the box focused in the page, and so the text in edit
  // later: on a phone a long preview would push Save away from under the tap that took the focus
  f.body.onblur = () => setTimeout(() => f.body.onblur && document.activeElement !== f.body && showPreview(true));
  rendered.onclick = (e) => {
    if (!(e.target as Element).closest('a, button') && getSelection()!.isCollapsed) f.body.focus(); // selecting text to copy is no edit
  };
  preview.onmousedown = (e) => e.preventDefault(); // or the box loses focus first and the click switches back
  preview.onclick = () => (rendered.hidden ? preview : f.body).focus();
  const select = f.state as unknown as HTMLSelectElement;
  select.replaceChildren(...o.settings.columns.map((c) => new Option(c.name, c.state)));
  select.value = src?.state ?? o.settings.defaultState;
  $('requesters').replaceChildren(...o.requesters.map((r) => new Option(r)));
  // one tap moves the ticket: the button sets its field and saves, the same single write as Save (feature 002)
  $('quick').hidden = !t;
  const quick = (id: string, field: HTMLInputElement | HTMLSelectElement, options: [string, string][]) =>
    $(id).replaceChildren(...options.map(([value, name]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = name;
      b.setAttribute('aria-pressed', String(field.value === value));
      b.onclick = () => {
        field.value = value;
        form.requestSubmit();
      };
      return b;
    }));
  if (t) {
    quick('quick-state', select, o.settings.columns.map((c) => [c.state, c.name]));
    quick('quick-priority', f.priority, [['0', 'P0'], ['1', 'P1'], ['2', 'P2']]);
  }
  const busyWithEdits = () => dirty && Boolean((message.textContent = 'You have unsaved changes. Save or cancel them first.'));
  $('panel-clone').hidden = !o.onClone;
  $('panel-clone').onclick = () => busyWithEdits() || o.onClone?.();
  $('panel-delete').hidden = !o.onDelete;
  $('panel-delete').onclick = () => {
    if (busyWithEdits()) return;
    close();
    o.onDelete?.();
  };
  const link = $<HTMLAnchorElement>('open-in-obsidian');
  link.hidden = !o.obsidianUrl;
  if (o.obsidianUrl) link.href = o.obsidianUrl;
  const anyway = $('panel-save-anyway');
  anyway.hidden = true;
  setError(f.title, '');
  message.textContent = '';

  dirty = false;
  let confirmDiscard = false;
  const dueWarning = () => {
    const before = f.due.value && f.created.value && f.due.value < f.created.value;
    $('due-warning').textContent = before ? 'The due date is before the creation date.' : '';
  };
  dueWarning();
  // every used tag not yet in the field, as a button that appends it
  const suggestTags = () => {
    const typed = f.tags.value.split(',').map((s) => s.trim()).filter(Boolean);
    $('tag-list').replaceChildren(...o.tags.filter((x) => !typed.includes(x)).map((x) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tag';
      b.textContent = x;
      b.onclick = () => {
        f.tags.value = [...f.tags.value.split(',').map((s) => s.trim()).filter(Boolean), x].join(', ');
        f.tags.dispatchEvent(new Event('input', { bubbles: true })); // marks the form dirty and refreshes the list
      };
      return b;
    }));
  };
  suggestTags();
  f.tags.oninput = suggestTags;
  form.oninput = (e) => {
    dirty = true;
    confirmDiscard = false;
    message.textContent = '';
    if (e.target === f.due || e.target === f.created) dueWarning();
  };

  const close = () => {
    dirty = false;
    closeOutside = null;
    panel.classList.remove('open');
    $('panel-title').textContent = 'No ticket open'; // what a pinned panel shows until the next one
    $('panel-file').textContent = '';
    $('panel-clone').hidden = $('panel-delete').hidden = true; // a pinned empty panel has no ticket to clone or delete
    form.reset(); // the greyed-out form shows no ticket's values
    $('tag-list').replaceChildren();
    link.hidden = anyway.hidden = true;
    f.body.onfocus = f.body.onblur = null;
    rendered.hidden = true;
    setEmpty(true);
    panel.onkeydown = null;
    o.onClose();
  };
  const tryClose = () => {
    if (saving) return;
    if (dirty && !confirmDiscard) {
      confirmDiscard = true;
      message.textContent = 'You have unsaved changes. Press Cancel or Escape again to discard them.';
      return;
    }
    close();
  };
  $('panel-cancel').onclick = tryClose;
  // matched by physical key: Option+P types "π" on a Mac (shortcuts-concept.md)
  // shortcut: Alt+D is Chrome's address bar on Windows and Linux; choose another key if the board is used there
  const altKeys: Record<string, () => void> = {
    KeyP: () => preview.click(),
    KeyD: () => $('panel-pin').click(),
    KeyO: () => link.hidden || link.click(),
  };
  panel.onkeydown = (e) => {
    if (e.key === 'Escape') tryClose();
    else if ((e.metaKey || e.ctrlKey) && (e.key === 'Enter' || e.code === 'KeyS')) form.requestSubmit();
    else if (e.altKey && !e.metaKey && !e.ctrlKey && altKeys[e.code]) altKeys[e.code]();
    else return;
    e.preventDefault();
  };

  const save = async (replace: boolean) => {
    if (saving) return; // a second save would create the ticket twice
    const title = f.title.value.trim();
    const requester = f.requester.value.trim();
    setError(f.title, title ? '' : 'Enter a title.');
    if (!title) return f.title.focus();
    const v: FormValues = {
      title,
      requester,
      created: f.created.value || t?.created || o.today, // a cleared date keeps the old one
      priority: Number(f.priority.value),
      due: f.due.value,
      state: select.value,
      tags: f.tags.value.split(',').map((s) => s.trim()).filter(Boolean),
      body: f.body.value,
      files: pending,
    };
    const busy = (on: boolean) => {
      saving = on;
      form.querySelectorAll(':scope > :not(#panel-message)').forEach((x) => x.toggleAttribute('inert', on));
    };
    busy(true);
    message.textContent = 'Saving…';
    const result = await o.onSave(v, replace).catch((e: Error): SaveResult => {
      message.textContent = `Not saved: ${e.message}`;
      return 'failed';
    });
    busy(false);
    if (result === 'saved') return close();
    dirty = true;
    confirmDiscard = false;
    if (f.body.value !== v.body) f.body.value = v.body;
    anyway.hidden = result !== 'changed';
    (anyway.hidden ? f.body : anyway).focus();
    showPreview(document.activeElement !== f.body); // the text may have changed above
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    void save(false);
  };
  anyway.onclick = () => void save(true);

  closeOutside = tryClose;
  setEmpty(false);
  panel.classList.add('open');
  syncSpace();
  f.title.focus({ preventScroll: true }); // the panel is still sliding in
}

function setError(input: HTMLInputElement, text: string) {
  input.setAttribute('aria-invalid', String(Boolean(text)));
  document.getElementById(input.getAttribute('aria-describedby')!)!.textContent = text;
}
