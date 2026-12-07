/* ==========================================================
   应用外壳：HUD · 路由 · 弹窗 · Toast · 设置
   ========================================================== */
(function () {
  'use strict';
  var S = window.Store;
  var U = S.utils;
  var $ = U.$, $$ = U.$$, esc = U.esc;

  /* ---------- Toast ---------- */
  function toast(msg, kind) {
    var wrap = $('#toast-wrap');
    var el = document.createElement('div');
    el.className = 'toast ' + (kind === 'ok' ? 'ok' : kind === 'bad' ? 'bad' : '');
    el.innerHTML = icon(kind === 'ok' ? 'check' : kind === 'bad' ? 'warning' : 'sparkle', 15) + '<span>' + esc(msg) + '</span>';
    wrap.appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity .3s, transform .3s';
      el.style.opacity = '0';
      el.style.transform = 'translateY(-6px)';
      setTimeout(function () { el.remove(); }, 320);
    }, 2200);
  }

  /* ---------- 弹窗 ---------- */
  function openModal(html) {
    var ov = $('#overlay');
    $('#modal').innerHTML = html;
    ov.classList.add('is-open');
  }
  function closeModal() { $('#overlay').classList.remove('is-open'); }

  /* ---------- 外壳渲染 ---------- */
  function renderShell() {
    var k = S.kid(), c = S.course(), lv = S.levelInfo(), wq = S.wrongCount();
    // 角色涂装挂在 <html> 上，糖糖会自动切到阿尔茜玫红 + 一年级大字号
    document.documentElement.setAttribute('data-kid', k.id);

    var h = '<header class="hud">' +
      '<div class="hud-brand">' +
        '<span class="hud-mark">' + Views.logo(36) + '</span>' +
        '<span class="hud-name"><b>赛博学堂</b><span>Cybertron Academy</span></span>' +
      '</div>' +
      '<button class="hud-btn" id="btn-home" title="回到学习台">' + icon('home', 20) + '<span>首页</span></button>' +
      '<div class="hud-spacer"></div>' +
      '<div class="hud-energy">' +
        '<div class="hud-chip" title="能量值"><i>' + icon('bolt', 16) + '</i><b>' + lv.xp + '</b><span>能量</span></div>' +
        '<div class="hud-chip hide-sm" title="待消灭错题"><i>' + icon('wrongbook', 16) + '</i><b>' + wq + '</b><span>错题</span></div>' +
        '<div class="hud-chip hide-sm" title="连续学习天数"><i>' + icon('fire', 16) + '</i><b>' + (k.streak.count || 0) + '</b><span>连击</span></div>' +
      '</div>' +
      '<button class="hud-btn" id="btn-set" title="设置">' + icon('settings', 20) + '<span>设置</span></button>' +
      '<button class="kid-switch" id="btn-kid" title="切换小朋友">' +
        '<span class="avatar" style="width:28px;height:28px;">' + Views.avatar(k.id) + '</span>' +
        '<span>' + esc(k.name) + '</span>' +
        '<span class="kdot"></span>' +
      '</button>' +
      '</header>';
    $('#hud-host').innerHTML = h;

    $('#btn-home').onclick = function () { go('#/home'); };
    $('#btn-set').onclick = settingsModal;
    $('#btn-kid').onclick = kidModal;
  }

  /* ---------- 切换小朋友 ---------- */
  function kidModal() {
    var h = '<div class="modal-h"><b>切换驾驶员</b><button class="modal-x" data-x>' + icon('x', 16) + '</button></div>' +
      '<div class="modal-b"><div class="grid" style="gap:10px;">';
    ['leilei', 'tangtang'].forEach(function (id) {
      var k = S.state.kids[id], c = COURSE[k.course];
      var isOn = S.state.active === id;
      h += '<button class="task-item ' + (isOn ? 'done' : '') + '" data-pick="' + id + '" style="width:100%;text-align:left;">' +
        '<span class="avatar" style="width:34px;height:34px;flex-shrink:0;">' + Views.avatar(id) + '</span>' +
        '<span class="task-body"><b>' + esc(k.name) + ' · ' + (k.grade === 4 ? '四年级' : '一年级') + '</b>' +
        '<span>' + esc(c.label) + ' · Lv.' + Math.floor((k.xp || 0) / 100 + 1) + ' · ' + (k.xp || 0) + ' XP</span></span>' +
        (isOn ? '<span class="tag tag-green">当前</span>' : '<span class="muted">' + icon('right', 16) + '</span>') +
        '</button>';
    });
    h += '</div></div>';
    openModal(h);
    $$('[data-pick]').forEach(function (b) {
      b.onclick = function () {
        S.setActive(b.getAttribute('data-pick'));
        closeModal();
        renderShell();
        go('#/home');
        toast('已切换到 ' + S.kid().name);
      };
    });
    $('[data-x]').onclick = closeModal;
  }

  /* ---------- 设置 ---------- */
  function settingsModal() {
    var k = S.kid();
    var h = '<div class="modal-h"><b>设置</b><button class="modal-x" data-x>' + icon('x', 16) + '</button></div>' +
      '<div class="modal-b">' +
        '<div class="switch-row"><span>英文朗读（点喇叭出声）</span>' +
          '<button class="switch ' + (S.state.settings.voice ? 'on' : '') + '" data-t="voice"></button></div>' +
        '<div class="switch-row"><span>答题音效</span>' +
          '<button class="switch ' + (S.state.settings.sound ? 'on' : '') + '" data-t="sound"></button></div>' +
        '<div class="switch-row"><span>朗读自检（点了没声音就试一下）</span>' +
          '<button class="btn btn-sm" data-act="voice-test">试听一句</button></div>' +
        '<p class="small muted" data-voice-status style="margin:-4px 0 0;"></p>' +
        '<div style="margin-top:18px;padding-top:16px;border-top:1px solid var(--line);">' +
          '<p class="small muted" style="margin-bottom:12px;">学习进度与错题保存在这台设备的浏览器里。换设备或清缓存前请先导出备份。</p>' +
          '<div class="grid" style="grid-template-columns:1fr 1fr;gap:8px;">' +
            '<button class="btn btn-sm" data-act="export">' + icon('download', 14) + ' 导出备份</button>' +
            '<button class="btn btn-sm" data-act="import">' + icon('upload', 14) + ' 导入备份</button>' +
          '</div>' +
          '<button class="btn btn-sm btn-ghost btn-block" style="margin-top:8px;" data-act="reset">' + icon('trash', 14) + ' 清空 ' + esc(k.name) + ' 的学习记录</button>' +
          (S.memoryFallback ? '<p class="small" style="color:var(--warn);margin-top:12px;">' + icon('warning', 13) + ' 当前浏览器禁止了本地存储，本次记录只在页面刷新前有效。</p>' : '') +
        '</div>' +
      '</div>';
    openModal(h);
    $('[data-x]').onclick = closeModal;

    $$('[data-t]').forEach(function (b) {
      b.onclick = function () {
        var key = b.getAttribute('data-t');
        S.state.settings[key] = !S.state.settings[key];
        S.save();
        b.classList.toggle('on');
        renderShell();
      };
    });

    /* 朗读自检：把"点了没声音"拆成可判断的几层——不支持 / 没音色 / 报错 / 触发了但听不见 */
    $('[data-act="voice-test"]').onclick = function () {
      S.speak('Hello, this is a test.', 0.9);
      setTimeout(function () {
        var st = S.speechStatus();
        var msg, kind;
        if (!st.supported) { msg = '这台浏览器不支持朗读'; kind = 'bad'; }
        else if (!st.voices) { msg = '系统报告 0 个音色，可能没装语音包'; kind = 'bad'; }
        else if (st.state === 'speaking' || st.speaking) { msg = '正在朗读（听不到就看侧边静音键和媒体音量）'; kind = 'ok'; }
        else if (st.state === 'error') { msg = '朗读报错：' + (st.lastError || '未知'); kind = 'bad'; }
        else if (st.lastAt && Date.now() - st.lastAt < 3000) { msg = '朗读已触发，音色 ' + st.voices + ' 个'; kind = 'ok'; }
        else { msg = '已调用但没触发：检查侧边静音键与媒体音量'; kind = 'bad'; }
        toast(msg, kind);
        var out = $('[data-voice-status]');
        if (out) {
          out.textContent = msg + '｜音色 ' + st.voices + '（英 ' + (st.en ? '有' : '无') +
            ' / 中 ' + (st.zh ? '有' : '无') + '）· 状态 ' + st.state +
            (st.lastError ? ' · ' + st.lastError : '');
        }
      }, 1500);
    };

    $('[data-act="export"]').onclick = function () {
      var txt = S.exportData();
      var blob = new Blob([txt], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '赛博学堂备份-' + U.todayKey() + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
      toast('备份已导出', 'ok');
    };

    $('[data-act="import"]').onclick = function () {
      var inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.json,application/json';
      inp.onchange = function () {
        var f = inp.files && inp.files[0];
        if (!f) return;
        var rd = new FileReader();
        rd.onload = function () {
          try {
            S.importData(String(rd.result));
            closeModal();
            renderShell();
            go('#/home');
            toast('备份已导入', 'ok');
          } catch (e) {
            toast('导入失败：文件格式不正确', 'bad');
          }
        };
        rd.readAsText(f, 'utf-8');
      };
      inp.click();
    };

    $('[data-act="reset"]').onclick = function () {
      var name = S.kid().name;
      openModal('<div class="modal-h"><b>确认清空？</b><button class="modal-x" data-x>' + icon('x', 16) + '</button></div>' +
        '<div class="modal-b"><p>' + esc(name) + ' 的能量、星级、单词记忆和错题本会全部归零，无法恢复。</p>' +
        '<p class="small muted" style="margin-top:8px;">建议先「导出备份」再操作。</p></div>' +
        '<div class="modal-f"><button class="btn btn-ghost" data-x>取消</button>' +
        '<button class="btn btn-primary" data-yes>确认清空</button></div>');
      $$('[data-x]').forEach(function (b) { b.onclick = settingsModal; });
      $('[data-yes]').onclick = function () {
        S.resetKid(S.state.active);
        closeModal();
        renderShell();
        go('#/home');
        toast('已清空 ' + name + ' 的记录');
      };
    };
  }

  /* ---------- 路由 ---------- */
  var routes = {};

  function parseHash() {
    var h = location.hash.replace(/^#/, '');
    if (!h) return { path: '/home', query: {} };
    var qi = h.indexOf('?');
    var qs = '';
    if (qi >= 0) { qs = h.slice(qi + 1); h = h.slice(0, qi); }
    var query = {};
    if (qs) {
      qs.split('&').forEach(function (kv) {
        var p = kv.split('=');
        query[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
      });
    }
    return { path: h, query: query };
  }

  function go(hash) {
    if (location.hash === hash) { render(); return; }
    location.hash = hash;
  }

  function render() {
    var r = parseHash();
    var s = r.path.split('/').filter(Boolean);

    /* 路由指向某个单元时先定位它。可能属于别的学科/别的册，定位会切换档案，
       所以这里要把顶栏一起刷新，否则学科高亮和头像状态会对不上 */
    if ((s[0] === 'unit' || s[0] === 'quiz' || s[0] === 'cards') && s[1]) {
      if (S.focusUnit(s[1])) refreshShell();
    }

    if (s[0] === 'units') return Views.units();
    if (s[0] === 'unit' && s[1]) return Views.unitDetail(s[1], s[2] || 'kp');
    if (s[0] === 'quiz' && s[1]) {
      var opts = { onlyWrong: false };
      if (r.query.limit) opts.limit = parseInt(r.query.limit, 10) || 0;
      if (r.query.wrong) {
        opts.onlyWrong = true;
        opts.items = r.query.wrong.split(',').map(function (x) { return parseInt(x, 10); })
          .filter(function (x) { return !isNaN(x); });
      }
      return Quiz.start(s[1], opts);
    }
    if (s[0] === 'wrong') return Views.wrongBook();
    if (s[0] === 'cards') return Views.cards(s[1]);
    if (s[0] === 'growth') return Views.growth();
    return Views.dash();
  }

  function refreshShell() { renderShell(); }

  /* ---------- 启动 ---------- */
  function init() {
    renderShell();
    // 只有当 URL 没有指定具体页面时才显示"选人"首屏；
    // 带 hash 的直接链接（或刷新到某一页）沿用上次选定的驾驶员，避免每次都要重选。
    if (!location.hash) window.Views.boot();
    else $('#boot') && $('#boot').remove();
    Quiz.setNavigator(function (unitId) { go('#/unit/' + unitId); });

    $('#overlay').onclick = function (e) { if (e.target === this) closeModal(); };
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeModal();
    });

    window.addEventListener('hashchange', function () {
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    if (location.hash) render(); else location.hash = '#/home';
    render();
  }

  window.App = { go: go, render: render, refreshShell: refreshShell, toast: toast };
  window.UI = { toast: toast, openModal: openModal, closeModal: closeModal };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
