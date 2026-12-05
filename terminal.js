/* The site terminal. It starts itself on any element marked data-terminal="formal" or
   data-terminal="cool", and answers in whichever language the page is showing. */
(function () {
  'use strict';

  var root = document.documentElement;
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

  function init(box) {
    var onFormal = box.dataset.terminal === 'formal';
    var win = box.querySelector('.term-window'), out = box.querySelector('.term-out');
    var form = box.querySelector('.term-form'), input = form && form.querySelector('input');
    if (!win || !out || !form || !input) return;
    var history = [], hIndex = 0;

    function line(text, cls) { var p = document.createElement('p'); if (cls) p.className = cls; p.textContent = text; out.appendChild(p); }
    function linkLine(before, label, href) {
      var p = document.createElement('p'); p.appendChild(document.createTextNode(before));
      var a = document.createElement('a'); a.href = href; a.textContent = label; p.appendChild(a); out.appendChild(p);
    }
    function gap() { var d = document.createElement('div'); d.className = 'gap'; out.appendChild(d); }
    function say(en, zh) { (isZh() ? zh : en).split('\n').forEach(function (s) { line(s); }); }
    function go(href) { setTimeout(function () { location.href = href; }, 450); }
    // Two columns on a wide terminal; on a phone the description goes on its own indented line.
    function table(rows, width) {
      var narrow = out.clientWidth < 560, pad = new Array((width || 17) + 1).join(' ');
      rows.forEach(function (r) {
        if (narrow) { line(r[0]); line('  ' + r[1]); }
        else line((r[0] + pad).slice(0, Math.max(width || 17, r[0].length + 1)) + r[1]);
      });
    }

    var commands = {
      help: function () {
        table(isZh() ? [
          ['help', '這份清單'], ['whoami', '這是誰'], ['papers', '論文與專題'],
          ['open <名稱>', '打開其中一篇，例如 open dgm-net'],
          ['goto <區塊>', '跳到 research、publications、projects、news、about 或 contact'],
          ['numbers', '數字'], ['cv', '履歷（PDF）'], ['notes', '給學弟妹的推甄心得'], ['contact', '聯絡方式'],
          ['lang en|zh', '切換語言'], onFormal ? ['cool', '這個網站的酷炫版'] : ['formal', '回正式版'], ['clear', '清空畫面']
        ] : [
          ['help', 'this list'], ['whoami', 'who this is'], ['papers', 'papers and projects'],
          ['open <name>', 'open one of them, e.g. open dgm-net'],
          ['goto <section>', 'jump to research, publications, projects, news, about or contact'],
          ['numbers', 'the figures'], ['cv', 'the CV (PDF)'], ['notes', 'admissions notes for juniors (Chinese)'], ['contact', 'how to reach me'],
          ['lang en|zh', 'switch language'], onFormal ? ['cool', 'the loud version of this site'] : ['formal', 'back to the formal site'], ['clear', 'clear the screen']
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
      ls: function () { line('papers/  projects/  cv.pdf  notes.html'); },
      clear: function () { out.textContent = ''; },
      sudo: function (arg) {
        if ((arg || '').toLowerCase().replace(/\s+/g, ' ') === 'hire henry') {
          line('[sudo] password for visitor: ********');
          say('Access granted. Good call.', '權限通過。眼光不錯。');
          linkLine(t('Next step: write to ', '下一步：寫信到 '), EMAIL, 'mailto:' + EMAIL);
        } else {
          line(t('visitor is not in the sudoers file. The only sudo command that works here is: sudo hire henry', 'visitor 不在 sudoers 名單裡。這裡唯一有效的 sudo 指令是：sudo hire henry'), 'warn');
        }
      }
    };
    commands.exit = commands.formal;

    function run(raw) {
      var text = raw.trim();
      if (!text) return;
      line(text, 'echo');
      history.push(text); hIndex = history.length;
      var parts = text.split(/\s+/), name = parts[0].toLowerCase(), arg = parts.slice(1).join(' ');
      if (Object.prototype.hasOwnProperty.call(commands, name)) commands[name](arg);
      else line(t('Unknown command: ' + name + '. Type help to see what works.', '沒有這個指令：' + name + '。輸入 help 看有哪些可用。'), 'warn');
      if (name !== 'clear') gap();
      out.scrollTop = out.scrollHeight;
    }

    form.addEventListener('submit', function (ev) { ev.preventDefault(); run(input.value); input.value = ''; });
    input.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowUp' && history.length) { ev.preventDefault(); hIndex = Math.max(0, hIndex - 1); input.value = history[hIndex]; }
      else if (ev.key === 'ArrowDown' && history.length) { ev.preventDefault(); hIndex = Math.min(history.length, hIndex + 1); input.value = history[hIndex] || ''; }
    });
    win.addEventListener('click', function (ev) {
      if (ev.target.tagName !== 'A' && !String(window.getSelection())) input.focus({ preventScroll: true });
    });
    box.querySelectorAll('.term-chips [data-cmd]').forEach(function (b) {
      b.addEventListener('click', function () { run(b.dataset.cmd); });
    });
    say('This terminal knows everything on this site.\nType help, or tap a command below.', '這台終端機知道這個網站上的所有東西。\n輸入 help，或點下面的指令。');
    gap();
  }

  function boot() { document.querySelectorAll('[data-terminal]').forEach(init); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
