/* ==========================================================
   变形金刚角色图片接入
   图片放在 assets/mech/ 下，按文件名自动匹配，全部为 PNG（透明底）
   window.MECH.avatar(name, size) / window.MECH.weapon(name, size)
   缺图时不报错，返回空（页面自动退化为纯文字反馈）
   ========================================================== */
(function () {
  var BASE = 'assets/mech/';

  // 角色 → 文件名（换图只要替换同名文件，无需改代码）
  var HEADS = {
    optimus: 'optimus.png',     // 擎天柱
    bumblebee: 'bumblebee.png', // 大黄蜂
    arcee: 'arcee.png',         // 阿尔茜
    ratchet: 'ratchet.png',     // 救护车
  };
  var WEAPONS = {
    axe: 'axe.png',       // 能量斧
    cannon: 'cannon.png', // 臂炮
    blade: 'blade.png',   // 双刃
  };
  // 徽章 = 七个不同派系的旗标（同出一张官方标志汇总图，画风天然统一）。
  // 说明见 设计说明.md 第十三章。换图只要覆盖 assets/mech/faction-*.png。
  var BADGE_IMG = {
    firstrun: 'faction-autobot.png',      // 汽车人 · 红
    perfect: 'faction-maximal-new.png',   // 巨无霸新版 · 红
    words20: 'faction-wrecker-old.png',   // 雷霆拯救队旧版 · 蓝
    clean10: 'faction-mercenary.png',     // 雇佣兵 · 黑
    star3: 'faction-maximal-old.png',     // 巨无霸旧版 · 绿
    strike7: 'faction-decepticon.png',    // 霸天虎 · 紫
    allpass: 'faction-union.png',         // 《变形金刚7》联合标志 · 橙
  };

  var missing = {};

  function img(file, size, cls, alt) {
    if (!file) return '';
    return '<img class="mech-img ' + (cls || '') + '" src="' + BASE + file + '" alt="' + (alt || '') + '" ' +
      'width="' + size + '" height="' + size + '" ' +
      'style="width:' + size + 'px;height:' + size + 'px;object-fit:contain;object-position:center bottom" ' +
      'onerror="this.dataset.missing=1;this.style.visibility=\'hidden\'">';
  }

  window.MECH = {
    avatar: function (name, size, cls) {
      return img(HEADS[name] || HEADS.optimus, size || 72, cls, name);
    },
    weapon: function (name, size, cls) {
      return img(WEAPONS[name] || WEAPONS.axe, size || 48, cls, name);
    },
    badge: function (id, size, cls) {
      return img(BADGE_IMG[id] || BADGE_IMG.firstrun, size || 64, cls, id);
    },
    heads: Object.keys(HEADS),
    weapons: Object.keys(WEAPONS),
  };
})();
