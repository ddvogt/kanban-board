import { focusCard, isMoving, PRIORITY_NAMES, renderBoard } from './board';
import { numbered, references, renameReference } from './attachments';
import { apply, net, type Entry } from './history';
import { isActive, matches, NO_FILTER, type Filter } from './filter';
import { baseName, byCreated, findAttachment, folderOf, inMonth, nameKey } from './months';
import { placeBetween, renumber, sortTickets } from './order';
import { openPanel, type FormValues, type SaveResult } from './panel';
import { initShortcuts } from './shortcuts';
import { versionLabel } from './version';
import { loadSettings, oldBacklogPriority, withLastTicketNumber, withMergedBacklog, type Settings } from './settings';
import {
  fileNameFor, isPriorityTag, newTicketText, nextNumber, parseTicket, setFields, withPriority, type Loaded, type Ticket,
} from './ticket';
import { RemoteVault } from './remote-vault';
import { ARCHIVE, pickVault, rememberedVault, reopen, SETTINGS_PATH, TRASH, Vault, type VaultLike } from './vault';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

let vault: VaultLike;
let settings: Settings;
let settingsText = '';
let tickets: Ticket[] = [];
let problems: Loaded[] = [];
let busy = false;
let pendingRefresh = false;
let filter: Filter = { ...NO_FILTER };
/** Fold level chosen by the user, by column state; unset = the default: the last column one line per card (FR-031). */
/** Phone width (feature 002, contracts/phone-ui.md): carousel columns, full cards, "⋯" menu. */
const phone = matchMedia('(max-width: 700px)');
const FOLDS_KEY = 'kanban-board.folds';
let folds: Record<string, number> = {};
try {
  folds = JSON.parse(localStorage.getItem(FOLDS_KEY) ?? '{}') ?? {};
} catch {}
const level = (ci: number) => {
  if (phone.matches) return 0; // a phone shows one full column at a time
  const v = folds[settings.columns[ci].state];
  return v === 0 || v === 1 || v === 2 ? v : ci === settings.columns.length - 1 ? 1 : 0;
};
const SORT_KEY = 'kanban-board.backlog-sort';
let backlogSort: 'asc' | 'desc' | null = null;
try {
  const v = localStorage.getItem(SORT_KEY);
  backlogSort = v === 'asc' || v === 'desc' ? v : null;
} catch {}
function cycleSort() {
  backlogSort = backlogSort === null ? 'asc' : backlogSort === 'asc' ? 'desc' : null;
  try {
    if (backlogSort) localStorage.setItem(SORT_KEY, backlogSort);
    else localStorage.removeItem(SORT_KEY);
  } catch {} // browser storage is only a convenience
  render();
  document.querySelector<HTMLElement>('#board .sort-col')?.focus(); // the render replaced the button
}
function fold(ci: number, step: 1 | -1) {
  folds[settings.columns[ci].state] = Math.min(2, Math.max(0, level(ci) + step));
  try {
    localStorage.setItem(FOLDS_KEY, JSON.stringify(folds));
  } catch {}
  render();
}

const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const path = (t: Ticket) => `${settings.ticketFolder}/${t.fileName}`;
/** How messages name a file: its path in the ticket folder, or in the vault when it lies elsewhere. */
const inFolder = (p: string) => (p.startsWith(`${settings.ticketFolder}/`) ? p.slice(settings.ticketFolder.length + 1) : p);
const shown = (t: Ticket) => matches(t, filter);

let showing = 0;
/** Shows one screen; the one shown before fades out first, unless reduced motion is requested. */
function show(screen: 'unsupported' | 'open' | 'error' | 'board') {
  const n = ++showing;
  const swap = () => {
    for (const s of ['unsupported', 'open', 'error', 'board']) $(`screen-${s}`).hidden = s !== screen;
  };
  const from = document.querySelector<HTMLElement>('#app > section:not([hidden])');
  if (!from || from.id === `screen-${screen}` || !matchMedia('(prefers-reduced-motion: no-preference)').matches) return swap();
  const fade = from.animate([{ opacity: 0 }], { duration: 250, easing: 'ease-in', fill: 'forwards' });
  void fade.finished.then(() => {
    if (n === showing) swap(); // a later show() wins
    fade.cancel();
  }, () => {});
}

const MESSAGE_MS = 6000;

export function showMessage(text: string, undo?: () => void): void {
  const div = Object.assign(document.createElement('div'), { className: undo ? 'message info' : 'message' });
  // slides out (board.css), then goes; reduced motion has no animation to wait for
  const leave = () => {
    clearTimeout(timer);
    div.classList.add('out');
    setTimeout(() => div.remove(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300);
  };
  const close = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Dismiss' });
  close.onclick = leave;
  div.append(text);
  if (undo) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Undo' });
    b.onclick = () => {
      leave();
      undo();
    };
    div.append(b);
  }
  div.append(close);
  // vanishes after MESSAGE_MS; hovering or focusing it holds it (WCAG 2.2.1), leaving restarts the rest
  let left = MESSAGE_MS;
  let at = Date.now();
  let timer = setTimeout(leave, left);
  const hold = () => {
    clearTimeout(timer);
    left -= Date.now() - at;
    at = Date.now();
  };
  const go = () => {
    if (div.matches(':hover, :focus-within')) return;
    at = Date.now();
    timer = setTimeout(leave, Math.max(left, 1500));
  };
  div.addEventListener('mouseenter', hold);
  div.addEventListener('focusin', hold);
  div.addEventListener('mouseleave', go);
  div.addEventListener('focusout', () => setTimeout(go));
  $('messages').append(div);
}

const announce = (text: string) => ($('live').textContent = text);

function setBusy(b: boolean) {
  busy = b;
  if (!b && pendingRefresh) {
    pendingRefresh = false;
    void refresh();
  }
}

async function start() {
  if (HOSTED) return startHosted();
  if (!window.showDirectoryPicker) return show('unsupported');
  const note = $('open-message');
  const remembered = await rememberedVault();
  $('open-vault').onclick = switchVault;
  // the last vault opens by itself while the browser still grants access; otherwise one click (Reopen)
  if (remembered && (await remembered.queryPermission({ mode: 'readwrite' }).catch(() => 'denied')) === 'granted')
    return open(remembered);
  show('open');
  const reopenBtn = $<HTMLButtonElement>('reopen');
  if (remembered) {
    reopenBtn.hidden = false;
    reopenBtn.textContent = `Reopen ${remembered.name}`;
    $('pick').textContent = 'Select another vault';
    reopenBtn.onclick = async () => {
      if (await reopen(remembered).catch(() => false)) return open(remembered);
      note.textContent = 'Access to the folder was not granted. The board cannot open it without access.';
    };
  }
  $('pick').onclick = async () => {
    try {
      await open(await pickVault());
    } catch (e) {
      note.textContent =
        (e as Error).name === 'AbortError' ? 'No folder was selected.' : `The folder could not be opened: ${(e as Error).message}`;
    }
  };
}

/** The header's folder button: picks another vault; an open ticket is closed first, or kept when it has unsaved changes. */
async function switchVault() {
  if ($('panel').classList.contains('open')) $('panel-cancel').click();
  if ($('panel').classList.contains('open')) return; // the panel now asks to discard the changes
  try {
    await open(await pickVault());
  } catch (e) {
    if ((e as Error).name !== 'AbortError') showMessage(`The folder could not be opened: ${(e as Error).message}`);
  }
}

/** Hosted build (feature 002): the server has the vault mounted, so there is no folder to pick. */
async function startHosted() {
  document.getElementById('open-vault')?.remove(); // no folder to pick
  $('retry').onclick = () => void startHosted();
  try {
    const r = await fetch('api/health');
    const h = await r.json();
    if (h.vault !== 'ok') throw new Error(`the vault folder cannot be read: ${h.error ?? r.status}`);
    await use(new RemoteVault(h.vaultName));
  } catch (e) {
    $('error-text').textContent = `The board cannot reach the vault (${(e as Error).message}). Check the connection and press Retry.`;
    show('error');
  }
}

async function open(handle: FileSystemDirectoryHandle) {
  await use(new Vault(handle));
}

async function use(v: VaultLike) {
  vault = v;
  done.length = 0;
  undone = [];
  renderUndo();
  // a filter of the vault before could hide everything here, with no box of its own to untick
  filter = { ...NO_FILTER };
  $<HTMLInputElement>('search').value = '';
  $('vault-name').textContent = v.name;
  $('retry').onclick = () => void load();
  await load();
}

async function load() {
  try {
    const r = await loadSettings(vault);
    if (!r.ok) {
      $('error-text').textContent = `${SETTINGS_PATH}: ${r.error}. The file was not changed; fix it in Obsidian and press Retry.`;
      return show('error');
    }
    settings = r.settings;
    settingsText = r.text;
    vault.setTicketFolder(settings.ticketFolder);
    const loaded = await readFolder(settings.ticketFolder);
    tickets = loaded.flatMap((l) => (l.kind === 'ok' ? [l.ticket] : []));
    problems = loaded.filter((l) => l.kind !== 'ok');
    show('board');
    render();
  } catch (e) {
    showMessage(`The vault could not be read: ${(e as Error).message}`);
  }
}

const readFolder = async (folder: string) =>
  Promise.all((await vault.list(folder)).map(async (name) => parseTicket(name, (await vault.read(`${folder}/${name}`)) ?? '', settings)));

async function refresh() {
  if (!vault) return;
  if (busy) {
    pendingRefresh = true;
    return;
  }
  await load();
}

/** Tickets still in a Backlog P0/P1/P2 state of the first layout, shown or listed as unknown state. */
const oldBacklogTickets = () =>
  [...tickets, ...problems.flatMap((p) => (p.kind === 'unknown-state' ? [p.ticket] : []))].filter(
    (t) => oldBacklogPriority(t.state) !== undefined,
  );
const hasOldColumns = () => settings.columns.some((c) => oldBacklogPriority(c.state) !== undefined);

function render() {
  $('merge-backlog').hidden = !hasOldColumns() && !oldBacklogTickets().length;
  renderBoard($('board'), $('problems'), {
    settings, tickets, problems, today: today(), shown, filtering: isActive(filter),
    level, backlogSort, onSort: cycleSort,
    onFold: (ci, step) => {
      fold(ci, step);
      // keep focus on a fold control of the same column, which the render replaced
      const h = document.querySelectorAll('#board .column > h2')[ci];
      (h?.querySelector<HTMLElement>(`.fold-col[aria-label^="${step > 0 ? 'Fold' : 'Unfold'}"]`) ?? h?.querySelector<HTMLElement>('.fold-col'))?.focus();
    },
    onMove: move, onOpen: (t) => edit(t), onClone: (t) => edit(undefined, t), onDelete: confirmDelete, setBusy, announce,
  });
  renderDots();
  renderFilters();
}

// --- phone: one dot per column under the carousel; the one in view is current ---
function renderDots() {
  const n = settings.columns.length;
  $('dots').replaceChildren(...settings.columns.map((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', `Column ${i + 1} of ${n}: ${c.name}`);
    b.onclick = () => document.querySelectorAll('#board .column')[i]?.scrollIntoView({ inline: 'center', block: 'nearest' });
    return b;
  }));
  syncDots();
}
function syncDots() {
  const board = $('board');
  const cols = [...board.querySelectorAll<HTMLElement>('.column')];
  const mid = board.scrollLeft + board.clientWidth / 2;
  const current = cols.findIndex((c) => c.offsetLeft <= mid && mid < c.offsetLeft + c.offsetWidth + 12);
  $('dots').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-current', String(i === Math.max(0, current))));
}
$('board').addEventListener('scroll', syncDots, { passive: true });
// Archive and Theme live in the "⋯" menu on a phone, in the header otherwise
function placeMore() {
  if (phone.matches) {
    $('more-body').append($('purge'), $('theme'));
    $('refresh').before($('sidebar-fold')); // a folded sidebar strip would cost a whole row on a phone
  } else {
    $('more').before($('purge'), $('theme'));
    $('sidebar').prepend($('sidebar-fold'));
  }
}
placeMore();
phone.addEventListener('change', () => {
  placeMore();
  if (settings) render();
});

// --- sidebar: search, filters, fold (FR-033, FR-034) ---

function renderFilters() {
  const option = (label: string, count: number, checked: boolean, onChange: (on: boolean) => void) => {
    const l = document.createElement('label');
    const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked });
    box.onchange = () => onChange(box.checked);
    l.append(box, ` ${label} `, Object.assign(document.createElement('span'), { className: 'count', textContent: String(count) }));
    return l;
  };
  const toggle = <T>(list: T[], v: T, on: boolean) => (on ? [...list, v] : list.filter((x) => x !== v));
  $('filter-priority').querySelector('.options')!.replaceChildren(
    ...[0, 1, 2].map((p) =>
      option(PRIORITY_NAMES[p], tickets.filter((t) => t.priority === p).length, filter.priorities.includes(p), (on) => {
        filter = { ...filter, priorities: toggle(filter.priorities, p, on) };
        render();
      }),
    ),
  );
  const requesters = [...new Set(tickets.map((t) => t.requester).filter(Boolean))].sort();
  $('filter-requester').querySelector('.options')!.replaceChildren(
    ...requesters.map((r) =>
      option(r, tickets.filter((t) => t.requester === r).length, filter.requesters.includes(r), (on) => {
        filter = { ...filter, requesters: toggle(filter.requesters, r, on) };
        render();
      }),
    ),
  );
  const tags = [...new Set(tickets.flatMap((t) => t.tags.filter((g) => !isPriorityTag(g))))].sort();
  $('filter-tags').querySelector('.options')!.replaceChildren(
    ...tags.map((g) =>
      option(g, tickets.filter((t) => t.tags.includes(g)).length, filter.tags.includes(g), (on) => {
        filter = { ...filter, tags: toggle(filter.tags, g, on) };
        render();
      }),
    ),
  );
  $('clear-filters').hidden = !isActive(filter);
}

$<HTMLInputElement>('search').oninput = (e) => {
  filter = { ...filter, text: (e.target as HTMLInputElement).value };
  render();
};
function clearFilters() {
  filter = { ...NO_FILTER };
  $<HTMLInputElement>('search').value = '';
  render();
}
$('clear-filters').onclick = () => {
  clearFilters();
  $('search').focus();
};

const SIDEBAR_KEY = 'kanban-board.sidebar';
function setSidebar(folded: boolean) {
  $('sidebar').classList.toggle('folded', folded);
  const btn = $('sidebar-fold');
  btn.textContent = folded ? '»' : '«';
  btn.setAttribute('aria-label', folded ? 'Unfold sidebar' : 'Fold sidebar');
  btn.setAttribute('aria-expanded', String(!folded));
  try {
    localStorage.setItem(SIDEBAR_KEY, folded ? 'folded' : 'open');
  } catch {} // browser storage is only a convenience (constitution I)
}
$('sidebar-fold').onclick = () => setSidebar(!$('sidebar').classList.contains('folded'));
try {
  const kept = localStorage.getItem(SIDEBAR_KEY);
  setSidebar(kept ? kept === 'folded' : phone.matches); // folded by default on a phone
} catch {
  setSidebar(phone.matches);
}

// --- theme: Light / Dark / Auto, as in money-tracker; Auto = no data-theme, the CSS follows the device ---
const THEME_KEY = 'kanban-board.theme';
const themeInput = (v: string) => document.querySelector<HTMLInputElement>(`#theme input[value="${v}"]`)!;
themeInput(document.documentElement.dataset.theme ?? 'auto').checked = true;
$('theme').onchange = (e) => {
  const v = (e.target as HTMLInputElement).value;
  if (v === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = v;
  try {
    if (v === 'auto') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, v);
  } catch {} // nowhere to remember it; the choice holds for this visit
};

// --- writes ---

/** Looks the ticket up again when its turn comes: an action before it may have re-read the vault. */
// shortcut: the index still counts the cards shown when the user acted; pass the neighbours instead if quick moves on a slow vault land one off.
const move = (t: Ticket, ...a: Tail<Parameters<typeof moveNow>>) =>
  recorded(async () => {
    const now = byFile(t.fileName);
    if (now) await moveNow(now, ...a);
  });
type Tail<A extends unknown[]> = A extends [unknown, ...infer R] ? R : never;
async function moveNow(t: Ticket, state: string, p: number, index: number, keyboard: boolean) {
  const inSection = (x: Ticket) => x.state === state && x.priority === p;
  // a sorted Backlog section places cards by due date: moving within it changes nothing (FR-044)
  if (backlogSort && state === 'backlog' && t.state === state && t.priority === p) return;
  const visible = sortTickets(tickets.filter((x) => inSection(x) && shown(x)));
  if (t.state === state && t.priority === p && visible.indexOf(t) === index) return;
  const col = visible.filter((x) => x !== t);
  const prev = col[index - 1];
  const next = col[index];
  const unordered = (prev && prev.order === undefined) || (next && next.order === undefined);
  const pos = unordered ? 'renumber' : placeBetween(prev?.order, next?.order);
  const own = (): Record<string, unknown> => ({
    ...(t.state !== state ? { state } : {}),
    ...(t.priority !== p ? { tags: withPriority(t.tags, p) } : {}),
  });

  const writes: Write[] = [];
  if (pos === 'renumber') {
    // the whole section, hidden cards included, keeps its order; t goes right after prev (FR-035)
    const full = sortTickets(tickets.filter((x) => inSection(x) && x !== t));
    full.splice(prev ? full.indexOf(prev) + 1 : next ? full.indexOf(next) : full.length, 0, t);
    const nums = renumber(full.length);
    full.forEach((x, i) => {
      const ch: Record<string, unknown> = x === t ? own() : {};
      if (x.order !== nums[i]) ch.order = nums[i];
      if (Object.keys(ch).length) writes.push([x, ch]);
    });
  } else writes.push([t, { ...own(), order: pos }]);

  await writeAll(writes, 'the move was not saved');
  await refresh();
  if (keyboard) focusCard(t.fileName);
}

type Write = [Ticket, Record<string, unknown>];
/** Checks every file first, so a group of writes lands completely or not at all; false if one failed. */
async function writeAll(writes: Write[], notSaved: string): Promise<boolean> {
  try {
    for (const [x] of writes)
      if ((await vault.read(path(x))) !== x.loadedText) {
        showMessage(`${x.fileName} was changed in Obsidian; ${notSaved}.`);
        return false;
      }
    for (const [x, ch] of writes) {
      const r = await vault.writeIfUnchanged(path(x), x.loadedText, setFields(x.loadedText, ch));
      if (!r.ok) {
        showMessage(`${x.fileName} was changed in Obsidian; ${notSaved}.`);
        return false;
      }
    }
    return true;
  } catch (e) {
    showMessage(`${notSaved} (${(e as Error).message}).`);
    return false;
  }
}

/** One-time move from the first layout: tickets first, settings last, so a failure can simply be retried (FR-036). */
async function mergeBacklog() {
  const writes = oldBacklogTickets().map((t): Write => [t, { state: 'backlog', tags: withPriority(t.tags, oldBacklogPriority(t.state)!) }]);
  if ((await writeAll(writes, 'the backlog columns were not merged')) && hasOldColumns()) {
    const r = await vault.writeIfUnchanged(SETTINGS_PATH, settingsText, withMergedBacklog(settingsText)).catch((e) => {
      showMessage(`${SETTINGS_PATH}: the backlog columns were not merged (${(e as Error).message}).`);
      return { ok: true } as const;
    });
    if (!r.ok) showMessage(`${SETTINGS_PATH} was changed elsewhere; the backlog columns were not merged.`);
  }
  await refresh();
}
$('merge-backlog-run').onclick = () => void mergeBacklog();

// --- undo / redo of the board's own changes (FR-042) ---

const done: Entry[][] = [];
let undone: Entry[][] = [];
function renderUndo() {
  $<HTMLButtonElement>('undo').disabled = !done.length;
  $<HTMLButtonElement>('redo').disabled = !undone.length;
}
/** Only the newest message's Undo stays: it undoes the top of the history. */
const dropOldUndo = () =>
  document.querySelectorAll('#messages .message.info button').forEach((b) => b.textContent === 'Undo' && b.remove());

let queue: Promise<unknown> = Promise.resolve();
/** Runs the actions that write one after the other: two at once would share a journal and see each other's writes as outside changes. */
function queued<T>(run: () => Promise<T>): Promise<T> {
  const turn = queue.then(run);
  queue = turn.catch(() => {});
  return turn;
}

/** Runs one board action and records the files it changed as one undo step. */
const recorded = <T>(run: () => Promise<T>): Promise<T> =>
  queued(async () => {
    dropOldUndo();
    vault.journal = [];
    try {
      return await run();
    } finally {
      const changes = net(vault.journal ?? []);
      vault.journal = null;
      if (changes.length) {
        done.push(changes);
        undone = [];
      }
      renderUndo();
    }
  });

const step = (which: 'undo' | 'redo') => queued(() => stepNow(which));
async function stepNow(which: 'undo' | 'redo') {
  const [from, to] = which === 'undo' ? [done, undone] : [undone, done];
  const changes = from.at(-1);
  if (!changes || busy) return;
  dropOldUndo();
  try {
    const { stale, stayed } = await apply(vault, changes, which === 'undo' ? 'before' : 'after', (moves) =>
      inUse(moves.map((m) => baseName(m.from)), moves[0].to.startsWith(`${TRASH}/`)),
    );
    if (stayed.length) showMessage(`${stayed.join(', ')} could not be moved.`);
    if (stale.length) showMessage(`${stale.map(inFolder).join(', ')} changed since; nothing was ${which === 'undo' ? 'undone' : 'redone'}.`);
    else to.push(from.pop()!);
  } catch (e) {
    showMessage(`The ${which} did not finish (${(e as Error).message}).`);
  }
  renderUndo();
  await refresh();
}
$('undo').onclick = () => void step('undo');
$('redo').onclick = () => void step('redo');

// --- delete: confirm, move the file to Obsidian's vault trash, offer Undo (constitution III) ---

const ticketName = (t: Ticket) => (t.id !== undefined ? `#${t.id} ` : '') + t.title;

/** The delete dialog, also used to confirm archiving; run happens only on its danger button. */
function ask(title: string, text: string, verb: string, run: () => Promise<void>) {
  const d = $<HTMLDialogElement>('delete-dialog');
  $('delete-title').textContent = title;
  $('delete-text').textContent = text;
  d.querySelector('button.danger')!.textContent = verb;
  d.returnValue = '';
  setBusy(true);
  d.onclose = async () => {
    if (d.returnValue === 'delete') await run();
    setBusy(false);
  };
  d.showModal();
}

function confirmDelete(t: Ticket) {
  ask('Delete ticket?', `${ticketName(t)} will be moved to the vault's trash (${TRASH}).`, 'Delete', () => recorded(() => remove(t)));
}

/** Copies the ticket into folder under a free name, then deletes the original; null if it changed in Obsidian. */
async function moveOut(t: Ticket, folder: string): Promise<string | null> {
  const first = `${folder}/${folder === ARCHIVE ? inMonth(t.created, baseName(t.fileName)) : baseName(t.fileName)}`;
  let to = first;
  for (let n = 1; !(await vault.createNew(to, t.loadedText)); n++) to = numbered(first, n);
  if ((await vault.removeIfUnchanged(path(t), t.loadedText)).ok) return to;
  await vault.removeIfUnchanged(to, t.loadedText);
  return null;
}

/** The names that a ticket in the ticket folder refers to; for a delete, archived tickets count too. */
async function inUse(names: string[], deleting: boolean): Promise<Set<string>> {
  const used = new Set<string>();
  for (const folder of [settings.ticketFolder, ...(deleting ? [ARCHIVE] : [])])
    for (const text of await Promise.all((await vault.list(folder)).map((file) => vault.read(`${folder}/${file}`)))) {
      if (text === null) continue;
      // any mention counts, so paths, Markdown links and unreadable tickets do too; at worst a file stays
      for (const n of names) if (text.includes(n) || text.includes(encodeURI(n))) used.add(n);
    }
  return used;
}

const attachmentsOf = (list: Ticket[]) => [...new Set(list.flatMap((t) => references(t.loadedText)))];

/** Moves the named files of these tickets that no ticket uses any more to the trash or the archive; `note` is the sentence about those that could not go. */
async function moveAttachments(of: Ticket[], names: string[], folder: string): Promise<{ moved: string[]; note: string }> {
  const moved: string[] = [];
  const stayed: string[] = [];
  if (!names.length) return { moved, note: '' };
  const owners = [...of].sort(byCreated);
  try {
    const used = await inUse(names, folder === TRASH);
    const here = await vault.listAttachments(settings.ticketFolder);
    const archived = folder === ARCHIVE ? new Set((await vault.listAttachments(ARCHIVE)).map(nameKey)) : null;
    for (const n of names) {
      const owner = owners.find((t) => references(t.loadedText).includes(n))!;
      const file = findAttachment(n, owner.fileName, here);
      if (used.has(n) || !file) continue; // not there at all: nothing to say
      const from = `${settings.ticketFolder}/${file}`;
      const to = `${folder}/${archived ? inMonth(owner.created, baseName(file)) : baseName(file)}`;
      try {
        // in the trash any free name will do; in the archive the tickets find the file by its name
        let ok = !archived?.has(nameKey(file)) && (await vault.moveAttachment(from, to));
        for (let i = 1; !ok && !archived && (await vault.readAttachment(from)); i++) ok = await vault.moveAttachment(from, numbered(to, i));
        if (ok) moved.push(n);
        else if (await vault.readAttachment(from)) stayed.push(n);
      } catch {
        stayed.push(n);
      }
    }
  } catch {
    stayed.push(...names); // the vault cannot be listed: nothing moved
  }
  return { moved, note: stayed.length ? ` ${stayed.join(', ')} stayed in the ticket folder.` : '' };
}

async function remove(t: Ticket) {
  try {
    const trashed = await moveOut(t, TRASH);
    if (!trashed) showMessage(`${t.fileName} was changed in Obsidian; it was not deleted.`);
    else showMessage(`Deleted ${ticketName(t)}.${(await moveAttachments([t], attachmentsOf([t]), TRASH)).note}`, () => void step('undo'));
  } catch (e) {
    showMessage(`${t.fileName} was not deleted (${(e as Error).message}).`);
  }
  await refresh();
}

// --- purge: done tickets untouched for over 30 days go to the vault's Archive folder ---

const PURGE_DAYS = 30;
async function confirmPurge() {
  const done = settings.columns.at(-1)!.state;
  const cutoff = Date.now() - PURGE_DAYS * 86400000;
  const old: Ticket[] = [];
  try {
    // shortcut: "done since" is the file's last change, so an edit in Done restarts the 30 days. Record a done date on move if that bites.
    for (const t of tickets) if (t.state === done && (await vault.modified(path(t))) < cutoff) old.push(t);
  } catch (e) {
    return showMessage(`The tickets could not be checked (${(e as Error).message}).`);
  }
  if (!old.length) return showMessage(`No ticket has been done for longer than ${PURGE_DAYS} days.`);
  const n = old.length === 1 ? '1 ticket' : `${old.length} tickets`;
  ask(
    'Archive done tickets?',
    `${n} done for longer than ${PURGE_DAYS} days will be moved to the vault's ${ARCHIVE} folder: ${old.map(ticketName).join(', ')}.`,
    'Archive',
    () => recorded(() => archive(old)),
  );
}

async function archive(old: Ticket[]) {
  const gone: Ticket[] = [];
  for (const t of old) {
    try {
      if (await moveOut(t, ARCHIVE)) gone.push(t);
    } catch {} // counted as skipped below
  }
  const moved = gone.length;
  const skipped = old.length - moved;
  const { note } = await moveAttachments(gone, attachmentsOf(gone), ARCHIVE);
  showMessage(
    `Archived ${moved} of ${old.length} tickets.` + (skipped ? ` ${skipped} changed in Obsidian or could not be moved.` : '') + note,
    moved ? () => void step('undo') : undefined,
  );
  await refresh();
}
$('purge').onclick = () => void confirmPurge();

const obsidianUrl = (t: Ticket) =>
  `obsidian://open?vault=${encodeURIComponent(vault.name)}&file=${encodeURIComponent(path(t).replace(/\.md$/, ''))}`;

function edit(t?: Ticket, copyOf?: Ticket) {
  setBusy(true);
  let theirs: Ticket | undefined; // the version Obsidian saved meanwhile, which "Save anyway" replaces
  openPanel({
    ticket: t,
    copyOf,
    path: t && path(t),
    settings,
    today: today(),
    requesters: [...new Set(tickets.map((x) => x.requester).filter(Boolean))].sort(),
    tags: [...new Set(tickets.flatMap((x) => x.tags.filter((g) => !isPriorityTag(g))))].sort(),
    obsidianUrl: t && obsidianUrl(t),
    onClone: t && (() => edit(undefined, t)),
    onDelete: t && (() => confirmDelete(t)),
    onSave: (v, anyway) =>
      recorded(async () => {
        if (!t) return create(v);
        const r = await saveEdit((anyway && theirs) || t, v);
        if (typeof r === 'string') return r;
        pendingRefresh = true; // the board shows the Obsidian version once the panel closes
        theirs = r.theirs;
        return theirs ? 'changed' : 'gone';
      }),
    readAttachment: async (name) => {
      const file = findAttachment(name, (t ?? copyOf)?.fileName ?? '', await vault.listAttachments(settings.ticketFolder));
      const bytes = file ? await vault.readAttachment(`${settings.ticketFolder}/${file}`) : null;
      return bytes && new Blob([bytes]);
    },
    onClose: () => setBusy(false),
  });
}

/** Stores the pasted files the description still refers to beside that ticket; a name taken in any month gets a number, in the description too. */
async function storeFiles(v: FormValues, ticketFile: string) {
  if (!references(v.body).some((n) => v.files.has(n))) return;
  await vault.list(settings.ticketFolder); // makes the hosted board fetch other devices' changes first
  const taken = new Set((await vault.listAttachments(settings.ticketFolder)).map(nameKey));
  const folder = `${settings.ticketFolder}/${folderOf(ticketFile)}`;
  for (const name of references(v.body)) {
    const file = v.files.get(name);
    if (!file) continue;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const others = references(v.body).filter((x) => x !== name);
    let to = name;
    for (let n = 1; others.includes(to) || taken.has(nameKey(to)) || !(await vault.createAttachment(folder + to, bytes)); n++) to = numbered(name, n);
    taken.add(nameKey(to));
    v.body = renameReference(v.body, name, to);
    v.files.delete(name); // a second try does not store it again
  }
}

async function create(v: FormValues): Promise<SaveResult> {
  try {
    const fileFor = (n: number) => inMonth(v.created, fileNameFor(n, v.title));
    await storeFiles(v, fileFor(0));
    let id = nextNumber(settings, tickets);
    // shortcut: goes after every ordered card; hand-written cards without `order` still sort after it. Upgrade if that matters.
    const section = tickets.filter((x) => x.state === v.state && x.priority === v.priority);
    const order = Math.max(0, ...section.map((x) => x.order ?? 0)) + 1000;
    const text = (n: number) => newTicketText({ ...v, tags: withPriority(v.tags, v.priority), id: n, order });
    // links find a ticket by its name, so the name must be free in every month
    const taken = new Set((await vault.list(settings.ticketFolder)).map(nameKey));
    while (taken.has(nameKey(fileFor(id))) || !(await vault.createNew(`${settings.ticketFolder}/${fileFor(id)}`, text(id)))) id++;
    const r = await vault.writeIfUnchanged(SETTINGS_PATH, settingsText, withLastTicketNumber(settingsText, id));
    // shortcut: if this fails and ticket #id is deleted before the next create, #id can be issued again. Retry the counter write on load if it happens.
    if (!r.ok) showMessage(`${SETTINGS_PATH} was changed elsewhere; the ticket counter was not updated.`);
  } catch (e) {
    $('panel-message').textContent = `The ticket was not saved: ${(e as Error).message}`;
    return 'failed';
  }
  await refresh();
  return 'saved';
}

/** Writes what differs from t. `theirs` = the file no longer is t: its version now, or undefined if it is gone or unreadable. */
async function saveEdit(t: Ticket, v: FormValues): Promise<SaveResult | { theirs?: Ticket }> {
  const refuse = (current: string | null) => {
    const now = current === null ? null : parseTicket(t.fileName, current, settings);
    const theirs = now && now.kind !== 'unreadable' ? now.ticket : undefined;
    $('panel-message').textContent = theirs
      ? `${t.fileName} was changed in Obsidian; your edit is not saved. "Save anyway" replaces that version with yours.`
      : now
        ? `${t.fileName} was changed in Obsidian and its properties cannot be read; your edit is not saved.`
        : `${t.fileName} is no longer in the ticket folder; your edit is not saved.`;
    return { theirs };
  };
  const ch: Record<string, unknown> = {};
  if (v.title !== t.title) ch.title = v.title;
  if (v.requester !== t.requester) ch.requester = v.requester;
  if (v.due !== t.due) ch.due = v.due;
  if (v.created !== t.created) ch.created = v.created;
  if (v.state !== t.state) ch.state = v.state;
  const plain = t.tags.filter((x) => !isPriorityTag(x));
  if (v.priority !== t.priority) ch.tags = withPriority(v.tags, v.priority);
  else if (v.tags.join('\n') !== plain.join('\n'))
    // keep a hand-written ticket without a priority tag untagged (data-model "Priority")
    ch.tags = t.tags.some(isPriorityTag) ? withPriority(v.tags, v.priority) : v.tags;
  const bodyChanged = v.body !== t.body.replace(/\r\n/g, '\n');
  if (!Object.keys(ch).length && !bodyChanged) return 'saved';
  try {
    if (references(v.body).some((n) => v.files.has(n))) {
      // a save that will be refused stores no files; listing makes the hosted board fetch other devices' changes first
      await vault.list(settings.ticketFolder);
      const now = await vault.read(path(t));
      if (now !== t.loadedText) return refuse(now);
      await storeFiles(v, t.fileName);
    }
    const r = await vault.writeIfUnchanged(path(t), t.loadedText, setFields(t.loadedText, ch, bodyChanged ? v.body : undefined));
    if (!r.ok) return refuse(r.current);
    // a file whose reference this edit removed goes to the trash, unless something still uses it
    const kept = references(v.body);
    const { moved, note } = await moveAttachments([t], attachmentsOf([t]).filter((n) => !kept.includes(n)), TRASH);
    const said = (moved.length ? `${moved.join(', ')} ${moved.length > 1 ? 'were' : 'was'} moved to the vault's trash.` : '') + note;
    if (said) showMessage(said.trim(), () => void step('undo'));
  } catch (e) {
    $('panel-message').textContent = `Not saved: ${(e as Error).message}`;
    return 'failed';
  }
  await refresh();
  return 'saved';
}

$('new-ticket').onclick = () => edit();

const byFile = (f: string) => tickets.find((t) => t.fileName === f);
/** Runs fn with the ticket on that card; a card gone since the last render does nothing. */
const withTicket = (fn: (t: Ticket) => void) => (f: string) => {
  const t = byFile(f);
  if (t) fn(t);
};
const columnIndex = (t: Ticket) => settings.columns.findIndex((c) => c.state === t.state);
// the release this page was built as (feature 005), beside the vault name in every mode
const release = versionLabel(VERSION);
$('version').textContent = release.text;
$('version').setAttribute('aria-label', release.label);

initShortcuts({
  card: byFile,
  newTicket: () => edit(),
  refresh: () => void refresh(),
  archive: () => void confirmPurge(),
  undo: () => void step('undo'),
  redo: () => void step('redo'),
  toggleSidebar: () => setSidebar(!$('sidebar').classList.contains('folded')),
  sidebarFolded: () => $('sidebar').classList.contains('folded'),
  togglePriorityFilter: (p) => {
    const on = filter.priorities.includes(p);
    filter = { ...filter, priorities: on ? filter.priorities.filter((x) => x !== p) : [...filter.priorities, p] };
    render();
  },
  clearFilters,
  cycleTheme: () => {
    const now = document.documentElement.dataset.theme ?? 'auto';
    themeInput({ light: 'dark', dark: 'auto', auto: 'light' }[now] ?? 'light').click();
  },
  open: withTicket((t) => edit(t)),
  openInObsidian: withTicket((t) => (location.href = obsidianUrl(t))),
  clone: withTicket((t) => edit(undefined, t)),
  remove: withTicket(confirmDelete),
  fold: withTicket((t) => {
    fold(columnIndex(t), 1);
    focusCard(t.fileName);
  }),
  unfold: withTicket((t) => {
    fold(columnIndex(t), -1);
    focusCard(t.fileName);
  }),
  move: (f, state, p, index) => withTicket((t) => void move(t, state, p, index, true))(f),
  isMoving,
});
$('refresh').onclick = () => void refresh();
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void refresh());
window.addEventListener('focus', () => void refresh());
void start();

