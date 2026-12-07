/* ==========================================================
   练习引擎：choice / listen / fill / judge / order
   ========================================================== */
(function () {
  'use strict';
  var S = window.Store;
  var U = S.utils;
  var esc = U.esc;

  var ses = null; // 当前练习会话

  var OK_LINES = ['漂亮！这一题打得准。', '干得好，继续冲。', '能量到手，下一题。', '对了！这个点你记住了。'];
  var BAD_LINES = ['别急，我来看看哪里错了。', '这题有点绕，我们一起理一下。', '没关系，修好就是自己的了。', '错了不丢人，记住就行。'];
  function pickLine(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function start(unitId, opts) {
    opts = opts || {};
    var u = S.unit(unitId);
    if (!u) return;
    var order = u.quiz.map(function (_, i) { return i; });
    if (opts.onlyWrong && opts.items && opts.items.length) {
      order = opts.items.slice();
    } else {
      order = shuffle(order);
      if (opts.limit) order = order.slice(0, opts.limit);
    }
    ses = {
      unit: u,
      order: order,
      idx: 0,
      right: 0,
      wrong: 0,
      combo: 0,
      best: 0,
      answered: false,
      onlyWrong: !!opts.onlyWrong,
      backTo: opts.backTo || null,
    };
    render();
  }

  function cur() { return ses.order[ses.idx]; }

  /* 连击：连续答对才累加，答错清零。只在 ≥2 时出现，避免一题就弹 */
  function paintCombo(ok) {
    var el = U.$('#combo');
    if (!el) return;
    if (ses.combo >= 2) {
      el.className = 'combo-slot is-on';
      el.innerHTML = icon('bolt', 13) + ' ×' + ses.combo + ' 连击';
      el.classList.remove('pop');
      void el.offsetWidth;
      el.classList.add('pop');
    } else if (!ok && el.textContent) {
      el.className = 'combo-slot is-broken';
      el.innerHTML = '连击中断';
      setTimeout(function () {
        if (!el.classList.contains('is-broken')) return;
        el.className = 'combo-slot';
        el.innerHTML = '';
      }, 1200);
    } else {
      el.className = 'combo-slot';
      el.innerHTML = '';
    }
  }

  /* 三星通关：一次 1.5s 的变形庆祝，不打断阅读（2.1s 后自动消失） */
  function celebrate() {
    var mech = (window.Views && Views.machOf) ? Views.machOf(S.state.active) : 'optimus';
    var el = document.createElement('div');
    el.className = 'tf-celebrate';
    el.innerHTML =
      '<div class="tf-plate p1"></div><div class="tf-plate p2"></div>' +
      '<div class="tf-plate p3"></div><div class="tf-plate p4"></div>' +
      '<div class="tf-core"><img src="assets/mech/' + mech + '.png" alt=""></div>' +
      '<div class="tf-word">MISSION CLEAR<i>单元通关 · 机体变形完成</i></div>';
    document.body.appendChild(el);
    setTimeout(function () { el.classList.add('is-out'); }, 1500);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2100);
  }

  /* 英语写 U1，语文数学写“第一单元” */
  function quizUnitLabel() {
    var sb = (S.course() || {}).subject;
    if (sb === 'en') return 'U' + ses.unit.no;
    var cn = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
    return '第' + (cn[ses.unit.no] || ses.unit.no) + '单元';
  }

  function render() {
    if (!ses) return;
    if (ses.idx >= ses.order.length) return renderResult();
    var qi = cur();
    var q = ses.unit.quiz[qi];
    var pct = ses.idx / ses.order.length * 100;

    var html = '' +
      '<div class="view"><div class="quiz-wrap">' +
        '<div class="row" style="align-items:center;gap:10px;margin-bottom:14px;">' +
          '<button class="btn btn-ghost btn-sm" data-act="quit">' + icon('left', 14) + '退出</button>' +
          '<span class="tag tag-blue">' + quizUnitLabel() + ' · ' + esc(ses.unit.theme) + '</span>' +
          (ses.onlyWrong ? '<span class="tag tag-red">错题重做</span>' : '') +
        '</div>' +
        '<div class="quiz-hud">' +
          '<div class="qcount"><b>' + (ses.idx + 1) + '</b> / ' + ses.order.length + '</div>' +
          '<div class="energy"><i style="width:' + pct + '%"></i></div>' +
          '<div class="qcount" style="color:var(--green)">' + icon('check', 13) + ' ' + ses.right + '</div>' +
          '<span class="combo-slot" id="combo"></span>' +
        '</div>' +
        '<div class="panel q-panel" id="q-panel"></div>' +
      '</div></div>';

    var view = U.$('#view');
    view.innerHTML = html;
    paintCombo(true);   // 连击属于整轮，换题后要接着显示
    paintQuestion(q, qi);

    U.$('[data-act="quit"]').onclick = function () {
      go(ses.unit.id);
    };
  }

  function paintQuestion(q, qi) {
    var box = U.$('#q-panel');
    /* 题型名要按学科叫：英语是“拼写题/连词成句”，语文数学是“填空题” */
    var isEn = (S.course() || {}).subject === 'en';
    var typeLabel = {
      choice: '选择题', listen: '听力题', judge: '判断题',
      fill: isEn ? '拼写题' : '填空题',
      order: isEn ? '连词成句' : '排序题'
    }[q.t] || '练习';
    var h = '<div class="q-type">' + typeLabel + ' · QUESTION ' + (ses.idx + 1) + '</div>' +
      '<div class="q-body">';

    if (q.t === 'choice' || q.t === 'listen') {
      h += '<div class="q-text">' + fmtQ(q.q) + '</div>';
      if (q.t === 'listen') {
        var sp = S.speechStatus();
        var tip = sp.supported
          ? '点击喇叭听发音，选出对应的单词'
          : '这台设备的浏览器不支持朗读，看音标也能选';
        h += '<div class="row" style="align-items:center;gap:10px;margin:14px 0 18px;">' +
          '<button class="btn btn-blue" data-act="play">' + icon('speaker', 15) + ' 再听一遍</button>' +
          '<span class="small muted">' + esc(tip) + '</span></div>';
      } else {
        h += '<div class="q-hint">选一个正确答案</div>';
      }
      h += '<div class="opts" id="opts">';
      q.o.forEach(function (o, i) {
        h += '<button class="opt" data-opt="' + i + '">' +
          '<span class="opt-k">' + 'ABCD'[i] + '</span>' +
          '<span class="opt-v"><span class="en">' + esc(o) + '</span></span>' +
          '</button>';
      });
      h += '</div>';
    } else if (q.t === 'fill') {
      h += '<div class="q-text">' + fmtQ(q.q) + '</div>' +
        '<div class="q-hint">' + esc(q.hint || '') +
          (isEn ? '（只看英文，不看中文提示自己拼出来）' : '') + '</div>' +
        '<div class="fill-box">' +
          '<input class="fill-input" id="fill-in" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' + (isEn ? 'type here' : '在这里输入答案') + '">' +
          '<button class="btn btn-primary btn-block" data-act="submit-fill">确认答案</button>' +
        '</div>';
    } else if (q.t === 'judge') {
      h += '<div class="q-text">' + fmtQ(q.q) + '</div><div class="q-hint">判断这句话对不对</div>' +
        '<div class="opts" id="opts">' +
          '<button class="opt" data-opt="true"><span class="opt-k">' + icon('check', 13) + '</span><span class="opt-v">对</span></button>' +
          '<button class="opt" data-opt="false"><span class="opt-k">' + icon('x', 13) + '</span><span class="opt-v">错</span></button>' +
        '</div>';
    } else if (q.t === 'order') {
      var pool = shuffle(q.words);
      h += '<div class="q-text">连词成句，把下面的单词排成一句话：</div>' +
        '<div class="q-hint">先点单词放进句子，再点句子里的单词可以取回</div>' +
        '<div class="order-build" id="build"></div>' +
        '<div class="order-pool" id="pool" style="margin-top:10px;">';
      pool.forEach(function (w, i) {
        h += '<button class="chip" data-w="' + esc(w) + '" data-k="' + i + '">' + esc(w) + '</button>';
      });
      h += '</div>' +
        '<button class="btn btn-primary btn-block" style="margin-top:14px;" data-act="submit-order">确认答案</button>';
    }

      h += '<div id="fb"></div>';
      h += '</div>';   // .q-body 收尾：题面 + 选项 + 反馈是一个整体，宽屏下整体居中
    box.innerHTML = h;

    /* 绑定 */
    if (q.t === 'listen') {
      var pb = U.$('[data-act="play"]');
      if (pb) pb.onclick = function () { S.say(q.say, 0.8); };
      /* 自动播放在手机上没有用户手势，可能被静默拦掉；拦掉了也不至于卡住，
         按钮就在旁边，点一下即可（不在这里弹提示，免得每道题都跳一次） */
      setTimeout(function () { S.speak(q.say, 0.8); }, 260);
    }
    if (q.t === 'fill') {
      var inp = U.$('#fill-in');
      inp.focus();
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !ses.answered) checkFill(q);
      });
      U.$('[data-act="submit-fill"]').onclick = function () { checkFill(q); };
    }
    if (q.t === 'order') {
      bindOrder(q);
    }
    if (q.t === 'choice' || q.t === 'listen' || q.t === 'judge') {
      U.$$('#opts .opt').forEach(function (btn) {
        btn.onclick = function () {
          if (ses.answered) return;
          var v = btn.getAttribute('data-opt');
          var val = q.t === 'judge' ? (v === 'true') : parseInt(v, 10);
          judge(q, val, btn);
        };
      });
    }
  }

  function fmtQ(s) {
    // 把 ___ 变成金色空位
    return esc(s).replace(/_{2,}/g, '<span class="q-blank"></span>');
  }

  /* ---------- 判题 ---------- */
  function judge(q, val, btn) {
    if (ses.answered) return;
    ses.answered = true;
    var ok = String(val) === String(q.a);
    var opts = U.$$('#opts .opt');
    opts.forEach(function (b) {
      b.disabled = true;
      var v = b.getAttribute('data-opt');
      var match = q.t === 'judge' ? (v === 'true' ? true : false) : parseInt(v, 10);
      if (String(match) === String(q.a)) b.classList.add('is-right');
      if (b === btn && !ok) b.classList.add('is-wrong');
    });
    afterAnswer(q, ok, val);
  }

  function checkFill(q) {
    if (ses.answered) return;
    var inp = U.$('#fill-in');
    var val = (inp.value || '').trim();
    if (!val) { S.sfxWrong(); return; }
    ses.answered = true;
    var ok = val.toLowerCase() === String(q.a).toLowerCase();
    inp.classList.add(ok ? 'is-right' : 'is-wrong');
    inp.disabled = true;
    var sb = U.$('[data-act="submit-fill"]');
    if (sb) sb.disabled = true;
    afterAnswer(q, ok, val);
  }

  var build = [];
  function bindOrder(q) {
    build = [];
    var pool = U.$('#pool'), bd = U.$('#build');
    bd.innerHTML = '<span class="small muted" style="padding:6px;">点下面的单词开始组句…</span>';
    U.$$('#pool .chip').forEach(function (c) {
      c.onclick = function () {
        if (ses.answered) return;
        if (c.style.visibility === 'hidden') return;
        c.style.visibility = 'hidden';
        build.push({ w: c.getAttribute('data-w'), el: c });
        paintBuild();
        S.sfxTap();
      };
    });
    function paintBuild() {
      if (!build.length) {
        bd.innerHTML = '<span class="small muted" style="padding:6px;">点下面的单词开始组句…</span>';
        return;
      }
      bd.innerHTML = '';
      build.forEach(function (it, i) {
        var b = document.createElement('button');
        b.className = 'chip placed';
        b.textContent = it.w;
        b.onclick = function () {
          if (ses.answered) return;
          it.el.style.visibility = 'visible';
          build.splice(i, 1);
          paintBuild();
        };
        bd.appendChild(b);
      });
    }
    U.$('[data-act="submit-order"]').onclick = function () {
      if (ses.answered) return;
      if (!build.length) { S.sfxWrong(); return; }
      ses.answered = true;
      var mine = build.map(function (i) { return i.w; }).join(' ');
      var target = String(q.a);
      var ok = mine.replace(/\s+/g, ' ').trim() === target.replace(/\s+/g, ' ').trim();
      U.$('#pool').style.pointerEvents = 'none';
      U.$('[data-act="submit-order"]').disabled = true;
      afterAnswer(q, ok, mine);
    };
  }

  /* ---------- 作答后 ---------- */
  function afterAnswer(q, ok, val) {
    if (ok) {
      ses.right++;
      ses.combo = (ses.combo || 0) + 1;
      if (ses.combo > (ses.best || 0)) ses.best = ses.combo;
      S.sfxRight();
    } else {
      ses.wrong++;
      ses.combo = 0;
      S.sfxWrong();
    }
    paintCombo(ok);

    /* 能量跨过阈值时点亮武器，弹一次提示 */
    var unlocked = S.collectUnlocks();
    if (unlocked.length) {
      setTimeout(function () {
        window.App.toast('军械已点亮：' + unlocked.map(function (w) { return w.name; }).join('、'));
      }, 420);
    }

    S.recordAnswer(ses.unit, cur(), ok, { your: val });

    var ansText = String(q.a);
    if (q.t === 'choice' || q.t === 'listen') ansText = q.o[q.a];
    if (q.t === 'judge') ansText = q.a ? '对' : '错';

    var fb = U.$('#fb');
    var mech = ok ? 'bumblebee' : 'ratchet';
    var line = ok ? pickLine(OK_LINES) : pickLine(BAD_LINES);
    fb.innerHTML = '<div class="feedback ' + (ok ? '' : 'is-bad') + '">' +
      '<div class="fb-row">' +
        '<div class="fb-mech' + (ok ? '' : ' is-left') + '">' + MECH.avatar(mech, 108) +
          (ok ? '<span class="fb-gun"></span>' : '') + '</div>' +
        '<div class="fb-body">' +
          '<b>' + (ok ? '答对了！能量 +10' : '差一点，已记进错题本') + '</b>' +
          '<p class="fb-line">' + esc(line) + '</p>' +
          (ok ? '' : '<p>正确答案：<span class="ans">' + esc(ansText) + '</span></p>') +
          '<p class="fb-note">' + esc(q.e || '') + '</p>' +
        '</div>' +
      '</div></div>' +
      '<div class="row" style="margin-top:16px;gap:10px;">' +
        '<button class="btn btn-primary" style="flex:1;" data-act="next">' +
          (ses.idx + 1 >= ses.order.length ? '看结果' : '下一题') + ' ' + icon('right', 20) +
        '</button>' +
      '</div>';

    U.$('[data-act="next"]').onclick = function () {
      ses.idx++;
      ses.answered = false;
      render();
    };
    U.$('[data-act="next"]').focus();
  }

  /* ---------- 结算 ---------- */
  function renderResult() {
    var total = ses.order.length;
    var right = ses.right;
    var pct = total ? Math.round(right / total * 100) : 0;
    var lvPct = pct;
    S.finishUnit(ses.unit);
    if (right === total && total >= 5) S.grantBadge('perfect');

    /* 星级：四年级 90%/60%，一年级 80%/50% —— 一年级题少，错一题不该直接归零 */
    var th = S.starThresholds();
    var rate = total ? right / total : 0;
    var stars = rate >= th.three ? 3 : rate >= th.two ? 2 : right > 0 ? 1 : 0;
    var starNeed = function (n) { return Math.ceil(n === 3 ? th.three * total : th.two * total); };

    if (stars === 3) celebrate();

    var title = stars === 3 ? '全能量通关！' : stars === 2 ? '过关了，还能更强' : stars === 1 ? '装甲受损，再战一次' : '还没拿下这一关';
    var sub = stars === 3 ? '全部命中，这个单元你已经拿下了。' :
      stars === 2 ? '核心都对了。再对 ' + Math.max(0, starNeed(3) - right) + ' 道就能拿满三星。' :
      stars === 1 ? '先回去看一眼重点，再回来练一次——错题本已经帮你收好了。' :
      '这一轮没答对。别急，先从重点内容看起，再来一次。';

    U.$('#view').innerHTML = '<div class="view"><div class="quiz-wrap"><div class="panel result">' +
      '<div class="result-badge"><span class="pct">' + pct + '%</span></div>' +
      '<div class="result-stars">' +
        [0, 1, 2].map(function (i) {
          return '<span class="rs' + (i < stars ? ' on' : '') + '">' + icon('star', 26) + '</span>';
        }).join('') +
      '</div>' +
      '<h2>' + title + '</h2>' +
      '<p class="sub">' + sub + '</p>' +
      '<div class="result-stats">' +
        '<div class="stat-box green"><b>' + right + '</b><span>答对 · +' + (right * 10) + '</span></div>' +
        '<div class="stat-box wrong"><b>' + ses.wrong + '</b><span>答错 · −' + (ses.wrong * 2) + '</span></div>' +
        '<div class="stat-box gold"><b>' + lvPct + '%</b><span>正确率</span></div>' +
      '</div>' +
      '<p class="small muted" style="margin:-14px 0 22px;">本轮能量：+' + (right * 10) + ' − ' + (ses.wrong * 2) +
        '，能量值不会低于 0。</p>' +
      '<div class="result-acts">' +
        '<button class="btn btn-primary" data-act="again">' + icon('refresh', 15) + ' 再练一次</button>' +
        '<button class="btn" data-act="back">回到单元</button>' +
        (ses.wrong ? '<button class="btn btn-ghost" data-act="wrongbook">看错题本</button>' : '') +
      '</div>' +
      '</div></div></div>';

    U.$('[data-act="again"]').onclick = function () { start(ses.unit.id, { onlyWrong: false }); };
    U.$('[data-act="back"]').onclick = function () { go(ses.unit.id); };
    var wb = U.$('[data-act="wrongbook"]');
    if (wb) wb.onclick = function () { location.hash = '#/wrong'; };

    S.touchStreak();
  }

  /* ---------- 路由回调（由 app.js 注入） ---------- */
  var go = function () {};
  function setNavigator(fn) { go = fn; }

  window.Quiz = { start: start, setNavigator: setNavigator };
})();
