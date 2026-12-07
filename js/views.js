/* ==========================================================
   视图层：学习台 / 单元星图 / 课时详情 / 错题本 / 单词卡 / 成长档案
   ========================================================== */
(function () {
  'use strict';
  var S = window.Store;
  var U = S.utils;
  var esc = U.esc;
  var $ = U.$, $$ = U.$$;

  /* ---------- 机甲头像 ---------- */
  // 驾驶员形象：雷雷=擎天柱 / 糖糖=阿尔茜（PNG 素材，assets/mech/）
  function machOf(kidId) {
    return ((kidId || S.state.active) === 'leilei') ? 'optimus' : 'arcee';
  }
  function machName(kidId) {
    return ((kidId || S.state.active) === 'leilei') ? '擎天柱' : '阿尔茜';
  }
  // 小尺寸（顶栏、切换器）用头部特写，30–40px 也认得出
  function avatar(kidId) {
    return '<img class="avatar-img" src="assets/mech/' + machOf(kidId) + '_face.png" alt="' + machName(kidId) + '">';
  }
  // 大尺寸（选人卡、结算）用全身
  function avatarFull(kidId) {
    return '<img class="avatar-full" src="assets/mech/' + machOf(kidId) + '.png" alt="' + machName(kidId) + '">';
  }

  function logo(size) {
    var s = size || 34;
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 40 40" fill="none">' +
      '<path d="M20 3 35 11v18L20 37 5 29V11L20 3Z" stroke="#2B5484" stroke-width="1.6" fill="#0E1B2E"/>' +
      '<path d="M20 9c-5 0-8 3-8 7v4l3 5 5 2 5-2 3-5v-4c0-4-3-7-8-7Z" fill="#E4002B"/>' +
      '<path d="M14 17h5l-1 3h-4ZM26 17h-5l1 3h4Z" fill="#FFC24B"/>' +
      '<path d="M20 9V5" stroke="#FFC24B" stroke-width="1.4"/>' +
      '<path d="M12 25h16" stroke="#FFC24B" stroke-width="1.2" opacity=".55"/>' +
      '</svg>';
  }

  /* 双层命名：功能名保底，主题名做副标。一年级看得懂，四年级觉得酷 */
  function themeTag(cn, en) {
    return '<span class="theme-tag">' + esc(cn) + '<i>' + esc(en) + '</i></span>';
  }

  /* 语文/数学不写 "Unit 1"，写“第一单元”；英语保留 Unit */
  function unitLabel(u, c) {
    var sb = c && c.subject;
    if (sb === 'en') return 'Unit ' + u.no;
    var cn = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
    return '第' + (cn[u.no] || u.no) + '单元';
  }

  /* 三科的“词”不是一回事：英语是词汇，语文是字词，数学是概念 */
  function wordUnit(c) {
    var sb = c && c.subject;
    return sb === 'ma' ? ' 个要点' : sb === 'zh' ? ' 个词' : ' 词';
  }
  function sentTabLabel(c) {
    var sb = c && c.subject;
    return sb === 'ma' ? '公式规律' : sb === 'zh' ? '重点句段' : '核心句型';
  }
  function gramTabLabel(c) {
    var sb = c && c.subject;
    return sb === 'ma' ? '解题方法' : sb === 'zh' ? '语文知识' : '语法点';
  }
  function memorizeLabel(c) {
    var sb = c && c.subject;
    return sb === 'ma' ? '记概念' : sb === 'zh' ? '记字词' : '记单词';
  }
  function wordTabLabel(c) {
    var sb = c && c.subject;
    return sb === 'ma' ? '概念' : sb === 'zh' ? '字词' : '词汇';
  }

  function starsHtml(n, size) {
    var h = '';
    for (var i = 0; i < 3; i++) h += window.icon('star', size || 13, i < n ? 'on' : '');
    return '<div class="stars">' + h + '</div>';
  }

  function setView(html) { $('#view').innerHTML = html; }

  /* 通用空态：册里没内容时用，别让页面白屏 */
  function placeholderView(title, msg) {
    return '<div class="view">' +
      '<div class="view-head"><div class="view-title"><span class="bar"></span><div>' +
        '<h1>' + esc(title) + '</h1></div></div></div>' +
      '<div class="book-empty"><div class="be-ico">' + icon('book', 34) + '</div>' +
        '<b>这里还没有内容</b><p>' + esc(msg) + '</p>' +
        '<button class="btn btn-primary" style="margin-top:14px;" onclick="window.App.go(\'#/units\')">去单元星图</button>' +
      '</div></div>';
  }

  /* =======================================================
     0. 首屏选人
     ======================================================= */
  function boot() {
    var h = '<div class="boot" id="boot">' +
      '<div class="boot-inner">' +
        '<div class="boot-logo">' + logo(62) + '</div>' +
        '<div class="boot-title">赛博学堂</div>' +
        '<div class="boot-sub">CYBERTRON ACADEMY · SELECT PILOT</div>' +
        '<div class="kid-cards">';

    ['leilei', 'tangtang'].forEach(function (id) {
      var k = S.state.kids[id];
      var c = COURSE[k.course];
      var cp = id === S.state.active ? progOf(k) : progOf(k);
      var isRed = id === 'leilei';
      h += '<button class="kid-card" data-kid="' + id + '" style="' +
        (isRed ? '--kid:#D80027;--kid-deep:#A00020;--kid-light:#FFE8EC;--kid-name:#D80027'
               : '--kid:#C9216E;--kid-deep:#96104F;--kid-light:#FDE8F1;--kid-name:#C9216E') + '">' +
        '<div class="avatar">' + avatarFull(id) + '</div>' +
        '<h3>' + esc(k.name) + '</h3>' +
        '<div class="kid-role">' + esc(k.role) + '</div>' +
        '<div class="kid-meta">' +
          '<span class="kid-stat">' + (k.grade === 4 ? '四年级' : '一年级') + ' 上册</span>' +
          '<span class="kid-stat">Lv.<b>' + Math.floor((k.xp || 0) / 100 + 1) + '</b></span>' +
          '<span class="kid-stat"><b>' + cp.done + '</b>/' + cp.total + ' 单元</span>' +
        '</div>' +
        '<span class="btn btn-primary">' + (id === S.state.active ? '继续任务' : '以这个身份进入') + '</span>' +
        '</button>';
    });

    h += '</div>' +
      '<p class="small muted" style="margin-top:22px;">进度与错题保存在这台设备的浏览器里。换设备请到「设置」里导出备份。</p>' +
      '</div></div>';
    document.body.insertAdjacentHTML('beforeend', h);
    $$('#boot .kid-card').forEach(function (b) {
      b.onclick = function () {
        S.setActive(b.getAttribute('data-kid'));
        S.sfxTap();
        $('#boot').classList.add('is-hidden');
        setTimeout(function () { var e = $('#boot'); if (e) e.remove(); }, 500);
        window.App.refreshShell();
        window.App.go('#/home');
      };
    });
  }

  function progOf(k) {
    var c = COURSE[k.course];
    if (!c) return { done: 0, total: 0 };
    var done = 0;
    c.units.forEach(function (u) {
      var rec = k.units[u.id];
      if (rec && rec.done) done++;
    });
    return { done: done, total: c.units.length };
  }

  /* =======================================================
     1. 学习台
     ======================================================= */
  function dash() {
    var k = S.kid();
    var c = S.course();
    var lv = S.levelInfo();
    var cp = S.courseProgress();
    var wq = S.wrongCount();
    var streak = k.streak.count || 0;
    var hour = new Date().getHours();
    var greet = hour < 6 ? '还在熬夜？' : hour < 11 ? '早上好' : hour < 14 ? '中午好' : hour < 18 ? '下午好' : '晚上好';

    var tasks = buildTasks(c);
    var lastUnit = findNextUnit(c);

    var C = 2 * Math.PI * 24;
    var dashLen = C * lv.pct / 100;

    var h = '<div class="view">' +
      '<div class="view-head">' +
        '<div class="view-title"><span class="bar"></span><div>' +
          '<h1>作战控制台</h1>' +
          '<div class="view-sub">' + (c.textbook ? esc(c.textbook) + ' · ' : '') + esc(c.label) + '</div>' +
        '</div></div>' +
      '</div>' +

      '<div class="dash-top">' +
        '<div class="panel hero-panel">' +
          '<div class="hero-greet">' + greet + '，驾驶员</div>' +
          '<div class="hero-name"><em>' + esc(k.name) + '</em> 已就位</div>' +
          '<div class="hero-line">' +
            (c.placeholder ? '这一册还没有内容，先回上册继续学。'
              : lastUnit ? '下一个任务：' + unitLabel(lastUnit, c) + ' · ' + esc(lastUnit.cn)
              : '全册单元已通关，去打一次错题收尾吧。') + '</div>' +
          '<div class="hero-xp">' +
            '<div class="lvl">' + lv.level + '</div>' +
            '<div class="info">' +
              '<div class="row-t"><span>能量等级 ' + lv.level + '</span><span class="mono">' + lv.inLevel + ' / 100 XP</span></div>' +
              '<div class="energy"><i style="width:' + lv.pct + '%"></i></div>' +
            '</div>' +
          '</div>' +
          '<div class="stat-row">' +
            '<div class="stat-box gold"><b>' + cp.doneUnits + '/' + cp.totalUnits + '</b><span>单元通关</span></div>' +
            '<div class="stat-box ' + (cp.stars ? 'green' : '') + '"><b>' + cp.stars + '</b><span>能量晶体（星）</span></div>' +
            '<div class="stat-box ' + (wq ? 'wrong' : '') + '"><b>' + wq + '</b><span>待消灭错题</span></div>' +
          '</div>' +
        '</div>' +

        '<div class="dash-side">' +
          '<div class="panel scope-panel">' +
            '<div class="panel-h"><div class="panel-t">学习范围 <small>SCOPE</small></div></div>' +
            '<div class="range-row"><span class="range-lb">学科</span>' + subjectSwitch(S.subject()) + '</div>' +
            '<div class="range-row"><span class="range-lb">册</span>' + bookSwitch(S.book(), S.bookList()) + '</div>' +
          '</div>' +
          '<div class="panel">' +
            '<div class="panel-h"><div class="panel-t">快速出击 <small>QUICK</small></div></div>' +
            '<div class="quick-grid">' +
              quick('#/units', 'grid', '单元星图', '全册 ' + c.units.length + ' 个单元') +
              quick('#/cards', 'cards', memorizeLabel(c), '翻卡记忆 · 可发音') +
              quick('#/wrong', 'book', '错题本', wq ? wq + ' 道等你消灭' : '暂时是空的') +
              quick('#/growth', 'chart', '成长档案', '星级 · 徽章 · 曲线') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="panel">' +
        '<div class="panel-h">' +
          '<div class="panel-t">今日任务 <small>TODAY</small></div>' +
          '<span class="tag ' + (streak > 0 ? 'tag-gold' : 'tag-neutral') + '">' + icon('fire', 12) + ' 连续 ' + streak + ' 天</span>' +
        '</div>' +
        '<div class="task-list">';
    if (!tasks.length) {
      h += '<div class="task-empty">' + icon('check', 20) +
        '<span>' + (c.placeholder ? '这一册还没有任务。切回上册，任务会回到这里。' : '今天的任务都做完了，去错题本翻翻有没有漏的。') + '</span></div>';
    }
    tasks.forEach(function (t, i) {
      h += '<button class="task-item" data-go="' + t.href + '">' +
        '<span class="task-idx">' + (i + 1) + '</span>' +
        '<span class="task-body"><b>' + esc(t.t) + '</b><span>' + esc(t.d) + '</span></span>' +
        '<span class="task-arrow">' + icon('right', 20) + '</span>' +
        '</button>';
    });
    h += '</div></div></div>';

    setView(h);
    $$('[data-go]').forEach(function (b) { b.onclick = function () { window.App.go(b.getAttribute('data-go')); }; });
    bindSubjectTabs();
    bindBookTabs();
  }

  function quick(href, ic, t, d) {
    var sz = S.kid().grade === 1 ? 44 : 32;
    return '<button class="quick-item" data-go="' + href + '">' +
      '<span class="qi-ico">' + icon(ic, sz) + '</span>' +
      '<span class="qi-b"><b>' + esc(t) + '</b><span class="qi-d">' + esc(d) + '</span></span>' +
      '</button>';
  }

  function findNextUnit(c) {
    for (var i = 0; i < c.units.length; i++) {
      if (!S.unitProgress(c.units[i]).done) return c.units[i];
    }
    return null;
  }

  function buildTasks(c) {
    var out = [];
    var next = findNextUnit(c);
    if (next) {
      out.push({ icon: 'play', t: '学习 ' + unitLabel(next, c) + ' · ' + next.cn, d: next.en + ' · ' + next.keyPoints.length + ' 个重点', href: '#/unit/' + next.id });
    }
    var wq = S.wrongCount();
    if (wq > 0) out.push({ icon: 'book', t: '消灭 ' + wq + ' 道错题', d: '错题重做一次，才算真的会', href: '#/wrong' });
    var cu = next || c.units[0];
    if (!cu) return out.slice(0, 3);   // 占位册没有单元
    var cr = S.unitProgress(cu);
    if (cr.cardKnown < cr.cardTotal) {
      out.push({ icon: 'cards', t: memorizeLabel(c) + ' · ' + unitLabel(cu, c), d: '还有 ' + (cr.cardTotal - cr.cardKnown) + ' 个没标记', href: '#/cards/' + cu.id });
    }
    if (!out.length) {
      out.push({ icon: 'medal', t: '全册通关，做一次总复习', d: '把所有错题过一遍，准备期末', href: '#/wrong' });
    }
    return out.slice(0, 3);
  }

  /* =======================================================
     2. 单元星图
     ======================================================= */
  function bindBookTabs() {
    $$('[data-book]').forEach(function (b) {
      b.onclick = function () {
        if (S.setBook(b.getAttribute('data-book'))) {
          S.sfxTap();
          window.App.refreshShell();
          window.App.render();
        }
      };
    });
  }

  function bindSubjectTabs() {
    $$('[data-subject]').forEach(function (b) {
      b.onclick = function () {
        if (S.setSubject(b.getAttribute('data-subject'))) {
          S.sfxTap();
          window.App.refreshShell();
          window.App.render();
        }
      };
    });
  }

  /* 学科切换条：语文 / 数学 / 英语 */
  function subjectSwitch(cur) {
    var h = '<div class="subject-tabs">';
    window.BookStore.subjects().forEach(function (sb) {
      h += '<button class="subject-tab' + (sb.id === cur ? ' is-on' : '') + '" data-subject="' + sb.id + '">' +
        icon(sb.icon, 16) + '<span>' + esc(sb.name) + '</span></button>';
    });
    return h + '</div>';
  }

  /* 册切换条：上册 / 下册。下册暂无教材内容，标「待填充」 */
  function bookSwitch(cur, books) {
    var h = '<div class="book-tabs">';
    books.forEach(function (b) {
      var on = cur && cur.id === b.id;
      h += '<button class="book-tab' + (on ? ' is-on' : '') + '" data-book="' + b.id + '">' +
        esc(b.short) +
        (b.placeholder ? '<span class="bt-todo">待填充</span>' : '') +
        '</button>';
    });
    h += '<span class="book-hint">' + (cur ? esc(cur.label) : '') + '</span></div>';
    return h;
  }

  function units() {
    var k = S.kid(), c = S.course(), cp = S.courseProgress();
    var next = findNextUnit(c);

    var h = '<div class="view">' +
      '<div class="view-head">' +
        '<div class="view-title"><span class="bar"></span><div>' +
          '<h1>单元星图 ' + themeTag('战区', 'SECTOR') + '</h1>' +
          '<div class="view-sub">' + esc(c.textbook ? c.textbook + ' · ' : '') + esc(c.label) +
            ' · ' + (c.placeholder ? '内容待填充' : '共 ' + c.units.length + ' 个单元') + '</div>' +
        '</div></div>' +
        '<div class="row" style="align-items:center;gap:10px;">' +
          '<span class="tag tag-gold">' + icon('star', 12) + ' ' + cp.stars + ' / ' + cp.maxStars + '</span>' +
          '<span class="tag tag-blue">掌握度 ' + Math.round(cp.mastery * 100) + '%</span>' +
        '</div>' +
      '</div>' +
      (c.placeholder ? placeholderBook() : '') +
      '<div class="unit-grid">';

    (c.units || []).forEach(function (u) {
      var p = S.unitProgress(u);
      var cls = p.done ? 'done' : (next && next.id === u.id ? 'active' : '');
      h += '<button class="unit-card ' + cls + '" data-unit="' + u.id + '">' +
        '<div class="unit-no"><span>UNIT ' + ('0' + u.no).slice(-2) + '</span>' +
          (p.done ? '<span class="tag tag-green">已通关</span>' :
            p.answered ? '<span class="tag tag-blue">进行中</span>' :
            (next && next.id === u.id ? '<span class="tag tag-blue">从这里开始</span>'
                                      : '<span class="tag tag-neutral">未开始</span>')) +
        '</div>' +
        '<div class="unit-en">' + esc(u.en) + '</div>' +
        '<div class="unit-cn">' + esc(u.cn) + ' · ' + esc(u.theme) + '</div>' +
        '<div class="unit-meta">' +
          (u.periods && u.periods.length ? '<span>' + u.periods.length + ' 课时</span>' : '') +
          '<span>' + u.quiz.length + ' 道题</span>' +
          '<span>' + u.words.length + wordUnit(c).trim() + '</span>' +
        '</div>' +
        (u.keyPoints && u.keyPoints[0] ? '<div class="unit-kp">' + esc(u.keyPoints[0].t) + '</div>' : '') +
        '<div class="unit-foot">' +
          starsHtml(p.stars) +
          '<span class="small muted mono">' + p.cardKnown + '/' + p.cardTotal + wordUnit(c) + '</span>' +
        '</div>' +
        '<div class="energy thin"><i style="width:' + p.percent + '%"></i></div>' +
        '</button>';
    });

    h += '</div></div>';
    setView(h);
    $$('[data-unit]').forEach(function (b) {
      b.onclick = function () { window.App.go('#/unit/' + b.getAttribute('data-unit')); };
    });
  }

  /* 占位册：能点进来，但不编内容 */
  function placeholderBook() {
    return '<div class="book-empty">' +
      '<div class="be-ico">' + icon('book', 34) + '</div>' +
      '<b>这一册还没有内容</b>' +
      '<p>下册教材的单元目录还没给到我，所以这里只留了壳子，不编内容——编了就是教你错的。</p>' +
      '<p class="small muted">回首页右侧的「学习范围」切回上册即可继续；拿到下册目录后，我会按同样结构把内容填进来。</p>' +
      '</div>';
  }

  /* =======================================================
     3. 单元详情
     ======================================================= */
  /* 课时进度轴：不拆词表、不假分层，只做「上过没有」的打卡 + 3 道随堂练 */
  function periodAxis(u, p) {
    var periods = u.periods || [];
    if (!periods.length) return '';
    var doneCount = 0, nodes = '';
    periods.forEach(function (name, i) {
      var done = S.periodDone(u.id, i);
      if (done) doneCount++;
      nodes += '<button class="pa-node' + (done ? ' is-done' : '') + '" data-period="' + i + '">' +
        '<span class="pa-no">' + (i + 1) + '</span>' +
        '<span class="pa-name">' + esc(name) + '</span>' +
        (done ? '<span class="pa-ok">' + icon('check', 12) + '</span>' : '') +
        '</button>';
      if (i < periods.length - 1) nodes += '<span class="pa-link' + (done ? ' is-done' : '') + '"></span>';
    });
    return '<div class="period-axis">' +
      '<div class="pa-head">' +
        '<b>本单元 ' + periods.length + ' 课时</b>' +
        '<span class="small muted">已上 ' + doneCount + ' 节 · 点一节课打卡，或直接做 3 道随堂练</span>' +
      '</div>' +
      '<div class="pa-track">' + nodes + '</div>' +
      '</div>';
  }

  function openPeriod(u, i) {
    var name = (u.periods || [])[i] || ('Period ' + (i + 1));
    var done = S.periodDone(u.id, i);
    window.UI.openModal(
      '<div class="modal-h"><b>Period ' + (i + 1) + ' · ' + esc(name) + '</b>' +
        '<button class="modal-x" data-x>' + icon('x', 16) + '</button></div>' +
      '<div class="modal-b">' +
        '<p class="muted" style="margin:0 0 18px;font-size:var(--fs-sub);line-height:1.75;">' +
          '这节课的具体词句以课本为准。打卡只表示「这节课上过了」，用来记录进度，不代替课本。</p>' +
        '<div class="row" style="gap:10px;flex-wrap:wrap;">' +
        (done
          ? '<span class="tag tag-green">' + icon('check', 13) + ' 已打卡</span>'
          : '<button class="btn btn-ghost" data-act="mark">' + icon('check', 16) + ' 打卡 · 上过了</button>') +
          '<button class="btn btn-primary" data-act="prac">' + icon('play', 15) + ' 随堂练 3 题</button>' +
        '</div>' +
      '</div>'
    );
    var close = window.UI.closeModal;
    document.querySelector('[data-x]').onclick = close;
    var mk = document.querySelector('[data-act="mark"]');
    if (mk) mk.onclick = function () {
      S.markPeriod(u.id, i);
      window.App.toast('已打卡：Period ' + (i + 1) + ' ' + name);
      close();
      window.App.render();
    };
    document.querySelector('[data-act="prac"]').onclick = function () {
      close();
      window.App.go('#/quiz/' + u.id + '?limit=3');
    };
  }

  function unitDetail(unitId, tab) {
    var u = S.unit(unitId);
    if (!u) { window.App.go('#/units'); return; }
    var c = S.course();
    tab = tab || 'kp';
    if (tab === 'letters' && !u.letters) tab = 'kp';
    var p = S.unitProgress(u);

    var h = '<div class="view">' +
      '<div class="view-head">' +
        '<div class="view-title"><span class="bar"></span><div>' +
          '<h1>' + unitLabel(u, c) + ' · ' + esc(u.cn) + '</h1>' +
          '<div class="view-sub mono">' + esc(u.en) + ' · 主题：' + esc(u.theme) + '</div>' +
        '</div></div>' +
        '<div class="row" style="align-items:center;gap:10px;flex-wrap:wrap;">' +
          starsHtml(p.stars) +
          '<button class="btn btn-primary" data-act="quiz">' + icon('play', 15) + ' 开始练习</button>' +
        '</div>' +
      '</div>' +

      periodAxis(u, p) +

      '<div class="tabs">' +
        tabBtn('kp', '重点内容', tab) +
        tabBtn('words', wordTabLabel(c) + ' ' + u.words.length, tab) +
        tabBtn('sent', sentTabLabel(c), tab) +
        tabBtn('gram', gramTabLabel(c), tab) +
        (u.letters ? tabBtn('letters', '字母', tab) : '') +
      '</div>' +
      '<div id="tab-body"></div>' +
      '</div>';

    setView(h);
    $('[data-act="quiz"]').onclick = function () { window.App.go('#/quiz/' + u.id); };
    $$('.tab').forEach(function (t) {
      t.onclick = function () { window.App.go('#/unit/' + u.id + '/' + t.getAttribute('data-tab')); };
    });
    $$('[data-period]').forEach(function (b) {
      b.onclick = function () { openPeriod(u, parseInt(b.getAttribute('data-period'), 10)); };
    });

    var body = $('#tab-body');
    if (tab === 'kp') body.innerHTML = kpHtml(u);
    else if (tab === 'words') body.innerHTML = wordsHtml(u);
    else if (tab === 'sent') body.innerHTML = sentHtml(u);
    else if (tab === 'gram') body.innerHTML = gramHtml(u);
    else body.innerHTML = lettersHtml(u);
    bindSpeak();
  }

  function tabBtn(key, label, cur) {
    return '<button class="tab ' + (key === cur ? 'is-on' : '') + '" data-tab="' + key + '">' + esc(label) + '</button>';
  }

  function kpHtml(u) {
    var h = '<div class="panel"><div class="panel-h"><div class="panel-t">这个单元要掌握的三件事 <small>KEY POINTS</small></div></div>' +
      '<div class="kp-list">';
    u.keyPoints.forEach(function (k, i) {
      h += '<div class="kp"><div class="kp-n">' + (i + 1) + '</div><div class="kp-b">' +
        '<b>' + esc(k.t) + '</b><p>' + esc(k.d) + '</p>' +
        (k.ex ? '<div class="ex">' + esc(k.ex) + '<em>' + esc(k.exCn || '') + '</em></div>' : '') +
        '</div></div>';
    });
    h += '</div></div>';

    h += '<div class="panel" style="margin-top:14px;"><div class="panel-h"><div class="panel-t">课时结构 <small>PERIODS</small></div></div>' +
      '<div class="row" style="flex-wrap:wrap;gap:8px;">';
    u.periods.forEach(function (pd) { h += '<span class="tag tag-neutral">' + esc(pd) + '</span>'; });
    h += '</div><p class="small muted" style="margin-top:12px;">复习时按这个顺序看：先看 Get ready（导入）的图和词，再看 Communicate（交际）的句型，最后用 Explore / Extend 拓展。</p></div>';
    return h;
  }

  function wordsHtml(u) {
    var rec = S.unitRec(u.id);
    var h = '<div class="panel"><div class="panel-h">' +
      '<div class="panel-t">本单元' + wordTabLabel(S.course()) + ' <small>' + u.words.length + ' WORDS</small></div>' +
      '<span class="small muted">点击喇叭听发音</span></div>' +
      '<div class="word-grid">';
    u.words.forEach(function (w) {
      var known = rec.cards.indexOf(w.w) >= 0;
      h += '<div class="word-item">' +
        '<button class="spk" data-say="' + esc(w.w) + '" title="读出这个词">' + icon('speaker', 18) + '</button>' +
        '<div class="word-main">' +
          '<b>' + esc(w.w) + (w.ph ? '<span class="word-ph">' + esc(w.ph) + '</span>' : '') +
            (w.tag ? '<span class="word-tag">' + esc(w.tag) + '</span>' : '') +
            (known ? '<span class="word-known">' + icon('check', 12) + ' 已记住</span>' : '') +
          '</b>' +
        '</div>' +
        '<div class="word-cn">' + esc(w.cn) + '</div>' +
        '</div>';
    });
    h += '</div></div>';
    return h;
  }

  function sentHtml(u) {
    var h = '<div class="panel"><div class="panel-h"><div class="panel-t">' + sentTabLabel(S.course()) + ' <small>SENTENCES</small></div>' +
      '<span class="small muted">点句子听读</span></div><div class="sent-list">';
    u.sentences.forEach(function (s) {
      h += '<div class="sent">' +
        '<div class="en"><button class="spk" data-say="' + esc(s.en) + '">' + icon('speaker', 12) + '</button>' +
        '<span>' + esc(s.en) + '</span></div>' +
        '<div class="cn">' + esc(s.cn) + '</div></div>';
    });
    h += '</div></div>';
    return h;
  }

  function gramHtml(u) {
    var h = '<div class="panel"><div class="panel-h"><div class="panel-t">语法与考点 <small>GRAMMAR</small></div></div>';
    u.grammar.forEach(function (g) {
      h += '<div class="gram"><b>' + esc(g.t) + '</b><p>' + esc(g.d) + '</p>';
      if (g.tips && g.tips.length) {
        h += '<ul>';
        g.tips.forEach(function (t) { h += '<li>' + esc(t) + '</li>'; });
        h += '</ul>';
      }
      h += '</div>';
    });
    h += '<p class="small muted">这些是本单元练习里反复出现的点，做题前先扫一遍。</p></div>';
    return h;
  }

  function lettersHtml(u) {
    var h = '<div class="panel"><div class="panel-h"><div class="panel-t">本单元必会字母 <small>LETTERS</small></div>' +
      '<span class="small muted">会听 · 会说 · 会读 · 会写</span></div>' +
      '<div class="word-grid">';
    (u.letters || []).forEach(function (l) {
      h += '<div class="word-item">' +
        '<button class="spk" data-say="' + esc(l.w) + '">' + icon('speaker', 13) + '</button>' +
        '<div class="word-main"><b style="font-size:19px;letter-spacing:2px;">' + esc(l.l) + '</b>' +
        '<span>' + esc(l.w) + '</span></div>' +
        '<div class="word-cn">' + esc(l.cn) + '</div></div>';
    });
    h += '</div><p class="small muted" style="margin-top:12px;">字母要能认、能读、能写四线三格。例词会读即可。</p></div>';
    return h;
  }

  function bindSpeak() {
    $$('[data-say]').forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        S.say(b.getAttribute('data-say'), 0.85);   // say = 说话 + 没响时给提示
      };
    });
  }

  /* =======================================================
     4. 错题本
     按人汇总（一个孩子的所有册共用一个本子）→ 按册筛选 → 按单元分组
     ======================================================= */
  var wbFilter = 'open';      // open / done / all
  var wbBook = 'all';         // 'all' 或 courseId

  /* 课程 id → 册对象（'zh-g4' → BOOKS['zh-g4a']） */
  function bookOfCourse(courseId) {
    for (var id in window.BOOKS) if (window.BOOKS[id].course === courseId) return window.BOOKS[id];
    return window.BOOKS[courseId] || null;
  }
  /* 取单元数据用于分组标题；直接读 COURSE，不走 S.unit()——
     后者会切换当前册，渲染过程中改档案会把顶栏和列表搞不一致 */
  function unitMetaOf(w) {
    var c = window.COURSE && window.COURSE[w.courseId];
    if (c && c.units) {
      for (var i = 0; i < c.units.length; i++) if (c.units[i].id === w.unitId) return c.units[i];
    }
    return null;
  }

  function wrongBook() {
    var k = S.kid();
    var all = k.wrongBook.slice();          // 跨册：不再只取当前册

    /* 册清单：只列真的有错题的册，避免一堆 0 条的空筛选 */
    var byBook = {};
    all.forEach(function (w) { byBook[w.courseId] = (byBook[w.courseId] || 0) + 1; });
    if (wbBook !== 'all' && !byBook[wbBook]) wbBook = 'all';

    var byStatus = all.filter(function (w) {
      if (wbFilter === 'open') return !w.mastered;
      if (wbFilter === 'done') return w.mastered;
      return true;
    });
    var list = wbBook === 'all' ? byStatus : byStatus.filter(function (w) { return w.courseId === wbBook; });

    var total = all.length;
    var fixed = all.filter(function (w) { return w.mastered; }).length;
    var fixPct = total ? Math.round(fixed / total * 100) : 0;

    /* 按单元分组 */
    var order = Object.keys(window.BOOKS || {});
    var groups = [], gmap = {};
    list.forEach(function (w) {
      var key = w.courseId + '|' + w.unitId;
      if (!gmap[key]) {
        gmap[key] = { key: key, courseId: w.courseId, unitId: w.unitId, unitNo: w.unitNo, unitEn: w.unitEn, items: [] };
        groups.push(gmap[key]);
      }
      gmap[key].items.push(w);
    });
    groups.sort(function (a, b) {
      var ba = order.indexOf(bookOfCourse(a.courseId) ? bookOfCourse(a.courseId).id : '');
      var bb = order.indexOf(bookOfCourse(b.courseId) ? bookOfCourse(b.courseId).id : '');
      return ba - bb || (a.unitNo || 0) - (b.unitNo || 0);
    });

    var openInList = list.filter(function (w) { return !w.mastered; }).length;

    var h = '<div class="view">' +
      '<div class="view-head">' +
        '<div class="view-title"><span class="bar"></span><div>' +
          '<h1>错题本 ' + themeTag('维修舱', 'REPAIR BAY') + '</h1>' +
          '<div class="view-sub">做错的题会自动收进来，重做对了才会被划掉' +
            (Object.keys(byBook).length ? ' · 全部册一个本子' : '') + '</div>' +
        '</div></div>' +
        (groups.length === 1 && openInList
          ? '<button class="btn btn-primary" data-act="redo-all">' + icon('refresh', 15) + ' 全部重做</button>' : '') +
      '</div>' +

      '<div class="repair-panel' + (total && fixed === total ? ' is-done' : '') + '">' +
        '<div class="rp-head"><b>机体状态</b>' +
          '<span>' + (total ? fixed + ' / ' + total + ' 处已修复' : '无损伤') + '</span></div>' +
        '<div class="energy"><i style="width:' + fixPct + '%"></i></div>' +
        '<p class="rp-note">' +
          (total === 0 ? '机体完好，没有待修的地方。' :
            fixed === total ? '全部修复完成，可以出任务了。' :
            '每修复一处，机体恢复一点；重做答对才算修好。') +
        '</p>' +
      '</div>' +

      '<div class="filter-bar">' +
        fchip('open', '待维修 ' + (total - fixed)) +
        fchip('done', '已修复 ' + fixed) +
        fchip('all', '全部 ' + all.length) +
      '</div>';

    /* 册筛选：只有涉及两册以上才出现，单一册时不添乱 */
    if (Object.keys(byBook).length > 1) {
      h += '<div class="filter-bar wb-book-bar">' +
        '<span class="filter-lb">册</span>' +
        '<button class="fchip ' + (wbBook === 'all' ? 'is-on' : '') + '" data-fb="all">全部册 ' + all.length + '</button>';
      Object.keys(byBook).sort(function (a, b) {
        var ba = bookOfCourse(a), bb = bookOfCourse(b);
        return (ba ? ba.grade : 0) - (bb ? bb.grade : 0) || a.localeCompare(b);
      }).forEach(function (cid) {
        var b = bookOfCourse(cid);
        var lb = b ? (window.BookStore.subjectName(b.subject) + '·' + b.short) : cid;
        h += '<button class="fchip ' + (wbBook === cid ? 'is-on' : '') + '" data-fb="' + cid + '">' +
          esc(lb) + ' ' + byBook[cid] + '</button>';
      });
      h += '</div>';
    }

    if (!list.length) {
      h += '<div class="panel"><div class="empty">' + icon('shield', 52) +
        '<b>' + (wbFilter === 'done' ? '还没有修好的损伤' : '机体完好，没有损伤') + '</b>' +
        '<span>' + (wbFilter === 'done' ? '把损伤修好，它就会记在这里'
          : wbBook !== 'all' ? '这一册还没有错题，切「全部册」看看别的册' : '去练一次，做错的题会自动进维修舱') + '</span>' +
        '<div style="margin-top:16px;"><button class="btn" data-go="#/units">去单元星图</button></div>' +
        '</div></div>';
    } else {
      groups.forEach(function (g) {
        var b = bookOfCourse(g.courseId);
        var u = unitMetaOf(g.items[0]);
        var openN = g.items.filter(function (w) { return !w.mastered; }).length;
        var head = (b ? window.BookStore.subjectName(b.subject) + ' · ' + b.short : g.courseId) +
          ' · ' + (u ? unitLabel(u, { subject: b ? b.subject : '' }) : 'Unit ' + g.unitNo);
        h += '<div class="wb-group">' +
          '<div class="wb-group-h">' +
            '<b>' + esc(head) + '</b>' +
            '<span class="wb-group-nm">' + esc(u ? u.cn : (g.unitEn || '')) + '</span>' +
            '<span class="tag ' + (openN ? 'tag-red' : 'tag-green') + '">' +
              (openN ? '待修 ' + openN + ' / ' + g.items.length : '已全部修复 ' + g.items.length) + '</span>' +
            (openN ? '<button class="btn btn-sm btn-ghost" data-redo-group="' + esc(g.key) + '">' +
              icon('refresh', 13) + ' 重做本组 ' + openN + ' 道</button>' : '') +
          '</div>' +
          g.items.map(wrongItem).join('') +
          '</div>';
      });
    }
    h += '</div>';
    setView(h);

    $$('[data-f]').forEach(function (b) {
      b.onclick = function () { wbFilter = b.getAttribute('data-f'); wrongBook(); };
    });
    $$('[data-fb]').forEach(function (b) {
      b.onclick = function () { wbBook = b.getAttribute('data-fb'); wrongBook(); };
    });

    function redoGroup(key) {
      var items = list.filter(function (w) { return w.courseId + '|' + w.unitId === key && !w.mastered; });
      if (!items.length) return;
      window.App.go('#/quiz/' + items[0].unitId + '?wrong=' + items.map(function (w) { return w.qi; }).join(','));
    }
    var ra = $('[data-act="redo-all"]');
    if (ra) ra.onclick = function () { if (groups.length) redoGroup(groups[0].key); };
    $$('[data-redo-group]').forEach(function (b) {
      b.onclick = function () { redoGroup(b.getAttribute('data-redo-group')); };
    });
    $$('[data-go]').forEach(function (b) { b.onclick = function () { window.App.go(b.getAttribute('data-go')); }; });
    $$('[data-redo]').forEach(function (b) {
      b.onclick = function () {
        var w = findWrong(b.getAttribute('data-redo'));
        if (!w) return;
        window.App.go('#/quiz/' + w.unitId + '?wrong=' + w.qi);
      };
    });
    $$('[data-master]').forEach(function (b) {
      b.onclick = function () {
        S.markMastered(b.getAttribute('data-master'));
        window.UI.toast('已标记为掌握，能量 +5', 'ok');
        wrongBook();
      };
    });
    $$('[data-del]').forEach(function (b) {
      b.onclick = function () {
        S.removeWrong(b.getAttribute('data-del'));
        window.UI.toast('已从错题本移除');
        wrongBook();
      };
    });
    bindSpeak();
  }

  function fchip(v, label) {
    return '<button class="fchip ' + (wbFilter === v ? 'is-on' : '') + '" data-f="' + v + '">' + esc(label) + '</button>';
  }

  function findWrong(id) {
    return S.kid().wrongBook.filter(function (w) { return w.id === id; })[0];
  }

  function wrongItem(w) {
    /* 题型的叫法按这条错题自己所属的学科来（跨册混排时不能再看当前册） */
    var isEn = String(w.courseId || '').indexOf('en-') === 0;
    var typeName = {
      choice: '选择题', listen: '听力题', judge: '判断题',
      fill: isEn ? '拼写题' : '填空题', order: isEn ? '连词成句' : '排序题'
    }[w.type] || '练习';
    var rightText = String(w.answer);
    if ((w.type === 'choice' || w.type === 'listen') && w.opts) rightText = w.opts[w.answer];
    if (w.type === 'judge') rightText = w.answer ? '对' : '错';

    var h = '<div class="wrong-item ' + (w.mastered ? 'mastered' : '') + '">' +
      '<div class="wrong-head">' +
        '<span class="tag tag-neutral">' + typeName + '</span>' +
        (w.mastered ? '<span class="tag tag-green">已掌握</span>' : (w.tries > 1 ? '<span class="tag tag-red">错 ' + w.tries + ' 次</span>' : '')) +
        '<span class="small muted" style="margin-left:auto;">' + (w.at || '').slice(0, 10) + '</span>' +
      '</div>' +
      '<div class="wrong-q">' + esc(w.q) + '</div>' +
      '<div class="wrong-ans">' +
        '<span>你的答案：<b class="no">' + esc(w.your == null ? '（未作答）' : (typeof w.your === 'boolean' ? (w.your ? '对' : '错') : (w.opts && w.type !== 'fill' && w.type !== 'order' ? w.opts[w.your] : w.your))) + '</b></span>' +
        '<span>正确答案：<b class="ok">' + esc(rightText) + '</b></span>' +
      '</div>' +
      (w.exp ? '<div class="wrong-exp">' + esc(w.exp) + '</div>' : '') +
      '<div class="wrong-acts">' +
        '<button class="btn btn-sm btn-primary" data-redo="' + w.id + '">' + icon('refresh', 13) + ' 修复这道</button>' +
        (w.mastered ? '' : '<button class="btn btn-sm btn-ghost" data-master="' + w.id + '">标记已掌握</button>') +
        '<button class="btn btn-sm btn-ghost" data-del="' + w.id + '" title="从错题本移除">' + icon('trash', 16) + ' 删除</button>' +
      '</div></div>';
    return h;
  }

  /* =======================================================
     5. 单词卡
     ======================================================= */
  var cardState = { unitId: null, idx: 0, flipped: false };

  function cards(unitId) {
    var c = S.course();
    if (!unitId) {
      // 有未完成单元就默认第一个，否则第一个单元
      var nx = findNextUnit(c) || c.units[0];
      if (!nx) { setView(placeholderView('单词卡', '这一册还没有单元，暂时没有单词可记。')); return; }
      unitId = nx.id;
    }
    var u = S.unit(unitId);
    if (!u) { setView(placeholderView('单词卡', '找不到这个单元，可能它属于别的册。')); return; }
    cardState.unitId = unitId;
    if (cardState.idx >= u.words.length) cardState.idx = 0;

    var rec = S.unitRec(u.id);
    var w = u.words[cardState.idx];

    var h = '<div class="view">' +
      '<div class="view-head">' +
        '<div class="view-title"><span class="bar"></span><div>' +
          '<h1>单词卡 ' + themeTag('数据核心', 'DATA CORE') + '</h1>' +
          '<div class="view-sub">点卡片翻面 · 记住了就点亮，不记得再来一次</div>' +
        '</div></div>' +
      '</div>' +
      '<div class="filter-bar">';
    c.units.forEach(function (uu) {
      var p = S.unitProgress(uu);
      h += '<button class="fchip ' + (uu.id === unitId ? 'is-on' : '') + '" data-cu="' + uu.id + '">Unit ' + uu.no +
        ' <span style="opacity:.6">' + p.cardKnown + '/' + p.cardTotal + '</span></button>';
    });
    h += '</div>' +
      '<div class="panel"><div class="panel-h">' +
        '<div class="panel-t">' + unitLabel(u, S.course()) + ' · ' + esc(u.cn) + ' <small>WORDS</small></div>' +
        '<span class="small muted mono">' + (cardState.idx + 1) + ' / ' + u.words.length + '</span>' +
      '</div>' +
      '<div class="card-stage">' +
        '<div class="flashcard ' + (cardState.flipped ? 'flipped' : '') + '" id="fc">' +
          '<div class="face front">' +
            '<span class="tip">第 ' + (cardState.idx + 1) + ' 词 · 共 ' + u.words.length + ' 个</span>' +
            '<span class="w">' + esc(w.w) + '</span>' +
            (w.ph ? '<span class="ph">' + esc(w.ph) + '</span>' : '') +
            '<span class="tip">点一下卡片，翻到背面看中文</span>' +
          '</div>' +
          '<div class="face back">' +
            '<span class="tip">' + esc(w.tag || 'WORD') + '</span>' +
            '<span class="cn">' + esc(w.cn) + '</span>' +
            '<span class="ph">' + esc(w.w) + (w.ph ? ' ' + w.ph : '') + '</span>' +
            '<span class="tip">' + (rec.cards.indexOf(w.w) >= 0 ? '已记住 ✓' : '还没记住') + '</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="card-nav">' +
        '<button class="btn btn-ghost btn-sm" id="prev">' + icon('left', 18) + '</button>' +
        '<button class="btn btn-ghost btn-sm" id="say">' + icon('speaker', 18) + ' 读一遍</button>' +
        '<button class="btn btn-ghost btn-sm" data-mark="0">还不熟</button>' +
        '<button class="btn btn-primary btn-sm" data-mark="1">' + icon('check', 18) + ' 记住了</button>' +
        '<button class="btn btn-ghost btn-sm" id="next">' + icon('right', 18) + '</button>' +
      '</div>' +
      '<div style="margin-top:16px;">' +
        '<div class="row" style="justify-content:space-between;font-size:12px;color:var(--text-3);margin-bottom:6px;">' +
          '<span>本单元记忆进度</span><span class="mono">' + rec.cards.length + ' / ' + u.words.length + '</span>' +
        '</div>' +
        '<div class="energy"><i style="width:' + (rec.cards.length / u.words.length * 100) + '%"></i></div>' +
      '</div>' +
      '</div></div>';

    setView(h);

    var fc = $('#fc');
    fc.onclick = function () {
      cardState.flipped = !cardState.flipped;
      fc.classList.toggle('flipped');
      S.sfxTap();
    };
    $('#say').onclick = function () { S.say(w.w, 0.8); };

    $('#prev').onclick = function () {
      cardState.idx = (cardState.idx - 1 + u.words.length) % u.words.length;
      cardState.flipped = false; cards(unitId);
    };
    $('#next').onclick = function () {
      cardState.idx = (cardState.idx + 1) % u.words.length;
      cardState.flipped = false; cards(unitId);
    };
    $$('[data-mark]').forEach(function (b) {
      b.onclick = function () {
        var known = b.getAttribute('data-mark') === '1';
        S.setCardKnown(u.id, w.w, known);
        if (known) { S.sfxRight(); window.UI.toast('已记住 ' + w.w + '，能量 +2', 'ok'); }
        else S.sfxWrong();
        cardState.idx = (cardState.idx + 1) % u.words.length;
        cardState.flipped = false;
        cards(unitId);
      };
    });
    $$('[data-cu]').forEach(function (b) {
      b.onclick = function () {
        cardState.idx = 0; cardState.flipped = false;
        cards(b.getAttribute('data-cu'));
      };
    });
  }

  /* =======================================================
     6. 成长档案
     ======================================================= */
  function growth() {
    var k = S.kid(), c = S.course(), cp = S.courseProgress(), lv = S.levelInfo();
    var rk = S.rankInfo();
    var wp = S.weapons();
    var wpOn = wp.filter(function (x) { return x.on; }).length;
    var max = 0;
    var bars = c.units.map(function (u) {
      var p = S.unitProgress(u);
      max = Math.max(max, p.right);
      return { u: u, p: p };
    });
    /* 占位册没有单元、也没有单元可比较：退回一个“空档案”的骨架，
       不能拿 c.units[0] 去取（会抛 undefined.quiz，整页白屏） */
    var maxRight = Math.max(1, (c.units[0] && c.units[0].quiz.length) || 1);
    var sumRight = 0;
    bars.forEach(function (b) { sumRight += b.p.right; });

    var chartHtml = (sumRight === 0 || !c.units.length)
      ? '<div class="empty" style="padding:38px 20px;">' + icon('chart', 52) +
        '<b>' + (c.units.length ? '还没有答题记录' : '这一册还没有单元') + '</b>' +
        '<span>' + (c.units.length ? '做完一个单元的练习，这里就会长出柱子' : '拿到下册教材目录后，这里会有内容') +
        '</span>' +
        (c.units.length ? '<div style="margin-top:16px;"><button class="btn btn-sm" data-go="#/units">去单元星图</button></div>' : '') +
        '</div>'
      : '<div class="bar-chart">' + bars.map(function (b) {
          var hgt = Math.round(b.p.right / maxRight * 100);
          return '<div class="bar-col" title="Unit ' + b.u.no + '：答对 ' + b.p.right + ' 题">' +
            '<span class="mono" style="font-size:10.5px;color:var(--text-3)">' + (b.p.right || '') + '</span>' +
            '<div class="bar ' + (hgt >= 100 ? 'full ' : '') + (hgt > 0 ? '' : 'is-zero') + '" style="height:' + hgt + '%"></div>' +
            '<span class="bl">U' + b.u.no + '</span></div>';
        }).join('') + '</div>';

    var h = '<div class="view">' +
      '<div class="view-head">' +
        '<div class="view-title"><span class="bar"></span><div>' +
          '<h1>成长档案 ' + themeTag('军衔档案', 'RANK FILE') + '</h1>' +
          '<div class="view-sub">' + esc(k.name) + ' · ' + esc(c.label) + ' · 能量等级 ' + lv.level + '</div>' +
        '</div></div>' +
      '</div>' +

      '<div class="rank-banner">' +
        '<div class="rb-medal">' + icon('medal', 36) + '</div>' +
        '<div class="rb-body">' +
          '<b>' + esc(rk.rank.name) + ' <small>' + esc(rk.rank.en) + '</small></b>' +
          '<div class="rb-line">' +
            (rk.next ? '距下一军衔「' + esc(rk.next.name) + '」还差 ' + rk.remain + ' 能量'
                     : '已是最高军衔，继续保持') + '</div>' +
          '<div class="energy"><i style="width:' + rk.pct + '%"></i></div>' +
        '</div>' +
        '<div class="rb-xp"><b>' + lv.xp + '</b><span>总能量 XP</span></div>' +
      '</div>' +

      '<div class="grid stat-grid" style="margin-bottom:14px;">' +
        stat(lv.xp, '总能量 XP', 'gold') +
        stat(cp.stars + '/' + cp.maxStars, '能量晶体', 'green') +
        stat(k.streak.count || 0, '连续天数', '') +
        stat((function () { var n = 0; Object.keys(k.units).forEach(function (id) { n += (k.units[id].cards || []).length; }); return n; })(), '记住的' + wordTabLabel(c), '') +
      '</div>' +
      '<div class="panel" style="margin-bottom:14px;">' +
        '<div class="panel-h"><div class="panel-t">各单元答对题数 <small>PROGRESS</small></div>' +
        '<span class="small muted">满分 ' + maxRight + ' 题 / 单元</span></div>' +
        chartHtml + '</div>' +

      '<div class="panel" style="margin-bottom:14px;">' +
        '<div class="panel-h"><div class="panel-t">军械库 <small>ARMORY</small></div>' +
        '<span class="small muted">' + wpOn + ' / ' + wp.length + ' 已点亮</span></div>' +
        '<div class="armory">' +
          wp.map(function (x) {
            return '<div class="wp-item ' + (x.on ? 'on' : 'locked') + '">' +
              '<span class="wp-ico">' + (window.MECH ? MECH.weapon(x.w.icon, 96) : icon(x.w.icon, 30)) + '</span>' +
              '<span class="wp-txt">' +
                '<b>' + esc(x.w.name) + '</b>' +
                '<span class="wp-en">' + esc(x.w.en) + '</span>' +
                '<span class="wp-note">' +
                  (x.on ? '已点亮' : '还差 ' + x.remain + ' 能量') +
                '</span>' +
              '</span></div>';
          }).join('') +
        '</div></div>' +

      '<div class="panel">' +
        '<div class="panel-h"><div class="panel-t">徽章墙 <small>BADGES</small></div>' +
        '<span class="small muted">' + k.badges.length + ' / ' + S.BADGES.length + '</span></div>' +
        '<div class="badge-wall">';
    S.BADGES.forEach(function (b) {
      var has = k.badges.indexOf(b.id) >= 0;
      h += '<div class="badge-item ' + (has ? 'has' : 'locked') + '">' +
        '<span class="bi">' + (window.MECH ? MECH.badge(b.id, 72) : icon(b.icon, 38)) + '</span>' +
        '<b>' + esc(b.name) + '</b><span>' + esc(b.desc) + '</span></div>';
    });
    h += '</div></div></div>';

    setView(h);
    $$('[data-go]').forEach(function (b) { b.onclick = function () { window.App.go(b.getAttribute('data-go')); }; });
    bindSubjectTabs();
    bindBookTabs();
  }

  function stat(v, label, cls) {
    return '<div class="stat-box ' + (cls || '') + '" style="padding:16px;"><b>' + v + '</b><span>' + esc(label) + '</span></div>';
  }

  /* =======================================================
     导出
     ======================================================= */
  window.Views = {
    boot: boot, dash: dash, units: units, unitDetail: unitDetail,
    wrongBook: wrongBook, cards: cards, growth: growth,
    avatar: avatar, logo: logo, starsHtml: starsHtml, machOf: machOf,
  };
})();
