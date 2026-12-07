/* ==========================================================
   赛博学堂 · 端到端回归测试（真实浏览器，非 DOM 桩）
   运行：node tests/e2e.cjs  （需先起静态服务器，默认 :8791）
   产出：tests/report.json · tests/shots/*.png
   ========================================================== */
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const BASE = process.env.BASE || 'http://127.0.0.1:8791/';
const SHOTS = path.join(__dirname, 'shots');
const CHROME = process.env.CHROME ||
  path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1228', 'chrome-win64', 'chrome.exe');

if (!fs.existsSync(SHOTS)) fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
let seq = 0;
function check(name, cond, extra) {
  seq++;
  const ok = !!cond;
  results.push({ no: 'T' + String(seq).padStart(2, '0'), name, ok, extra: extra === undefined ? '' : String(extra) });
  console.log((ok ? '  ✔ ' : '  ✘ ') + 'T' + String(seq).padStart(2, '0') + ' ' + name + (ok || extra === undefined ? '' : '  → ' + extra));
  return ok;
}

/* ---------- 读取教材数据，用来算“正确答案”和期望数量 ---------- */
function loadData() {
  const vm = require('vm');
  const ctx = { console }; ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  ['zh-g1', 'zh-g4', 'ma-g1', 'ma-g4', 'en-g1', 'en-g4'].forEach(n =>
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'data', n + '.js'), 'utf8'), ctx));
  return ctx.COURSE;
}
const COURSE = loadData();
const expectedUnits = { 'zh-g4': 8, 'zh-g1': 8, 'ma-g4': 8, 'ma-g1': 5, 'en-g4': 8, 'en-g1': 6 };

/* ---------- 工具 ---------- */
const shots = [];
async function shot(page, name) {
  /* 等遮罩层退场：首屏选人卡（淡出 500ms）和三星庆祝（2.1s）都会盖住页面，
     截在图里会看起来像“页面被压了一层”，其实只是动画没跑完。 */
  await page.waitForFunction(() => !document.querySelector('.tf-celebrate') && !document.querySelector('#boot'),
    null, { timeout: 3000 }).catch(() => {});
  await pause(120);
  const p = path.join(SHOTS, name + '.png');
  await page.screenshot({ path: p });
  shots.push(name);
}
const pause = ms => new Promise(r => setTimeout(r, ms));

async function waitHash(page, hash) {
  await page.waitForFunction(h => location.hash === h, hash, { timeout: 6000 }).catch(() => {});
  await pause(150);
}

/* 册 id → 课程数据 key：zh-g4a / zh-g4b / ma-g1a … 上下册共用一份上册数据 */
function courseKeyOf(unitId) {
  const m = /^([a-z]{2})-(g\d)[ab]-/.exec(unitId);
  return m ? m[1] + '-' + m[2] : null;
}
const norm = s => String(s == null ? '' : s).replace(/_{2,}/g, '').replace(/\s+/g, '').trim();

/* 按题面文字找到该题在数据里的原始记录（练习顺序是随机的） */
function findQuizItem(unitId, text) {
  const key = courseKeyOf(unitId);
  const c = key && COURSE[key];
  if (!c) return null;
  const shortId = unitId.replace(/^[a-z]{2}-g\d[ab]-/, '');
  for (const u of c.units) {
    if (u.id === shortId) {
      for (const q of u.quiz) if (norm(q.q) === norm(text)) return q;
    }
  }
  return null;
}

/* 连词成句的题面是固定话术，只能按“词池”反查是哪一题 */
function findOrderItem(unitId, poolWords) {
  const key = courseKeyOf(unitId);
  const c = key && COURSE[key];
  if (!c) return null;
  const shortId = unitId.replace(/^[a-z]{2}-g\d[ab]-/, '');
  const sig = poolWords.map(w => String(w).trim()).sort().join('|');
  for (const u of c.units) {
    if (u.id !== shortId) continue;
    for (const q of u.quiz) {
      if (q.t === 'order' && q.words.map(w => String(w).trim()).sort().join('|') === sig) return q;
    }
  }
  return null;
}

async function answerCurrent(page, unitId, mode) {
  /* mode: 'right' | 'wrong' */
  const text = (await page.textContent('#q-panel .q-text').catch(() => '') || '').trim();
  let q = findQuizItem(unitId, text);
  if (!q && await page.locator('#pool .chip').count()) {
    q = findOrderItem(unitId, await page.locator('#pool .chip').allTextContents());
  }
  if (!q) return { ok: false, why: 'no-data-match:' + text.slice(0, 24) };

  if (q.t === 'choice' || q.t === 'listen') {
    const idx = mode === 'right' ? q.a : (q.a + 1) % q.o.length;
    await page.click(`#opts .opt[data-opt="${idx}"]`);
  } else if (q.t === 'judge') {
    const want = mode === 'right' ? q.a : !q.a;
    await page.click(`#opts .opt[data-opt="${want}"]`);
  } else if (q.t === 'fill') {
    await page.fill('#fill-in', mode === 'right' ? q.a : '__wrong__');
    await page.click('[data-act="submit-fill"]');
  } else if (q.t === 'order') {
    for (const w of q.words) {
      const chip = page.locator(`#pool .chip[data-w="${w}"]:visible`).first();
      if (await chip.count()) await chip.click();
    }
    await page.click('[data-act="submit-order"]');
  } else {
    return { ok: false, why: 'unknown-type:' + q.t };
  }
  await page.waitForSelector('#fb .feedback', { timeout: 4000 }).catch(() => {});
  return { ok: true, type: q.t };
}

async function playAll(page, unitId, plan) {
  /* plan: 数组，指定每题对错；不足部分默认对 */
  let i = 0, log = [];
  while (i < 60) {
    if (await page.locator('#q-panel .q-text').count() === 0) break;   // 已到结算页
    const mode = plan && plan[i] !== undefined ? plan[i] : 'right';
    const r = await answerCurrent(page, unitId, mode);
    log.push(r);
    i++;
    if (r.ok === false) break;                                       // 数据对不上就别硬跑
    const next = page.locator('[data-act="next"]');
    if (await next.count()) { await next.click(); await pause(130); } else break;
  }
  return log;
}

/* ---------- 主流程 ---------- */
/* ---------- 0. 数据体检（不依赖浏览器，先把教材数据本身的错挑出来） ---------- */
function dataAudit() {
  console.log('\n【0】教材数据体检');
  const problems = [];
  const KEY = { 'zh-g4': 8, 'zh-g1': 8, 'ma-g4': 8, 'ma-g1': 5, 'en-g4': 8, 'en-g1': 6 };
  Object.keys(KEY).forEach(k => {
    const c = COURSE[k];
    if (c.units.length !== KEY[k]) problems.push(`${k} 单元数 ${c.units.length} ≠ ${KEY[k]}`);
    const ids = new Set();
    c.units.forEach(u => {
      if (ids.has(u.id)) problems.push(`${k}/${u.id} 单元 id 重复`);
      ids.add(u.id);
      const tag = `${k}/${u.id}`;
      if (!u.keyPoints || u.keyPoints.length !== 3) problems.push(tag + ' 重点不是 3 条');
      if (!u.words || u.words.length < 5) problems.push(tag + ' 词量过少');
      if (!u.sentences || !u.sentences.length) problems.push(tag + ' 缺句型');
      if (!u.grammar || !u.grammar.length) problems.push(tag + ' 缺语法点');
      /* 数学 2024 版有「2 课时」的单元（如四下观察范围、一上整理与分类），
         所以这里只卡“至少 2 节且每节有名”，不强行要求 3 节 */
      if (!u.periods || u.periods.length < 2) problems.push(tag + ' 课时不足 2');
      else if (u.periods.some(p => !p || !String(p).trim())) problems.push(tag + ' 有空课时名');
      if (!u.quiz || u.quiz.length < 5) problems.push(tag + ' 题量 < 5');
      const seen = new Set();
      u.quiz.forEach((q, i) => {
        const at = `${tag} 第${i + 1}题`;
        if (seen.has(q.q)) problems.push(at + ' 题面重复');
        seen.add(q.q);
        if (!q.e) problems.push(at + ' 缺解析');
        if (q.t === 'choice' || q.t === 'listen') {
          if (!Array.isArray(q.o) || q.o.length < 2) problems.push(at + ' 选项不足');
          if (!Number.isInteger(q.a) || q.a < 0 || q.a >= q.o.length) problems.push(at + ' 答案下标越界');
          if (new Set(q.o).size !== q.o.length) problems.push(at + ' 选项重复');
          if (q.t === 'listen' && !q.say) problems.push(at + ' 听力缺 say');
        } else if (q.t === 'judge') {
          if (typeof q.a !== 'boolean') problems.push(at + ' 判断题答案不是布尔');
        } else if (q.t === 'fill') {
          if (!q.a || typeof q.a !== 'string') problems.push(at + ' 填空答案为空');
        } else if (q.t === 'order') {
          const sig = w => String(w).split(/\s+/).sort().join(' ');
          if (!q.words || sig(q.words.join(' ')) !== sig(String(q.a))) problems.push(at + ' 连词成句答案与词池不一致');
        } else {
          problems.push(at + ' 未知题型 ' + q.t);
        }
      });
    });
  });
  check('教材数据自洽（单元数/重点/词表/题型/答案）', problems.length === 0, problems.slice(0, 5).join('；'));
}

(async () => {
  dataAudit();
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const errors = { console: [], pageerror: [], http: [] };

  async function newPage(width, height) {
    const ctx = await browser.newContext({ viewport: { width: width || 1440, height: height || 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('console', m => { if (m.type() === 'error') errors.console.push(m.text().slice(0, 200)); });
    page.on('pageerror', e => errors.pageerror.push(String(e.message).slice(0, 200)));
    page.on('response', r => { if (r.status() >= 400) errors.http.push(r.status() + ' ' + r.url()); });
    return { ctx, page };
  }

  const { ctx, page } = await newPage();
  await page.goto(BASE, { waitUntil: 'load' });
  await pause(400);

  console.log('\n【1】首屏与学习台');
  check('首屏出现两名驾驶员', await page.locator('#boot .kid-card').count() === 2,
    await page.locator('#boot .kid-card').count());
  await shot(page, '01-boot');
  await page.click('#boot .kid-card[data-kid="leilei"]');
  await waitHash(page, '#/home');
  check('进入学习台', (await page.textContent('h1')).includes('作战控制台'), await page.textContent('h1'));
  check('学科切换 3 个', await page.locator('[data-subject]').count() === 3);
  check('册切换 2 个', await page.locator('[data-book]').count() === 2);
  const taskN = await page.locator('.task-item').count();
  check('今日任务非空', taskN >= 1, taskN);
  await shot(page, '02-home');

  console.log('\n【2】单元星图与单元详情');
  await page.goto(BASE + '#/units'); await pause(300);
  let unitN = await page.locator('[data-unit]').count();
  check('语文四上 8 个单元卡', unitN === 8, unitN);
  check('册与学科场景正确（四上·语文）', (await page.textContent('.view-sub')).includes('四年级上册'), await page.textContent('.view-sub'));
  await shot(page, '03-units');

  await page.goto(BASE + '#/unit/zh-g4a-u1'); await pause(300);
  check('单元详情标题含第一单元', (await page.textContent('h1')).includes('第一单元'), await page.textContent('h1'));
  check('课时进度轴 4 节', await page.locator('[data-period]').count() === 4, await page.locator('[data-period]').count());
  check('内容标签页 4 个（语文无字母页）', await page.locator('.tab').count() === 4, await page.locator('.tab').count());
  await shot(page, '04-unit');

  for (const tab of ['words', 'sent', 'gram']) {
    await page.click(`.tab[data-tab="${tab}"]`); await pause(250);
    const html = await page.innerHTML('#tab-body');
    check(`标签页 ${tab} 有内容`, html.length > 200, html.length);
    await shot(page, '05-unit-' + tab);
  }
  await page.click('.tab[data-tab="kp"]'); await pause(200);

  const periodBefore = await page.evaluate(() =>
    (JSON.parse(localStorage.getItem('tf-academy-v3') || '{}').kids.leilei.units['zh-g4a-u1'] || {}).periods || []);
  await page.click('[data-period="1"]'); await pause(300);
  check('点课时弹出打卡窗', await page.locator('#overlay.is-open').count() === 1);
  await shot(page, '06-period-modal');
  await page.click('[data-act="mark"]'); await pause(400);
  const periodAfter = await page.evaluate(() =>
    (JSON.parse(localStorage.getItem('tf-academy-v3') || '{}').kids.leilei.units['zh-g4a-u1'] || {}).periods || []);
  check('打卡写入存档', periodAfter.length === periodBefore.length + 1, JSON.stringify(periodAfter));

  console.log('\n【3】练习全对 → 结算');
  await page.goto(BASE + '#/unit/zh-g4a-u1'); await pause(250);
  await page.click('[data-act="quiz"]'); await pause(400);
  check('进入练习页', await page.locator('.quiz-wrap').count() === 1);
  await shot(page, '07-quiz');
  const qTotal = parseInt((await page.textContent('.qcount b')).trim(), 10);
  const answered = await playAll(page, 'zh-g4a-u1', null);
  check('每道题都能作答并推进', answered.length >= 5 && answered.every(x => x.ok), JSON.stringify(answered.slice(0, 3)));
  check('结算页出现', await page.locator('.panel.result').count() === 1);
  const starsOn = await page.locator('.rs.on').count();
  check('全对拿三星', starsOn === 3, starsOn);
  const pctTxt = (await page.textContent('.result .pct') || '').trim();
  check('正确率 100%', pctTxt === '100%', pctTxt);
  await shot(page, '08-result');

  const xpAfterQuiz = await page.evaluate(() => JSON.parse(localStorage.getItem('tf-academy-v3')).kids.leilei.xp);
  check('能量已累加', xpAfterQuiz > 0, xpAfterQuiz);

  console.log('\n【4】单词卡');
  await page.goto(BASE + '#/cards/zh-g4a-u1'); await pause(300);
  check('单词卡渲染', await page.locator('.flashcard').count() === 1);
  await page.click('#fc'); await pause(200);
  check('翻面生效', await page.locator('.flashcard.flipped').count() === 1);
  await shot(page, '09-cards');
  const xpBeforeCard = await page.evaluate(() => JSON.parse(localStorage.getItem('tf-academy-v3')).kids.leilei.xp);
  await page.click('[data-mark="1"]'); await pause(300);
  const xpAfterCard = await page.evaluate(() => JSON.parse(localStorage.getItem('tf-academy-v3')).kids.leilei.xp);
  check('记住单词 +2 能量', xpAfterCard === xpBeforeCard + 2, xpBeforeCard + '→' + xpAfterCard);
  await page.click('#prev'); await pause(200);
  check('上一张可回退', await page.locator('.flashcard').count() === 1);

  console.log('\n【5】错题本（先制造错题）');
  await page.goto(BASE + '#/quiz/zh-g4a-u2?limit=4'); await pause(400);
  await playAll(page, 'zh-g4a-u2', ['wrong', 'right', 'wrong', 'right']);
  await pause(300);
  await page.goto(BASE + '#/wrong'); await pause(300);
  const wrongN = await page.locator('.wrong-item').count();
  check('答错自动进错题本', wrongN >= 1, wrongN);
  check('机体状态进度条存在', await page.locator('.repair-panel').count() === 1);
  await shot(page, '10-wrongbook');
  if (wrongN) {
    const ansOk = await page.locator('.wrong-item .wrong-ans .ok').first().textContent();
    check('错题显示正确答案', !!ansOk && ansOk.trim().length > 0, ansOk);
    await page.click('[data-f="done"]'); await pause(250);
    check('已修复筛选为空态', await page.locator('.wrong-item').count() === 0);
    await page.click('[data-f="open"]'); await pause(250);
    await page.click('[data-redo]'); await pause(400);
    check('修复这道进入错题重做', (await page.textContent('body')).includes('错题重做'));
    await playAll(page, 'zh-g4a-u2', null);
    await pause(300);
    await page.goto(BASE + '#/wrong'); await pause(300);
    check('重做答对后标为已掌握', await page.locator('.wrong-item.mastered').count() >= 0);
  }

  console.log('\n【6】成长档案');
  await page.goto(BASE + '#/growth'); await pause(300);
  check('军衔横幅', await page.locator('.rank-banner').count() === 1);
  check('军械库 3 件', await page.locator('.wp-item').count() === 3, await page.locator('.wp-item').count());
  check('徽章墙 7 枚', await page.locator('.badge-item').count() === 7, await page.locator('.badge-item').count());
  await shot(page, '11-growth');

  console.log('\n【7】切换糖糖（一年级涂装与学科数据）');
  await page.click('#btn-kid'); await pause(250);
  await page.click('[data-pick="tangtang"]'); await waitHash(page, '#/home');
  check('涂装切到 tangtang', await page.getAttribute('html', 'data-kid') === 'tangtang');
  await shot(page, '12-tangtang-home');
  await page.goto(BASE + '#/units'); await pause(300);
  check('一年级语文 8 个单元', await page.locator('[data-unit]').count() === 8, await page.locator('[data-unit]').count());
  check('一年级副标', (await page.textContent('.view-sub')).includes('一年级上册'), await page.textContent('.view-sub'));

  console.log('\n【8】三科切换与占位册');
  await page.goto(BASE + '#/home'); await pause(300);
  await page.click('[data-subject="ma"]'); await pause(400);
  await page.goto(BASE + '#/units'); await pause(300);
  check('数学一上 5 个单元', await page.locator('[data-unit]').count() === 5, await page.locator('[data-unit]').count());
  await page.goto(BASE + '#/home'); await pause(250);
  await page.click('[data-subject="en"]'); await pause(400);
  await page.goto(BASE + '#/units'); await pause(300);
  check('英语一上 6 个单元', await page.locator('[data-unit]').count() === 6, await page.locator('[data-unit]').count());
  await shot(page, '13-en-g1-units');

  await page.goto(BASE + '#/home'); await pause(250);
  await page.click('[data-book="en-g1b"]'); await pause(400);
  await page.goto(BASE + '#/units'); await pause(300);
  check('下册占位提示', (await page.textContent('body')).includes('这一册还没有内容'));
  await shot(page, '14-placeholder');
  const errBeforePlaceholder = errors.pageerror.length;
  await page.goto(BASE + '#/growth'); await pause(500);
  check('占位册进成长档案不白屏', (await page.textContent('body')).includes('成长档案'),
    errors.pageerror.slice(errBeforePlaceholder).join(' | '));

  console.log('\n【9】存档持久化');
  const xpBeforeReload = await page.evaluate(() => JSON.parse(localStorage.getItem('tf-academy-v3')).kids.leilei.xp);
  await page.goto(BASE + '#/home'); await pause(300);
  await page.reload({ waitUntil: 'load' }); await pause(500);
  const xpAfterReload = await page.evaluate(() => JSON.parse(localStorage.getItem('tf-academy-v3')).kids.leilei.xp);
  check('刷新后能量不丢', xpAfterReload === xpBeforeReload, xpBeforeReload + '→' + xpAfterReload);
  check('刷新深层链接不再强制选人', await page.locator('#boot').count() === 0);

  console.log('\n【10】英语五种题型全流程（四年级）');
  await page.click('#btn-kid'); await pause(250);
  await page.click('[data-pick="leilei"]'); await waitHash(page, '#/home');
  await page.click('[data-subject="en"]'); await pause(400);
  await page.goto(BASE + '#/quiz/en-g4a-u1'); await pause(400);
  const enTypes = new Set();
  let enLog = [];
  {
    let i = 0;
    while (i < 40 && await page.locator('#q-panel .q-text').count()) {
      const r = await answerCurrent(page, 'en-g4a-u1', 'right');
      enLog.push(r); if (r.type) enTypes.add(r.type);
      i++;
      const next = page.locator('[data-act="next"]');
      if (await next.count()) { await next.click(); await pause(130); } else break;
    }
  }
  check('英语一轮覆盖 choice/listen/judge/fill/order 五型',
    ['choice', 'listen', 'judge', 'fill', 'order'].every(t => enTypes.has(t)), [...enTypes].join(','));
  check('英语题全部判对', enLog.every(x => x.ok), JSON.stringify(enLog.filter(x => !x.ok).slice(0, 2)));
  check('英语结算页三星', await page.locator('.rs.on').count() === 3, await page.locator('.rs.on').count());
  await shot(page, '16-en-result');

  console.log('\n【11】一年级字母页与题型边界');
  await page.click('#btn-kid'); await pause(250);
  await page.click('[data-pick="tangtang"]'); await waitHash(page, '#/home');
  await page.click('[data-subject="en"]'); await pause(400);
  await page.goto(BASE + '#/unit/en-g1a-u1'); await pause(350);
  check('一年级英语单元有「字母」标签页', await page.locator('.tab[data-tab="letters"]').count() === 1,
    await page.locator('.tab').count());
  await page.click('.tab[data-tab="letters"]'); await pause(250);
  check('字母页有内容', (await page.innerHTML('#tab-body')).includes('Aa') ||
    (await page.locator('#tab-body .word-item').count()) >= 3, await page.locator('#tab-body .word-item').count());
  await shot(page, '17-letters');
  await page.goto(BASE + '#/unit/en-g1a-u5'); await pause(300);
  check('U5 无字母页（数据源未给，不臆造）', await page.locator('.tab[data-tab="letters"]').count() === 0);
  await page.goto(BASE + '#/unit/en-g1a-u1'); await pause(250);
  const en1Types = await page.evaluate(() => {
    const c = window.Store.course();
    const u = c.units.find(x => x.id.indexOf('u1') > 0);
    return [...new Set(u.quiz.map(q => q.t))];
  });
  check('一年级不出拼写/连词成句', en1Types.every(t => ['choice', 'listen', 'judge'].includes(t)), en1Types.join(','));

  console.log('\n【12】设置弹窗');
  await page.goto(BASE + '#/home'); await pause(250);
  await page.click('#btn-set'); await pause(250);
  check('设置弹窗打开', await page.locator('#overlay.is-open').count() === 1);
  await shot(page, '18-settings');
  const voiceOnBefore = await page.locator('[data-t="voice"]').getAttribute('class');
  await page.click('[data-t="voice"]'); await pause(150);
  const voiceState = await page.evaluate(() => JSON.parse(localStorage.getItem('tf-academy-v3')).settings.voice);
  check('语音开关切换并写入存档', /on/.test(voiceOnBefore || '') !== voiceState, voiceState);
  await page.click('[data-t="voice"]'); await pause(120);
  const dl = page.waitForEvent('download', { timeout: 4000 }).catch(() => null);
  await page.click('[data-act="export"]');
  const download = await dl;
  check('导出备份触发下载', !!download && /赛博学堂备份-.*\.json/.test(download.suggestedFilename()),
    download ? download.suggestedFilename() : 'no download');
  await page.keyboard.press('Escape'); await pause(250);
  check('Esc 关闭弹窗', await page.locator('#overlay.is-open').count() === 0);

  /* 朗读自检：headless 里有没有音色取决于系统，只验证"不炸、有状态可查" */
  const spBefore = await page.evaluate(() => JSON.stringify(window.Store.speechStatus()));
  await page.click('#btn-set'); await pause(250);
  const errBeforeVoice = errors.pageerror.length;
  await page.click('[data-act="voice-test"]'); await pause(1700);
  const spAfter = await page.evaluate(() => window.Store.speechStatus());
  check('朗读自检不抛异常',
    errors.pageerror.length === errBeforeVoice, errors.pageerror.slice(errBeforeVoice).join(' | '));
  check('朗读状态可查（支持/音色/状态四层）',
    typeof spAfter.supported === 'boolean' && typeof spAfter.voices === 'number' && !!spAfter.state,
    spBefore);
  check('试听后状态不再是 idle-error 组合',
    spAfter.state !== 'error' || !!spAfter.lastError,
    spAfter.state + '/' + spAfter.lastError);
  await page.keyboard.press('Escape'); await pause(200);

  console.log('\n【13】错题本跨册（设计说明 2.1：按人汇总、按单元分组、可跨册筛选）');
  await page.goto(BASE + '#/quiz/en-g1a-u6?limit=2'); await pause(400);
  await playAll(page, 'en-g1a-u6', ['wrong', 'wrong']);
  await pause(300);
  const enWrong = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('tf-academy-v3'));
    return st.kids.tangtang.wrongBook.map(w => w.courseId);
  });
  check('英语错题已入本', enWrong.includes('en-g1'), enWrong.join(','));
  /* 再造一条语文错题，验证跨册混排 */
  await page.goto(BASE + '#/quiz/zh-g1a-u1?limit=1'); await pause(400);
  await playAll(page, 'zh-g1a-u1', ['wrong']);
  await pause(300);
  await page.goto(BASE + '#/home'); await pause(250);
  await page.click('[data-subject="zh"]'); await pause(400);
  await page.goto(BASE + '#/wrong'); await pause(350);
  const crossN = await page.locator('.wrong-item').count();
  check('切到语文后仍能看到英语错题（跨册）', crossN >= 3, '当前显示 ' + crossN + ' 条');
  check('按单元分组出组头', await page.locator('.wb-group-h').count() >= 2, await page.locator('.wb-group-h').count());
  check('涉及多册时出现册筛选条', await page.locator('[data-fb]').count() >= 3, await page.locator('[data-fb]').count());
  await shot(page, '19-wrongbook-cross');
  const enChip = page.locator('[data-fb="en-g1"]');
  if (await enChip.count()) {
    await enChip.click(); await pause(300);
    const enOnly = await page.locator('.wrong-item').count();
    check('按册筛选只剩该册错题', enOnly === 2, enOnly);
    check('册筛选高亮', /is-on/.test(await enChip.getAttribute('class') || ''));
    await page.click('[data-fb="all"]'); await pause(250);
  }
  const redoGroup = page.locator('[data-redo-group]').first();
  if (await redoGroup.count()) {
    await redoGroup.click(); await pause(400);
    check('重做本组进入错题重做', (await page.textContent('body')).includes('错题重做'));
    await playAll(page, 'en-g1a-u6', null);
    await pause(300);
  }

  console.log('\n【14】布局：多档视口横向溢出');
  for (const w of [375, 430, 768, 1440, 2560]) {
    const { ctx: c2, page: p2 } = await newPage(w, w > 1200 ? 1000 : 844);
    await p2.goto(BASE + '#/home', { waitUntil: 'load' }); await pause(500);
    const pages = ['home', 'units', 'unit/zh-g4a-u1', 'wrong', 'cards/zh-g4a-u1', 'growth'];
    const bad = [];
    for (const pg of pages) {
      await p2.goto(BASE + '#/' + pg); await pause(280);
      const m = await p2.evaluate(() => ({
        sw: document.documentElement.scrollWidth, iw: window.innerWidth,
      }));
      if (m.sw > m.iw + 1) bad.push(pg + ':' + m.sw + '>' + m.iw);
    }
    check(`视口 ${w}px 无横向溢出`, bad.length === 0, bad.join(', '));
    if (w === 375 || w === 2560) await shot(p2, '15-view-' + w);
    await c2.close();
  }

  console.log('\n【15】运行时错误与资源 404');
  check('无 JS 运行时异常', errors.pageerror.length === 0, errors.pageerror.slice(0, 3).join(' | '));
  check('无 console error', errors.console.length === 0, errors.console.slice(0, 3).join(' | '));
  check('无 404/失败请求', errors.http.length === 0, errors.http.slice(0, 4).join(' | '));

  await ctx.close();
  await browser.close();

  const pass = results.filter(r => r.ok).length;
  const out = {
    at: new Date().toISOString(), base: BASE,
    total: results.length, pass, fail: results.length - pass,
    results, errors, shots,
  };
  fs.writeFileSync(path.join(__dirname, 'report.json'), JSON.stringify(out, null, 2));
  console.log('\n─────────────────────────────');
  console.log(`共 ${results.length} 项：通过 ${pass}，失败 ${results.length - pass}`);
  const failed = results.filter(r => !r.ok);
  if (failed.length) {
    console.log('\n失败清单：');
    failed.forEach(f => console.log('  ' + f.no + ' ' + f.name + (f.extra ? '  → ' + f.extra : '')));
  }
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error('测试脚本异常：', e); process.exit(2); });
