'use strict';

// This log records what was actually said during the current classroom session.
const dialogueHistory = (() => {
  const toggle = document.createElement('button');
  toggle.id = 'dialogue-history-button';
  toggle.type = 'button';
  toggle.textContent = '對話紀錄';
  toggle.hidden = true;
  toggle.setAttribute('aria-controls', 'dialogue-history');
  toggle.setAttribute('aria-expanded', 'false');

  const drawer = document.createElement('section');
  drawer.id = 'dialogue-history';
  drawer.hidden = true;
  drawer.setAttribute('aria-labelledby', 'dialogue-history-title');
  const heading = document.createElement('div');
  heading.className = 'dialogue-history-heading';
  const title = document.createElement('h2');
  title.id = 'dialogue-history-title';
  title.textContent = '本次課堂對話';
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '收合紀錄';
  heading.append(title, close);
  const course = document.createElement('p');
  course.className = 'dialogue-history-course';
  const content = document.createElement('div');
  content.className = 'dialogue-history-content';
  content.tabIndex = 0;
  content.setAttribute('aria-label', '依輪次排列的課程情境說明與師生對話');
  const empty = document.createElement('p');
  empty.className = 'note';
  empty.textContent = '送出教師說明後，這裡會依序保留教師與學生的對話。';
  content.append(empty);
  const retention = document.createElement('p');
  retention.className = 'dialogue-history-retention note';
  retention.textContent = '返回入口或重新體驗時，會清除本次紀錄。';
  drawer.append(heading, course, content, retention);
  document.body.append(toggle, drawer);
  const entries = [];
  const rounds = new Map();

  function ensureRound(round) {
    let section = rounds.get(round);
    if (section) return section;
    empty.remove();
    const group = document.createElement('section');
    const roundHeading = document.createElement('h3');
    roundHeading.textContent = '第 ' + (round + 1) + ' 輪';
    const description = document.createElement('div');
    const list = document.createElement('ol');
    group.append(roundHeading, description, list);
    content.append(group);
    section = {list, description, context: null};
    rounds.set(round, section);
    return section;
  }

  function hide(restoreFocus = true) {
    drawer.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    if (restoreFocus) toggle.focus();
  }

  toggle.onclick = () => {
    if (!drawer.hidden) { hide(); return; }
    stopInput();
    drawer.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    content.scrollTop = content.scrollHeight;
    close.focus();
  };
  close.onclick = () => hide();
  document.addEventListener('keydown', event => {
    if (drawer.hidden || document.querySelector('#course-info')?.open || document.querySelector('#textbook-viewer')?.open) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      hide();
    }
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.stopPropagation();
    }
  }, true);

  return {
    reset() {
      hide(false);
      toggle.hidden = true;
      toggle.textContent = '對話紀錄';
      course.textContent = '';
      entries.length = 0;
      rounds.clear();
      content.replaceChildren(empty);
    },
    begin(label) {
      course.textContent = label;
      toggle.hidden = false;
    },
    addContext(round, panel) {
      const section = ensureRound(round);
      if (section.context) return;
      // Copy only the displayed introduction, before interaction replaces the panel.
      const blocks = Array.from(panel.children)
        .filter(element => ['H1', 'H2', 'P'].includes(element.tagName.toUpperCase()))
        .map(element => ({heading: element.tagName.toUpperCase() !== 'P', text: element.textContent}));
      if (!blocks.length) return;
      section.context = blocks;
      const details = document.createElement('details');
      details.className = 'dialogue-history-context';
      details.open = true;
      const summary = document.createElement('summary');
      summary.textContent = '課程情境說明';
      details.append(summary);
      for (const block of blocks) {
        const paragraph = document.createElement('p');
        if (block.heading) paragraph.className = 'dialogue-history-context-heading';
        paragraph.textContent = block.text;
        details.append(paragraph);
      }
      section.description.append(details);
    },
    add(role, speaker, text, round) {
      if (!text) return;
      const previous = entries.at(-1);
      if (previous?.role === role && previous.speaker === speaker && previous.text === text && previous.round === round) return;
      entries.push({role, speaker, text, round});
      const {list} = ensureRound(round);
      const item = document.createElement('li');
      item.className = 'dialogue-history-' + role;
      const who = document.createElement('strong');
      who.textContent = speaker;
      const message = document.createElement('p');
      message.textContent = text;
      item.append(who, message);
      list.append(item);
      toggle.textContent = '對話紀錄（' + entries.length + '）';
      if (!drawer.hidden) content.scrollTop = content.scrollHeight;
    },
    snapshot() { return entries.map(entry => ({...entry})); },
    contextSnapshot() {
      return Array.from(rounds, ([round, section]) => ({round, blocks: section.context?.map(block => ({...block})) || []}));
    }
  };
})();

function appendTextbookReference(target, lesson, detailed = false) {
  if (!lesson?.textbook || target.querySelector('.textbook-reference')) return;
  const reference = document.createElement('p');
  reference.className = 'textbook-reference';
  reference.textContent = '教材對應 · ' + lesson.textbook.reference;
  target.append(reference);
  if (detailed) {
    const scope = document.createElement('p');
    scope.className = 'note';
    scope.textContent = lesson.textbook.scope;
    const link = document.createElement('a');
    link.textContent = '查看翰林教材來源';
    link.href = lesson.textbook.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    target.append(scope, link);
  }
}
