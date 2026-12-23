// BooKLove community settings.
//
// ⚠ PUBLIC FILE. Everything here can be read by anyone who opens the site.
//   Only public values may go here: the site name, the current-book card,
//   the Supabase project URL and its "anon public" key.
//   NEVER put the member code (입장 코드), a service_role key or a password here.
//
// supabaseUrl / supabaseAnonKey empty  →  체험 모드 (writes stay in this browser only).
// Fill both (see docs/운영안내.md)      →  실제 모드 (shared, code checked on the server).
window.BOOKLOVE_CONFIG = {
  siteName: 'BooKLove',
  tagline: '책으로 삶을 읽다',

  supabaseUrl: 'https://jbognvabwtikanwqiajo.supabase.co',
  supabaseAnonKey: 'sb_publishable_qYq0ARsXYfCv4KHB0DLXJQ_dSOo7u8-',

  // 지금 읽는 책 / 다음 모임 — edit these lines when the club moves on.
  // slug: a book folder name, or a new slug with title (a book with no folder yet). example: true shows an 「예시」 badge.
  // currentBooks: one entry per group (group = card label). If it is absent, currentBook (one book) is used as before.
  // schedule (optional): dated meetings shown on the home card, first one dated today or later is 「다음 모임」.
  //   { date, day (e.g. 성탄절), time, range, questions: [three], rest: true for a week off }. pending: text when none is left.
  currentBooks: [
    {
      group: '화요 저녁',
      slug: 'faith-again',
      title: '다시, 믿음을 묻다',
      subtitle: '오늘을 위한 에드워즈의 신학 수업',
      author: '전희준',
      publisher: '이레서원',
      cover: 'covers/faith-again.jpg',
      note: '',
      nextMeeting: '매주 화요일 저녁 7시',
      place: '교육관 201호',
      schedule: [
        { date: '2026-12-29', time: '저녁 7시', range: '7–9장 (135–189쪽) · 윤리 · 천국 · 나가며', questions: [] }
      ],
      pending: '이 책의 모임을 모두 마쳤습니다',
      example: false
    },
    {
      group: '수요 오전',
      slug: 'faith-again',
      title: '다시, 믿음을 묻다',
      subtitle: '오늘을 위한 에드워즈의 신학 수업',
      author: '전희준',
      publisher: '이레서원',
      cover: 'covers/faith-again.jpg',
      note: '',
      nextMeeting: '매주 수요일 오전 9시',
      place: '',
      schedule: [],
      pending: '다음 모임은 곧 안내합니다',
      example: false
    },
    {
      group: '금요 저녁',
      slug: 'into-the-quiet',
      title: '콰이어트 루틴',
      subtitle: '',
      author: '존 마크 코머',
      publisher: '두란노',
      cover: '',
      note: '',
      nextMeeting: '매주 금요일 저녁 7시',
      place: '',
      schedule: [
        { date: '2026-12-25', day: '성탄절', time: '저녁 7시', range: '범위는 따로 정하지 않습니다. 지난주에 다 못 나눈 물음을 이어 갑니다.',
          questions: [
            '빼기와 기다림 — 이번 한 주, 나는 무엇을 기다렸나요?',
            '떠남과 돌아옴 — 내가 떠나고 싶을 때, 그것은 달아나는 것인가요, 돌아오려고 물러나는 것인가요?',
            '성탄의 고요 — 올해 성탄, 시끄러운 축하 속에서 나는 무엇을 마음에 지키고 싶나요?'
          ] },
        { date: '2027-01-01', rest: true }
      ],
      pending: '다음 모임은 곧 안내합니다',
      example: false
    }
  ]
};
