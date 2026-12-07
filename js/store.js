/* ==========================================================
   核心：存储 · 进度 · 徽章 · 语音 · 音效
   存储介质：localStorage（本机）。file:// 下若被浏览器限制会自动降级为内存存储并提示。
   ========================================================== */
(function () {
  'use strict';

  var KEY = 'tf-academy-v3';   // V3：单元 id 带册前缀，旧档不兼容，直接开新档
  var memoryFallback = false;

  /* ---------- 工具 ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function todayKey(d) {
    var t = d || new Date();
    return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2);
  }
  function nowISO() { return new Date().toISOString(); }
  function uid() { return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4); }

  /* ---------- 默认状态 ---------- */
  var DEFAULT = {
    active: 'leilei',
    kids: {
      leilei: {
        id: 'leilei', name: '雷雷', grade: 4, course: 'zh-g4', subject: 'zh', book: 'zh-g4a', color: 'red',
        role: 'OPTIMUS PRIME · 擎天柱', xp: 0, streak: { count: 0, last: '' },
        units: {}, wrongBook: [], badges: [],
      },
      tangtang: {
        id: 'tangtang', name: '糖糖', grade: 1, course: 'zh-g1', subject: 'zh', book: 'zh-g1a', color: 'blue',
        role: 'ARCEE · 阿尔茜', xp: 0, streak: { count: 0, last: '' },
        units: {}, wrongBook: [], badges: [],
      },
    },
    settings: { voice: true, sound: true, fontScale: 1 },
  };

  var state = null;

  function deepDefault() { return JSON.parse(JSON.stringify(DEFAULT)); }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        // 合并默认值，兼容后续新增字段
        var base = deepDefault();
        state = Object.assign(base, parsed);
        state.kids.leilei = Object.assign(base.kids.leilei, parsed.kids && parsed.kids.leilei);
        state.kids.tangtang = Object.assign(base.kids.tangtang, parsed.kids && parsed.kids.tangtang);
        state.settings = Object.assign(base.settings, parsed.settings);
      } else {
        state = deepDefault();
      }
    } catch (e) {
      memoryFallback = true;
      state = deepDefault();
    }
  }

  function save() {
    if (memoryFallback) return false;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      memoryFallback = true;
      return false;
    }
  }

  load();

  /* ---------- 基础访问 ---------- */
  function kid() { return state.kids[state.active]; }
  /* 当前学科（语文/数学/英语） */
  function subject() {
    var k = kid();
    if (k.subject && window.BookStore) return k.subject;
    return 'zh';
  }
  /* 当前册。老存档的 book（如 'g4a'）在新格式里不存在，回落到该学科上册 */
  function book() {
    var k = kid();
    if (!window.BookStore) return null;
    var b = window.BookStore.get(k.book);
    if (b && b.subject === subject() && b.grade === k.grade) return b;
    var fb = window.BookStore.firstWithContent(subject(), k.grade);
    if (fb) { k.book = fb.id; return fb; }
    return null;
  }
  /* 当前册的课程数据。占位册返回空壳（units: []），视图层不用到处判空 */
  function course() {
    var b = book();
    if (window.BookStore) return window.BookStore.courseOf(b ? b.id : null);
    return COURSE[kid().course];
  }
  /* 当前学科在当前年级下的上下册 */
  function bookList() {
    return window.BookStore ? window.BookStore.of(subject(), kid().grade) : [];
  }
  function setBook(id) {
    var k = kid();
    if (!window.BookStore) return false;
    var b = window.BookStore.get(id);
    if (!b || b.grade !== k.grade) return false;
    k.book = id;
    k.subject = b.subject;
    save();
    return true;
  }
  /* 切换学科：定位到该学科当前年级上册 */
  function setSubject(sid) {
    var k = kid();
    if (!window.BookStore) return false;
    var b = window.BookStore.firstWithContent(sid, k.grade);
    if (!b) return false;
    k.subject = sid;
    k.book = b.id;
    save();
    return true;
  }
  /* 定位一个单元：先在当前册找，找不到就跨学科/跨册找，并把档案切过去。
     否则从错题本点另一个学科的题，会因为“当前册没有这个单元”而白屏。 */
  function focusUnit(unitId) {
    var k = kid();
    for (var key in COURSE) {
      var cc = COURSE[key];
      if (!cc || !cc.units || !cc.__prefixed) continue;
      for (var i = 0; i < cc.units.length; i++) {
        if (cc.units[i].id === unitId) {
          if (cc.bookId && k.book !== cc.bookId) {
            k.subject = cc.subject || k.subject;
            k.book = cc.bookId;
            save();
          }
          return cc.units[i];
        }
      }
    }
    return null;
  }

  function unit(unitId) {
    var c = course();
    if (c && c.units) {
      for (var i = 0; i < c.units.length; i++) if (c.units[i].id === unitId) return c.units[i];
    }
    return focusUnit(unitId);
  }
  function unitRec(unitId) {
    var k = kid();
    if (!k.units[unitId]) {
      k.units[unitId] = { right: [], wrong: [], cards: [], periods: [], done: false, lastAt: '' };
    }
    return k.units[unitId];
  }

  /* ---------- 进度计算 ---------- */
  /* 星级门槛：一年级题少，门槛放低一点；四年级要求更严 */
  function starThresholds() {
    return kid().grade === 4 ? { three: 0.9, two: 0.6 } : { three: 0.8, two: 0.5 };
  }

  function unitProgress(u) {
    var rec = kid().units[u.id] || { right: [], wrong: [], cards: [] };
    var total = u.quiz.length;
    var answered = {};
    rec.right.forEach(function (i) { answered[i] = 1; });
    rec.wrong.forEach(function (i) { answered[i] = 1; });
    var answeredCount = Object.keys(answered).length;
    var rightCount = rec.right.length;
    var mastery = total ? rightCount / total : 0;
    var th = starThresholds();
    var stars = mastery >= th.three ? 3 : mastery >= th.two ? 2 : mastery > 0 ? 1 : 0;
    var cardTotal = (u.words || []).length;
    var cardKnown = (rec.cards || []).length;
    return {
      total: total,
      answered: answeredCount,
      right: rightCount,
      wrong: rec.wrong.length,
      mastery: mastery,
      stars: stars,
      done: !!rec.done,
      percent: total ? Math.round(answeredCount / total * 100) : 0,
      cardTotal: cardTotal,
      cardKnown: cardKnown,
    };
  }

  function courseProgress() {
    var c = course();
    if (!c) return { totalUnits: 0, doneUnits: 0, mastery: 0, stars: 0 };
    var sum = 0, doneUnits = 0, stars = 0;
    c.units.forEach(function (u) {
      var p = unitProgress(u);
      sum += p.mastery;
      if (p.done) doneUnits++;
      stars += p.stars;
    });
    return {
      totalUnits: c.units.length,
      doneUnits: doneUnits,
      mastery: c.units.length ? sum / c.units.length : 0,
      stars: stars,
      maxStars: c.units.length * 3,
    };
  }

  /* 军衔：和能量等级并行的一条成长轴。等级只说明“攒了多少”，军衔说明“到哪一步了” */
  var RANKS = [
    { id: 'recruit',   name: '新兵',    en: 'RECRUIT',   xp: 0 },
    { id: 'scout',     name: '侦察兵',  en: 'SCOUT',     xp: 120 },
    { id: 'warrior',   name: '战士',    en: 'WARRIOR',   xp: 300 },
    { id: 'commander', name: '指挥官',  en: 'COMMANDER', xp: 550 },
    { id: 'leader',    name: '领袖',    en: 'LEADER',    xp: 900 }
  ];

  /* 武器：按总能量点亮，不是随机掉落——孩子能算出“再攒多少” */
  var WEAPONS = [
    { id: 'axe',    name: '能量斧', en: 'ENERGON AXE', xp: 0,   icon: 'axe' },
    { id: 'cannon', name: '臂炮',   en: 'ION CANNON',  xp: 150, icon: 'cannon' },
    { id: 'blade',  name: '双刃',   en: 'TWIN BLADE',  xp: 350, icon: 'blade' }
  ];

  function rankInfo() {
    var xp = kid().xp || 0;
    var cur = RANKS[0], next = null;
    for (var i = 0; i < RANKS.length; i++) {
      if (xp >= RANKS[i].xp) { cur = RANKS[i]; next = RANKS[i + 1] || null; }
    }
    var span = next ? next.xp - cur.xp : 1;
    var got = xp - cur.xp;
    return {
      rank: cur, next: next, got: got, span: span,
      pct: next ? Math.min(100, Math.round(got / span * 100)) : 100,
      remain: next ? next.xp - xp : 0
    };
  }

  function weapons() {
    var xp = kid().xp || 0;
    return WEAPONS.map(function (w) {
      return { w: w, on: xp >= w.xp, remain: Math.max(0, w.xp - xp) };
    });
  }

  /* 武器解锁：能量跨过阈值时收集一次，交给界面弹提示；不重复弹 */
  function collectUnlocks() {
    var k = kid();
    k.unlocked = k.unlocked || [];
    var xp = k.xp || 0;
    var out = [];
    WEAPONS.forEach(function (w) {
      if (xp >= w.xp && k.unlocked.indexOf(w.id) < 0) { k.unlocked.push(w.id); out.push(w); }
    });
    if (out.length) save();
    return out;
  }

  function levelInfo() {
    var xp = kid().xp;
    var lv = Math.floor(xp / 100) + 1;
    var inLv = xp % 100;
    return { level: lv, xp: xp, inLevel: inLv, need: 100, pct: inLv };
  }

  function wrongCount() {
    return kid().wrongBook.filter(function (w) { return !w.mastered; }).length;
  }

  /* ---------- 记录作答 ---------- */
  function addXp(n) {
    kid().xp = Math.max(0, (kid().xp || 0) + n);
    checkBadges();
    save();
  }

  function recordAnswer(u, qi, correct, extra) {
    var rec = unitRec(u.id);
    rec.lastAt = nowISO();
    var q = u.quiz[qi];
    if (correct) {
      if (rec.right.indexOf(qi) < 0) rec.right.push(qi);
      var wi = rec.wrong.indexOf(qi);
      if (wi >= 0) rec.wrong.splice(wi, 1);
      // 错题本里同题标记为已掌握
      kid().wrongBook.forEach(function (w) {
        if (w.courseId === course().id && w.unitId === u.id && w.qi === qi) w.mastered = true;
      });
    } else {
      if (rec.wrong.indexOf(qi) < 0) rec.wrong.push(qi);
      var ri = rec.right.indexOf(qi);
      if (ri >= 0) rec.right.splice(ri, 1);
      pushWrong(u, qi, q, extra);
    }
    addXp(correct ? 10 : -2);   // 答错扣 2，不做惩罚性清零
    save();
  }

  function pushWrong(u, qi, q, extra) {
    var list = kid().wrongBook;
    var found = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].courseId === course().id && list[i].unitId === u.id && list[i].qi === qi) { found = list[i]; break; }
    }
    var payload = {
      courseId: course().id,
      unitId: u.id,
      unitNo: u.no,
      unitEn: u.en,
      qi: qi,
      type: q.t,
      q: q.q,
      opts: q.o || null,
      answer: q.a,
      order: q.a && q.t === 'order' ? q.a : null,
      exp: q.e || '',
      say: q.say || '',
      your: extra && extra.your != null ? extra.your : null,
      at: nowISO(),
    };
    if (found) {
      found.at = payload.at;
      found.your = payload.your;
      found.mastered = false;
      found.tries = (found.tries || 1) + 1;
    } else {
      payload.id = uid();
      payload.mastered = false;
      payload.tries = 1;
      list.unshift(payload);
    }
  }

  function finishUnit(u) {
    var rec = unitRec(u.id);
    rec.done = true;
    var p = unitProgress(u);
    if (p.mastery >= 0.99) addXp(30);
    else if (p.mastery >= 0.6) addXp(15);
    save();
  }

  /* 课时打卡：把第 idx 节课标记为“上过了” */
  function markPeriod(unitId, idx) {
    var rec = unitRec(unitId);
    rec.periods = rec.periods || [];
    if (rec.periods.indexOf(idx) < 0) { rec.periods.push(idx); save(); return true; }
    return false;
  }
  function periodDone(unitId, idx) {
    var rec = kid().units[unitId];
    return !!(rec && rec.periods && rec.periods.indexOf(idx) >= 0);
  }

  function setCardKnown(unitId, word, known) {
    var rec = unitRec(unitId);
    var i = rec.cards.indexOf(word);
    if (known && i < 0) { rec.cards.push(word); addXp(2); }
    if (!known && i >= 0) { rec.cards.splice(i, 1); }
    save();
  }

  function markMastered(id) {
    kid().wrongBook.forEach(function (w) { if (w.id === id) w.mastered = true; });
    addXp(5);
    save();
  }
  function removeWrong(id) {
    var list = kid().wrongBook;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) { list.splice(i, 1); break; }
    save();
  }

  /* ---------- 连续学习 ---------- */
  function touchStreak() {
    var k = kid();
    var t = todayKey();
    if (k.streak.last === t) return k.streak.count;
    var y = new Date(); y.setDate(y.getDate() - 1);
    if (k.streak.last === todayKey(y)) k.streak.count += 1;
    else k.streak.count = 1;
    k.streak.last = t;
    save();
    return k.streak.count;
  }

  /* ---------- 徽章 ---------- */
  var BADGES = [
    { id: 'firstrun', name: '首航', desc: '完成第一次练习', icon: 'bolt', tier: 'bronze' },
    { id: 'perfect', name: '满能量', desc: '一次练习全对', icon: 'star', tier: 'gold' },
    { id: 'words20', name: '词汇猎手', desc: '记住 20 个单词', icon: 'book', tier: 'silver' },
    { id: 'clean10', name: '错题清道夫', desc: '消灭 10 道错题', icon: 'broom', tier: 'silver' },
    { id: 'star3', name: '三星单元', desc: '拿到一个三星单元', icon: 'medal', tier: 'gold' },
    { id: 'strike7', name: '七日连击', desc: '连续学习 7 天', icon: 'fire', tier: 'energy' },
    { id: 'allpass', name: '领导模块', desc: '全册单元通关', icon: 'cube', tier: 'legend' },
  ];

  function checkBadges() {
    var k = kid();
    var c = course();
    var have = function (id) { return k.badges.indexOf(id) >= 0; };
    var give = function (id) { if (!have(id)) { k.badges.push(id); return true; } return false; };
    var got = [];

    var totalRight = 0, totalKnown = 0, mastered = 0;
    Object.keys(k.units).forEach(function (uid) {
      totalRight += (k.units[uid].right || []).length;
      totalKnown += (k.units[uid].cards || []).length;
    });
    k.wrongBook.forEach(function (w) { if (w.mastered) mastered++; });

    if (totalRight > 0 && give('firstrun')) got.push('firstrun');
    if (totalKnown >= 20 && give('words20')) got.push('words20');
    if (mastered >= 10 && give('clean10')) got.push('clean10');
    if (k.streak.count >= 7 && give('strike7')) got.push('strike7');

    if (c) {
      var all3 = false, allDone = true;
      c.units.forEach(function (u) {
        var p = unitProgress(u);
        if (p.stars >= 3) all3 = true;
        if (!p.done) allDone = false;
      });
      if (all3 && give('star3')) got.push('star3');
      if (allDone && give('allpass')) got.push('allpass');
    }
    if (got.length && typeof window.onBadge === 'function') window.onBadge(got);
    return got;
  }
  function grantBadge(id) { if (kid().badges.indexOf(id) < 0) { kid().badges.push(id); save(); } }

  /* ---------- 切换角色 ---------- */
  function setActive(id) {
    if (!state.kids[id]) return;
    state.active = id;
    save();
  }

  /* ---------- 重置 / 导入导出 ---------- */
  function exportData() { return JSON.stringify(state, null, 2); }
  function importData(text) {
    var obj = JSON.parse(text);
    if (!obj || !obj.kids || !obj.kids.leilei) throw new Error('数据格式不正确');
    state = Object.assign(deepDefault(), obj);
    save();
  }
  function resetKid(id) {
    var base = deepDefault();
    state.kids[id] = base.kids[id];
    save();
  }
  function resetAll() { state = deepDefault(); save(); }

  /* ---------- 语音 ----------
     移动端朗读有三个坑，这里一次处理掉：
     ① iOS 首次 getVoices() 返回空数组，要等 voiceschanged；不能加载时就判定"没有英语音色"。
     ② iOS / 安卓在同一次点击里 cancel() 紧接着 speak()，这一句会被吞掉——
        只有真在播时才 cancel，且 cancel 之后隔一帧再 speak。
     ③ 朗读必须发生在用户手势里；安卓对"延时再 speak"会静默拒绝，
        所以常规路径不留延时，直接在手势任务里说。
     另外暴露 speechStatus() 给设置页自检：孩子只会说"没声音"，得能问出是哪一层断了。 */
  var SPEECH = {
    supported: !!window.speechSynthesis, voices: 0,
    enVoice: null, cnVoice: null, state: 'idle', lastError: '', lastAt: 0, unlocked: false,
  };
  var voiceReady = false;

  function pickVoice() {
    if (!window.speechSynthesis) return;
    var vs = window.speechSynthesis.getVoices() || [];
    SPEECH.voices = vs.length;
    if (!vs.length) return;            // iOS 首次为空，等下一次
    var en = null, cn = null, i, lg;
    for (i = 0; i < vs.length; i++) {
      lg = (vs[i].lang || '').toLowerCase();
      if (lg.indexOf('en-us') === 0) { en = vs[i]; break; }
    }
    if (!en) {
      for (i = 0; i < vs.length; i++) {
        if ((vs[i].lang || '').toLowerCase().indexOf('en') === 0) { en = vs[i]; break; }
      }
    }
    for (i = 0; i < vs.length; i++) {
      lg = (vs[i].lang || '').toLowerCase();
      if (lg.indexOf('zh') === 0 || lg.indexOf('cmn') === 0) { cn = vs[i]; break; }
    }
    SPEECH.enVoice = en;
    SPEECH.cnVoice = cn;
    voiceReady = true;
  }
  if (window.speechSynthesis) {
    pickVoice();
    window.speechSynthesis.onvoiceschanged = pickVoice;
  }

  /* 苹果/安卓在"首次点击前"音色表常为空，点一下再取一次。
     注意不要在这里先播一段空音频去"解锁"：多插一句会和真要播的那句抢通道，
     反而更容易没声音。朗读本来就在点击手势里调用，不需要预解锁。 */
  function refreshVoicesOnGesture() {
    if (!window.speechSynthesis) return;
    if (!voiceReady) pickVoice();
    SPEECH.unlocked = true;
  }
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('pointerdown', refreshVoicesOnGesture, { once: true, passive: true });
    document.addEventListener('touchstart', refreshVoicesOnGesture, { once: true, passive: true });
  }

  function buildUtterance(text, rate) {
    var u = new SpeechSynthesisUtterance(text);
    var isCn = /[\u4e00-\u9fa5]/.test(text);
    u.lang = isCn ? 'zh-CN' : 'en-US';
    var r = Number(rate) || (isCn ? 0.9 : 0.85);
    u.rate = Math.min(1.6, Math.max(0.5, r));
    u.pitch = 1;
    u.volume = 1;
    var v = isCn ? SPEECH.cnVoice : SPEECH.enVoice;
    if (v) u.voice = v;
    u.onstart = function () { SPEECH.state = 'speaking'; SPEECH.lastAt = Date.now(); SPEECH.lastError = ''; };
    u.onend = function () { if (SPEECH.state === 'speaking') SPEECH.state = 'idle'; };
    u.onerror = function (e) {
      var code = (e && (e.error || e.name)) || 'error';
      /* canceled / interrupted 是我们自己打断上一句造成的，不该报成故障 */
      if (code === 'canceled' || code === 'interrupted') {
        if (SPEECH.state === 'pending') SPEECH.state = 'idle';
        return;
      }
      SPEECH.state = 'error';
      SPEECH.lastError = code;
    };
    return u;
  }

  function speak(text, rate) {
    var str = String(text == null ? '' : text).trim();
    if (!state.settings.voice) { SPEECH.lastError = 'disabled'; return false; }
    if (!window.speechSynthesis) { SPEECH.lastError = 'unsupported'; return false; }
    if (!str) return false;
    var synth = window.speechSynthesis;
    if (!voiceReady) pickVoice();          // iOS 往往要等到第一次点击才有音色表
    var u = buildUtterance(str, rate);
    var fire = function () {
      try {
        if (synth.paused) synth.resume();
        synth.speak(u);
        if (SPEECH.state !== 'error') SPEECH.state = 'pending';
      } catch (e) {
        SPEECH.state = 'error';
        SPEECH.lastError = String((e && e.message) || e);
      }
    };
    if (synth.speaking || synth.pending) {
      /* 上一句还没说完：先收掉，隔一帧再说新的一句。
         （同一 tick 里 cancel+speak 是移动端"点了没声音"的最常见原因） */
      try { synth.cancel(); } catch (e) {}
      setTimeout(fire, 120);
    } else {
      fire();                              // 常规路径：留在手势里，安卓才不会静默拒绝
    }
    return true;
  }

  /* 点喇叭后如果始终没响，至少给一句人话，而不是静默失败 */
  var silenceHinted = false;
  function say(text, rate) {
    if (!state.settings.voice) {
      if (!silenceHinted && typeof window.UI !== 'undefined' && window.UI.toast) {
        silenceHinted = true;
        window.UI.toast('朗读是关着的：设置 → 英文朗读 打开它');
      }
      return false;
    }
    var ok = speak(text, rate);
    if (!ok || typeof window.UI === 'undefined' || !window.UI.toast) return ok;
    var t0 = Date.now();
    setTimeout(function () {
      var st = speechStatus();
      if (st.state === 'speaking' || st.state === 'pending' || st.lastAt > t0) return;
      if (silenceHinted) return;
      silenceHinted = true;
      if (!st.supported) window.UI.toast('这台设备的浏览器不支持朗读', 'bad');
      else if (!st.voices) window.UI.toast('系统里没有可用的朗读音色', 'bad');
      else if (st.state === 'error') window.UI.toast('朗读失败：' + (st.lastError || '未知原因'), 'bad');
      else window.UI.toast('没听到声音？看一下手机侧面的静音键和媒体音量', 'bad');
    }, 1100);
    return ok;
  }

  function speechStatus() {
    var synth = window.speechSynthesis;
    return {
      supported: !!synth,
      enabled: !!state.settings.voice,
      voices: synth ? (synth.getVoices() || []).length : 0,
      en: !!SPEECH.enVoice, zh: !!SPEECH.cnVoice,
      state: SPEECH.state, lastError: SPEECH.lastError, lastAt: SPEECH.lastAt,
      speaking: synth ? !!synth.speaking : false,
      pending: synth ? !!synth.pending : false,
    };
  }

  /* ---------- 音效（WebAudio 合成，无外部文件） ---------- */
  var actx = null;
  function beep(freq, dur, type, gain) {
    if (!state.settings.sound) return;
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      g.gain.value = 0.0001;
      o.connect(g); g.connect(actx.destination);
      var t = actx.currentTime;
      g.gain.exponentialRampToValueAtTime(gain || 0.06, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* 忽略 */ }
  }
  function sfxRight() { beep(880, 0.1, 'triangle'); setTimeout(function () { beep(1320, 0.16, 'triangle'); }, 85); }
  function sfxWrong() { beep(220, 0.16, 'sawtooth', 0.05); setTimeout(function () { beep(160, 0.2, 'sawtooth', 0.05); }, 110); }
  function sfxTap() { beep(520, 0.05, 'square', 0.03); }

  /* ---------- 导出接口 ---------- */
  window.Store = {
    get state() { return state; },
    get memoryFallback() { return memoryFallback; },
    kid: kid, course: course, book: book, bookList: bookList,
    RANKS: RANKS, WEAPONS: WEAPONS, rankInfo: rankInfo, weapons: weapons, collectUnlocks: collectUnlocks,
    setBook: setBook, subject: subject, setSubject: setSubject,
    unit: unit, unitRec: unitRec, markPeriod: markPeriod, periodDone: periodDone,
    focusUnit: focusUnit,
    starThresholds: starThresholds,
    unitProgress: unitProgress, courseProgress: courseProgress, levelInfo: levelInfo,
    wrongCount: wrongCount, recordAnswer: recordAnswer, finishUnit: finishUnit,
    setCardKnown: setCardKnown, markMastered: markMastered, removeWrong: removeWrong,
    touchStreak: touchStreak, addXp: addXp, setActive: setActive,
    exportData: exportData, importData: importData, resetKid: resetKid, resetAll: resetAll,
    save: save, BADGES: BADGES, grantBadge: grantBadge,
    speak: speak, say: say, speechStatus: speechStatus,
    sfxRight: sfxRight, sfxWrong: sfxWrong, sfxTap: sfxTap,
    utils: { $: $, $$: $$, esc: esc, todayKey: todayKey, uid: uid },
  };
})();
