/* The site terminal. It starts itself on any element marked data-terminal="formal" or
   data-terminal="cool", and answers in whichever language the page is showing. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function isZh() { return root.dataset.lang === 'zh'; }
  function t(en, zh) { return isZh() ? zh : en; }

  var EMAIL = 'henrychan940719@gmail.com';
  var PAGES = {
    'dgm-net': ['DGM-Net', 'Image and Vision Computing, revision under review', 'Image and Vision Computing，修訂稿審查中'],
    'deepmine-mamba': ['DeepMine-Mamba', 'Pattern Recognition Letters, revision under review', 'Pattern Recognition Letters，修訂稿審查中'],
    'for-net': ['FoR-Net', 'ISPACS 2026, accepted', 'ISPACS 2026，已接受'],
    'g-mamba': ['G-Mamba', 'IET ICETA 2026, accepted', 'IET ICETA 2026，已接受'],
    'mambapsa': ['MambaPSA', 'IET ICETA 2026, accepted', 'IET ICETA 2026，已接受'],
    'swin-tk': ['Swin-TransKalman', 'capstone project', '專題'],
    'edge-yolo': ['YOLO-CFR / YOLO-LDS', 'edge deployment project', '邊緣部署專題']
  };
  var SECTIONS = ['research', 'publications', 'projects', 'news', 'about', 'contact'];
  // The name as ASCII art (figlet "slant"), widest first; the terminal picks the one that fits.
  var BANNERS = [["   _____ __                         _       __     _    ________              ", "  / ___// /_  ___  ____  ____ _    | |     / /__  (_)  / ____/ /_  ____ _____ ", "  \\__ \\/ __ \\/ _ \\/ __ \\/ __ `/____| | /| / / _ \\/ /  / /   / __ \\/ __ `/ __ \\", " ___/ / / / /  __/ / / / /_/ /_____/ |/ |/ /  __/ /  / /___/ / / / /_/ / / / /", "/____/_/ /_/\\___/_/ /_/\\__, /      |__/|__/\\___/_/   \\____/_/ /_/\\__,_/_/ /_/ ", "                      /____/                                                  "], ["   ______                    _      __    _   _______           ", "  / __/ /  ___ ___  ___ ____| | /| / /__ (_) / ___/ /  ___ ____ ", " _\\ \\/ _ \\/ -_) _ \\/ _ `/___/ |/ |/ / -_) / / /__/ _ \\/ _ `/ _ \\", "/___/_//_/\\__/_//_/\\_, /    |__/|__/\\__/_/  \\___/_//_/\\_,_/_//_/", "                  /___/                                         "], ["   ______       ________", "  / ___/ |     / / ____/", "  \\__ \\| | /| / / /     ", " ___/ /| |/ |/ / /___   ", "/____/ |__/|__/\\____/   "]];

  function init(box) {
    var onFormal = box.dataset.terminal === 'formal';
    var win = box.querySelector('.term-window'), out = box.querySelector('.term-out');
    var form = box.querySelector('.term-form'), input = form && form.querySelector('input');
    if (!win || !out || !form || !input) return;
    var history = [], hIndex = 0;
    input.setAttribute('placeholder', 'help');

    // Title bar: where you are, and the two keys worth knowing.
    var bar = document.createElement('div');
    bar.className = 'term-bar';
    bar.innerHTML = '<span class="term-title">visitor@shengweichan: ~</span>'
      + '<span class="term-keys"><span><kbd>Tab</kbd> <span lang="en">completes</span><span lang="zh-Hant">補全</span></span>'
      + '<span><kbd>↑</kbd><kbd>↓</kbd> <span lang="en">history</span><span lang="zh-Hant">歷史</span></span></span>';
    win.insertBefore(bar, win.firstChild);

    // Output is queued and released line by line, so the screen "prints".
    var queue = [], timer = 0, follow = false;   // follow: keep the newest line in view
    function show(node) { out.appendChild(node); if (follow) out.scrollTop = out.scrollHeight; }
    function pump() {
      if (timer) return;
      if (reduceMotion) { while (queue.length) show(queue.shift()); return; }
      timer = setTimeout(function tick() {
        var node = queue.shift();
        if (node) show(node);
        timer = queue.length ? setTimeout(tick, 16) : 0;
      }, 0);
    }
    function push(node) { queue.push(node); pump(); return node; }
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
    function line(text, cls) { return push(el('p', cls, text)); }
    function linkLine(before, label, href) {
      var p = el('p'); p.appendChild(document.createTextNode(before));
      var a = el('a', '', label); a.href = href; p.appendChild(a); push(p);
    }
    // A key in a fixed-width column, then its value; a long value wraps under itself.
    function kv(key, value, width) {
      var p = el('p', 'kv'), k = el('span', 'k', key);
      k.style.flexBasis = width + 'ch';
      p.appendChild(k); p.appendChild(el('span', 'v', value)); push(p);
    }
    function gap() { push(el('div', 'gap')); }
    function say(en, zh) { (isZh() ? zh : en).split('\n').forEach(function (s) { line(s); }); }
    function go(href) { setTimeout(function () { location.href = href; }, 450); }
    function columns() {
      var probe = el('span', '', 'MMMMMMMMMM'); probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
      out.appendChild(probe); var w = probe.getBoundingClientRect().width / 10; out.removeChild(probe);
      return Math.floor((out.clientWidth - 40) / (w || 8.7));
    }
    // Two columns on a wide terminal; on a phone the description goes on its own indented line.
    function table(rows, width) {
      var narrow = out.clientWidth < 560;
      rows.forEach(function (r) {
        if (narrow) { line(r[0], 'k'); line('  ' + r[1]); }
        else kv(r[0], r[1], width || 17);
      });
    }

    function banner() {
      var cols = columns(), art = null;
      for (var i = 0; i < BANNERS.length; i++) { if (BANNERS[i][0].length <= cols) { art = BANNERS[i]; break; } }
      if (art) art.forEach(function (row, k) { line(row, 'banner b' + Math.round(k / (art.length - 1) * 5)); });
      else line('Sheng-Wei Chan', 'k');
      gap();
      if (isZh()) {
        kv('name', '詹盛惟（Sheng-Wei Chan）', 9);
        kv('now', '淡江大學電機系，前瞻性混合作業型系統實驗室', 9);
        kv('next', '陽明交大數據所，資料智慧實驗室，2027 年 9 月起', 9);
        kv('papers', '3 篇接受，2 篇期刊修訂審查中', 9);
        kv('studies', '模型怎麼讀一張影像', 9);
      } else {
        kv('name', 'Sheng-Wei Chan (詹盛惟)', 9);
        kv('now', 'Tamkang University, Advanced Mixed Operating System Lab', 9);
        kv('next', 'NYCU, Data Intelligence Lab, from September 2027', 9);
        kv('papers', '3 accepted, 2 in journal revision', 9);
        kv('studies', 'how a model reads an image', 9);
      }
      gap();
      say('Type help, or tap a command below.', '輸入 help，或點下面的指令。');
      gap();
    }

    var commands = {
      help: function () {
        table(isZh() ? [
          ['help', '這份清單'], ['whoami', '這是誰'], ['papers', '論文與專題'],
          ['open <名稱>', '打開其中一篇，例如 open dgm-net'],
          ['goto <區塊>', '跳到 research、publications、projects、news、about 或 contact'],
          ['numbers', '數字'], ['cv', '履歷（PDF）'], ['notes', '給學弟妹的推甄心得'], ['contact', '聯絡方式'],
          ['lang en|zh', '切換語言'], onFormal ? ['cool', '這個網站的酷炫版'] : ['formal', '回正式版'],
          ['banner', '再看一次開機畫面'], ['clear', '清空畫面']
        ] : [
          ['help', 'this list'], ['whoami', 'who this is'], ['papers', 'papers and projects'],
          ['open <name>', 'open one of them, e.g. open dgm-net'],
          ['goto <section>', 'jump to research, publications, projects, news, about or contact'],
          ['numbers', 'the figures'], ['cv', 'the CV (PDF)'], ['notes', 'admissions notes for juniors (Chinese)'], ['contact', 'how to reach me'],
          ['lang en|zh', 'switch language'], onFormal ? ['cool', 'the loud version of this site'] : ['formal', 'back to the formal site'],
          ['banner', 'show the start-up screen again'], ['clear', 'clear the screen']
        ]);
      },
      whoami: function () {
        say('Sheng-Wei Chan (詹盛惟)\nFourth-year undergraduate at Tamkang University, Advanced Mixed Operating System Lab.\nIncoming M.S. student at NYCU, Data Intelligence Lab, from September 2027.\nWorks on semantic segmentation, document image binarization, medical image segmentation and edge detection.',
            '詹盛惟（Sheng-Wei Chan）\n淡江大學電機工程學系四年級，前瞻性混合作業型系統實驗室。\n2027 年 9 月起就讀陽明交大數據科學與工程研究所，資料智慧實驗室。\n研究語意分割、文件影像二值化、醫學影像分割與邊緣物件偵測。');
      },
      papers: function () {
        table(Object.keys(PAGES).map(function (k) { return [k, PAGES[k][0] + ' — ' + (isZh() ? PAGES[k][2] : PAGES[k][1])]; }));
        say('Type open <name> to read one.', '輸入 open <名稱> 打開其中一篇。');
      },
      open: function (arg) {
        var key = (arg || '').toLowerCase();
        if (!PAGES[key]) { line(t('Nothing called "' + (arg || '') + '". Type papers to see the names.', '找不到「' + (arg || '') + '」。輸入 papers 看有哪些名稱。'), 'warn'); return; }
        say('Opening ' + PAGES[key][0] + '…', '正在打開 ' + PAGES[key][0] + '…');
        go('/' + key + '.html');
      },
      goto: function (arg) {
        var key = (arg || '').toLowerCase();
        if (SECTIONS.indexOf(key) < 0) { line(t('Use goto with one of: ', '用法：goto 加上其中一個：') + SECTIONS.join(', '), 'warn'); return; }
        var target = onFormal && document.getElementById(key);
        say('Jumping to ' + key + '…', '跳到 ' + key + '…');
        if (target) setTimeout(function () { target.scrollIntoView(); }, 300); else go('/#' + key);
      },
      numbers: function () {
        table(isZh() ? [
          ['80.8', '% mIoU，Cityscapes — DGM-Net，5300 萬參數'],
          ['5', '篇論文，2026 年 — 3 篇接受，2 篇期刊修訂審查中'],
          ['17.6', '% CPU 推論加速 — MambaPSA 放進 YOLO26'],
          ['第 3', '系排 — GPA 4.27 / 4.3']
        ] : [
          ['80.8', '% mIoU on Cityscapes — DGM-Net, 53M parameters'],
          ['5', 'papers in 2026 — 3 accepted, 2 journal revisions under review'],
          ['17.6', '% faster CPU inference — MambaPSA inside YOLO26'],
          ['3rd', 'in the department — GPA 4.27 / 4.3']
        ], 7);
      },
      cv: function () { linkLine(t('CV, two pages: ', '履歷，兩頁：'), 'Sheng-Wei-Chan-Academic-CV.pdf', '/reports/Sheng-Wei-Chan-Academic-CV.pdf'); },
      notes: function () { linkLine(t('Admissions notes for juniors (in Chinese): ', '給學弟妹的推甄心得：'), 'admissions.html', '/admissions.html'); },
      contact: function () { linkLine(t('Write to ', '來信：'), EMAIL, 'mailto:' + EMAIL); },
      lang: function (arg) {
        var button = (arg === 'en' || arg === 'zh') && document.querySelector('[data-set-lang="' + arg + '"]');
        if (!button) { line(t('Use lang en or lang zh.', '用法：lang en 或 lang zh。'), 'warn'); return; }
        button.click();
        say('Language set to English.', '語言已切換為中文。');
      },
      cool: function () {
        if (onFormal) { say('Switching to the loud version…', '切換到酷炫版…'); go('/cool/'); }
        else say('You are already on the loud version.', '你已經在酷炫版了。');
      },
      formal: function () {
        if (onFormal) say('You are already on the formal site.', '你已經在正式版了。');
        else { say('Going back to the formal site…', '回正式版…'); go('/'); }
      },
      banner: function () { banner(); },
      ls: function () { line('papers/  projects/  cv.pdf  notes.html'); },
      clear: function () { queue.length = 0; out.textContent = ''; },
      sudo: function (arg) {
        if ((arg || '').toLowerCase().trim() === 'contact') {
          line('[sudo] password for visitor: ********');
          say('Access granted. Opening a direct line.', '權限通過。開啟直通線路。');
          linkLine(t('Write to ', '來信：'), EMAIL, 'mailto:' + EMAIL);
        } else {
          line(t('visitor is not in the sudoers file. The only sudo command that works here is: sudo contact', 'visitor 不在 sudoers 名單裡。這裡唯一有效的 sudo 指令是：sudo contact'), 'warn');
        }
      }
    };
    commands.exit = commands.formal;
    var VISIBLE = ['help', 'whoami', 'papers', 'open', 'goto', 'numbers', 'cv', 'notes', 'contact', 'lang', onFormal ? 'cool' : 'formal', 'banner', 'clear', 'sudo'];
    var TAKES_ARG = { open: 1, goto: 1, lang: 1, sudo: 1 };

    function run(raw) {
      var text = raw.trim();
      if (!text) return;
      follow = true;
      line(text, 'echo');
      history.push(text); hIndex = history.length;
      var parts = text.split(/\s+/), name = parts[0].toLowerCase(), arg = parts.slice(1).join(' ');
      if (Object.prototype.hasOwnProperty.call(commands, name)) commands[name](arg);
      else line(t('Unknown command: ' + name + '. Type help to see what works.', '沒有這個指令：' + name + '。輸入 help 看有哪些可用。'), 'warn');
      if (name !== 'clear' && name !== 'banner') gap();
    }

    // Tab completes command names and their arguments. On an empty line Tab keeps its normal
    // job (and Shift+Tab always does), so keyboard users can move on.
    function complete() {
      var value = input.value.replace(/^\s+/, ''), parts = value.split(/\s+/), pool, prefix, base;
      if (parts.length <= 1) { pool = VISIBLE; prefix = parts[0].toLowerCase(); base = ''; }
      else {
        var cmd = parts[0].toLowerCase(); prefix = parts.slice(1).join(' ').toLowerCase(); base = parts[0] + ' ';
        pool = cmd === 'open' ? Object.keys(PAGES) : cmd === 'goto' ? SECTIONS : cmd === 'lang' ? ['en', 'zh'] : cmd === 'sudo' ? ['contact'] : [];
      }
      var hits = pool.filter(function (n) { return n.indexOf(prefix) === 0; });
      if (!hits.length) return false;
      if (hits.length === 1) { input.value = base + hits[0] + (!base && TAKES_ARG[hits[0]] ? ' ' : ''); return true; }
      var common = hits[0];
      hits.forEach(function (h) { while (h.indexOf(common) !== 0) common = common.slice(0, -1); });
      input.value = base + common;
      line(hits.join('  '), 'dim');
      return true;
    }

    form.addEventListener('submit', function (ev) { ev.preventDefault(); run(input.value); input.value = ''; });
    input.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowUp' && history.length) { ev.preventDefault(); hIndex = Math.max(0, hIndex - 1); input.value = history[hIndex]; }
      else if (ev.key === 'ArrowDown' && history.length) { ev.preventDefault(); hIndex = Math.min(history.length, hIndex + 1); input.value = history[hIndex] || ''; }
      else if (ev.key === 'Tab' && !ev.shiftKey && input.value.trim()) { ev.preventDefault(); complete(); }
      else if (ev.key === 'Escape') input.blur();
    });
    win.addEventListener('click', function (ev) {
      if (ev.target.tagName !== 'A' && !String(window.getSelection())) input.focus({ preventScroll: true });
    });
    box.querySelectorAll('.term-chips [data-cmd]').forEach(function (b) {
      b.addEventListener('click', function () { run(b.dataset.cmd); });
    });

    // Start up the first time the terminal is actually on screen.
    var booted = false;
    function boot() { if (!booted) { booted = true; banner(); } }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) { io.disconnect(); boot(); }
      }, { threshold: 0.2 });
      io.observe(win);
    } else boot();
  }

  function start() { document.querySelectorAll('[data-terminal]').forEach(init); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
