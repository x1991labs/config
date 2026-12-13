'use strict';
(() => {
  const $ = (selector) => document.querySelector(selector);
  const icons = {
    system: 'M3 4h18v12H3ZM12 16v4m-4 0h8',
    moon: 'M21 13a9 9 0 1 1-10-10 8 8 0 0 0 10 10Z',
    sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    swap: 'M3 8h17l-4-4M21 16H4l4 4',
    search: 'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM16 16l5 5',
    copy: 'M9 9h12v12H9ZM15 5V3H3v12h2',
    x: 'M6 6l12 12M6 18 18 6',
    info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.2',
  };
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', icons[name]);
    svg.append(path);
    return svg;
  }
  const node = (tag, text, cls) => {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (cls) element.className = cls;
    return element;
  };

  const panels = [$('#a'), $('#b')];
  const labels = ['Reference', 'Target'];
  const query = $('#query');
  const paste = $('#paste');
  const content = $('#content');
  const limit = 80;
  let files, sample, rows, visible, warnings, side, filter, page, timer;
  const pending = [0, 0];

  function notify(text) {
    clearTimeout(timer);
    $('#toast').textContent = text;
    timer = setTimeout(() => {
      $('#toast').textContent = '';
    }, 2600);
  }
  function parsed(name, text) {
    if (text.includes('\0')) throw new Error('Expected UTF-8 text');
    return { name, ...EnvDiff.parse(text) };
  }
  function start(demo) {
    pending[0]++;
    pending[1]++;
    sample = demo;
    files = demo
      ? [
          parsed(
            '.env.example',
            'NODE_ENV=development\nPORT=3000\nDATABASE_URL=postgres://localhost/shop\nAPI_VERSION=v1\nLOG_LEVEL=debug\nREDIS_URL=redis://localhost:6379\nSESSION_SECRET=example\nCACHE_TTL=3600',
          ),
          parsed(
            '.env.production',
            'NODE_ENV=production\nPORT=3000\nDATABASE_URL=postgres://db.internal/shop\nAPI_VERSION=v1\nLOG_LEVEL=warn\nCACHE_TTL=3600\nCDN_URL=https://cdn.example.com',
          ),
        ]
      : [null, null];
    $('#errors').textContent = '';
    refresh();
  }
  function install(index, file) {
    if (sample) files = [null, null];
    sample = false;
    files[index] = file;
    $('#errors').textContent = '';
    refresh();
  }
  async function read(file) {
    const data = await file.arrayBuffer();
    const text = new TextDecoder('utf-8', { fatal: true }).decode(data);
    return parsed(file.name, text);
  }
  async function load(index, file) {
    const id = ++pending[index];
    try {
      const parsedFile = await read(file);
      if (pending[index] === id) install(index, parsedFile);
    } catch {
      if (pending[index] === id)
        $('#errors').textContent =
          'Could not load ' +
          labels[index] +
          '. Choose a UTF-8 text file. The comparison is unchanged.';
    }
  }
  async function loadPair(first, second) {
    const ids = [++pending[0], ++pending[1]];
    const current = () => ids.every((id, i) => pending[i] === id);
    try {
      const pair = await Promise.all([read(first), read(second)]);
      if (!current()) return;
      files = pair;
      sample = false;
      $('#errors').textContent = '';
      refresh();
    } catch {
      if (current())
        $('#errors').textContent = 'Choose two UTF-8 text files. The comparison is unchanged.';
    }
  }
  panels.forEach((panel, index) => {
    panel.append($('#file').content.cloneNode(true));
    const input = panel.querySelector('input');
    const open = panel.querySelector('.open');
    const pasteButton = panel.querySelector('.paste');
    open.setAttribute('aria-label', 'Open file for ' + labels[index]);
    pasteButton.setAttribute('aria-label', 'Paste ' + labels[index]);
    open.onclick = () => input.click();
    input.onchange = () => {
      if (input.files.length) load(index, input.files[0]);
      input.value = '';
    };
    pasteButton.onclick = () => {
      side = index;
      $('#pasteTitle').textContent = 'Paste ' + labels[index].toLowerCase() + ' file';
      content.value = '';
      paste.showModal();
      content.focus();
    };
    panel.ondragover = (e) => {
      e.preventDefault();
      panel.classList.add('over');
    };
    panel.ondragleave = (e) => {
      if (!panel.contains(e.relatedTarget)) panel.classList.remove('over');
    };
    panel.ondrop = (e) => {
      e.preventDefault();
      panel.classList.remove('over');
      const list = e.dataTransfer.files;
      if (list.length === 1) load(index, list[0]);
      else if (list.length === 2) {
        loadPair(list[index], list[1 - index]);
      } else notify('Drop one file per side or two files together.');
    };
  });
  window.addEventListener('dragover', (e) => e.preventDefault());
  function openFiles(list) {
    if (list.length === 2) {
      loadPair(list[0], list[1]);
    } else if (list.length === 1) load(!sample && files[0] && !files[1] ? 1 : 0, list[0]);
    else if (list.length) notify('Choose one or two files.');
  }
  window.addEventListener('drop', (e) => {
    if (!e.defaultPrevented && !document.querySelector('dialog[open]'))
      openFiles(e.dataTransfer.files);
    e.preventDefault();
  });
  $('#openBoth').onclick = () => $('#both').click();
  $('#both').onchange = (e) => {
    openFiles(e.target.files);
    e.target.value = '';
  };
  $('#apply').onclick = () => {
    try {
      pending[side]++;
      install(side, parsed(side ? '.env.target' : '.env.reference', content.value));
      paste.close();
    } catch {
      notify('Paste plain text only.');
    }
  };
  paste.onclose = () => {
    content.value = '';
  };
  $('#manual').onclose = () => {
    $('#report').value = '';
  };
  $('#swap').onclick = () => {
    pending[0]++;
    pending[1]++;
    files.reverse();
    refresh();
  };
  $('#guide').onclick = () => $('#help').showModal();
  document
    .querySelectorAll('.close')
    .forEach((b) => (b.onclick = () => b.closest('dialog').close()));
  let theme = 'system';
  function changeTheme(choice) {
    theme = choice;
    document.documentElement.dataset.theme = choice;
    $('#theme').replaceChildren(
      icon(choice === 'light' ? 'sun' : choice === 'dark' ? 'moon' : 'system'),
    );
    $('#theme').title = 'Theme: ' + choice;
    $('#theme').setAttribute('aria-label', 'Switch theme (current: ' + choice + ')');
  }
  $('#theme').onclick = () =>
    changeTheme(theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system');
  changeTheme(theme);
  function refresh() {
    clearTimeout(timer);
    $('#toast').textContent = '';
    filter = 'All';
    page = 0;
    query.value = '';
    visible = sample;
    const ready = files.every(Boolean);
    const blank = !files.some(Boolean);
    $('#swap').disabled = !ready;
    $('#results').hidden = !ready;
    $('#copy').disabled = !ready;
    $('#hint').replaceChildren(
      icon('info'),
      sample
        ? 'You’re comparing two example files.'
        : blank
          ? 'Drop a file on each side or paste your configuration.'
          : ready
            ? 'Files stay in this tab. Reports exclude values.'
            : 'Add the ' + (files[0] ? 'target' : 'reference') + ' file to compare.',
    );
    $('#clear').textContent = blank ? 'Load example' : sample ? 'Clear example' : 'Clear files';
    $('#clear').onclick = () => start(blank);
    $('#warnings').replaceChildren();
    warnings = 0;
    panels.forEach((panel, i) => {
      const file = files[i];
      const title = panel.querySelector('h2');
      title.textContent = file ? file.name : labels[i] + ' file';
      title.title = title.textContent;
      panel.querySelector('small').textContent = file
        ? labels[i] + ' · ' + file.values.size + (file.values.size === 1 ? ' key' : ' keys')
        : 'Drop a .env file here';
      panel.classList.toggle('blank', !file);
      if (file?.issues.length) {
        warnings += file.issues.length;
        const details = node('details');
        details.append(
          node('summary', labels[i] + ' · ' + file.issues.length + ' parser warning(s)'),
        );
        file.issues.slice(0, 50).forEach((issue) => details.append(node('p', issue)));
        if (file.issues.length > 50) details.append(node('p', 'Showing the first 50 warnings.'));
        $('#warnings').append(details);
      }
    });
    rows = ready ? EnvDiff.compare(files[0].values, files[1].values) : [];
    render();
  }
  function render() {
    const match = query.value.trim().toLowerCase();
    const list = rows.filter((r) => r.key.toLowerCase().includes(match));
    const tabs = $('.tabs');
    const focused = tabs.contains(document.activeElement);
    tabs.replaceChildren();
    for (const name of ['All', 'Missing', 'Changed', 'Extra', 'Match']) {
      const count = name === 'All' ? list.length : list.filter((r) => r.status === name).length;
      const btn = node('button', name);
      btn.append(node('span', count));
      btn.setAttribute('aria-pressed', String(filter === name));
      btn.onclick = () => {
        filter = name;
        page = 0;
        render();
      };
      tabs.append(btn);
      if (focused && name === filter) btn.focus({ preventScroll: true });
    }

    $('#reveal').setAttribute('aria-checked', String(visible));
    const selected = list.filter((row) => filter === 'All' || row.status === filter);
    const body = $('tbody');
    body.replaceChildren();
    for (const row of selected.slice(page * limit, (page + 1) * limit)) {
      const tr = node('tr');
      const key = node('th', row.key);
      key.scope = 'row';
      tr.append(key);
      [row.left, row.right].forEach((value, i) => {
        const missing = value === undefined;
        const td = node(
          'td',
          missing ? '—' : value === '' ? 'Empty' : visible ? value : '••••••••',
          missing ? 'absent' : value === '' ? 'emptyValue' : visible ? 'value' : 'masked',
        );
        td.dataset.label = labels[i];
        if (missing) td.setAttribute('aria-label', 'Absent');
        tr.append(td);
      });
      const status = node('td');
      const badge = node('span', undefined, 'badge ' + row.status);
      badge.textContent = row.status;
      status.append(badge);
      tr.append(status);
      body.append(tr);
    }
    $('#empty').hidden = selected.length > 0;
    $('#empty').textContent = rows.length
      ? 'No keys match this filter.'
      : 'No keys found. Check both files.';
    $('#pager').hidden = selected.length <= limit;
    $('#pager span').textContent = page + 1 + ' / ' + Math.ceil(selected.length / limit);
    $('#prev').disabled = page === 0;
    $('#next').disabled = (page + 1) * limit >= selected.length;
  }
  $('#prev').onclick = () => {
    page--;
    render();
    $('.panel').scrollIntoView();
  };
  $('#next').onclick = () => {
    page++;
    render();
    $('.panel').scrollIntoView();
  };
  query.oninput = () => {
    page = 0;
    render();
  };
  $('#reveal').onclick = () => {
    visible = !visible;
    render();
  };
  $('#copy').onclick = async () => {
    const currentRows = rows;
    const report = EnvDiff.report(rows, warnings);
    try {
      await navigator.clipboard.writeText(report);
      notify('Report copied without values.');
    } catch {
      if (currentRows !== rows) return;
      $('#report').value = report;
      $('#manual').showModal();
      $('#report').select();
    }
  };
  document.addEventListener('keydown', (e) => {
    if (
      e.key === '/' &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey &&
      !$('#results').hidden &&
      !$('dialog[open]') &&
      e.target !== query
    ) {
      e.preventDefault();
      query.focus();
    }
  });
  window.addEventListener('pagehide', () => {
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    content.value = $('#report').value = '';
    start(false);
  });
  document.querySelectorAll('[data-i]').forEach((el) => el.replaceChildren(icon(el.dataset.i)));

  start(true);
  if (location.pathname === '/docs' || location.hash === '#guide') $('#help').showModal();
})();
