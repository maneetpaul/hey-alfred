// A small copy of the workflow's window, with made-up emails.
const $ = (id) => document.getElementById(id);
const boxes = {
  imbox: { title: 'Imbox · unread', mail: [
    ['Dinner on Saturday?', 'Priya N.  ·  12m ago  ·  3 emails'],
    ['Your library books are due Friday', 'Elm Street Library  ·  1h ago'],
    ['Notes from this morning', 'Jonah Reyes  ·  2h ago'],
    ['Re: Trip photos', 'Amma  ·  4h ago  ·  6 emails'],
    ['Receipt for your order', 'Corner Bakery  ·  5h ago'],
  ] },
  later: { title: 'Reply Later', mail: [['Can you look over my draft?', 'Sam Okafor  ·  Dec 12']] },
  aside: { title: 'Set Aside', mail: [['Flight confirmation', 'Travel Desk  ·  Dec 10']] },
};
const order = Object.keys(boxes);
let box = 'imbox', row = 0;

function show(words) {
  const { title, mail } = boxes[box];
  row = Math.max(0, Math.min(row, mail.length - 1));
  $('title').textContent = `${title} · ${mail.length}`;
  document.querySelectorAll('[data-box]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.box === box));
  $('mail').replaceChildren(...mail.map(([subject, detail], i) => {
    const li = document.createElement('li'), b = document.createElement('button');
    const name = document.createElement('b'), small = document.createElement('span');
    name.textContent = subject; small.textContent = detail;
    b.type = 'button'; b.tabIndex = -1; b.append(name, small);
    if (i === row) b.setAttribute('aria-current', 'true');
    b.addEventListener('click', () => { row = i; show(); $('window').focus(); });
    li.append(b);
    return li;
  }));
  if (!mail.length) $('mail').innerHTML = '<li class="empty">Nothing here</li>';
  if (words) $('words').textContent = words;
}

function take(words, to) {
  const [mail] = boxes[box].mail.splice(row, 1);
  if (!mail) return;
  if (to) boxes[to].mail.unshift(mail);
  show(`“${mail[0]}” ${words}`);
}

const keys = {
  ArrowDown: () => { row = (row + 1) % Math.max(1, boxes[box].mail.length); show(); },
  ArrowUp: () => { row = (row - 1 + boxes[box].mail.length) % Math.max(1, boxes[box].mail.length); show(); },
  ArrowRight: () => go(order[(order.indexOf(box) + 1) % 3]),
  ArrowLeft: () => go(order[(order.indexOf(box) + 2) % 3]),
  e: () => take('marked as seen'),
  l: () => box !== 'later' && take('moved to Reply Later', 'later'),
  a: () => box !== 'aside' && take('moved to Set Aside', 'aside'),
  z: () => take('will bubble up tomorrow'),
  Enter: () => boxes[box].mail[row] && show('In the real thing, this opens the email in HEY'),
};
keys.r = keys.Enter;
function go(name) { box = name; row = 0; show(); }

$('window').addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === 'Enter' && event.target !== $('window')) return;   // let buttons work
  const act = keys[event.key] || keys[event.key.toLowerCase()];
  if (act) { event.preventDefault(); act(); }
});
document.querySelectorAll('[data-box]').forEach((b) => b.addEventListener('click', () => go(b.dataset.box)));
document.querySelectorAll('[data-key]').forEach((b) => b.addEventListener('click', () => keys[b.dataset.key]()));
show();
