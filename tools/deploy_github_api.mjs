/* ==========================================================
   在没有 git 协议的环境里，用 GitHub REST API 把本地提交原样搬上去
   （本机 github.com 走不通、只有 api.github.com 可达时用这条通道）

   用法：
     GITHUB_TOKEN=xxx node tools/deploy_github_api.mjs <owner> <repo> [branch]

   做的事：
     1. 逐提交走 git 树：读每个提交的文件快照 → 上传 blob（base64，二进制安全）
     2. 组装 tree / commit，父链保持原样（提交历史不丢）
     3. 最后把分支指针指到最新提交
   依赖：本机有 curl（走系统代理，Node 原生 fetch 不认 http_proxy）
   ========================================================== */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const TOKEN = process.env.GITHUB_TOKEN;
const [owner, repo, branch = 'main'] = process.argv.slice(2);
if (!TOKEN || !owner || !repo) {
  console.error('用法：GITHUB_TOKEN=xxx node tools/deploy_github_api.mjs <owner> <repo> [branch]');
  process.exit(2);
}

const API = 'https://api.github.com';
const TMP = mkdtempSync(path.join(tmpdir(), 'gh-deploy-'));
let seq = 0;

function api(method, url, body) {
  const args = ['-sS', '-m', '120', '-X', method,
    '-H', `Authorization: Bearer ${TOKEN}`,
    '-H', 'Accept: application/vnd.github+json',
    '-H', 'X-GitHub-Api-Version: 2022-11-28', url];
  if (body !== undefined) {
    const f = path.join(TMP, `body-${++seq}.json`);
    writeFileSync(f, JSON.stringify(body));
    args.push('-H', 'Content-Type: application/json', '--data-binary', `@${f}`);
  }
  const out = execFileSync('curl', args, { maxBuffer: 64 * 1024 * 1024 }).toString();
  let json = null;
  try { json = JSON.parse(out); } catch { /* 非 JSON 响应交给下面判断 */ }
  if (!json) throw new Error(`${method} ${url} 返回非 JSON：${out.slice(0, 300)}`);
  if (json.message && json.status >= 400) {
    const e = new Error(`${method} ${url} → ${json.status} ${json.message}`);
    e.status = json.status;
    e.body = json;
    throw e;
  }
  return json;
}

const git = (...a) => execFileSync('git', a, { maxBuffer: 64 * 1024 * 1024 }).toString();

/* ---------- 1. 本地提交链（旧 → 新） ---------- */
const logAll = git('log', '--reverse', '--format=%H%x1f%s%x1f%P').trim().split('\n').filter(Boolean);
const all = logAll.map(l => {
  const [sha, subject, parents] = l.split('\x1f');
  return { sha, subject, parents: parents ? parents.split(' ').filter(Boolean) : [] };
});

/* 增量：上次推到哪一条记在 .git/gh-last-pushed，只推它之后的提交。
   没有这个记录就得重推全部，历史会被复制一遍——所以必须写。 */
const MARKER = execFileSync('git', ['rev-parse', '--git-dir']).toString().trim() + '/gh-last-pushed';
let skipTo = -1;
try {
  /* 标记里存的是短 sha（7 位），必须按前缀比，不能全等比较——否则永远匹配不上，整条历史会被重复推 */
  const last = readFileSync(MARKER, 'utf8').trim();
  if (last) skipTo = all.findIndex(c => c.sha.indexOf(last) === 0);
} catch { /* 首次推送，没有标记 */ }
let commits = skipTo >= 0 ? all.slice(skipTo + 1) : all;

/* FORCE_BASE=某个提交 sha：忽略远端现状，把本地历史整条重建到它上面（用于清理重复历史） */
const forceBase = process.env.FORCE_BASE || null;
if (forceBase) {
  commits = all;
  console.log(`FORCE_BASE=${forceBase.slice(0, 7)}：本地 ${commits.length} 个提交全部重建`);
}

if (!commits.length) {
  console.log('没有新提交，远端已是最新。');
  process.exit(0);
}
if (!forceBase) console.log(`本地共 ${all.length} 个提交，待推 ${commits.length} 个（从 ${commits[0].sha.slice(0, 7)} 起）`);

/* ---------- 2. 远端现状 ---------- */
let baseSha = null;
let forceBaseSha = process.env.FORCE_BASE || null;
if (forceBaseSha && forceBaseSha.length < 40) {
  /* API 只认完整 40 位 sha，短 sha 先解析开 */
  forceBaseSha = api('GET', `${API}/repos/${owner}/${repo}/commits/${forceBaseSha}`).sha;
}
try {
  const ref = api('GET', `${API}/repos/${owner}/${repo}/git/ref/heads/${branch}`);
  baseSha = forceBaseSha || ref.object.sha;
  console.log(forceBaseSha
    ? `强制以 ${baseSha.slice(0, 7)} 为父提交重建`
    : `远端已有 ${branch} 在 ${baseSha.slice(0, 7)}，将追加在其后`);
} catch (e) {
  /* 404 没有分支 / 409 空仓库（连 git 数据都还没生成）——都按"从零建"处理；
     其它错误（401 权限不够等）留给后面的写操作报出来，比这里提前中断更好定位 */
  console.log(`远端 ${branch} 为空或不可读（${e.status || '?'}），按从零建处理`);
  baseSha = null;
}

/* ---------- 3. 逐个提交重建 ---------- */
const blobCache = new Map();          // repo blob sha → 上传后的 sha（同内容只传一次）
async function blobFor(repoSha, filePath) {
  if (blobCache.has(repoSha)) return blobCache.get(repoSha);
  const buf = execFileSync('git', ['cat-file', '-p', repoSha], { maxBuffer: 64 * 1024 * 1024 });
  const res = api('POST', `${API}/repos/${owner}/${repo}/git/blobs`, {
    content: buf.toString('base64'), encoding: 'base64',
  });
  blobCache.set(repoSha, res.sha);
  return res.sha;
}

const refByLocalSha = new Map();      // 本地提交 sha → 远端提交 sha
let parentRemote = baseSha;

for (const c of commits) {
  const ls = git('ls-tree', '-r', c.sha).trim().split('\n').filter(Boolean);
  const entries = [];
  for (const line of ls) {
    const m = /^(\d+) (\w+) ([0-9a-f]+)\t(.+)$/.exec(line);
    if (!m) continue;
    const [, mode, type, sha, file] = m;
    if (type !== 'blob') continue;
    entries.push({ path: file, mode, type: 'blob', sha: await blobFor(sha, file) });
  }
  const tree = api('POST', `${API}/repos/${owner}/${repo}/git/trees`, { tree: entries });
  const parents = parentRemote ? [parentRemote] : [];
  const commit = api('POST', `${API}/repos/${owner}/${repo}/git/commits`, {
    message: c.subject, tree: tree.sha, parents,
  });
  refByLocalSha.set(c.sha, commit.sha);
  parentRemote = commit.sha;
  console.log(`  ✔ ${c.sha.slice(0, 7)} → ${commit.sha.slice(0, 7)}  ${c.subject.slice(0, 40)}（${entries.length} 个文件）`);
}

/* ---------- 4. 移动分支指针 ---------- */
if (baseSha) {
  api('PATCH', `${API}/repos/${owner}/${repo}/git/refs/heads/${branch}`, { sha: parentRemote, force: true });
} else {
  api('POST', `${API}/repos/${owner}/${repo}/git/refs`, { ref: `refs/heads/${branch}`, sha: parentRemote });
}
console.log(`\n${branch} → ${parentRemote}`);
writeFileSync(MARKER, commits[commits.length - 1].sha);
console.log(`已记录推送进度到 ${path.basename(MARKER)}，下次只推新提交`);
console.log(`https://github.com/${owner}/${repo}/tree/${branch}`);
