# 赛博学堂 · Cybertron Academy

给雷雷（四年级）和糖糖（一年级）用的学习舱：**语文 / 数学 / 英语 × 上/下册 × 单元**，
纯静态页面，双击即用，不需要服务器，学习进度存在本机浏览器里。

## 能做什么

| 页面 | 作用 |
|---|---|
| 选人首屏 | 雷雷（擎天柱涂装）/ 糖糖（阿尔茜涂装），能量、错题本、徽章各自独立 |
| 学习台 | 今日任务、能量等级、单元进度、四个快速入口、学科与册切换 |
| 单元星图 | 一册全部单元 + 星级 + 掌握度 + 课时/题量/词量 |
| 单元详情 | 三条重点 / 字词 / 句式 / 语法 / 字母 + 课时进度轴（可打卡） |
| 练习 | 选择、听力选词、拼写填空、判断、连词成句，每轮随机排序 |
| 错题本 | 答错自动收录，同题重错只累次数，重做答对自动划掉 |
| 单词卡 | 翻卡记忆，可发音，「记住了」+2 能量 |
| 成长档案 | 军衔、军械库、各单元答对题数、徽章墙 |

规则要点：答对 +10 能量、答错 −2（下限 0）；单元满分 +30、及格 +15；
星级按年级分层（四年级 90% / 60%，一年级 80% / 50%）。

## 快速开始

```bash
# 方式一：直接双击 index.html（file:// 也能跑）
# 方式二：起个静态服务器（推荐，localStorage 行为与线上一致）
python -m http.server 8791
# 打开 http://127.0.0.1:8791/
```

## 目录

```
index.html          入口（只有骨架，界面全部由 js 渲染）
css/tokens.css      设计令牌（颜色、字号、圆角、间距）
css/app.css         全部样式
data/*.js           六本上册教材数据：zh-g1 zh-g4 ma-g1 ma-g4 en-g1 en-g4
js/books.js         学科 → 册 → 单元 的层级与单元 id 加册前缀
js/store.js         存档、能量、星级、错题本、徽章、语音、音效
js/quiz.js          练习引擎（五种题型）与结算
js/views.js         六个视图
js/icons.js         自绘 SVG 图标
js/characters.js    角色 / 武器 / 徽章图片接入（换图只换同名文件）
assets/mech/*.png   变形金刚素材（透明底）
tests/e2e.cjs       端到端回归测试（真实浏览器驱动）
tools/*.py          素材抓取与切片脚本（换素材时用）
设计说明.md          设计决策与变更留痕
视觉规范.md          配色、字号、控件尺寸规范
```

## 教材数据

六本上册：语文四上/一上（统编版 2024）、数学四上/一上（北师大版 2024）、
英语四上/一上（沪教牛津·深圳）。下册按设计留成占位壳，不编内容。

**一上英语 U5/U6 不列字母**——数据源没有给，不臆造。

## 测试

```bash
# 依赖：playwright-core + 本机已安装的 Chromium
npm i playwright-core
python -m http.server 8791 &
BASE=http://127.0.0.1:8791/ node tests/e2e.cjs
```

覆盖：数据自洽（单元数/重点/词表/题型/答案）、首屏与学习台、单元星图与详情、
五种题型全对流程、单词卡、错题本收录与重做、成长档案、两人两年级三科切换、
占位册空态、存档持久化、375/430/768/1440/2560 五档视口横向溢出、
运行时异常与资源 404。结果写入 `tests/report.json`，截图在 `tests/shots/`。

## 部署

**线上地址：https://cheesexu.github.io/saibo-xuetang/**
（仓库 https://github.com/cheesexu/saibo-xuetang ，Pages 源 = `main` 分支 / 根目录，`.nojekyll` 已就位）

### 本机为什么不能 `git push`

这台机器的网络只放通 `api.github.com`，`github.com` 域名连不通，`git push` 必然 502。
所以更新线上走 REST API 通道：

```bash
GITHUB_TOKEN=<有 Contents:write 的 token> \
  node tools/deploy_github_api.mjs cheesexu saibo-xuetang main
```

脚本做的事：按提交顺序重建 git tree/commit（二进制按 base64 上传，PNG 不会坏），
父链保持原样；推过的提交记在 `.git/gh-last-pushed`，下次只推新提交。
推送后 Pages 自动重建，约 1 分钟生效。

> 换到能直连 github.com 的网络时，直接 `git push` 也一样能推，两者互不影响。

### 首次开启 Pages 要手动一次

GitHub 的 Pages 开关没有"仅 Contents 权限"的 API：`POST /repos/{owner}/{repo}/pages`
需要 token 带 `Pages: write`。权限不够时在仓库 Settings → Pages →
Source 选 `Deploy from a branch` → `main` / `/ (root)` → Save 即可。

## 素材版权

`assets/mech/` 下的角色、武器、派系旗标图片来自公开网络的《变形金刚》相关图片，
**仅用于家庭非商用学习用途**，版权归孩之宝（Hasbro）与派拉蒙（Paramount）所有。
公开仓库或对外分发前请自行确认授权范围；需要商用请替换为自有素材。
