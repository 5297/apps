// חישוב עונות פרישה. מקבל את ספריית הלוח העברי מבחוץ כדי לעבוד גם בדף וגם בבדיקות.
// כל עונה מיוצגת ביום עברי (מספר יום מוחלט) + 'day' או 'night'.
// לילה של יום עברי = מהשקיעה של היום הלועזי הקודם עד הנץ.
export function makeCalc({ HDate, Zmanim, GeoLocation }) {
  const TIBERIAS = new GeoLocation('טבריה', 32.7959, 35.5300, 0, 'Asia/Jerusalem');
  const MONTHS = ['', 'ניסן', 'אייר', 'סיון', 'תמוז', 'אב', 'אלול', 'תשרי', 'חשון', 'כסלו', 'טבת', 'שבט', 'אדר', 'אדר ב׳'];

  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const fromIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const greg = abs => { const d = new HDate(abs).greg(); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12); };
  const num = d => `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
  const TZ = 'Asia/Jerusalem';
  const time = d => d ? new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d) : '';
  // תאריך (שנה-חודש-יום) לפי שעון ישראל
  const ymdIL = d => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  const dayIL = d => new Intl.DateTimeFormat('he-IL', { timeZone: TZ, weekday: 'long' }).format(d);
  const dmIL = d => { const [y, m, dd] = ymdIL(d).split('-').map(Number); return `${dd}.${m}`; };
  const hebName = abs => {
    const h = new HDate(abs);
    let m = MONTHS[h.getMonth()];
    if (h.getMonth() === 12 && h.isLeapYear()) m = 'אדר א׳';
    return `${h.renderGematriya(true).split(' ')[0]} ${m}`;
  };

  // ראייה מהטבלה → יום עברי + עונה
  const toOnah = s => {
    const d = fromIso(s.seen_date);
    if (s.onah === 'night') d.setDate(d.getDate() + 1);
    return { abs: new HDate(d).abs(), onah: s.onah };
  };
  const key = o => `${o.abs}-${o.onah}`;
  const before = o => o.onah === 'day' ? { abs: o.abs, onah: 'night' } : { abs: o.abs - 1, onah: 'day' };

  // אותו תאריך עברי בחודש הבא
  function nextMonth(abs) {
    const h = new HDate(abs);
    let m = h.getMonth(), y = h.getFullYear();
    // סדר החודשים: אחרי אלול (6) מתחלפת השנה בתשרי (7); אחרי אדר/אדר ב' בא ניסן
    const months = HDate.monthsInYear(y);
    const next = m === 6 ? { m: 7, y: y + 1 } : m === months ? { m: 1, y } : { m: m + 1, y };
    const len = HDate.daysInMonth(next.m, next.y);
    if (h.getDate() <= len) return { abs: new HDate(h.getDate(), next.m, next.y).abs(), short: false };
    // היום ה-30 לא קיים בחודש הבא
    return { abs: new HDate(len, next.m, next.y).abs() + 1, short: true };
  }

  function compute(rows) {
    const list = rows.map(toOnah).sort((a, b) => a.abs - b.abs || (a.onah === 'night' ? -1 : 1));
    if (!list.length) return { last: null, onot: [] };
    const last = list[list.length - 1];
    const map = new Map();
    const add = (o, reason, note) => {
      const k = key(o);
      if (!map.has(k)) map.set(k, { ...o, reasons: [], notes: [] });
      const e = map.get(k);
      if (!e.reasons.includes(reason)) e.reasons.push(reason);
      if (note && !e.notes.includes(note)) e.notes.push(note);
    };
    const main = [];
    const push = (o, reason, note) => main.push([o, reason, note]);

    // וסת החודש – מהראייה האחרונה, וגם מראיות קודמות שעוד לא הגיע זמנן
    list.forEach(s => {
      const n = nextMonth(s.abs);
      if (n.abs > last.abs) push({ abs: n.abs, onah: s.onah }, s === last ? 'וסת החודש' : 'וסת החודש מראייה קודמת',
        n.short ? 'החודש קצר ואין בו יום ל׳ – לשאול רב' : '');
    });

    // הפלגות: הנוכחית, וקודמות ארוכות יותר שעוד לא נעקרו
    const gaps = [];
    for (let i = 1; i < list.length; i++) gaps.push(list[i].abs - list[i - 1].abs);
    const active = new Set();
    let maxLater = 0;
    for (let i = gaps.length - 1; i >= 0; i--) {
      if (gaps[i] > 0 && (i === gaps.length - 1 || gaps[i] > maxLater)) active.add(gaps[i]);
      maxLater = Math.max(maxLater, gaps[i]);
    }
    [...active].forEach(g => push({ abs: last.abs + g, onah: last.onah },
      g === gaps[gaps.length - 1] ? `הפלגה של ${g} יום` : `הפלגה קודמת של ${g} יום (לא נעקרה)`));

    // עונה בינונית – יום 30 ויום 31 (יום הראייה = יום 1)
    push({ abs: last.abs + 29, onah: last.onah }, 'עונה בינונית – יום 30');
    push({ abs: last.abs + 30, onah: last.onah }, 'עונה בינונית – יום 31');

    main.forEach(([o, r, n]) => add(o, r, n));
    main.forEach(([o, r]) => add(before(o), 'אור זרוע (' + r + ')'));

    const onot = [...map.values()]
      .sort((a, b) => a.abs - b.abs || (a.onah === 'night' ? -1 : 1))
      .map(describe);
    return { last: describe(last), onot };
  }

  // תיאור לתצוגה: תאריכים לועזיים ושעות שקיעה/נץ בטבריה
  function describe(o) {
    const g = greg(o.abs);
    const prev = greg(o.abs - 1);
    const zToday = new Zmanim(TIBERIAS, g, false);
    let from, to, start, end;
    if (o.onah === 'day') {
      start = zToday.sunrise(); end = zToday.sunset();
      from = `${num(g)} מהנץ ${time(start)}`; to = `עד השקיעה ${time(end)}`;
    } else {
      start = new Zmanim(TIBERIAS, prev, false).sunset(); end = zToday.sunrise();
      from = `ליל ${num(prev)} מהשקיעה ${time(start)}`; to = `עד הנץ ${time(end)} של ${num(g)}`;
    }
    return { ...o, heb: hebName(o.abs), label: o.onah === 'day' ? 'יום' : 'לילה', from, to,
      startIso: start ? start.toISOString() : null, endIso: end ? end.toISOString() : null,
      gregIso: iso(o.onah === 'day' ? g : prev) };
  }

  // התראות: עונות רצופות מתאחדות לתקופה אחת; ההתראה נשלחת בבוקר של היום שלפני תחילתה,
  // ואם הוא שבת – ביום שישי
  function alerts(onot, now = new Date()) {
    const up = onot.filter(o => o.startIso && o.endIso && new Date(o.endIso) > now);
    const idx = o => o.abs * 2 + (o.onah === 'night' ? 0 : 1);
    const groups = [];
    up.forEach(o => {
      const g = groups[groups.length - 1];
      if (g && idx(o) === idx(g[g.length - 1]) + 1) g.push(o); else groups.push([o]);
    });
    return groups.map(g => {
      const s = new Date(g[0].startIso), e = new Date(g[g.length - 1].endIso);
      const [y, m, d] = ymdIL(s).split('-').map(Number);
      const send = new Date(Date.UTC(y, m - 1, d - 1, 12));
      if (send.getUTCDay() === 6) send.setUTCDate(send.getUTCDate() - 1);
      return {
        send_on: send.toISOString().slice(0, 10),
        starts_at: s.toISOString(),
        body: `עונה מתחילה ב${dayIL(s)} ${dmIL(s)} בשעה ${time(s)}, ועד ${dayIL(e)} ${dmIL(e)} בשעה ${time(e)}. הפרטים בדף העונות.`,
      };
    });
  }

  return { compute, describe, toOnah, iso, num, alerts };
}
