// A made-up vault for the README screenshots (npm run screenshots). Nothing here is real.
import { DEFAULT_SETTINGS } from '../../src/settings';
import { newTicketText } from '../../src/ticket';
import { T, today } from './harness';

const day = (offset: number) => {
  const d = new Date(`${today()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

// [title, requester, state, priority, due in days ('' = none), tags, description]
const TICKETS: [string, string, string, 0 | 1 | 2, number | '', string[], string][] = [
  ['Plan the summer trip', 'Anna', 'backlog', 1, 40, ['travel'], 'Compare two routes and book the first night.\n'],
  ['Renew passport', 'Ben', 'backlog', 0, 6, ['admin'], 'The old one expires in spring.\n'],
  ['Sort the photo library', 'Sam', 'backlog', 2, '', ['home'], ''],
  ['Fix the garden fence', 'Ben', 'backlog', 2, '', ['home', 'garden'], ''],
  ['Read "Thinking in Systems"', 'Anna', 'backlog', 2, '', ['reading'], ''],
  ['Call the plumber about the kitchen sink', 'Sam', 'doing', 0, 1, ['home'], 'It drips again since Sunday.\n\n- [x] find the number\n- [ ] call before noon\n'],
  ['Write the newsletter', 'Anna', 'doing', 1, 3, ['writing'], ''],
  ['Prepare the tax return', 'Ben', 'doing', 1, 14, ['admin', 'money'], ''],
  ['Review the insurance offer', 'Sam', 'review', 1, 2, ['money'], ''],
  ['Draft the club budget', 'Anna', 'review', 2, '', ['club', 'money'], ''],
  ['Book the dentist', 'Ben', 'done', 2, '', ['health'], ''],
  ['Back up the laptop', 'Sam', 'done', 1, '', ['home'], ''],
];

export const DETAIL = 'Call the plumber about the kitchen sink';

export function readmeVault(): Record<string, string> {
  const settings = { version: 1, ticketFolder: T, defaultState: 'backlog', lastTicketNumber: TICKETS.length, columns: DEFAULT_SETTINGS.columns };
  const files: Record<string, string> = { 'Kanban/kanban-settings.json': JSON.stringify(settings, null, 2) };
  TICKETS.forEach(([title, requester, state, p, due, tags, body], i) => {
    const id = i + 1;
    const created = day(-30 + i);
    const name = `${String(id).padStart(4, '0')} ${title.replace(/"/g, '')}.md`;
    files[`${T}/${created.slice(0, 7).replace('-', '/')}/${name}`] = newTicketText({
      id, title, requester, created, due: due === '' ? '' : day(due), state, order: (i + 1) * 1000, tags: [...tags, `priority/p${p}`], body,
    });
  });
  return files;
}
