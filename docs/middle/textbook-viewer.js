'use strict';

// Display the supplied textbook pages together without changing the original images.
const textbookViewer = (() => {
  const make = (tag, text, className) => {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  };
  const toggle = make('button');
  toggle.id = 'textbook-viewer-button';
  toggle.type = 'button';
  toggle.hidden = true;
  toggle.setAttribute('aria-haspopup', 'dialog');
  toggle.setAttribute('aria-controls', 'textbook-viewer');

  const dialog = make('dialog');
  dialog.id = 'textbook-viewer';
  dialog.setAttribute('aria-labelledby', 'textbook-viewer-title');
  const heading = make('div', '', 'textbook-viewer-heading');
  const title = make('h1');
  title.id = 'textbook-viewer-title';
  const close = make('button', '回到課堂');
  close.type = 'button';
  heading.append(title, close);
  const tools = make('div', '', 'textbook-viewer-tools');
  const smaller = make('button', '縮小');
  const larger = make('button', '放大');
  const fit = make('button', '兩頁合併檢視');
  const status = make('span');
  status.setAttribute('role', 'status');
  const previous = make('button', '上一組');
  const next = make('button', '下一組');
  const pageStatus = make('span');
  pageStatus.setAttribute('role', 'status');
  for (const control of [smaller, larger, fit, previous, next]) control.type = 'button';
  tools.append(smaller, larger, fit, status, previous, next, pageStatus);
  const viewport = make('div', '', 'textbook-viewer-viewport');
  viewport.tabIndex = 0;
  viewport.setAttribute('aria-label', '課文兩頁合併閱覽，可捲動查看放大內容');
  const spread = make('div', '', 'textbook-viewer-spread');
  viewport.append(spread);
  const note = make('p', '', 'note');
  dialog.append(heading, tools, viewport, note);
  document.body.append(toggle, dialog);
  let scale = 100, pages = [], spreadIndex = 0;

  function renderSpread() {
    const pair = pages.slice(spreadIndex * 2, spreadIndex * 2 + 2);
    spread.className = 'textbook-viewer-spread' + (pair.length === 1 ? ' single-page' : '');
    spread.replaceChildren();
    for (const page of pair) {
      const figure = make('figure');
      const image = make('img');
      image.src = page.src;
      image.alt = page.alt;
      image.onerror = () => {
        if (!figure.querySelector('.textbook-viewer-error')) {
          figure.append(make('p', '課文圖片載入失敗，請重新整理後再試一次。', 'textbook-viewer-error'));
        }
      };
      figure.append(image, make('figcaption', '第 ' + page.number + ' 頁'));
      spread.append(figure);
    }
    const count = Math.ceil(pages.length / 2);
    previous.hidden = next.hidden = count <= 1;
    previous.disabled = spreadIndex === 0;
    next.disabled = spreadIndex === count - 1;
    pageStatus.textContent = '第 ' + pair.map(page => page.number).join('–') + ' 頁（第 ' + (spreadIndex + 1) + '／' + count + ' 組）';
    note.textContent = pair.length === 2
      ? '第' + pair[0].number + '頁在右、第' + pair[1].number + '頁在左。放大後可左右及上下捲動查看。'
      : '第' + pair[0].number + '頁位於右側。放大後可左右及上下捲動查看。';
    zoom(100);
    viewport.scrollTop = viewport.scrollLeft = 0;
  }

  function zoom(value) {
    scale = Math.max(100, Math.min(250, value));
    spread.style.width = scale + '%';
    status.textContent = scale + '%';
    smaller.disabled = scale === 100;
    larger.disabled = scale === 250;
  }
  smaller.onclick = () => zoom(scale - 50);
  larger.onclick = () => zoom(scale + 50);
  fit.onclick = () => { zoom(100); viewport.scrollTop = viewport.scrollLeft = 0; };
  previous.onclick = () => { if (spreadIndex > 0) { spreadIndex--; renderSpread(); } };
  next.onclick = () => { if ((spreadIndex + 1) * 2 < pages.length) { spreadIndex++; renderSpread(); } };
  close.onclick = () => dialog.close();
  dialog.onclose = () => { if (!toggle.hidden) toggle.focus(); };
  // Keep keyboard navigation in the reader from moving the first-person camera.
  dialog.onkeydown = event => event.stopPropagation();
  toggle.onclick = () => {
    stopInput();
    turning = null;
    zoom(100);
    viewport.scrollTop = viewport.scrollLeft = 0;
    dialog.showModal();
    close.focus();
  };

  return {
    reset() {
      toggle.hidden = true;
      if (dialog.open) dialog.close();
      spread.replaceChildren();
      pages = [];
      spreadIndex = 0;
    },
    setLesson(lesson) {
      this.reset();
      pages = [...(lesson.textbook?.pages || [])].sort((a,b) => a.number - b.number);
      if (!pages.length) return;
      title.textContent = '課文' + lesson.textbook.title;
      toggle.textContent = '查看課文' + lesson.textbook.title;
      renderSpread();
      toggle.hidden = false;
    }
  };
})();
