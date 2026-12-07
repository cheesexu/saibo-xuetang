/* ==========================================================
   册（Book）层：学科 → 册 → 单元
   三科（语文/数学/英语）× 两年级（四年级/一年级）× 两册（上/下）= 12 本
   下册暂无教材数据，做占位壳（placeholder），能点进去但不编内容。
   ========================================================== */
(function () {
  'use strict';

  /* 学科。数组顺序即界面展示顺序 */
  var SUBJECTS = [
    { id: 'zh', name: '语文', short: '语文', icon: 'book' },
    { id: 'ma', name: '数学', short: '数学', icon: 'chart' },
    { id: 'en', name: '英语', short: '英语', icon: 'cards' },
  ];

  /* 册。course 指向 COURSE 里的真实数据；placeholder 表示只有壳 */
  var BOOKS = {};
  function addBook(id, subject, grade, term, course) {
    var termCn = term === 'up' ? '上册' : '下册';
    var gradeCn = grade === 4 ? '四年级' : '一年级';
    BOOKS[id] = {
      id: id, subject: subject, grade: grade, term: term,
      label: gradeCn + termCn,
      short: (grade === 4 ? '四' : '一') + (term === 'up' ? '上' : '下'),
      course: course || null,
      placeholder: !course,
    };
  }

  // 语文
  addBook('zh-g4a', 'zh', 4, 'up', 'zh-g4');
  addBook('zh-g4b', 'zh', 4, 'down', null);
  addBook('zh-g1a', 'zh', 1, 'up', 'zh-g1');
  addBook('zh-g1b', 'zh', 1, 'down', null);
  // 数学
  addBook('ma-g4a', 'ma', 4, 'up', 'ma-g4');
  addBook('ma-g4b', 'ma', 4, 'down', null);
  addBook('ma-g1a', 'ma', 1, 'up', 'ma-g1');
  addBook('ma-g1b', 'ma', 1, 'down', null);
  // 英语
  addBook('en-g4a', 'en', 4, 'up', 'en-g4');
  addBook('en-g4b', 'en', 4, 'down', null);
  addBook('en-g1a', 'en', 1, 'up', 'en-g1');
  addBook('en-g1b', 'en', 1, 'down', null);

  /* 给单元 id 加册前缀：u1 → zh-g4a-u1。
     这样三科、两年级、两册的 u1 都不会撞车，错题本的 unitId 也天然带册信息。
     只执行一次，重复加载不会叠加前缀。 */
  function prefixUnits() {
    Object.keys(BOOKS).forEach(function (bid) {
      var b = BOOKS[bid];
      if (!b.course || !window.COURSE || !COURSE[b.course]) return;
      var c = COURSE[b.course];
      if (c.__prefixed) return;
      c.units.forEach(function (u) {
        if (u.id.indexOf(bid + '-') !== 0) u.id = bid + '-' + u.id;
      });
      c.bookId = bid;
      c.subject = b.subject;
      c.__prefixed = true;
    });
  }
  prefixUnits();

  window.SUBJECTS = SUBJECTS;
  window.BOOKS = BOOKS;

  window.BookStore = {
    subjects: function () { return SUBJECTS; },
    subjectName: function (sid) {
      for (var i = 0; i < SUBJECTS.length; i++) if (SUBJECTS[i].id === sid) return SUBJECTS[i].name;
      return '';
    },
    /* 某年级某学科的上下册（上册在前） */
    of: function (subject, grade) {
      return ['up', 'down'].map(function (term) {
        var id = subject + '-g' + grade + (term === 'up' ? 'a' : 'b');
        return BOOKS[id];
      }).filter(Boolean);
    },
    get: function (id) { return BOOKS[id] || null; },
    /* 取册的课程数据；占位册返回空壳，视图层不用到处判空 */
    courseOf: function (bookId) {
      var b = BOOKS[bookId];
      if (!b) return null;
      if (b.placeholder) {
        return {
          id: b.id, bookId: b.id, subject: b.subject,
          label: b.label, textbook: '', units: [], placeholder: true,
        };
      }
      return COURSE[b.course] || null;
    },
    all: function () { return BOOKS; },
    /* 找某学科某年级第一本有内容的册（切换学科时用来定位） */
    firstWithContent: function (subject, grade) {
      var list = window.BookStore.of(subject, grade);
      for (var i = 0; i < list.length; i++) if (!list[i].placeholder) return list[i];
      return list[0] || null;
    },
  };
})();
