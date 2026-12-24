// A small shell that reads the page. Files are the projects and a few texts,
// folders are the sections. Everything it prints goes in as text, never as
// markup.

import { motion } from './motion.js';

const words = (element) => element.textContent.replace(/\s+/g, ' ').trim();

export function shell({ fly, toggleMotion }) {
  const root = document.createElement('section');
  root.className = 'shell';
  root.id = 'shell';
  root.hidden = true;
  root.setAttribute('aria-label', 'Shell');
  const out = document.createElement('div');
  out.className = 'shell__out';
  out.setAttribute('role', 'log');
  const line = document.createElement('label');
  line.className = 'shell__line';
  const prompt = document.createElement('span');
  prompt.textContent = '~ $';
  prompt.setAttribute('aria-hidden', 'true');
  const input = document.createElement('input');
  Object.assign(input, { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: false });
  input.setAttribute('aria-label', 'Command');
  line.append(prompt, input);
  root.append(out, line);
  document.querySelector('.bar').before(root);

  // ---------- printing ----------
  function print(...parts) {
    const row = document.createElement('p');
    row.append(...parts);
    out.append(row);
  }
  const tag = (name, text) => Object.assign(document.createElement(name), { textContent: text });
  const loud = (text) => tag('b', text);
  const quiet = (text) => tag('i', text);
  const link = (href, text = href) => Object.assign(tag('a', text), { href });

  // ---------- what there is to read ----------
  const projects = new Map([...document.querySelectorAll('.project')].map((article) => [article.id, article]));
  const sections = ['home', 'work', 'stack', 'about', 'contact'];
  const list = (file) => document.querySelectorAll(`[data-file="${file}"] li`).forEach((item) => {
    const title = item.querySelector('b');
    print(loud(words(title)), ' ', words(item).slice(words(title).length));
  });
  const texts = {
    'intro.txt': () => print(words(document.querySelector('.lede'))),
    'awards.txt': () => document.querySelectorAll('.awards li').forEach((item) => {
      const anchor = item.querySelector('a');
      print(loud(words(item.querySelector('b'))), '  ', link(anchor.href, words(anchor)), '  ', quiet(words(item.querySelector('span'))));
    }),
    'education.txt': () => list('education.txt'),
    'beyond.txt': () => list('beyond.txt'),
    'contact.txt': () => document.querySelectorAll('.links li').forEach((item) => {
      const anchor = item.querySelector('a');
      print(words(item.querySelector('span')).padEnd(10), link(anchor.href, anchor.href));
    }),
  };

  const project = (name = '') => projects.get(name.replace(/^(\.\/)?(work\/)?/, '').replace(/\/$/, ''));
  const goTo = (id) => {
    document.getElementById(id).scrollIntoView({ behavior: motion.paused ? 'auto' : 'smooth' });
  };

  const commands = {
    help: {
      about: 'this list',
      run: () => {
        const table = document.createElement('dl');
        for (const [name, { use = '', about }] of Object.entries(commands)) {
          if (!about) continue;
          const [term, usage, meaning] = [tag('dt', ''), tag('dd', use), tag('dd', '')];
          term.append(loud(name));
          meaning.append(quiet(about));
          table.append(term, usage, meaning);
        }
        out.append(table);
      },
    },
    ls: {
      use: '[work]',
      about: 'what is here',
      run: (where = '') => {
        if (/^(\.\/)?work\/?$/.test(where)) print([...projects.keys()].join('  '));
        else if (!where || where === '.' || where === '~') print(loud(sections.map((name) => `${name}/`).join('  ')), '  ', Object.keys(texts).join('  '));
        else print(`ls: ${where}: no such file or directory`);
      },
    },
    cat: {
      use: '<name>',
      about: 'read a project or a file',
      run: (name) => {
        const article = project(name);
        if (article) {
          print(loud(words(article.querySelector('h3'))));
          print(words(article.querySelector('p')));
          print(link(article.querySelector('h3 a').href));
        } else if (texts[name]) {
          texts[name]();
        } else {
          print(name ? `cat: ${name}: no such file or directory` : 'cat: which one? Try ls work');
        }
      },
    },
    cd: {
      use: '<section>',
      about: 'go to a part of the page',
      run: (where = 'home') => {
        const name = where.replace(/\/$/, '').replace(/^~$/, 'home');
        const article = project(name);
        if (sections.includes(name)) goTo(name);
        else if (article) goTo(article.id);
        else print(`cd: ${where}: no such file or directory`);
      },
    },
    lander: {
      about: 'fly the lunar lander',
      run: () => {
        close();
        document.getElementById('lunar-lander').scrollIntoView({ behavior: 'auto', block: 'center' });
        // The screen changes project on scroll, so it is ready two frames on.
        requestAnimationFrame(() => requestAnimationFrame(fly));
      },
    },
    pause: { about: 'stop or start the animations', run: () => { toggleMotion(); print(motion.paused ? 'everything stands still' : 'and it moves again'); } },
    whoami: { about: 'you may not know', run: () => print('a visitor, and a welcome one') },
    clear: { about: 'empty the screen', run: () => out.replaceChildren() },
    exit: { about: 'close the shell', run: () => close() },
    sudo: { run: () => print('dangalcan is not here to type the password') },
    vim: { run: () => print('you would never get out') },
    git: { run: () => print(link('https://github.com/Dangalcan')) },
  };

  // ---------- typing ----------
  const history = [];
  let back = 0;

  function run(typed) {
    print(loud('~ $ '), typed);
    const [name, ...rest] = typed.trim().split(/\s+/);
    if (name) {
      history.push(typed);
      if (Object.hasOwn(commands, name)) commands[name].run(...rest);
      else print(`command not found: ${name}. Try `, loud('help'));
    }
    back = history.length;
    root.scrollTop = root.scrollHeight;
  }

  function complete() {
    const parts = input.value.split(' ');
    const last = parts.at(-1);
    const options = parts.length === 1
      ? Object.keys(commands)
      : parts[0] === 'cd' ? [...sections, ...projects.keys()] : [...projects.keys(), ...Object.keys(texts), 'work'];
    const fits = options.filter((option) => option.startsWith(last));
    if (fits.length === 1) {
      parts[parts.length - 1] = `${fits[0]} `;
      input.value = parts.join(' ');
    } else if (fits.length > 1) {
      print(quiet(fits.join('  ')));
      root.scrollTop = root.scrollHeight;
    }
  }

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      // Commands can move the focus to a button, which this same key would press.
      event.preventDefault();
      const typed = input.value;
      input.value = '';
      run(typed);
    } else if (event.key === 'Tab' && !event.shiftKey && input.value) {
      // With nothing typed Tab moves the focus on, as everywhere else.
      event.preventDefault();
      complete();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      back = Math.min(Math.max(back + (event.key === 'ArrowUp' ? -1 : 1), 0), history.length);
      input.value = history[back] ?? '';
    }
  });
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });
  root.addEventListener('click', ({ target }) => {
    if (!target.closest('a') && !String(getSelection())) input.focus();
  });

  // ---------- opening and closing ----------
  let opener = null;

  function open(button) {
    opener = button;
    root.hidden = false;
    opener.setAttribute('aria-expanded', 'true');
    if (!out.childElementCount) print('Type ', loud('help'), ' and press Enter. Tab completes, Esc closes.');
    input.focus();
  }
  function close() {
    root.hidden = true;
    opener?.setAttribute('aria-expanded', 'false');
    opener?.focus({ preventScroll: true });
  }

  return { toggle: (button) => (root.hidden ? open(button) : close()) };
}
