// Puts the page in motion. All of it is optional: with JavaScript off the page
// reads in full, with the portrait as a picture and without the screens.

import { banner } from './banner.js';
import { colour } from './looks.js';
import { animate, motion } from './motion.js';
import { portrait } from './portrait.js';
import { shell } from './shell.js';
import { Stage } from './stage.js';

const root = document.documentElement;
const all = (selector) => [...document.querySelectorAll(selector)];
const one = (selector) => document.querySelector(selector);
let stage = null; // the screen next to the projects, once it is on

// ---------- copyright year ----------
// The HTML carries the year it was last edited, this keeps it current.
for (const year of all('[data-year]')) year.textContent = String(new Date().getFullYear());

// ---------- typed commands and printed output ----------
for (const text of all('.cmd__text')) {
  const typed = document.createElement('span');
  typed.textContent = text.textContent;
  text.style.setProperty('--n', typed.textContent.length);
  text.replaceChildren(typed);
}
all('.name__line').forEach((line, row) => {
  line.replaceChildren(...[...line.textContent].map((letter, column) => {
    const span = document.createElement('span');
    span.textContent = letter;
    span.style.setProperty('--i', row * 6 + column);
    return span;
  }));
});
root.classList.add('js');
root.classList.toggle('still', motion.paused);

// The screens take their place now, although they light up later. That moves
// what is under them, so a link to a section has to be followed again.
for (const screen of all('.stage, .banner')) screen.hidden = false;
if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();

const arrivals = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    target.classList.add('is-on');
    arrivals.unobserve(target);
  }
}, { rootMargin: '0px 0px -8% 0px' });
for (const element of all('.cmd, .out')) arrivals.observe(element);

// ---------- the name ----------
// Every weight of the font is equally wide, so letters can lose weight around
// the pointer, and in a wave that goes by now and then, without moving. They do
// it in steps, because each new weight makes the browser lay the name out again
// and draw letters it has not drawn before, which slow phones cannot keep up.
const STEP = 50;
const name = one('.name');
if (name) {
  const letters = all('.name__line > span').map((element, i) => ({ element, row: Math.floor(i / 6), column: i % 6, weight: 800, shown: 800 }));
  let clock = -3;
  let pointer = null;
  window.addEventListener('pointermove', (event) => { pointer = event; });
  // A finger leaves when it is lifted. Without this, the letters it went over
  // would stay thin.
  root.addEventListener('pointerleave', () => { pointer = null; });
  const rest = () => {
    for (const letter of letters) {
      letter.element.style.fontWeight = '';
      letter.shown = 800;
    }
  };
  motion.onChange((paused) => { if (paused) rest(); });
  animate(name, 30, (seconds) => {
    clock += seconds;
    const front = (clock % 7) * 5 - 2;
    const box = name.getBoundingClientRect();
    const side = box.width / 6;
    for (const letter of letters) {
      const wave = clock > 0 ? Math.max(0, 1 - Math.abs(letter.column + letter.row * 0.9 - front) / 1.6) : 0;
      let near = 0;
      if (pointer) {
        const dx = pointer.clientX - box.left - (letter.column + 0.5) * side;
        const dy = pointer.clientY - box.top - ((letter.row + 0.5) * box.height) / 3;
        near = Math.max(0, 1 - Math.hypot(dx, dy) / (side * 2.4));
      }
      const goal = 800 - 700 * Math.max(near, wave * 0.8);
      letter.weight += (goal - letter.weight) * Math.min(1, seconds * 9);
      const weight = Math.round(letter.weight / STEP) * STEP;
      if (weight === letter.shown) continue;
      letter.shown = weight;
      letter.element.style.fontWeight = weight;
    }
  });
}

// ---------- status bar ----------
const tools = one('.bar__tools');
if (tools) {
  const button = (word, short) => {
    const element = document.createElement('button');
    element.type = 'button';
    element.setAttribute('aria-label', word);
    const long = Object.assign(document.createElement('span'), { className: 'bar__word', textContent: `${word} ` });
    element.append(long, short);
    tools.append(element);
    return element;
  };

  const pause = button('pause', '||');
  const showMotion = () => {
    const word = motion.paused ? 'play' : 'pause';
    pause.setAttribute('aria-label', motion.paused ? 'Play animations' : 'Pause animations');
    pause.firstChild.textContent = `${word} `;
    pause.lastChild.textContent = motion.paused ? '|>' : '||';
    root.classList.toggle('still', motion.paused);
  };
  pause.addEventListener('click', () => motion.toggle());
  motion.onChange(showMotion);
  showMotion();

  // The shell reads the sections of the home page, so it is only there.
  if (one('.project')) {
    const { toggle } = shell({ fly: () => stage?.fly(), toggleMotion: () => motion.toggle() });
    const prompt = button('shell', '>_');
    prompt.setAttribute('aria-label', 'Shell');
    prompt.setAttribute('aria-controls', 'shell');
    prompt.setAttribute('aria-expanded', 'false');
    prompt.addEventListener('click', () => toggle(prompt));
  }

  // Spanish time, whatever the time zone of the visitor.
  const clock = Object.assign(document.createElement('span'), { className: 'bar__clock' });
  tools.append(clock);
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short' });
  const tick = () => { clock.textContent = time.format(new Date()); };
  tick();
  setInterval(tick, 5000);
}

const windows = all('.bar__windows a[href^="#"]').map((link) => ({ link, section: one(link.getAttribute('href')) }));
if (windows.length) {
  const mark = () => {
    const middle = window.innerHeight * 0.5;
    const atEnd = window.innerHeight + window.scrollY >= root.scrollHeight - 4;
    const passed = windows.filter(({ section }) => section.getBoundingClientRect().top < middle);
    const current = atEnd ? windows.at(-1) : passed.at(-1) ?? windows[0];
    for (const item of windows) {
      if (item === current) item.link.setAttribute('aria-current', 'true');
      else item.link.removeAttribute('aria-current');
    }
  };
  window.addEventListener('scroll', mark, { passive: true });
  window.addEventListener('resize', mark);
  mark();
}

// ---------- the screens ----------
// They paint with the font, so they come last and wait for it.
await Promise.allSettled(['500', '700', '800'].map((weight) => document.fonts.load(`${weight} 14px "JetBrains Mono"`)));

const picture = one('.portrait img');
if (picture) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  try {
    await picture.decode();
    picture.after(canvas);
    portrait(canvas, picture, { ink: colour('ink'), paper: colour('paper'), accent: colour('accent'), shade: colour('screen-code') });
  } catch {
    canvas.remove(); // the picture itself stays
  }
}

const stageRoot = one('.stage');
if (stageRoot) {
  stage = new Stage(stageRoot);
  const projects = all('.project');
  if (projects.length) {
    // The project being read is the one closest to the middle of the space
    // that the text has on screen.
    const follow = () => {
      const under = stageRoot.offsetWidth > window.innerWidth * 0.9 ? stageRoot.offsetHeight : 0;
      const middle = under + (window.innerHeight - under) * 0.45;
      const distances = projects.map((project) => {
        const box = project.getBoundingClientRect();
        return Math.abs((box.top + box.bottom) / 2 - middle);
      });
      const current = distances.indexOf(Math.min(...distances));
      projects.forEach((project, i) => project.classList.toggle('is-current', i === current));
      const { id, dataset } = projects[current];
      stage.show({ demo: dataset.demo, path: `work/${id}`, count: `${current + 1}/${projects.length}`, note: dataset.note });
    };
    window.addEventListener('scroll', follow, { passive: true });
    // A change of size moves the text, and that must not end a flight.
    window.addEventListener('resize', () => {
      if (!stage.flying) follow();
    });
    follow();
  } else {
    stage.show(stageRoot.dataset);
  }
}

const greeting = one('.banner');
if (greeting) banner(greeting);
