/* bookee 부키 — 함께 읽는 대여카드 (web prototype)
 * Static, no build step. State lives in this browser's localStorage only. */
(function () {
  'use strict';

  // ---------- state ----------
  var KEY = 'mng-book-v1';
  var DEFAULTS = {
    char: null, nick: '',
    timer: { running: false, acc: 0, start: 0 },
    log: {},          // 'YYYY-MM-DD' -> minutes read (real, from the timer)
    cards: [],        // memo cards written in this browser
    votes: { q2: true }
  };
  var S = (function () {
    try {
      var saved = JSON.parse(localStorage.getItem(KEY));
      return Object.assign({}, DEFAULTS, saved || {});
    } catch (e) { return Object.assign({}, DEFAULTS); }
  })();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ---------- characters ----------
  var CHARS = {
    clover: { name: '클로', type: '밑줄 수집가', tint: '#D7EBDD',
      story: '누군가 책 사이에 끼워 둔 네잎클로버. 30년 동안 이 책 저 책을 옮겨 다니며 여행했어요. 마음에 드는 문장을 만나면 그 페이지에 조용히 머물러요.' },
    stamp: { name: '잉키', type: '완독러', tint: '#FBE0CF',
      story: '대여카드에 반납일을 찍던 도장의 잉크가 번져서 태어났어요. 마지막 장을 덮은 책에 도장을 꾹 찍어 줄 때 가장 행복해요.' },
    sun: { name: '벼리', type: '꾸준한 낮 독서가', tint: '#FFF0BF',
      story: '도서관 열람실 창가, 오후 세 시의 햇볕이에요. 꾸벅 조는 사람의 어깨를 살짝 데워서 다시 책으로 돌아오게 해요.' },
    bookend: { name: '버디', type: '벽돌책 도전가', tint: '#F3E0F5',
      story: '서가 맨 끝에서 책들이 쓰러지지 않게 받치던 북엔드. 두껍고 어려운 책도 끝까지 읽을 수 있게 옆에서 버텨 줘요.' },
    leaf: { name: '리프', type: '진도 기록가', tint: '#DDF2E8',
      story: '영어로 책장 한 장을 leaf라고 불러요. 바람에 넘어가다 살아난 책장 한 장이라, 당신이 어디까지 읽었는지 늘 기억해요.' },
    bubble: { name: '뭉이', type: '토론 메이커', tint: '#DDE7F6',
      story: '모임이 끝난 뒤에도 남은 이야기들이 뭉쳐서 생긴 말풍선. 차마 꺼내지 못한 말을 대신 꺼내 줘요.' }
  };
  var ORDER = ['clover', 'stamp', 'sun', 'bookend', 'leaf', 'bubble'];

  function ring(n, R, r, col, cr) {
    var s = '';
    for (var i = 0; i < n; i++) {
      var a = 2 * Math.PI * i / n;
      s += '<circle cx="' + (32 + R * Math.cos(a)).toFixed(2) + '" cy="' + (32 + R * Math.sin(a)).toFixed(2) + '" r="' + r + '"/>';
    }
    return '<g fill="' + col + '">' + s + '<circle cx="32" cy="32" r="' + cr + '"/></g>';
  }
  var BODY = {
    clover: '<g fill="#4E9A68"><circle cx="21" cy="21" r="13"/><circle cx="43" cy="21" r="13"/><circle cx="21" cy="43" r="13"/><circle cx="43" cy="43" r="13"/><rect x="18" y="18" width="28" height="28"/></g>',
    stamp: ring(10, 20, 9, '#F0905A', 21),
    sun: ring(16, 24, 5, '#F6CF4E', 24),
    bookend: '<path d="M8 9 Q28 11 32 27 Q36 11 56 9 V34 Q56 56 32 56 Q8 56 8 34 Z" fill="#DDA9E3"/>',
    leaf: '<path d="M9 55 C5 29 25 9 55 9 C59 36 38 59 9 55 Z" fill="#9ED6BF"/>',
    bubble: '<path d="M11 30 C9 14 29 5 44 11 C59 17 59 38 49 48 C40 57 21 59 15 48 C12 42 12 36 11 30Z" fill="#8FAEDB"/>'
  };
  var SMALL = { clover: [27, 31, 37, 31], stamp: [27, 30, 37, 30], sun: [27, 31, 37, 31], bookend: [26, 38, 36, 38], leaf: [28, 35, 37, 30], bubble: [30, 27, 40, 27] };
  var BIG = { clover: [25, 30, 39, 30], stamp: [25, 30, 39, 30], sun: [25, 31, 39, 31], bookend: [25, 39, 39, 39], leaf: [26, 36, 39, 30], bubble: [28, 28, 42, 28] };
  var LOOK = { up: [0, -3.4], down: [0, 3.4], left: [-3.4, 0.6], right: [3.4, 0.6], center: [0, 0] };

  function charSVG(kind, size, opt) {
    opt = opt || {};
    if (!CHARS[kind]) kind = 'clover';
    var eyes;
    if (opt.big) {
      var b = BIG[kind], l = LOOK[opt.look || 'center'];
      eyes = '<g class="blink"><ellipse cx="' + b[0] + '" cy="' + b[1] + '" rx="6.4" ry="7.4" fill="#fff"/><ellipse cx="' + b[2] + '" cy="' + b[3] + '" rx="6.4" ry="7.4" fill="#fff"/>' +
        '<g class="pupils" style="transform: translate(' + l[0] + 'px,' + l[1] + 'px)">' +
        '<circle cx="' + b[0] + '" cy="' + b[1] + '" r="3.4" fill="#141414"/><circle cx="' + b[2] + '" cy="' + b[3] + '" r="3.4" fill="#141414"/>' +
        '<circle cx="' + (b[0] - 1.2) + '" cy="' + (b[1] - 1.2) + '" r="1" fill="#fff"/><circle cx="' + (b[2] - 1.2) + '" cy="' + (b[3] - 1.2) + '" r="1" fill="#fff"/></g></g>';
    } else {
      var s = SMALL[kind];
      eyes = '<ellipse cx="' + s[0] + '" cy="' + s[1] + '" rx="2.8" ry="3.8" fill="#141414"/><ellipse cx="' + s[2] + '" cy="' + s[3] + '" rx="2.8" ry="3.8" fill="#141414"/>';
    }
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 64 64" aria-hidden="true"' + (opt.id ? ' id="' + opt.id + '"' : '') + '>' + BODY[kind] + eyes + '</svg>';
  }
  function me() { return CHARS[S.char] ? S.char : 'clover'; }
  function myName() { return S.nick ? S.nick : '나'; }

  // ---------- icons ----------
  function ic(d, w, stroke) {
    return '<svg aria-hidden="true" width="' + (w || 20) + '" height="' + (w || 20) + '" viewBox="0 0 24 24" fill="none" stroke="' + (stroke || '#141414') + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  }
  var I = {
    back: ic('<path d="M15 5l-7 7 7 7"/>'),
    search: ic('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
    invite: ic('<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M19 8v6M16 11h6"/>'),
    plus: ic('<path d="M12 5v14M5 12h14"/>'),
    camera: ic('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
    more: ic('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>'),
    cal: ic('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
    arrow: ic('<path d="M5 12h14M13 6l6 6-6 6"/>', 18),
    lock: ic('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', 18, '#4A4640'),
    heart: ic('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>', 15, 'currentColor'),
    bookmark: ic('<path d="M6 3h12v18l-6-4-6 4z"/>', 22),
    eye: ic('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', 18),
    play: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="#fff"><rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/></svg>',
    stop: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="#141414"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>'
  };

  // ---------- shared pieces ----------
  function header(o) {
    return '<header class="hdr"><div class="topbar">' + o.left + '<span class="eyebrow">' + o.eyebrow + '</span>' +
      (o.right || '<span class="spacer"></span>') + '</div>' +
      '<h1>' + o.t1 + '<br><span>' + o.t2 + '</span></h1>' + (o.extra || '') + '</header>';
  }
  function avatar() {
    return '<a href="#onboarding" class="circle" style="background:' + CHARS[me()].tint + '" aria-label="내 캐릭터 바꾸기">' + charSVG(me(), 30) + '</a>';
  }
  function back(href, label) { return '<a href="' + href + '" class="circle" aria-label="' + label + '">' + I.back + '</a>'; }
  function btn(icon, label, act) { return '<button class="circle" aria-label="' + label + '" data-act="' + (act || 'soon') + '">' + I[icon] + '</button>'; }
  function link(icon, label, href) { return '<a class="circle" aria-label="' + label + '" href="' + href + '">' + I[icon] + '</a>'; }
  function nav(active) {
    var items = [['shelf', '서재'], ['calendar', '달력'], ['club', '모임'], ['profile/me', '프로필']];
    return '<nav class="nav" aria-label="주요 메뉴">' + items.map(function (it) {
      return '<a href="#' + it[0] + '"' + (active === it[0] ? ' class="on" aria-current="page"' : '') + '>' + it[1] + '</a>';
    }).join('') + '</nav>';
  }
  function clubNav(active) {
    var items = [['club', '홈'], ['notes', '메모 ' + notesCount()], ['questions', '질문'], ['', '지난 모임']];
    return '<nav class="pills" aria-label="모임 메뉴">' + items.map(function (it) {
      if (!it[0]) return '<button class="pill" data-act="soon">' + it[1] + '</button>';
      return '<a class="pill' + (active === it[0] ? ' on' : '') + '" href="#' + it[0] + '"' + (active === it[0] ? ' aria-current="page"' : '') + '>' + it[1] + '</a>';
    }).join('') + '</nav>';
  }
  function cta(label, attrs) {
    return '<button class="cta" ' + attrs + '><span>' + label + '</span><span class="dot">' + I.arrow + '</span></button>';
  }

  // ---------- dates & reading log ----------
  function pad(n) { return String(n).padStart(2, '0'); }
  function keyOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  var TODAY = new Date(); TODAY.setHours(0, 0, 0, 0);
  function sampleMinutes(d) {
    if (d >= TODAY) return 0;
    var seed = d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate();
    var x = Math.sin(seed * 12.9898) * 43758.5453; x = x - Math.floor(x);
    if (x < 0.3) return 0;
    return [15, 20, 25, 30, 40, 45, 55, 60, 70, 90, 130][Math.floor(x * 11) % 11];
  }
  function minutesOn(d) { return sampleMinutes(d) + (S.log[keyOf(d)] || 0); }
  function isDoneDay(d) {
    var k = keyOf(d);
    var t = new Date(TODAY); t.setDate(t.getDate() - 19);
    var u = new Date(TODAY); u.setDate(u.getDate() - 40);
    return k === keyOf(t) || k === keyOf(u);
  }
  function fmtMin(m) { var h = Math.floor(m / 60), r = m % 60; return h ? h + '시간' + (r ? ' ' + r + '분' : '') : r + '분'; }
  function meetingDate() {
    // third Thursday of this month, or next month if passed
    function third(y, m) { var d = new Date(y, m, 1), n = 0; while (true) { if (d.getDay() === 4 && ++n === 3) return d; d.setDate(d.getDate() + 1); } }
    var d = third(TODAY.getFullYear(), TODAY.getMonth());
    if (d < TODAY) d = third(TODAY.getFullYear(), TODAY.getMonth() + 1);
    return d;
  }
  var MEET = meetingDate();
  var DDAY = Math.round((MEET - TODAY) / 86400000);
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  var MEET_LABEL = (MEET.getMonth() + 1) + '월 ' + MEET.getDate() + '일 (' + WD[MEET.getDay()] + ')';
  var MEET_SHORT = pad(MEET.getMonth() + 1) + '.' + pad(MEET.getDate());

  // ---------- book & club sample data ----------
  var BOOK = { title: '아몬드', author: '손원평', pages: 264 };
  function myPage() {
    var p = 148;
    S.cards.forEach(function (c) { if (c.page > p) p = c.page; });
    return Math.min(p, BOOK.pages);
  }
  var MEMBERS = [
    { id: 'me', name: null, kind: null, pages: null },
    { id: 'jisu', name: '지수', kind: 'stamp', pages: 264 },
    { id: 'minho', name: '민호', kind: 'sun', pages: 264 },
    { id: 'seoyeon', name: '서연', kind: 'leaf', pages: 190 },
    { id: 'doyun', name: '도윤', kind: 'bookend', pages: 80 },
    { id: 'haeun', name: '하은', kind: 'bubble', pages: 32 }
  ];
  function members() {
    return MEMBERS.map(function (m) {
      return m.id === 'me' ? { id: 'me', name: myName(), kind: me(), pages: myPage() } : m;
    });
  }
  var SAMPLE_NOTES = [
    { who: '지수', kind: 'stamp', page: 23, bg: '#FBE0CF', quote: '[밑줄 친 문장]', thought: '첫 장면부터 담담한 문장이 오히려 더 무섭게 느껴졌어요.', meta: '공감 3 · 댓글 2' },
    { who: 'me', page: 148, bg: '#FFFFFF', thought: "감정을 모르는 주인공이 처음으로 '궁금하다'고 말하는 장면.", meta: '공감 1', tag: '질문 후보' },
    { who: '서연', kind: 'leaf', page: 187, bg: '#DDF2E8', thought: '[메모 내용]', meta: '공감 2' },
    { who: '민호', kind: 'sun', page: 231, bg: '#FFF0BF', thought: '[메모 내용]', meta: '공감 4' }
  ];
  function allNotes() {
    var mine = S.cards.filter(function (c) { return c.scope === 'club'; }).map(function (c) {
      return { who: 'me', page: c.page, bg: '#FFFFFF', quote: c.quote, thought: c.thought, meta: '방금 꽂아둔 카드' };
    });
    return SAMPLE_NOTES.concat(mine).sort(function (a, b) { return a.page - b.page; });
  }
  function notesCount() { return allNotes().length + 10; }

  // ---------- screens ----------
  var pick = null; // onboarding selection before saving

  function scrOnboarding() {
    if (!pick) pick = me();
    var c = CHARS[pick], idx = ORDER.indexOf(pick) + 1;
    return '<main class="screen no-nav">' +
      header({ left: '<span class="circle" style="font-size:12px;font-weight:900">1/2</span>', eyebrow: 'BOOKEE · STEP 1 / 2',
        right: S.char ? '<a class="circle" href="#shelf" aria-label="닫기">' + ic('<path d="M6 6l12 12M18 6L6 18"/>') + '</a>' : '',
        t1: '함께 읽을 친구를', t2: '골라주세요' }) +
      '<section class="hero" style="background:' + c.tint + '">' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-start">' + charSVG(pick, 112) +
        '<span class="label" style="color:#4A4640">No. ' + pad(idx) + '</span></div>' +
        '<div style="display:flex;align-items:center;gap:8px"><span style="font-size:26px;font-weight:900">' + c.name + '</span><span class="chip">' + c.type + '</span></div>' +
        '<p style="margin:0;font-size:14px;line-height:1.65;color:#2E2B27">' + c.story + '</p>' +
      '</section>' +
      '<div class="picker" role="radiogroup" aria-label="캐릭터 선택">' + ORDER.map(function (k) {
        return '<button role="radio" aria-checked="' + (k === pick) + '" aria-label="' + CHARS[k].name + '" data-act="pick" data-id="' + k + '">' + charSVG(k, 34) + '</button>';
      }).join('') + '</div>' +
      '<div class="field"><label for="nick">닉네임</label><input id="nick" maxlength="10" placeholder="모임에서 불릴 이름" value="' + esc(S.nick) + '"></div>' +
      '<div style="margin-top:auto">' + cta(c.name + '와 시작하기', 'data-act="start"') + '</div>' +
    '</main>';
  }

  function scrShelf() {
    var mp = myPage(), pct = Math.round(mp / BOOK.pages * 100);
    var rows = [['12. 01', '1 – 40'], ['12. 04', '41 – 96'], ['12. 06', '97 – 148']];
    S.cards.forEach(function (c) { rows.push([pad(new Date(c.at).getMonth() + 1) + '. ' + pad(new Date(c.at).getDate()), '~ ' + c.page]); });
    rows = rows.slice(-4);
    return '<main class="screen">' +
      header({ left: avatar(), eyebrow: 'MY SHELF', right: btn('search', '책 검색'), t1: myName() === '나' ? '내 서재' : esc(myName()) + '의 서재', t2: '대출 중인 책 3권',
        extra: '<div class="pills"><button class="pill on">읽는 중 3</button><button class="pill" data-act="soon">다 읽은 책 12</button><button class="pill" data-act="soon">읽고 싶은 책 7</button></div>' }) +
      '<div class="stack">' +
        '<div class="peek" style="background:#A9D3FF"><span class="tab" style="left:22px;background:#A9D3FF">No. 0131</span><b style="font-size:15px">[책 제목]</b><span style="font-size:12px">p.40</span></div>' +
        '<div class="peek" style="background:#FFB5C1"><span class="tab" style="left:128px;background:#FFB5C1">No. 0097</span><b style="font-size:15px">[책 제목]</b><span style="font-size:12px">p.212</span></div>' +
        '<article class="loan" style="background:#B7E1D1">' +
          '<span class="tab" style="left:234px;background:#B7E1D1">No. 0148</span>' +
          '<div style="display:flex;justify-content:space-between;align-items:center"><span class="label" style="color:#2F4A40">도서 대출 카드</span><a class="chip" href="#club">목요일 책방</a></div>' +
          '<div><div class="book-title">' + BOOK.title + '</div><div style="font-size:13px;color:#2F4A40">' + BOOK.author + '</div></div>' +
          '<div class="stampmark" style="top:58px;right:22px;width:76px;height:76px;transform:rotate(-14deg)"><span style="font-size:10px;font-weight:700;letter-spacing:.1em">반납일</span><span style="font-size:15px;font-weight:900">' + MEET_SHORT + '</span><span style="font-size:9px;font-weight:700">모임 날</span></div>' +
          '<div class="ledger-h" style="grid-template-columns:74px 1fr 40px;color:#2F4A40"><span>날짜</span><span>읽은 쪽</span><span>확인</span></div>' +
          rows.map(function (r) { return '<div class="ledger-r hand" style="grid-template-columns:74px 1fr 40px"><span>' + r[0] + '</span><span>' + r[1] + '</span>' + charSVG(me(), 20) + '</div>'; }).join('') +
          '<div style="display:flex;align-items:center;gap:10px;margin-top:4px"><div class="bar"><i style="width:' + pct + '%"></i></div><b style="font-size:12px">' + mp + ' / ' + BOOK.pages + '쪽</b></div>' +
        '</article>' +
      '</div>' +
      cta(S.timer.running ? '읽는 중 · 타이머로 돌아가기' : '읽기 시작하기', 'data-go="timer"') +
      nav('shelf') + '</main>';
  }

  function elapsed() { var t = S.timer; return Math.floor((t.acc + (t.running ? Date.now() - t.start : 0)) / 1000); }
  function timeStr(sec) {
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return h ? h + ':' + pad(m) + ':' + pad(s) : pad(m) + ':' + pad(s);
  }
  var GOAL = 30 * 60;
  function arcVals(sec) {
    var p = Math.min(100, sec / GOAL * 100), th = Math.PI * p / 100;
    return { p: p, kx: (195 - 173 * Math.cos(th)).toFixed(1), ky: (190 - 173 * Math.sin(th)).toFixed(1) };
  }
  function weekMinutes() {
    var sum = 0;
    for (var i = 0; i < 7; i++) { var d = new Date(TODAY); d.setDate(d.getDate() - i); sum += minutesOn(d); }
    return sum;
  }
  function scrTimer() {
    var run = S.timer.running, sec = elapsed(), a = arcVals(sec);
    var status = run ? '읽는 중' : (sec ? '잠깐 쉬는 중' : '시작 전');
    return '<main class="screen timer">' +
      header({ left: back('#shelf', '서재로 돌아가기'), eyebrow: 'READING TIME', right: btn('more', '더 보기'), t1: BOOK.title, t2: myPage() + '쪽부터 읽는 중' }) +
      '<div class="clock">' +
        '<span class="status"><i id="t-dot" style="background:' + (run ? '#4E9A68' : '#F0905A') + '"></i><span id="t-status">' + status + '</span></span>' +
        '<div class="time" id="t-time" role="timer">' + timeStr(sec) + '</div>' +
        '<div style="font-size:13px" class="muted">오늘 목표 30분 · <span id="t-pct">' + (a.p >= 100 ? '목표 달성!' : Math.floor(a.p) + '%') + '</span></div>' +
        '<div style="display:flex;gap:8px;margin-top:10px"><span class="chip" style="height:34px;display:flex;align-items:center;gap:6px;font-size:12px;font-weight:400"><span class="muted">오늘</span><b>' + fmtMin(minutesOn(TODAY)) + '</b></span>' +
        '<span class="chip" style="height:34px;display:flex;align-items:center;gap:6px;font-size:12px;font-weight:400"><span class="muted">이번 주</span><b>' + fmtMin(weekMinutes()) + '</b></span></div>' +
      '</div>' +
      '<div class="stage"><div class="stage-inner">' +
        '<svg width="390" height="200" viewBox="0 0 390 200" aria-hidden="true" style="position:absolute;left:0;top:10px">' +
          '<path d="M 22 190 A 173 173 0 0 1 368 190" fill="none" stroke="#DDD6CA" stroke-width="16" stroke-dasharray="2 7"/>' +
          '<path id="t-arc" d="M 22 190 A 173 173 0 0 1 368 190" fill="none" stroke="#141414" stroke-width="3" stroke-linecap="round" pathLength="100" stroke-dasharray="' + a.p.toFixed(1) + ' 100"/>' +
          '<circle id="t-knob" cx="' + a.kx + '" cy="' + a.ky + '" r="11" fill="#FFE59A" stroke="#141414" stroke-width="3"/>' +
        '</svg>' +
        '<div style="position:absolute;left:5px;top:62px" role="img" aria-label="' + (run ? '내 독서 친구가 시계를 올려다보고 있어요' : '내 독서 친구가 아래를 내려다보며 쉬고 있어요') + '">' + charSVG(me(), 380, { big: true, look: run ? 'up' : 'down', id: 't-char' }) + '</div>' +
      '</div></div>' +
      '<div class="controls">' +
        '<a class="ctl" href="#memo" aria-label="쪽수 기록하기">' + I.bookmark + '</a>' +
        '<button class="play" data-act="toggle" aria-label="' + (run ? '잠깐 멈추기' : '읽기 시작') + '">' + (run ? I.pause : I.play) + '</button>' +
        '<button class="ctl" data-act="finish" aria-label="오늘 독서 끝내기">' + I.stop + '</button>' +
      '</div>' +
    '</main>';
  }
  function tickTimer() {
    var el = document.getElementById('t-time'); if (!el) return;
    var sec = elapsed(), a = arcVals(sec);
    el.textContent = timeStr(sec);
    document.getElementById('t-pct').textContent = a.p >= 100 ? '목표 달성!' : Math.floor(a.p) + '%';
    document.getElementById('t-arc').setAttribute('stroke-dasharray', a.p.toFixed(1) + ' 100');
    var k = document.getElementById('t-knob'); k.setAttribute('cx', a.kx); k.setAttribute('cy', a.ky);
  }

  var calMonth = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1);
  function scrCalendar() {
    var y = calMonth.getFullYear(), m = calMonth.getMonth();
    var first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
    var cells = '', readDays = 0, total = 0, longest = 0, done = 0;
    for (var i = 0; i < first; i++) cells += '<div class="cal-day"><div class="c"></div><small></small></div>';
    for (var n = 1; n <= days; n++) {
      var d = new Date(y, m, n), min = minutesOn(d), isDone = isDoneDay(d) && min > 0;
      var isMeet = keyOf(d) === keyOf(MEET), isToday = keyOf(d) === keyOf(TODAY);
      if (min) { readDays++; total += min; if (min > longest) longest = min; }
      if (isDone) done++;
      var lvl = min >= 60 ? 2 : min >= 30 ? 1 : 0;
      var bg = min ? ['#FFF4CF', '#FFE59A', '#FFD45E'][lvl] : (d > TODAY ? 'transparent' : '#F7F3EF');
      var border = isDone ? '2.5px solid #D9472F' : isMeet ? '2px dashed #141414' : isToday ? '2px solid #141414' : '0';
      cells += '<div class="cal-day"><div class="c" style="background:' + bg + ';border:' + border + '"' + (min ? ' title="' + fmtMin(min) + '"' : '') + '>' +
        (min ? charSVG(me(), isDone ? 26 : [20, 24, 28][lvl]) : n) + '</div><small>' + (isMeet ? '모임' : isToday ? '오늘' : min ? n : '') + '</small></div>';
    }
    return '<main class="screen">' +
      header({ left: avatar(), eyebrow: 'READING LOG', right: '<button class="circle" aria-label="이번 달로" data-act="calToday">' + I.cal + '</button>',
        t1: (m + 1) + '월의 독서', t2: readDays + '일 동안 읽었어요' }) +
      '<div style="display:flex;align-items:center;justify-content:space-between">' +
        '<div style="display:flex;align-items:center;gap:6px"><button class="pill" style="width:36px;padding:0;justify-content:center" aria-label="이전 달" data-act="calPrev">‹</button>' +
        '<span class="pill on">' + y + '년 ' + (m + 1) + '월</span>' +
        '<button class="pill" style="width:36px;padding:0;justify-content:center" aria-label="다음 달" data-act="calNext">›</button></div>' +
        '<span style="display:flex;align-items:center;gap:6px;font-size:11px" class="muted"><span style="width:14px;height:14px;border-radius:7px;border:2px solid #D9472F"></span>완독한 날</span>' +
      '</div>' +
      '<section class="cal"><div class="cal-grid cal-week">' + WD.map(function (w) { return '<span>' + w + '</span>'; }).join('') + '</div><div class="cal-grid">' + cells + '</div></section>' +
      '<section class="summary"><div class="label" style="color:#5A2E36">' + (m + 1) + '월 요약</div>' +
        '<div style="font-size:22px;font-weight:900;margin-top:4px">' + (total ? fmtMin(total) : '아직 기록이 없어요') + '</div>' +
        '<div style="font-size:13px;color:#3E2026;margin-top:2px;max-width:250px">완독 ' + done + '권' + (longest ? ' · 가장 길게 읽은 날 ' + fmtMin(longest) : '') + '</div>' +
        '<div style="position:absolute;right:-14px;bottom:-44px">' + charSVG(me(), 130, { big: true, look: 'left' }) + '</div></section>' +
      nav('calendar') + '</main>';
  }

  function scrMemo() {
    var p = myPage();
    return '<main class="screen no-nav">' +
      header({ left: back('#shelf', '서재로 돌아가기'), eyebrow: 'NEW CARD', right: btn('camera', '사진으로 문장 넣기'), t1: '기록 카드 쓰기', t2: BOOK.title + ' · ' + p + '쪽까지' }) +
      '<section class="paper"><span class="tab" style="left:22px;background:#FFFDF6">No. 0148 – ' + pad(S.cards.length + 4) + '</span>' +
        '<div style="display:flex;align-items:center;gap:10px"><label for="m-page" class="label muted" style="width:44px">PAGE</label>' +
        '<input id="m-page" inputmode="numeric" value="' + p + '" style="width:90px;height:40px;border:0;border-bottom:1.5px solid #141414;background:transparent;font-family:\'Nanum Pen Script\',cursive;font-size:28px;padding:0 4px;outline:none"></div>' +
        '<div class="field" style="gap:4px"><label for="m-quote" style="font-size:12px" class="muted">밑줄 친 문장</label><textarea id="m-quote" class="ruled" rows="3" placeholder="책 속 문장을 옮겨 적어요"></textarea></div>' +
        '<div class="field" style="gap:4px"><label for="m-thought" style="font-size:12px" class="muted">내 생각</label><textarea id="m-thought" class="ruled" rows="3" placeholder="떠오른 생각을 적어요"></textarea></div>' +
      '</section>' +
      '<fieldset class="scope"><legend>누구에게 보여줄까요?</legend>' +
        '<label><input type="radio" name="scope" value="me"><b style="font-size:14px">나만 보기</b><span class="muted" style="font-size:12px">서재에만 저장</span></label>' +
        '<label><input type="radio" name="scope" value="club" checked><span style="display:flex;flex-direction:column;gap:2px"><b style="font-size:14px">목요일 책방에 공유</b><span class="muted" style="font-size:12px">이 쪽까지 읽은 멤버에게만 보여요</span></span></label>' +
        '<label><input type="radio" name="scope" value="public"><b style="font-size:14px">프로필에 공개</b><span class="muted" style="font-size:12px">공개 책장에 표시</span></label>' +
      '</fieldset>' +
      '<div style="margin-top:auto">' + cta('카드 꽂아두기', 'data-act="saveMemo"') + '</div>' +
    '</main>';
  }

  function scrClub() {
    var ms = members();
    return '<main class="screen">' +
      header({ left: avatar(), eyebrow: 'BOOK CLUB', right: btn('invite', '멤버 초대', 'invite'), t1: '목요일 책방', t2: '이번 달 · ' + BOOK.title, extra: clubNav('club') }) +
      '<article class="loan" style="background:#FFE59A;margin-top:18px">' +
        '<span class="tab" style="left:22px;background:#FFE59A">이번 달 책 · No. 0148</span>' +
        '<div><div class="book-title">' + BOOK.title + '</div><div style="font-size:13px;color:#5A4A1E">' + MEET_LABEL + ' 저녁 8시 · [장소]</div></div>' +
        '<div class="stampmark" style="top:18px;right:20px;width:70px;height:70px;transform:rotate(10deg)"><span style="font-size:9px;font-weight:700;letter-spacing:.1em">모임까지</span><span style="font-size:20px;font-weight:900;line-height:1.1">' + (DDAY ? 'D-' + DDAY : 'D-DAY') + '</span></div>' +
        '<div class="ledger-h" style="grid-template-columns:1fr 90px 64px;color:#5A4A1E;margin-top:6px"><span>대출자</span><span>읽은 쪽</span><span>반납</span></div>' +
        ms.map(function (m) {
          var done = m.pages >= BOOK.pages;
          var who = '<span style="display:flex;align-items:center;gap:8px">' + charSVG(m.kind, 20) + esc(m.name) + '</span>';
          return '<div class="ledger-r hand" style="grid-template-columns:1fr 90px 64px">' +
            (m.id === 'jisu' ? '<a href="#profile/jisu">' + who + '</a>' : who) +
            '<span>' + (done ? m.pages + ' 끝!' : m.pages + '쪽') + '</span>' + (done ? '<span class="done-stamp">완독</span>' : '<span></span>') + '</div>';
        }).join('') +
      '</article>' +
      '<a class="row-link" href="#questions"><span><b>함께 나눌 질문</b> <span class="muted">· 질문 4개, 4/6명 참여</span></span><span class="dot">' + I.arrow + '</span></a>' +
      nav('club') + '</main>';
  }

  function scrNotes() {
    var mp = myPage(), notes = allNotes();
    var open = notes.filter(function (n) { return n.page <= mp; });
    var locked = notes.filter(function (n) { return n.page > mp; });
    var tabs = [20, 120, 220];
    return '<main class="screen">' +
      header({ left: avatar(), eyebrow: 'BOOK CLUB', right: link('plus', '카드 쓰기', '#memo'), t1: '목요일 책방', t2: '메모 카드 ' + notesCount() + '장', extra: clubNav('notes') }) +
      '<div class="row-link" style="height:52px;padding:0 18px 0 8px;justify-content:flex-start;gap:12px;font-size:13px"><span class="circle" style="width:38px;height:38px;background:' + CHARS[me()].tint + '">' + charSVG(me(), 26) + '</span>' +
        '<span><b>내 책갈피 ' + mp + '쪽</b> <span class="muted">· 여기까지의 카드만 펼쳐져요</span></span></div>' +
      open.map(function (n, i) {
        var isMe = n.who === 'me', kind = isMe ? me() : n.kind, name = isMe ? myName() : n.who;
        return '<article class="note" style="background:' + n.bg + '"><span class="tab" style="left:' + tabs[i % 3] + 'px;background:' + n.bg + '">p.' + n.page + ' · ' + esc(name) + '</span>' +
          '<div style="position:absolute;top:12px;right:14px">' + charSVG(kind, 30) + '</div>' +
          (n.quote ? '<div class="hand" style="font-size:22px;line-height:1.25;padding-right:40px">"' + esc(n.quote) + '"</div>' : '') +
          (n.thought ? '<div style="font-size:14px;line-height:1.55;padding-right:40px">' + esc(n.thought) + '</div>' : '') +
          '<div style="display:flex;gap:8px;align-items:center">' + (n.tag ? '<span class="chip" style="background:#F7F3EF">' + n.tag + '</span>' : '') + '<span class="muted" style="font-size:12px">' + n.meta + '</span></div></article>';
      }).join('') +
      (locked.length ? '<div class="label muted" style="margin-top:6px">아직 넘기지 않은 카드 ' + locked.length + '장</div><div style="display:flex;flex-direction:column;margin-top:8px">' +
        locked.map(function (n, i) {
          var last = i === locked.length - 1;
          return '<div class="locked" style="background:' + (i % 2 ? '#DFD8CC' : '#E9E3D9') + ';margin-bottom:' + (last ? '0' : '-14px') + ';border-radius:' + (last ? '20px' : '20px 20px 0 0') + '">' + I.lock +
            '<b style="font-size:13px">p.' + n.page + ' · ' + esc(n.who === 'me' ? myName() : n.who) + '</b><span class="muted" style="margin-left:auto;font-size:12px">' + n.page + '쪽부터 펼쳐져요</span></div>';
        }).join('') + '</div>' : '') +
      nav('club') + '</main>';
  }

  var QUESTIONS = [
    { id: 'q1', page: 148, who: 'me', votes: 4, bg: '#B7E1D1', text: "윤재가 처음 '궁금하다'고 말한 순간, 무엇이 달라졌을까요?" },
    { id: 'q2', page: 23, who: '지수', kind: 'stamp', votes: 2, bg: '#FFB5C1', text: '담담한 문장이 오히려 더 무섭게 느껴진 장면이 있었나요?' },
    { id: 'q3', page: 96, who: '서연', kind: 'leaf', votes: 2, bg: '#A9D3FF', text: '[질문을 적어 주세요]' }
  ];
  function scrQuestions() {
    var qs = QUESTIONS.map(function (q) { return Object.assign({}, q, { n: q.votes + (S.votes[q.id] ? 1 : 0) }); })
      .sort(function (a, b) { return b.n - a.n; });
    var tabs = [22, 120, 218];
    return '<main class="screen">' +
      header({ left: avatar(), eyebrow: 'BOOK CLUB', right: btn('plus', '질문 추가'), t1: '목요일 책방', t2: '함께 나눌 질문 4개', extra: clubNav('questions') }) +
      '<div class="row-link" style="height:44px;padding:0 16px;justify-content:flex-start;gap:8px;font-size:13px">' + I.cal + '<b>' + MEET_LABEL + ' 모임</b><span class="muted">· 많이 고른 질문부터</span></div>' +
      '<div style="display:flex;flex-direction:column;gap:22px;margin-top:16px">' + qs.map(function (q, i) {
        var isMe = q.who === 'me';
        return '<article class="loan" style="background:' + q.bg + ';box-shadow:none;padding:16px 18px 12px"><span class="tab" style="left:' + tabs[i] + 'px;background:' + q.bg + '">Q' + (i + 1) + ' · p.' + q.page + '</span>' +
          '<div style="font-size:16px;font-weight:700;line-height:1.45">' + esc(q.text) + '</div>' +
          '<div style="display:flex;align-items:center;gap:8px">' + charSVG(isMe ? me() : q.kind, 22) + '<span style="font-size:12px;color:#4A4640">' + esc(isMe ? myName() : q.who) + '의 메모 카드에서</span>' +
          '<button class="vote" data-act="vote" data-id="' + q.id + '" aria-pressed="' + !!S.votes[q.id] + '">' + I.heart + '이야기하고 싶어요 ' + q.n + '</button></div></article>';
      }).join('') + '</div>' +
      '<div class="locked" style="background:#E9E3D9;margin-top:6px">' + I.lock + '<b style="font-size:13px">p.231 이후 질문 1개</b><span class="muted" style="margin-left:auto;font-size:12px">끝까지 읽으면 열려요</span></div>' +
      nav('club') + '</main>';
  }

  function scrProfile(who) {
    var isMe = who !== 'jisu';
    var kind = isMe ? me() : 'stamp', c = CHARS[kind];
    var name = isMe ? myName() : '지수';
    var monthMin = 0, monthDays = 0;
    for (var d = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1); d <= TODAY; d.setDate(d.getDate() + 1)) { var mm = minutesOn(d); monthMin += mm; if (mm) monthDays++; }
    var stats = isMe ? [['이번 달 읽은 날', monthDays + '일'], ['이번 달 독서', fmtMin(monthMin)], ['기록 카드', (S.cards.length + 3) + '장']]
                     : [['함께 읽은 책', '5권'], ['완독 도장', '23개'], ['공개 카드', '41장']];
    var books = [['[책 제목]', '#A9D3FF', '11.20', '4.5'], ['[책 제목]', '#FFB5C1', '10.16', '4.0'], ['[책 제목]', '#B7E1D1', '09.18', '4.5'], ['[책 제목]', '#FFE59A', '08.21', '3.5']];
    return '<main class="screen' + (isMe ? '' : ' no-nav') + '">' +
      header({ left: isMe ? avatar() : back('#club', '모임으로 돌아가기'), eyebrow: 'PROFILE', right: btn('more', '더 보기'),
        t1: esc(isMe && !S.nick ? '내 프로필' : name), t2: c.name + '와 함께 읽어요' }) +
      '<section class="hero" style="background:' + c.tint + '">' +
        '<div style="display:flex;gap:16px;align-items:center">' + charSVG(kind, 96) +
        '<div style="display:flex;flex-direction:column;gap:6px"><span class="label" style="color:#4A4640">No. ' + pad(ORDER.indexOf(kind) + 1) + ' · ' + c.name + '</span><span class="chip" style="align-self:flex-start">' + c.type + '</span></div></div>' +
        '<p class="hand" style="margin:0;font-size:21px;line-height:1.3;color:#3A2A20">' + (isMe ? '"' + c.story.split('.')[0] + '."' : '"끝까지 읽은 책에는 꼭 도장을 찍어요."') + '</p>' +
        '<div class="statgrid">' + stats.map(function (s) { return '<div class="stat"><div>' + s[0] + '</div><div>' + s[1] + '</div></div>'; }).join('') + '</div>' +
      '</section>' +
      '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:4px"><h2 style="margin:0;font-size:18px;font-weight:900">공개 책장</h2><span class="muted" style="font-size:12px">읽은 책 23권 중 9권 공개</span></div>' +
      '<div style="display:flex;flex-direction:column;margin-top:10px">' + books.map(function (b) {
        return '<div class="peek" style="height:56px;margin-bottom:-16px;border-radius:20px 20px 0 0;padding:12px 18px;background:' + b[1] + ';align-items:center;justify-content:flex-start;gap:10px"><b style="font-size:14px">' + b[0] + '</b>' +
          '<span class="done-stamp" style="margin-left:auto;font-size:10px">완독 ' + b[2] + '</span><b style="font-size:12px">★ ' + b[3] + '</b></div>';
      }).join('') +
      '<div class="loan" style="background:#FFFDF6;padding:16px 18px;gap:4px"><div style="display:flex;align-items:center;gap:10px"><b style="font-size:14px">' + BOOK.title + '</b><span class="done-stamp" style="margin-left:auto;font-size:10px">완독 12.05</span><b style="font-size:12px">★ 5.0</b></div>' +
        '<div class="hand" style="font-size:20px;line-height:1.3;color:#3A3935">가장 좋았던 문장 · "[밑줄 친 문장]"</div></div></div>' +
      (isMe ? '' : '<div style="margin-top:auto">' + cta('이 책장에서 다음 책 추천하기', 'data-act="soon"') + '</div>') +
      (isMe ? nav('profile/me') : '') + '</main>';
  }

  // ---------- router ----------
  var app = document.getElementById('app');
  var timerLoop = null;
  function route() {
    var h = location.hash.replace(/^#/, '');
    if (!h) h = S.char ? 'shelf' : 'onboarding';
    return h;
  }
  function render(keepScroll) {
    var r = route(), html;
    if (r !== 'onboarding') pick = null;
    if (r === 'onboarding') html = scrOnboarding();
    else if (r === 'timer') html = scrTimer();
    else if (r === 'calendar') html = scrCalendar();
    else if (r === 'memo') html = scrMemo();
    else if (r === 'club') html = scrClub();
    else if (r === 'notes') html = scrNotes();
    else if (r === 'questions') html = scrQuestions();
    else if (r.indexOf('profile') === 0) html = scrProfile(r.split('/')[1]);
    else html = scrShelf();
    var y = window.scrollY;
    app.innerHTML = html;
    window.scrollTo(0, keepScroll ? y : 0);
    clearInterval(timerLoop);
    if (r === 'timer') { timerLoop = setInterval(tickTimer, 1000); fitStage(); }
  }
  // shrink the character stage on short screens so the eyes stay above the controls
  function fitStage() {
    var st = document.querySelector('.stage'), inner = document.querySelector('.stage-inner');
    if (!st || !inner) return;
    var s = Math.max(0.5, Math.min(1, (st.clientHeight - 120) / 260, (window.innerWidth - 8) / 390));
    inner.style.transform = 'translateX(-50%) scale(' + s.toFixed(3) + ')';
  }
  window.addEventListener('resize', fitStage);

  var toastTimer;
  function toast(msg) {
    var t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, 1800);
  }

  document.addEventListener('click', function (e) {
    var go = e.target.closest('[data-go]');
    if (go) { location.hash = go.getAttribute('data-go'); return; }
    var el = e.target.closest('[data-act]'); if (!el) return;
    var act = el.getAttribute('data-act');
    if (act === 'pick') { pick = el.getAttribute('data-id'); render(true); }
    else if (act === 'start') {
      var nick = document.getElementById('nick');
      S.char = pick || me(); S.nick = nick ? nick.value.trim().slice(0, 10) : S.nick; save();
      location.hash = 'shelf';
    }
    else if (act === 'toggle') {
      var t = S.timer;
      if (t.running) { t.acc += Date.now() - t.start; t.running = false; } else { t.start = Date.now(); t.running = true; }
      save();
      // move the eyes without redrawing, so the pupils glide
      var pu = document.querySelector('#t-char .pupils');
      if (pu) pu.style.transform = 'translate(0px,' + (t.running ? -3.4 : 3.4) + 'px)';
      el.innerHTML = t.running ? I.pause : I.play;
      el.setAttribute('aria-label', t.running ? '잠깐 멈추기' : '읽기 시작');
      document.getElementById('t-status').textContent = t.running ? '읽는 중' : '잠깐 쉬는 중';
      document.getElementById('t-dot').style.background = t.running ? '#4E9A68' : '#F0905A';
    }
    else if (act === 'finish') {
      var sec = elapsed();
      if (sec > 0) {
        var k = keyOf(TODAY);
        S.log[k] = (S.log[k] || 0) + Math.max(1, Math.round(sec / 60));
        S.timer = { running: false, acc: 0, start: 0 }; save();
        toast('오늘 ' + fmtMin(Math.max(1, Math.round(sec / 60))) + ' 읽었어요. 달력에 도장 쾅!');
      }
      calMonth = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1);
      location.hash = 'calendar';
    }
    else if (act === 'calPrev') { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1); render(true); }
    else if (act === 'calNext') { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1); render(true); }
    else if (act === 'calToday') { calMonth = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1); render(true); }
    else if (act === 'saveMemo') {
      var page = parseInt(document.getElementById('m-page').value, 10);
      var quote = document.getElementById('m-quote').value.trim();
      var thought = document.getElementById('m-thought').value.trim();
      var scope = (document.querySelector('input[name="scope"]:checked') || {}).value || 'club';
      if (!quote && !thought) { toast('문장이나 생각을 한 줄 적어 주세요'); return; }
      if (!(page > 0)) page = myPage();
      S.cards.push({ page: Math.min(page, BOOK.pages), quote: quote, thought: thought, scope: scope, at: Date.now() }); save();
      toast(scope === 'club' ? '목요일 책방에 카드를 꽂았어요' : '서재에 카드를 꽂았어요');
      location.hash = scope === 'club' ? 'notes' : 'shelf';
    }
    else if (act === 'vote') { var id = el.getAttribute('data-id'); S.votes[id] = !S.votes[id]; save(); render(true); }
    else if (act === 'invite') {
      var url = location.href.split('#')[0];
      if (navigator.share) navigator.share({ title: '목요일 책방', text: '같이 읽어요!', url: url }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast('초대 링크를 복사했어요'); });
    }
    else if (act === 'soon') { toast('다음 버전에서 만나요'); }
  });

  window.addEventListener('hashchange', function () { render(false); });
  render(false);
})();
