// Keyboard shortcuts for the board and the help overlay that lists them (specs/.../shortcuts-concept.md).
// No file access here: every action goes through the callbacks main.ts passes in.

export interface ShortcutActions {
  /** The ticket on a card, by file name; undefined for a card no longer loaded. */
  card(fileName: string): { state: string; priority: number } | undefined;
  newTicket(): void;
  refresh(): void;
  archive(): void;
  undo(): void;
  redo(): void;
  toggleSidebar(): void;
  sidebarFolded(): boolean;
  togglePriorityFilter(p: number): void;
  clearFilters(): void;
  cycleTheme(): void;
  open(fileName: string): void;
  openInObsidian(fileName: string): void;
  clone(fileName: string): void;
  remove(fileName: string): void;
  fold(fileName: string): void;
  unfold(fileName: string): void;
  move(fileName: string, state: string, priority: number, index: number): void;
  isMoving(): boolean;
}

const mac = /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = mac ? '⌘' : 'Ctrl+';
const ALT = mac ? '⌥' : 'Alt+';

/** What the overlay shows, by group: [keys, description]. Keep in step with onKey below and the panel keys in panel.ts. */
export const SHORTCUTS: [string, [string[], string][]][] = [
  ['Board', [
    [['?'], 'Show / hide this overlay'],
    [['N'], 'New ticket'],
    [['/'], 'Search'],
    [['Esc'], 'In search: clear it and go back to the board'],
    [['R'], 'Refresh'],
    [['A'], 'Archive done tickets older than 30 days (asks first)'],
    [['S'], 'Fold / unfold the sidebar'],
    [['⇧1', '⇧2', '⇧3'], 'Filter P0 / P1 / P2'],
    [['X'], 'Clear filters and search'],
    [['T'], 'Theme: light → dark → auto'],
    [[MOD + 'Z'], 'Undo the last change'],
    [[MOD + '⇧Z'], 'Redo'],
  ]],
  ['Move between cards', [
    [['K', 'J'], 'Previous / next card (or ↑ ↓)'],
    [['H', 'L'], 'Other column, same height (or ← →)'],
    [['Home', 'End'], 'First / last card in the column'],
    [['G'], 'First card on the board'],
  ]],
  ['Focused card', [
    [['Enter'], 'Open in the side panel (or O)'],
    [['F'], 'Fold its column one step: cards → one line → numbers'],
    [['⇧F'], 'Unfold its column one step'],
    [['C'], 'Clone'],
    [['D'], 'Delete (asks first; or ⌫)'],
    [['1', '2', '3'], 'Set priority P0 / P1 / P2'],
    [['⇧H', '⇧L'], 'Move to the other column (or ⇧← ⇧→)'],
    [['⇧K', '⇧J'], 'Move up / down (or ⇧↑ ⇧↓)'],
    [['Space'], 'Pick up; arrows move, Space drops, Esc cancels'],
    [['⇧O'], 'Open in Obsidian'],
  ]],
  ['Side panel (also while typing)', [
    [[MOD + '↵', MOD + 'S'], 'Save'],
    [['Esc'], 'Cancel (twice if unsaved)'],
    [[ALT + 'P'], 'Description preview'],
    [[ALT + 'D'], 'Pin / unpin the panel'],
    [[ALT + 'O'], 'Open in Obsidian'],
  ]],
];

const $ = (id: string) => document.getElementById(id)!;
const help = () => $('help-dialog') as HTMLDialogElement;
let back: HTMLElement | null = null;

function toggleHelp() {
  const d = help();
  if (d.open) return d.close();
  back = document.activeElement as HTMLElement | null;
  d.showModal();
}

function renderHelp() {
  const groups = SHORTCUTS.map(([name, rows]) => {
    const sec = document.createElement('section');
    const h = Object.assign(document.createElement('h3'), { textContent: name });
    const dl = document.createElement('dl');
    for (const [keys, text] of rows) {
      const dt = document.createElement('dt');
      for (const k of keys) dt.append(Object.assign(document.createElement('kbd'), { textContent: k }), ' ');
      dl.append(dt, Object.assign(document.createElement('dd'), { textContent: text }));
    }
    sec.append(h, dl);
    return sec;
  });
  $('help-groups').replaceChildren(...groups);
  $('help-legend').textContent = mac ? '⌘ Command · ⌥ Option · ⇧ Shift' : '⇧ Shift';
}

const DIRS: Record<string, 'up' | 'down' | 'left' | 'right'> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', k: 'up', j: 'down', h: 'left', l: 'right',
};

const columns = () => [...document.querySelectorAll<HTMLElement>('#board .column')];
const cardsOf = (col: Element) => [...col.querySelectorAll<HTMLElement>('.card')];
const sectionCount = (state: string, p: number) =>
  document.querySelectorAll(`#board ul.cards[data-state="${CSS.escape(state)}"][data-p="${p}"] .card`).length;

/** Focus moves between cards: up/down in the column, left/right to the same height in the next column with cards. */
function navigate(from: HTMLElement | null, dir: string) {
  const cols = columns();
  if (!from) return cardsOf(document.getElementById('board')!)[0]?.focus();
  const col = from.closest('.column')!;
  const list = cardsOf(col);
  const i = list.indexOf(from);
  if (dir === 'up') return list[Math.max(0, i - 1)].focus();
  if (dir === 'down') return list[Math.min(list.length - 1, i + 1)].focus();
  if (dir === 'home') return list[0].focus();
  if (dir === 'end') return list.at(-1)!.focus();
  const step = dir === 'left' ? -1 : 1;
  for (let c = cols.indexOf(col as HTMLElement) + step; c >= 0 && c < cols.length; c += step) {
    const l = cardsOf(cols[c]);
    if (l.length) return l[Math.min(i, l.length - 1)].focus();
  }
}

/** Shift+direction: the place a card goes, in the same terms as a keyboard move (section index without the card). */
export function target(
  states: string[], t: { state: string; priority: number }, index: number, dir: string, count: (state: string, p: number) => number,
): { state: string; priority: number; index: number } | undefined {
  const c = states.indexOf(t.state);
  const p = t.priority;
  if (dir === 'left' || dir === 'right') {
    const n = c + (dir === 'left' ? -1 : 1);
    if (n < 0 || n >= states.length) return;
    return { state: states[n], priority: p, index: Math.min(index, count(states[n], p)) };
  }
  const others = count(t.state, p) - 1;
  if (dir === 'up') {
    if (index > 0) return { state: t.state, priority: p, index: index - 1 };
    if (p > 0) return { state: t.state, priority: p - 1, index: count(t.state, p - 1) };
  } else {
    if (index < others) return { state: t.state, priority: p, index: index + 1 };
    if (p < 2) return { state: t.state, priority: p + 1, index: 0 };
  }
}

export function initShortcuts(a: ShortcutActions): void {
  renderHelp();
  $('help').onclick = toggleHelp;
  $('help-close').onclick = () => help().close();
  help().addEventListener('click', (e) => e.target === help() && help().close()); // the dark backdrop
  help().addEventListener('close', () => back?.focus());

  document.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if (e.key === '?' && !typing(t)) {
      e.preventDefault();
      return toggleHelp();
    }
    if (e.defaultPrevented || e.isComposing || document.querySelector('dialog[open]') || a.isMoving()) return;
    if (t.id === 'search' && e.key === 'Escape') {
      e.preventDefault();
      const s = t as HTMLInputElement;
      s.value = '';
      s.dispatchEvent(new Event('input', { bubbles: true }));
      return navigate(null, 'down');
    }
    if (typing(t) || t.closest('#panel') || e.altKey) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      return e.shiftKey ? a.redo() : a.undo();
    }
    if (e.metaKey || e.ctrlKey) return;

    const card = t.closest<HTMLElement>('.card') === t ? t : null;
    const file = card?.dataset.file;
    const ticket = file ? a.card(file) : undefined;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const digit = /^Digit[123]$/.test(e.code) ? Number(e.code[5]) - 1 : -1;
    const dir = DIRS[key];

    // '/' and '?' need Shift on a German keyboard, so they come before the Shift branches
    if (key === '/') {
      $('search').focus();
    } else if (digit >= 0 && e.shiftKey) a.togglePriorityFilter(digit);
    else if (digit >= 0 && file && ticket) {
      if (ticket.priority !== digit) a.move(file, ticket.state, digit, sectionCount(ticket.state, digit));
    } else if (dir && e.shiftKey && file && ticket) {
      const ul = card!.closest('ul')!;
      const index = [...ul.querySelectorAll('.card')].indexOf(card!);
      const states = columns().map((c) => c.dataset.state!);
      const to = target(states, ticket, index, dir, sectionCount);
      if (to) a.move(file, to.state, to.priority, to.index);
    } else if (e.shiftKey && key === 'f' && file) a.unfold(file);
    else if (e.shiftKey && key === 'o' && file) a.openInObsidian(file);
    else if (e.shiftKey) return;
    else if (dir) navigate(card, dir);
    else if ((key === 'Home' || key === 'End') && card) navigate(card, key.toLowerCase());
    else if (key === 'g') navigate(null, 'down');
    else if (key === 'n') a.newTicket();
    else if (key === 'r') a.refresh();
    else if (key === 'a') a.archive();
    else if (key === 's') a.toggleSidebar();
    else if (key === 'x') a.clearFilters();
    else if (key === 't') a.cycleTheme();
    else if (!file) return;
    else if (key === 'o') a.open(file);
    else if (key === 'f') a.fold(file);
    else if (key === 'c') a.clone(file);
    else if (key === 'd' || key === 'Delete' || key === 'Backspace') a.remove(file);
    else return;
    e.preventDefault();
  });
}

/** Single keys type text in fields; checkboxes and radio buttons are not typing. */
const typing = (t: HTMLElement) =>
  t.isContentEditable || t.matches('textarea, select, input:not([type=checkbox]):not([type=radio])');
