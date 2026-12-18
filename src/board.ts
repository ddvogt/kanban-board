// Renders the board: columns, priority sections, foldable cards; mouse and keyboard moves
// (research R8, R13; contracts/ui.md). No file access here.
import { renderMarkdown } from './markdown';
import { byDue, sortTickets } from './order';
import { packOrder } from './pack';
import type { Column, Settings } from './settings';
import { isOverdue, isPriorityTag, relDate, shortDate, type Loaded, type Ticket } from './ticket';

export const PRIORITY_NAMES = ['P0 · Urgent', 'P1 · Important', 'P2 · Normal'];

export interface BoardOptions {
  settings: Settings;
  tickets: Ticket[];
  shown(t: Ticket): boolean;
  filtering: boolean;
  problems: Loaded[];
  today: string;
  /** 0 full cards, 1 one line per card, 2 the narrow strip of ticket numbers (FR-031). */
  level(columnIndex: number): number;
  onFold(columnIndex: number, step: 1 | -1): void;
  /** The Backlog's view sort by due date (FR-044); null = the board order. */
  backlogSort: 'asc' | 'desc' | null;
  onSort(): void;
  onMove(t: Ticket, state: string, priority: number, index: number, keyboard: boolean): void;
  onOpen(t: Ticket): void;
  onClone(t: Ticket): void;
  onDelete(t: Ticket): void;
  setBusy(busy: boolean): void;
  announce(text: string): void;
}

const line = Object.assign(document.createElement('li'), { className: 'drop-line' });
line.setAttribute('aria-hidden', 'true');

type Target = { state: string; p: number; index: number };
let drag: { t: Ticket; li: HTMLElement } | null = null;
let target: Target | null = null;
let kb: { t: Ticket; li: HTMLElement; col: number; p: number; index: number } | null = null;

function clearLine() {
  line.remove();
  document.querySelectorAll('.drop-zone, .drop-target').forEach((c) => c.classList.remove('drop-zone', 'drop-target'));
}

/** Visible cards of a section in display order, without the one being moved. */
const others = (ul: Element, moving?: Element) =>
  [...ul.children].filter((li) => li.classList.contains('slot') && li !== moving) as HTMLElement[];

const sectionList = (state: string, p: number) =>
  document.querySelector<HTMLElement>(`#board ul.cards[data-state="${CSS.escape(state)}"][data-p="${p}"]`)!;

function showLine(ul: HTMLElement, index: number, moving: HTMLElement) {
  clearLine();
  ul.closest('.column')!.classList.add('drop-zone');
  ul.closest('.section')!.classList.add('drop-target');
  // a section sorted by due date places the card itself: the section is the target, no line (SC-004)
  if (!ul.dataset.sorted) ul.insertBefore(line, others(ul, moving)[index] ?? null);
}
/** In a sorted section every drop goes to its end in the board order; the sort shows it in place. */
const dropIndex = (ul: HTMLElement, index: number, moving: HTMLElement) => (ul.dataset.sorted ? others(ul, moving).length : index);

document.addEventListener('dragover', (e) => {
  if (drag && !(e.target as Element).closest?.('.section')) {
    clearLine();
    target = null;
  }
});

export function renderBoard(boardEl: HTMLElement, problemsEl: HTMLElement, o: BoardOptions): void {
  // where each card was, so a card that moved (a drop, a sort, a refresh) slides to its new place
  const before = new Map([...boardEl.querySelectorAll<HTMLElement>('.card[data-file]')].map((c) => [c.dataset.file!, c.getBoundingClientRect()]));
  const columns = o.settings.columns.map((c, ci) => {
    const all = o.tickets.filter((t) => t.state === c.state);
    const shownCount = all.filter(o.shown).length;
    const lv = o.level(ci);
    const last = ci === o.settings.columns.length - 1;
    const section = el('section', `column l${lv}${last ? ' last' : ''}`);
    section.dataset.state = c.state;
    const h = el('h2');
    h.append(span('name', c.name), span('count', o.filtering ? `${shownCount} of ${all.length}` : String(all.length)));
    const late = all.filter((t) => o.shown(t) && isOverdue(t, o.settings, o.today)).length;
    if (late && lv === 0) {
      // a click blinks this column's overdue cards twice, like their due date's pulse (FR-045)
      const hint = Object.assign(el('button', 'hint'), { type: 'button', textContent: `${late} overdue`, title: 'Show the overdue tickets' });
      hint.setAttribute('aria-label', `Highlight ${late} overdue in ${c.name}`);
      hint.addEventListener('click', () => {
        const cards = [...section.querySelectorAll<HTMLElement>('.card:has(.due.overdue)')];
        cards.forEach((x) => x.classList.remove('flash'));
        void section.offsetWidth; // restart the ring on a second click
        cards.forEach((x) => x.classList.add('flash'));
        cards[0]?.scrollIntoView({ block: 'nearest' });
        setTimeout(() => cards.forEach((x) => x.classList.remove('flash')), 2800); // two blinks of 1.4 s
      });
      h.append(hint);
    }
    const sorted = c.state === 'backlog' ? o.backlogSort : null;
    if (c.state === 'backlog' && lv < 2) {
      // one button cycles: board order (both arrows) → earliest due first (up) → latest first (down)
      const [now, next] = o.backlogSort === 'asc' ? ['earliest due first', 'latest first'] : o.backlogSort === 'desc' ? ['latest due first', 'board order'] : ['board order', 'earliest due first'];
      const s = icon(el('button', `sort-col${sorted ? ' on' : ''}`), sorted === 'asc' ? ICON.up : sorted === 'desc' ? ICON.down : ICON.upDown);
      s.type = 'button';
      s.title = `Sorted by ${now}; click for ${next}`;
      s.setAttribute('aria-label', `Sort ${c.name} by due date: ${now}`);
      s.addEventListener('click', () => o.onSort());
      h.append(s);
    }
    // icon-only, so the heading's text stays the column name and count
    for (const step of [-1, 1] as const) {
      if (lv + step < 0 || lv + step > 2) continue;
      const b = icon(el('button', 'fold-col'), step > 0 ? ICON.foldIn : ICON.foldOut);
      b.type = 'button';
      b.title = step > 0 ? 'Fold column (F)' : 'Unfold column (Shift+F)';
      b.setAttribute('aria-label', `${step > 0 ? 'Fold' : 'Unfold'} ${c.name}`);
      b.addEventListener('click', () => o.onFold(ci, step));
      h.append(b);
    }
    section.append(h);

    for (const p of [0, 1, 2]) {
      const inSection = sorted ? byDue(all.filter((t) => t.priority === p), sorted) : sortTickets(all.filter((t) => t.priority === p));
      const visible = inSection.filter(o.shown);
      const box = el('div', `section p${p}`);
      const head = el('div', 'section-head');
      head.append(span('dot', ''), span('', PRIORITY_NAMES[p]), span('count', o.filtering ? `${visible.length} of ${inSection.length}` : String(inSection.length)));
      const ul = el('ul', 'cards');
      ul.dataset.state = c.state;
      ul.dataset.p = String(p);
      ul.setAttribute('aria-label', `${c.name} P${p}`);
      if (sorted) ul.dataset.sorted = sorted;
      for (const t of visible) ul.append(card(t, ci, o));
      box.append(head, ul);

      box.addEventListener('dragover', (e) => {
        if (!drag) return;
        e.preventDefault();
        // only a drag within the ticket's own column changes its priority (FR-030)
        const toP = drag.t.state === c.state ? p : drag.t.priority;
        const list = sectionList(c.state, toP);
        const slots = others(list, drag.li);
        const i = slots.findIndex((li) => {
          const r = li.getBoundingClientRect();
          return e.clientY < r.top + r.height / 2;
        });
        target = { state: c.state, p: toP, index: dropIndex(list, i < 0 ? slots.length : i, drag.li) };
        showLine(list, target.index, drag.li);
      });
      box.addEventListener('drop', (e) => {
        e.preventDefault();
        const d = drag;
        const tg = target;
        clearLine();
        if (d && tg) o.onMove(d.t, tg.state, tg.p, tg.index, false);
      });
      section.append(box);
    }
    return section;
  });
  boardEl.replaceChildren(...columns);
  if (before.size && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    let far: { c: HTMLElement; d: number } | undefined;
    for (const c of boardEl.querySelectorAll<HTMLElement>('.card[data-file]')) {
      const was = before.get(c.dataset.file!);
      if (!was) continue;
      const now = c.getBoundingClientRect();
      const [dx, dy] = [was.left - now.left, was.top - now.top];
      // a fold or a narrower column reshapes the card instead: no slide
      if (Math.abs(dx) + Math.abs(dy) < 1 || Math.abs(was.width - now.width) > 1 || Math.abs(was.height - now.height) > 1) continue;
      c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 350, easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)' });
      if (!far || Math.hypot(dx, dy) > far.d) far = { c, d: Math.hypot(dx, dy) };
    }
    // the card that travels farthest (the one moved) slides over the ones making room
    far?.c.animate([{ position: 'relative', zIndex: 1 }, { position: 'relative', zIndex: 1 }], { duration: 350 });
  }
  packed.disconnect();
  columns.forEach((c) => packed.observe(c));
  renderProblems(problemsEl, o.problems);
}

// --- tags: each card's tags in the order that needs the fewest lines, whenever a column's width
// changes (first render included); the file and the screen-reader text keep the file's order ---
const widthOf = new WeakMap<Element, number>();
const packed = new ResizeObserver((entries) => {
  const tops = entries
    .filter((e) => widthOf.get(e.target) !== e.contentRect.width && widthOf.set(e.target, e.contentRect.width))
    .flatMap((e) => [...e.target.querySelectorAll<HTMLElement>('.card .top')]);
  // measure every card first, then move tags: one layout instead of one per card
  const moves = tops.flatMap((top) => {
    const tags = [...top.querySelectorAll<HTMLElement>('.tag')].sort((a, b) => Number(a.dataset.i) - Number(b.dataset.i));
    if (tags.length < 2) return [];
    const box = top.getBoundingClientRect();
    const outer = (e: Element) => e.getBoundingClientRect().width + (parseFloat(getComputedStyle(e).marginRight) || 0);
    // the chip, number and checklist before the tags; each item's right margin is its gap
    const lead = [...top.children].filter((c) => c.matches(':not(.meta, .tags)')).reduce((r, c) => r + outer(c), 0);
    // each line's width: up to the due date or requester floating beside it, then the full width
    const step = tags[0].getBoundingClientRect().height + (parseFloat(getComputedStyle(tags[0]).marginBottom) || 0);
    const floats = [...top.querySelectorAll('.meta')].map((m) => m.getBoundingClientRect());
    const lineWidths: number[] = [];
    for (let k = 0; ; k++) {
      const y = box.top + k * step;
      const beside = floats.filter((f) => f.top < y + step - 1 && f.bottom > y + 1);
      lineWidths.push(beside.reduce((w, f) => Math.min(w, f.left - box.left - 8), box.width) - 1); // 8: the float's left margin; 1px slack for sub-pixel widths
      if (!beside.length) break;
    }
    const order = packOrder(tags.map(outer), lead, lineWidths, 0);
    return [{ tags, order: order ? order.map((i) => tags[i]) : tags }];
  });
  for (const { tags, order } of moves) tags[0].parentElement!.append(...order);
});

function card(t: Ticket, ci: number, o: BoardOptions): HTMLElement {
  const li = el('li', 'slot');
  const div = el('article', 'card');
  const name = (t.id !== undefined ? `#${t.id} ` : '') + t.title;
  const overdue = isOverdue(t, o.settings, o.today);
  div.dataset.file = t.fileName;
  div.tabIndex = 0;
  div.draggable = true;
  div.setAttribute('aria-label', name);
  div.setAttribute('aria-describedby', 'move-help');

  const lv = o.level(ci);
  const last = ci === o.settings.columns.length - 1;
  /** Due date in words ("3d late", "tomorrow", "in 5d", "28 Dec"), the plain date first for screen readers; a finished ticket keeps the plain date. */
  const due = (cls = '') => {
    const d = icon(span(`due${overdue ? ' overdue' : ''}${cls}`, ''), ICON.clock, `Due ${shortDate(t.due, o.today)}, `);
    d.append(last ? shortDate(t.due, o.today) : relDate(t.due, o.today)); // "3d late" says overdue itself
    return d;
  };
  if (lv === 2) {
    // the strip: just the number, the full name on hover and for screen readers
    div.textContent = t.id !== undefined ? `#${t.id}` : '•';
    div.title = name;
    if (overdue) div.classList.add('late');
    if (overdue) div.setAttribute('aria-label', `${name}, overdue`);
  } else if (lv === 1) {
    // one line: a priority dot (a check in the last column), the title, then the due date
    if (last) icon(div, ICON.check);
    else div.append(span(`dot p${t.priority}`, ''));
    const title = span('title', t.title);
    title.title = name;
    div.append(title);
    if (t.due) div.append(due());
  } else {
    const top = el('div', 'top');
    // the due date and, under it, who it is for float at the right; the top row's lines wrap around them
    if (t.due) top.append(due(' meta'));
    if (t.requester) {
      const r = span('requester meta', '');
      r.append(span('sr-only', 'Requester '), t.requester);
      top.append(r);
    }
    top.append(span(`chip p${t.priority}`, `P${t.priority}`));
    if (t.id !== undefined) top.append(span('num', `#${t.id}`));
    const boxes = t.body.match(/^\s*[-*+] \[[ xX]\]/gm) ?? [];
    if (boxes.length) {
      const ticked = boxes.filter((x) => /\[[xX]\]/.test(x)).length;
      const todo = icon(span(ticked === boxes.length ? 'todo all' : 'todo', `${ticked}/${boxes.length}`), ICON.check);
      todo.title = `${ticked} of ${boxes.length} checklist items done`;
      top.append(todo);
    }
    const tags = t.tags.filter((x) => !isPriorityTag(x));
    if (tags.length) {
      const tg = el('span', 'tags');
      tg.append(span('sr-only', `Tags: ${tags.join(', ')}`), ...tags.map((x, i) => {
        const s = Object.assign(span('tag', x), { ariaHidden: 'true' });
        s.dataset.i = String(i); // the file's order, to restore it when a column widens
        return s;
      }));
      top.append(tg);
    }
    const title = el('h3', 'title');
    title.textContent = t.title;
    const main = el('div', 'card-main');
    main.append(top, title);
    // the first lines, formatted; CSS clips what does not fit
    const html = renderMarkdown(t.body.trim().split('\n').slice(0, 12).join('\n'), false);
    const desc = html ? Object.assign(el('div', 'desc markdown'), { innerHTML: html }) : null;
    if (desc) main.append(desc);
    const clone = Object.assign(icon(el('button', 'clone'), ICON.copy), { type: 'button', title: 'Clone (C)' });
    clone.setAttribute('aria-label', `Clone ${name}`);
    clone.addEventListener('click', (e) => {
      e.stopPropagation();
      o.onClone(t);
    });
    const del = Object.assign(icon(el('button', 'delete'), ICON.trash), { type: 'button', title: 'Delete (D)' });
    del.setAttribute('aria-label', `Delete ${name}`);
    del.addEventListener('click', (e) => {
      e.stopPropagation();
      o.onDelete(t);
    });
    /** An arrow to the column next to this one, or the check to Done; the ticket keeps its priority and goes to the section's end. */
    const mover = (cls: 'prev' | 'next' | 'done', to: Column | undefined) => {
      if (!to && cls === 'done') return [];
      if (!to) {
        // no column that way: the arrow stays in its place, disabled (FR-047)
        const side = cls === 'prev' ? 'left' : 'right';
        const b = Object.assign(icon(el('button', cls), ICON[cls]), { type: 'button', disabled: true, title: `No column to the ${side}` });
        b.setAttribute('aria-label', `Move ${name} ${side}`);
        return [b];
      }
      const b = Object.assign(icon(el('button', cls), ICON[cls]), { type: 'button', title: `Move to ${to.name}` });
      b.setAttribute('aria-label', `Move ${name} ${cls === 'done' ? 'straight ' : ''}to ${to.name}`);
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const end = o.tickets.filter((x) => x.state === to.state && x.priority === t.priority && o.shown(x)).length;
        o.onMove(t, to.state, t.priority, end, e.detail === 0); // detail 0: pressed with the keyboard, the card keeps the focus
      });
      return [b];
    };
    // the move arrows above clone and delete in the lower right corner, shown on hover or focus, so the
    // card stays calm; they float in the last block, so its text wraps around them instead of under them
    const tools = el('span', 'tools');
    const cols = o.settings.columns;
    tools.append(...mover('prev', cols[ci - 1]), ...mover('done', ci < cols.length - 1 ? cols.at(-1) : undefined), ...mover('next', cols[ci + 1]), clone, del);
    (desc ?? title).prepend(tools);
    div.append(main);
  }
  li.append(div);

  div.addEventListener('click', () => o.onOpen(t));
  div.addEventListener('dragstart', (e) => {
    drag = { t, li };
    target = null;
    e.dataTransfer?.setData('text/plain', t.fileName);
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
    li.classList.add('dragging');
    o.setBusy(true);
  });
  div.addEventListener('dragend', () => {
    li.classList.remove('dragging');
    clearLine();
    drag = null;
    target = null;
    o.setBusy(false);
  });
  div.addEventListener('keydown', (e) => {
    if (e.target === div) keyboardMove(e, t, li, o);
  });
  return li;
}

function keyboardMove(e: KeyboardEvent, t: Ticket, li: HTMLElement, o: BoardOptions) {
  const cols = o.settings.columns;
  const count = (c: number, p: number) => others(sectionList(cols[c].state, p), li).length;
  const sortedAt = (c: number, p: number) => Boolean(sectionList(cols[c].state, p).dataset.sorted);
  const show = () => {
    const k = kb!;
    if (sortedAt(k.col, k.p)) k.index = count(k.col, k.p); // no positions in a sorted section
    showLine(sectionList(cols[k.col].state, k.p), k.index, li);
    o.announce(`${cols[k.col].name}, P${k.p}, ${sortedAt(k.col, k.p) ? 'sorted by due date' : `position ${k.index + 1} of ${count(k.col, k.p) + 1}`}`);
  };
  const end = () => {
    li.classList.remove('moving');
    clearLine();
    kb = null;
    o.setBusy(false);
  };

  if (!kb) {
    if (e.key === 'Enter') o.onOpen(t);
    if (e.key !== ' ') return;
    e.preventDefault();
    const col = cols.findIndex((c) => c.state === t.state);
    kb = { t, li, col, p: t.priority, index: others(sectionList(t.state, t.priority)).indexOf(li) };
    li.classList.add('moving');
    o.setBusy(true);
    show();
    return;
  }
  const k = kb;
  if (k.t !== t) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    k.col = Math.min(cols.length - 1, Math.max(0, k.col + (e.key === 'ArrowLeft' ? -1 : 1)));
    k.index = Math.min(k.index, count(k.col, k.p));
  } else if (e.key === 'ArrowUp') {
    if (k.index > 0 && !sortedAt(k.col, k.p)) k.index--;
    else if (k.p > 0) k.index = count(k.col, --k.p);
  } else if (e.key === 'ArrowDown') {
    if (k.index < count(k.col, k.p) && !sortedAt(k.col, k.p)) k.index++;
    else if (k.p < 2) {
      k.p++;
      k.index = 0;
    }
  } else if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    end();
    o.onMove(t, cols[k.col].state, k.p, k.index, true);
    return;
  } else if (e.key === 'Escape') {
    end();
    o.announce('Move cancelled');
    return;
  } else return;
  e.preventDefault();
  show();
}

/** True while a card is picked up for a keyboard move; the board's other shortcuts wait. */
export const isMoving = () => kb !== null;

export function focusCard(fileName: string): void {
  document.querySelector<HTMLElement>(`.card[data-file="${CSS.escape(fileName)}"]`)?.focus();
}

function renderProblems(root: HTMLElement, problems: Loaded[]) {
  const unknown = problems.flatMap((p) => (p.kind === 'unknown-state' ? [`${p.ticket.fileName} (state: "${p.ticket.state}")`] : []));
  const unreadable = problems.flatMap((p) => (p.kind === 'unreadable' ? [`${p.fileName}: ${p.error}`] : []));
  const block = (title: string, items: string[]) => {
    const ul = el('ul');
    ul.append(...items.map((i) => Object.assign(el('li'), { textContent: i })));
    return [Object.assign(el('h2'), { textContent: title }), ul];
  };
  root.replaceChildren(
    ...(unknown.length ? block('Unknown state', unknown) : []),
    ...(unreadable.length ? block('Unreadable', unreadable) : []),
  );
}

// Icon paths (24px grid, stroked): fixed strings, never ticket data.
const ICON = {
  foldIn: '<path d="m11 17-5-5 5-5M18 17l-5-5 5-5"/>',
  foldOut: '<path d="m6 17 5-5-5-5M13 17l5-5-5-5"/>',
  upDown: '<path d="m21 16-4 4-4-4M17 20V4M3 8l4-4 4 4M7 4v16"/>',
  up: '<path d="m5 11 7-7 7 7M12 20V4"/>',
  down: '<path d="M12 4v16M19 13l-7 7-7-7"/>',
  prev: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  next: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  done: '<path d="M5 12l5 5 9-10"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16V5a1 1 0 0 1 1-1h11"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  trash: '<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6"/>',
  check: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
};
/** Puts an icon first in e, with optional text for screen readers right after it. */
function icon<E extends HTMLElement>(e: E, paths: string, srText = ''): E {
  e.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`);
  if (srText) e.firstElementChild!.after(span('sr-only', srText));
  return e;
}
function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  return e;
}
const span = (className: string, text: string) => Object.assign(el('span', className), { textContent: text });
