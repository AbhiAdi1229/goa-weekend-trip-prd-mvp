/* ============================================================
   Muse × MakeMyTrip — Goa weekend in one chat
   Working MVP logic (mock AI + mock MakeMyTrip inventory)
   ============================================================ */
(() => {
  'use strict';

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const chatScroll = $('chatScroll');
  const thread = $('thread');
  const welcome = $('welcome');
  const composer = $('composer');
  const msgInput = $('msgInput');
  const sendBtn = $('sendBtn');
  const resetBtn = $('resetBtn');
  const modalRoot = $('modalRoot');
  const statusPill = $('statusPill');
  const sumDates = $('sumDates');
  const sumTravellers = $('sumTravellers');
  const sumBudget = $('sumBudget');
  const sumOrigin = $('sumOrigin');
  const sumStay = $('sumStay');
  const summaryNote = $('summaryNote');
  const flagPriceJump = $('flagPriceJump');
  const flagBookingFail = $('flagBookingFail');

  const params = new URLSearchParams(location.search);
  const FAST = params.has('fast') || params.has('scenario');
  const wait = (ms) => (FAST ? Promise.resolve() : new Promise((r) => setTimeout(r, ms)));

  // ---------- Constants ----------
  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DAY = 86400000;
  const MAX_TRAVELLERS = 6;
  const GST = 0.18;

  const ORIGINS = {
    Bengaluru: { code: 'BLR', fare: 4380, flight: '6E 6312 / 6E 6319' },
    Mumbai: { code: 'BOM', fare: 3200, flight: '6E 5211 / 6E 5214' },
    Delhi: { code: 'DEL', fare: 5200, flight: '6E 2103 / 6E 2108' },
    Pune: { code: 'PNQ', fare: 3600, flight: '6E 6402 / 6E 6407' },
    Hyderabad: { code: 'HYD', fare: 3900, flight: '6E 6901 / 6E 6906' },
    Chennai: { code: 'MAA', fare: 4100, flight: '6E 6112 / 6E 6115' },
    Kolkata: { code: 'CCU', fare: 5600, flight: '6E 2521 / 6E 2526' },
    Ahmedabad: { code: 'AMD', fare: 4700, flight: '6E 6643 / 6E 6648' },
  };

  const STAYS = {
    value: {
      key: 'value', label: 'Value stay', name: 'Ginger Goa, Panjim', area: 'Panjim', nightly: 3200, sleeps: 3,
      blurb: '3★ value hotel · walk to Panjim market · breakfast included',
    },
    beach: {
      key: 'beach', label: 'Beach stay', name: 'Casa Severina, Candolim', area: 'Candolim', nightly: 3900, sleeps: 3,
      blurb: '3★ beach stay · 400 m from Candolim beach · breakfast included',
    },
    premium: {
      key: 'premium', label: 'Premium stay', name: 'Taj Fort Aguada, Sinquerim', area: 'Sinquerim', nightly: 7900, sleeps: 3,
      blurb: '5★ resort · sea-facing room · breakfast included',
    },
  };
  const STAY_ORDER = ['value', 'beach', 'premium'];

  const TAGS = {
    teal: (t) => `<span class="tag tag-teal">${t}</span>`,
    amber: (t) => `<span class="tag tag-amber">${t}</span>`,
    red: (t) => `<span class="tag tag-red">${t}</span>`,
    green: (t) => `<span class="tag tag-green">${t}</span>`,
    mmt: (t) => `<span class="tag tag-mmt">${t}</span>`,
  };
  const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;

  // ---------- Date helpers ----------
  const pad2 = (n) => String(n).padStart(2, '0');
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = () => startOfDay(new Date());
  const addDays = (d, n) => { const x = startOfDay(d); x.setDate(x.getDate() + n); return x; };
  const nightsBetween = (a, b) => Math.max(1, Math.round((startOfDay(b) - startOfDay(a)) / DAY));
  const toISO = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const fromISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const fmtDay = (d) => `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  function fmtRange(ci, co) {
    if (ci.getFullYear() === co.getFullYear() && ci.getMonth() === co.getMonth()) {
      return `${WEEKDAYS[ci.getDay()]} ${ci.getDate()} – ${WEEKDAYS[co.getDay()]} ${co.getDate()} ${MONTHS[co.getMonth()]} ${co.getFullYear()}`;
    }
    return `${fmtDay(ci)} – ${fmtDay(co)}`;
  }
  const fmtINR = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- Dynamic date options ----------
  function nextWeekendOptions(base = today()) {
    const dow = base.getDay();
    let first = addDays(base, (5 - dow + 7) % 7);
    if (first.getTime() === base.getTime()) first = addDays(first, 7);
    const second = addDays(first, 7);
    return [
      { key: 'w1', checkIn: first, checkOut: addDays(first, 2), label: fmtRange(first, addDays(first, 2)) },
      { key: 'w2', checkIn: second, checkOut: addDays(second, 2), label: fmtRange(second, addDays(second, 2)) },
    ];
  }
  function missingDateOptions() {
    // two concrete Fri–Sun weekends to choose from
    const dow = today().getDay();
    const days = (5 - dow + 7) % 7;
    let first = addDays(today(), days === 0 ? 7 : days);
    const second = addDays(first, 7);
    return [
      { key: 'm1', checkIn: first, checkOut: addDays(first, 2), label: fmtRange(first, addDays(first, 2)) },
      { key: 'm2', checkIn: second, checkOut: addDays(second, 2), label: fmtRange(second, addDays(second, 2)) },
    ];
  }
  function thisWeekend(base = today()) {
    const dow = base.getDay();
    let first;
    if (dow === 5) first = base;
    else if (dow === 6 || dow === 0) first = addDays(base, (5 - dow + 7) % 7);
    else first = addDays(base, 5 - dow);
    return { checkIn: first, checkOut: addDays(first, 2) };
  }
  function nextWeekFriday(base = today()) {
    const dow = base.getDay();
    const daysToMon = (8 - dow) % 7 || 7;
    const mon = addDays(base, daysToMon);
    return addDays(mon, 4);
  }
  function makeFutureDate(monthIdx, day, base = today()) {
    let y = base.getFullYear();
    let d = new Date(y, monthIdx, day);
    if (startOfDay(d) < base) { y += 1; d = new Date(y, monthIdx, day); }
    return d;
  }

  // ---------- Parsing (the "mock AI" understanding layer) ----------
  const MONTH_RE = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';
  const MONTH_IDX = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

  function detectDates(lower, nightsAsked) {
    const t = lower;
    let m;
    // 1) 8–10 Jan
    m = t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:to|–|—|-|until|till)\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH_RE}\\b`));
    if (m) {
      const mon = MONTH_IDX[m[3]];
      const ci = makeFutureDate(mon, +m[1]);
      let co = new Date(ci.getFullYear(), mon, +m[2]);
      if (co <= ci) co = addDays(ci, Math.max(2, nightsAsked || 2));
      return { kind: 'exact', checkIn: ci, checkOut: co };
    }
    // 2) Jan 8–10
    m = t.match(new RegExp(`\\b${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:to|–|—|-|until|till)\\s*(\\d{1,2})(?:st|nd|rd|th)?\\b`));
    if (m) {
      const mon = MONTH_IDX[m[1]];
      const ci = makeFutureDate(mon, +m[2]);
      let co = new Date(ci.getFullYear(), mon, +m[3]);
      if (co <= ci) co = addDays(ci, Math.max(2, nightsAsked || 2));
      return { kind: 'exact', checkIn: ci, checkOut: co };
    }
    // 3) 30 Jan to 2 Feb
    m = t.match(new RegExp(`\\b(\\d{1,2})\\s+${MONTH_RE}\\s*(?:to|–|—|-|until|till)\\s*(\\d{1,2})\\s+${MONTH_RE}\\b`));
    if (m) {
      const ci = makeFutureDate(MONTH_IDX[m[2]], +m[1]);
      let co = makeFutureDate(MONTH_IDX[m[4]], +m[3]);
      if (co <= ci) co = new Date(co.getFullYear() + 1, co.getMonth(), co.getDate());
      return { kind: 'exact', checkIn: ci, checkOut: co };
    }
    // 4) single date: 9 Jan / Jan 9
    m = t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH_RE}\\b`));
    if (m) {
      const ci = makeFutureDate(MONTH_IDX[m[2]], +m[1]);
      return { kind: 'exact', checkIn: ci, checkOut: addDays(ci, nightsAsked || 2) };
    }
    m = t.match(new RegExp(`\\b${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`));
    if (m) {
      const ci = makeFutureDate(MONTH_IDX[m[1]], +m[2]);
      return { kind: 'exact', checkIn: ci, checkOut: addDays(ci, nightsAsked || 2) };
    }
    // 5) relative phrases
    if (/\bnext weekend\b/.test(t)) {
      return { kind: 'ambiguous', reason: 'nextWeekend', options: nextWeekendOptions() };
    }
    if (/\b(?:this|coming|upcoming) weekend\b/.test(t)) {
      const w = thisWeekend();
      return { kind: 'exact', checkIn: w.checkIn, checkOut: w.checkOut };
    }
    if (/\bnext week\b/.test(t) || /\bweek after next\b/.test(t)) {
      let ci = nextWeekFriday();
      if (/\bweek after next\b/.test(t)) ci = addDays(ci, 7);
      return { kind: 'exact', checkIn: ci, checkOut: addDays(ci, nightsAsked || 2) };
    }
    if (/\b(?:this|coming)\s+(?:fri(?:day)?|sat(?:urday)?)\b/.test(t)) {
      const w = thisWeekend();
      return { kind: 'exact', checkIn: w.checkIn, checkOut: w.checkOut };
    }
    return null;
  }

  const WORD_NUMS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  function detectTravellers(lower) {
    const t = lower;
    let m = t.match(/\b(\d+)\s*(?:people|persons?|pax|adults?|travell?ers?|guests?|friends?|of us|members?)\b/);
    if (!m) m = t.match(/\b(?:for|we are|we're|we have|group of|family of|party of|team of|gang of|booking for)\s+(\d+)\b(?!\s*(?:nights?|days?|hours?|k\b|am|pm|stays?|rooms?|thousand|weeks?))/);
    if (m) {
      const n = +m[1];
      return { count: n, vague: false, tooMany: n > MAX_TRAVELLERS, zero: n < 1 };
    }
    m = t.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:people|persons?|adults?|travell?ers?|guests?|friends?|of us|members?)\b/);
    if (!m) m = t.match(/\b(?:we are|we're|for|group of|family of|party of)\s+(one|two|three|four|five|six|seven|eight|nine|ten)\b(?!\s*(?:nights?|days?|weeks?))/);
    if (m) {
      const n = WORD_NUMS[m[1]];
      return { count: n, vague: false, tooMany: n > MAX_TRAVELLERS, zero: false };
    }
    if (/\b(?:couple|couple's|two of us|me and my (?:wife|husband|partner|friend|girlfriend|boyfriend)|my partner and i|my wife and i|my husband and i)\b/.test(t)) {
      return { count: 2, vague: false, tooMany: false, zero: false };
    }
    if (/\b(?:solo|just me|only me|by myself|alone)\b/.test(t)) {
      return { count: 1, vague: false, tooMany: false, zero: false };
    }
    if (/\btrio\b/.test(t)) return { count: 3, vague: false, tooMany: false, zero: false };
    if (/\b(?:a few|few of us|few friends|few people|some of us|some friends|a bunch|bunch of us|a group of us|a small group|a group|a handful|gang of friends)\b/.test(t)) {
      return { count: null, vague: true, tooMany: false, zero: false };
    }
    return null;
  }

  function detectBudget(lower) {
    const t = lower.toLowerCase().replace(/(\d),(?=\d)/g, '$1');
    let m = t.match(/(?:under|below|less than|within|max(?:imum)?|up to|upto|budget(?: of| is|:)?|around|about|approx\.?|≤|<=)\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(k)?\b/);
    if (!m) m = t.match(/(?:₹|rs\.?|inr)\s*(\d+(?:\.\d+)?)\s*(k)?\b/);
    if (!m) m = t.match(/\b(\d+(?:\.\d+)?)\s*(k)\s*(?:budget|total|max\.?|cap|for (?:the )?(?:whole )?trip)\b/);
    if (!m) m = t.match(/\b(\d{4,7})\s*(?:rupees|rs|inr)?\s*(?:total\s*)?budget\b/);
    if (!m) return null;
    let v = Math.round(parseFloat(m[1]) * (m[2] ? 1000 : 1));
    if (!isFinite(v) || v <= 0) return null;
    return v;
  }

  const CITY_ALIASES = [
    { name: 'Bengaluru', re: /\b(?:bengaluru|bangalore|blr)\b/ },
    { name: 'Mumbai', re: /\b(?:mumbai|bombay)\b/ },
    { name: 'Delhi', re: /\b(?:new delhi|delhi)\b/ },
    { name: 'Pune', re: /\bpune\b/ },
    { name: 'Hyderabad', re: /\b(?:hyderabad|hyd)\b/ },
    { name: 'Chennai', re: /\b(?:chennai|madras)\b/ },
    { name: 'Kolkata', re: /\b(?:kolkata|calcutta)\b/ },
    { name: 'Ahmedabad', re: /\bahmedabad\b/ },
  ];
  function detectOrigin(lower) {
    for (const c of CITY_ALIASES) if (c.re.test(lower)) return c.name;
    return null;
  }

  function detectStay(lower) {
    const t = lower;
    if (/\b(?:luxury|luxurious|5[-\s]?star|five[-\s]?star|premium|resort|upscale|high[-\s]?end|taj)\b/.test(t)) return 'premium';
    if (/\b(?:value stay|value hotel|budget stay|budget hotel|cheap|cheapest|economical|affordable|inexpensive|low[-\s]?cost|hostel|ginger)\b/.test(t)) return 'value';
    if (/\b(?:beach(?:front)?|beachside|sea view|ocean view|shacks?|near the beach|candolim)\b/.test(t)) return 'beach';
    return null;
  }

  const OTHER_PLACES = /\b(?:paris|manali|udaipur|kerala|thailand|bali|london|dubai|shimla|darjeeling|singapore|maldives|rajasthan|himachal|munnar|ooty|coorg|pondicherry|puducherry|vietnam|sri lanka|europe|japan)\b/;

  function detectNights(lower) {
    const m = lower.match(/\b(\d+)\s*(?:-|\s)?nights?\b/);
    if (m) {
      const n = +m[1];
      if (n >= 1 && n <= 6) return n;
    }
    if (/\blong weekend\b/.test(lower)) return 3;
    return null;
  }

  const CANCEL_RE = /^(?:cancel(?: (?:it|this|that|the trip|booking|the booking|payment))?|stop|never ?mind|not now|no thanks|no thank you|no|nah|nope|don'?t book(?: it| this)?|do not book(?: it| this)?|forget it|abort)[\s.!]*$/i;
  const EXPLICIT_YES_RE = /^(?:(?:ok|okay|alright|great|sure|fine)[,\s]+)?(?:yes|yeah|yep|yup|haan|ha|book it|book this|confirm|i confirm|please book(?: it| this)?)(?:[\s,]+(?:please|book it|book this|confirm|go ahead|do it|proceed|thanks|thank you|let's go|lets go))*$/i;
  const NON_EXPLICIT_RE = /^(?:ok(?:ay)?|k|sure|sounds good|sound good|fine|cool|great|nice|good|looks good|looks fine|alright|go ahead|do it|proceed|let'?s do it|interesting|hmm+|hmmm)[\s.!]*$/i;
  const PREMATURE_RE = /\b(?:book it|book this|book now|just book|confirm it|confirm (?:the |my )?booking|proceed to book)\b/i;
  const GREETING_RE = /^(?:hi|hello|hey|hola|namaste|good (?:morning|afternoon|evening))[\s!.,]*$/i;
  const START_OVER_RE = /^(?:start over|restart|reset|new trip|plan another(?: trip)?|book another trip|go back)[\s.!]*$/i;
  const RETRY_RE = /^(?:try again|retry|try booking again|try to book again|book it again|yes,? try again)[\s.!]*$/i;
  const BARE_YES_RE = /^(?:yes|yeah|yep|yup|haan|ha|yes please)[\s.!]*$/i;
  const OUT_RE = /^(?:start over|restart|reset)$/i;

  function parseMessage(raw) {
    const text = raw.trim();
    const lower = text.toLowerCase().replace(/[’]/g, "'");
    const nights = detectNights(lower);
    const dateSpec = detectDates(lower, nights);
    const parsed = {
      text, lower, nights, dateSpec,
      budget: detectBudget(lower),
      travellers: detectTravellers(lower),
      stayPref: detectStay(lower),
      origin: detectOrigin(lower),
      otherDestination: !/\bgoa\b/.test(lower) && OTHER_PLACES.test(lower),
      mentionsGoa: /\bgoa\b/.test(lower),
      prematureBook: PREMATURE_RE.test(lower),
      tripWord: /\b(?:weekend|trip|travel|flight|flights|hotel|stay|holiday|vacation|nights?|getaway|goa)\b/.test(lower),
    };
    return parsed;
  }
  function hasTripFields(p) {
    return !!(p.dateSpec || p.budget || p.travellers || p.stayPref || p.origin || p.nights || p.mentionsGoa);
  }

  // ---------- State ----------
  const state = {
    trip: null,          // final trip once dates/travellers/budget are known
    draft: null,         // partial trip while AI isn't sure
    clarify: null,       // { needs, dateOptions, dateReason, selections }
    pendingPackage: null,
    pendingKind: null,   // 'offer' | 'jumped'
    status: 'idle',
    busy: false,
    modalOpen: false,
    confirmed: null,
    editOpen: false,
    activeCard: null,
  };

  const STATUS = {
    idle:       { label: 'New request', tone: 'idle', note: 'Muse only books after your explicit yes.' },
    thinking:   { label: 'Reading…', tone: 'teal', note: 'Muse only books after your explicit yes.' },
    unsure:     { label: "AI isn't sure", tone: 'amber', note: 'One quick check — Muse never guesses dates, traveller count or budget.' },
    package:    { label: 'Waiting for your yes', tone: 'teal', note: 'Nothing is booked yet. Muse books only after your explicit yes + payment on MakeMyTrip.' },
    budgetfail: { label: 'Over budget — not booked', tone: 'amber', note: 'Nothing was booked. Muse will not quietly go over your budget.' },
    jumped:     { label: 'New total — needs a fresh yes', tone: 'amber', note: 'Price changed at payment. Nothing is booked until you say yes to the new total.' },
    payment:    { label: 'Payment open (mock)', tone: 'teal', note: 'Nothing is booked yet. Payment happens on MakeMyTrip.' },
    booking:    { label: 'Booking on MakeMyTrip…', tone: 'teal', note: 'Waiting for a MakeMyTrip booking ID — nothing is confirmed without one.' },
    failed:     { label: 'Not booked yet', tone: 'red', note: 'The MakeMyTrip booking failed, so there is no booking ID. Nothing is confirmed. You can retry or cancel.' },
    confirmed:  { label: 'Booked on MakeMyTrip', tone: 'green', note: 'Booked on MakeMyTrip with a booking ID. No card details are stored.' },
    cancelled:  { label: 'Cancelled', tone: 'red', note: 'No booking was made. Nothing is saved beyond this chat.' },
    error:      { label: 'Out of scope', tone: 'amber', note: 'Nothing was booked. Muse only plans Goa weekend trips.' },
  };

  function setStatus(key) {
    const s = STATUS[key] || STATUS.idle;
    state.status = key;
    statusPill.textContent = s.label;
    statusPill.dataset.tone = s.tone;
    summaryNote.textContent = s.note;
  }

  // ---------- Trip draft helpers ----------
  function applyParsedToDraft(d, p) {
    if (p.origin) { d.origin = p.origin; d.originAssumed = false; }
    if (p.stayPref) { d.stayPref = p.stayPref; d.stayAssumed = false; }
    if (p.budget) d.budget = p.budget;
    if (p.dateSpec) {
      if (p.dateSpec.kind === 'exact') {
        d.checkIn = p.dateSpec.checkIn; d.checkOut = p.dateSpec.checkOut; d.dateAmbig = null;
      } else {
        d.checkIn = null; d.checkOut = null; d.dateAmbig = p.dateSpec;
      }
    } else if (p.nights && d.checkIn) {
      d.checkOut = addDays(d.checkIn, p.nights);
    }
    if (p.travellers) {
      if (p.travellers.vague) { d.travellers = null; d.travellersVague = true; }
      else if (p.travellers.tooMany) { d.travellersTooMany = p.travellers.count; }
      else if (p.travellers.zero) { d.travellersZero = true; }
      else { d.travellers = p.travellers.count; d.travellersVague = false; d.travellersTooMany = 0; }
    }
    return d;
  }

  function draftFromParsed(p, base) {
    const d = base ? { ...base } : {
      origin: 'Bengaluru', originAssumed: true,
      stayPref: 'beach', stayAssumed: true,
      checkIn: null, checkOut: null, dateAmbig: null,
      travellers: null, travellersVague: false, budget: null,
    };
    if (!base) applyParsedToDraft(d, p);
    else applyParsedToDraft(d, p);
    return d;
  }

  function draftNeeds(d) {
    return { dates: !d.checkIn || !d.checkOut || !!d.dateAmbig, travellers: !d.travellers, budget: !d.budget };
  }
  function allKnown(needs) { return !needs.dates && !needs.travellers && !needs.budget; }

  function tripFromDraft(d) {
    return {
      origin: d.origin, originAssumed: !!d.originAssumed,
      checkIn: d.checkIn, checkOut: d.checkOut,
      travellers: d.travellers, budget: d.budget,
      stayPref: d.stayPref, stayAssumed: !!d.stayAssumed,
    };
  }

  // ---------- Mock inventory ----------
  function buildPackage(trip, stayKey) {
    const stay = STAYS[stayKey];
    const origin = ORIGINS[trip.origin] || ORIGINS.Bengaluru;
    const nights = nightsBetween(trip.checkIn, trip.checkOut);
    const rooms = Math.ceil(trip.travellers / stay.sleeps);
    const flightsTotal = origin.fare * trip.travellers;
    const stayTotal = stay.nightly * nights * rooms;
    const subtotal = flightsTotal + stayTotal;
    const taxes = Math.round(subtotal * GST);
    const total = subtotal + taxes;
    return {
      stayKey, stay, origin: trip.origin, originCode: origin.code, originFare: origin.fare, originFlight: origin.flight,
      originAssumed: !!trip.originAssumed, stayAssumed: !!trip.stayAssumed,
      checkIn: trip.checkIn, checkOut: trip.checkOut, nights, travellers: trip.travellers, rooms,
      flightsTotal, stayTotal, subtotal, taxes, total,
      budget: trip.budget, gap: trip.budget - total,
      stayPref: trip.stayPref,
    };
  }
  function cheapestPackage(trip) {
    let best = null;
    for (const k of STAY_ORDER) {
      const p = buildPackage(trip, k);
      if (!best || p.total < best.total) best = p;
    }
    return best;
  }

  // ---------- Tiny DOM helpers ----------
  function fromHTML(html) {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }
  function scrollBottom() { chatScroll.scrollTop = chatScroll.scrollHeight; }
  function hideWelcome() { if (!welcome.hidden) welcome.hidden = true; }

  function appendUser(text) {
    hideWelcome();
    const row = fromHTML('<div class="msg-row user"><div class="user-bubble"></div></div>');
    row.querySelector('.user-bubble').textContent = text;
    thread.appendChild(row);
    scrollBottom();
    return row;
  }

  // parts: [{ type:'text'|'card'|'typing', html }]
  function appendAI(parts) {
    hideWelcome();
    const row = document.createElement('div');
    row.className = 'msg-row ai';
    row.innerHTML = '<div class="avatar" aria-hidden="true">M</div><div class="ai-stack"></div>';
    const stack = row.querySelector('.ai-stack');
    for (const part of parts) {
      const b = document.createElement('div');
      if (part.type === 'card') b.className = 'bubble ai-bubble card-bubble';
      else if (part.type === 'typing') { b.className = 'bubble ai-bubble typing'; b.innerHTML = '<span class="sr-only">Muse is thinking</span><span class="tdot"></span><span class="tdot"></span><span class="tdot"></span>'; }
      else b.className = 'bubble ai-bubble';
      if (part.type !== 'typing') b.innerHTML = part.html;
      stack.appendChild(b);
    }
    thread.appendChild(row);
    scrollBottom();
    return row;
  }

  async function withTyping(fn, ms = 520) {
    const row = appendAI([{ type: 'typing' }]);
    await wait(ms);
    row.remove();
    return fn();
  }

  function setBusy(b) {
    state.busy = b;
    sendBtn.disabled = b;
    composer.classList.toggle('is-busy', b);
  }

  // ---------- Card locking ----------
  function lockCard(cardEl, note) {
    if (!cardEl) return;
    const wasLocked = cardEl.classList.contains('is-locked');
    if (!wasLocked) {
      cardEl.classList.add('is-locked');
      cardEl.setAttribute('aria-disabled', 'true');
      cardEl.querySelectorAll('button, input, select, textarea').forEach((b) => { b.disabled = true; b.tabIndex = -1; });
      if (note) {
        const p = document.createElement('p');
        p.className = 'locked-note';
        p.textContent = note;
        cardEl.appendChild(p);
      }
    }
    if (state.activeCard === cardEl) state.activeCard = null;
  }
  function unlockCard(cardEl) {
    if (!cardEl) return;
    cardEl.classList.remove('is-locked');
    cardEl.removeAttribute('aria-disabled');
    cardEl.querySelectorAll('button, input, select, textarea').forEach((b) => { b.disabled = false; b.removeAttribute('tabindex'); });
    cardEl.querySelectorAll('.locked-note').forEach((n) => n.remove());
  }
  function lockActiveCards(note) {
    thread.querySelectorAll('.pkg, .unsure-card, .notice-card, .edit-card, .confirm-card').forEach((c) => lockCard(c, note || 'No longer active.'));
    state.activeCard = null;
    state.editOpen = false;
  }
  function setActiveCard(cardEl) {
    state.activeCard = cardEl;
  }

  // ---------- Sidebar ----------
  function renderSidebar() {
    const t = state.trip || state.draft;
    if (!t) {
      sumDates.textContent = '—'; sumTravellers.textContent = '—'; sumBudget.textContent = '—';
      sumOrigin.textContent = '—'; sumStay.textContent = '—';
      return;
    }
    sumDates.textContent = t.checkIn
      ? `${fmtRange(t.checkIn, t.checkOut)} · ${nightsBetween(t.checkIn, t.checkOut)} nights`
      : (t.dateAmbig ? 'Not sure yet — asking' : 'Not set yet');
    sumTravellers.textContent = t.travellers
      ? `${t.travellers} ${t.travellers === 1 ? 'traveller' : 'travellers'}`
      : (t.travellersVague ? 'Not sure yet — asking' : 'Not set yet');
    sumBudget.textContent = t.budget ? `≤ ${fmtINR(t.budget)} total` : 'Not set yet';
    sumOrigin.innerHTML = `${esc(t.origin)}${t.originAssumed ? ' <span class="assume">(assumed)</span>' : ''}`;
    sumStay.innerHTML = `${esc(STAYS[t.stayPref].label)}${t.stayAssumed ? ' <span class="assume">(default)</span>' : ''}`;
  }

  let growTimer = null;
  function autoGrow() {
    msgInput.style.height = 'auto';
    msgInput.style.height = Math.min(110, msgInput.scrollHeight) + 'px';
  }

  // ---------- Renderers: read-back, package, unsure, budget fail ----------
  function readBackHTML(trip, premature = false) {
    const nights = nightsBetween(trip.checkIn, trip.checkOut);
    const out = [];
    out.push(`Got it — <strong>${trip.travellers} ${trip.travellers === 1 ? 'traveller' : 'travellers'}</strong>, <strong>${fmtRange(trip.checkIn, trip.checkOut)}</strong> (${nights} nights), from <strong>${esc(trip.origin)}</strong>${trip.originAssumed ? ' (assumed)' : ''}, <strong>${STAYS[trip.stayPref].label.toLowerCase()}</strong>${trip.stayAssumed ? ' (my default)' : ''}, total budget up to <strong>${fmtINR(trip.budget)}</strong> incl. taxes.`);
    if (premature) out.push(`<span class="ai-flag">${icon('alert')} <span>You said “book it” in that message. I can’t book before you’ve seen the package and total — review it below, then say yes if it looks right.</span></span>`);
    return out.map((p) => `<p>${p}</p>`).join('');
  }

  function pkgCardHTML(pkg) {
    const stay = pkg.stay;
    const gapText = pkg.gap >= 0 ? `${fmtINR(pkg.gap)} under budget` : `${fmtINR(-pkg.gap)} over budget`;
    const travelLabel = `${pkg.travellers} ${pkg.travellers === 1 ? 'traveller' : 'travellers'} × ${fmtINR(pkg.originFare)} round trip`;
    const roomLabel = `${pkg.nights} ${pkg.nights === 1 ? 'night' : 'nights'} × ${fmtINR(stay.nightly)}${pkg.rooms > 1 ? ` × ${pkg.rooms} rooms` : ''}`;
    return `
    <article class="pkg" data-card="pkg" aria-label="Suggested MakeMyTrip package">
      <div class="pkg-top">
        <div>
          <div class="pkg-tags">${TAGS.teal('Suggested package')} ${TAGS.mmt('MakeMyTrip')}</div>
          <h3 class="pkg-title">${stay.name}</h3>
          <div class="pkg-dates">${icon('calendar')} <span>${fmtRange(pkg.checkIn, pkg.checkOut)} · ${pkg.nights} nights · ${pkg.travellers} ${pkg.travellers === 1 ? 'traveller' : 'travellers'}</span></div>
        </div>
        <div class="pkg-price">
          <span class="price-label">Total incl. taxes</span>
          <span class="price">${fmtINR(pkg.total)}</span>
          <span class="save-pill${pkg.gap < 0 ? ' over' : ''}">${gapText}</span>
        </div>
      </div>
      <div class="pkg-body">
        <div class="pkg-line">
          <span class="line-ico">${icon('plane')}</span>
          <div><strong>IndiGo return flights · ${esc(pkg.origin)} ⇄ Goa</strong><small>${travelLabel} · cabin bag + 15 kg check-in${pkg.originAssumed ? ' · origin assumed' : ''}</small></div>
          <span class="line-price">${fmtINR(pkg.flightsTotal)}</span>
        </div>
        <div class="pkg-line">
          <span class="line-ico">${icon('bed')}</span>
          <div><strong>${stay.name} · ${stay.label.toLowerCase()}</strong><small>${stay.blurb}${pkg.stayAssumed ? ' · default stay type' : ''} · ${roomLabel}</small></div>
          <span class="line-price">${fmtINR(pkg.stayTotal)}</span>
        </div>
        <div class="pkg-line taxes">
          <span class="line-ico">${icon('wallet')}</span>
          <div><strong>Taxes &amp; fees</strong><small>18% GST on flights + stay (mock estimate)</small></div>
          <span class="line-price">${fmtINR(pkg.taxes)}</span>
        </div>
        <div class="pkg-total-row"><span>Total for ${pkg.travellers} ${pkg.travellers === 1 ? 'traveller' : 'travellers'} · taxes included</span><strong>${fmtINR(pkg.total)}</strong></div>
        <div class="pkg-actions">
          <button class="btn primary" type="button" data-action="yes">${icon('check')} Yes, book this for ${fmtINR(pkg.total)}</button>
          <button class="btn outline" type="button" data-action="edit">Edit trip</button>
          <button class="btn ghost" type="button" data-action="cancel">Not now</button>
        </div>
        <p class="pkg-note">${icon('lock')} <span>Nothing is booked yet. “Yes” (or tapping the button) is your explicit approval; then you pay on MakeMyTrip (mock).</span></p>
      </div>
    </article>`;
  }

  function showPackageMessage(trip, pkg, opts = {}) {
    lockActiveCards('No longer active — details changed.');
    const row = appendAI([
      { type: 'text', html: readBackHTML(trip, !!opts.premature) + `<p>Here’s one MakeMyTrip package that fits. It’s a suggestion only — check the details and total, then say <strong>yes</strong> if you want to book it.</p>` },
      { type: 'card', html: pkgCardHTML(pkg) },
    ]);
    const card = row.querySelector('[data-card="pkg"]');
    setActiveCard(card);
    state.trip = trip; state.draft = null; state.clarify = null;
    state.pendingPackage = pkg; state.pendingKind = 'offer';
    setStatus('package');
    renderSidebar();
  }

  // ---------- \"AI isn't sure\" quick-check card ----------
  function nearestWeekendOptionsFor(draft) {
    if (draft.dateAmbig && draft.dateAmbig.options) return draft.dateAmbig.options;
    return missingDateOptions();
  }

  function showClarify(draft) {
    const needs = draftNeeds(draft);
    if (allKnown(needs)) return false;
    lockActiveCards('Superseded by the question below.');
    const dateOpts = nearestWeekendOptionsFor(draft);
    const dateReason = draft.dateAmbig ? draft.dateAmbig.reason : 'missing';
    state.draft = draft; state.trip = null; state.pendingPackage = null; state.pendingKind = null; state.clarify = { needs, dateOptions: dateOpts, dateReason, selections: {} };

    const ask = [];
    if (needs.dates) ask.push(dateReason === 'nextWeekend' ? 'which weekend you mean by “next weekend”' : 'your dates');
    if (needs.travellers) ask.push('how many of you are going');
    if (needs.budget) ask.push('your total budget');
    const askText = ask.length > 1 ? ask.slice(0, -1).join(', ') + ' and ' + ask[ask.length - 1] : ask[0];

    const blocks = [];
    if (needs.dates) {
      blocks.push(`<div class="q-block">
        <div class="q-label" id="q-dates-l">${icon('calendar')} <span>Which dates? ${dateReason === 'nextWeekend' ? '“Next weekend” could mean two different Fridays:' : 'Pick a weekend:'}</span></div>
        <div class="q-options" role="group" aria-labelledby="q-dates-l">${dateOpts.map((o) => `<button type="button" class="q-opt" data-q="date" data-val="${o.key}" aria-pressed="false">${o.label}</button>`).join('')}</div>
      </div>`);
    }
    if (needs.travellers) {
      blocks.push(`<div class="q-block">
        <div class="q-label" id="q-trav-l">${icon('users')} <span>How many travellers, including you?</span></div>
        <div class="q-options" role="group" aria-labelledby="q-trav-l">${[2, 3, 4, 5, 6].map((n) => `<button type="button" class="q-opt" data-q="travellers" data-val="${n}" aria-pressed="false">${n}</button>`).join('')}</div>
      </div>`);
    }
    if (needs.budget) {
      blocks.push(`<div class="q-block">
        <div class="q-label" id="q-budget-l">${icon('wallet')} <span>Total budget for everyone, incl. taxes?</span></div>
        <div class="q-budget-row">
          <input class="q-input" type="number" inputmode="numeric" min="1000" step="500" placeholder="e.g. 25000" data-q="budget" aria-labelledby="q-budget-l">
          <button type="button" class="q-opt" data-budget-preset="20000">₹20,000</button>
          <button type="button" class="q-opt" data-budget-preset="25000">₹25,000</button>
        </div>
      </div>`);
    }

    let example = '4 of us, 8–10 Jan';
    if (needs.dates && needs.travellers) example = '8–10 Jan, 4 of us';
    else if (needs.dates && needs.budget) example = '8–10 Jan, under ₹22,000';
    else if (needs.travellers && needs.budget) example = '4 of us, under ₹22,000';
    else if (needs.dates) example = '8–10 Jan';
    else if (needs.travellers) example = '4 of us';
    else if (needs.budget) example = 'under ₹22,000';

    const html = `
    <article class="unsure-card" data-card="unsure" aria-label="AI isn't sure yet — one quick check">
      <div class="unsure-top">
        <span class="unsure-ico">${icon('help')}</span>
        <div>${TAGS.amber("AI isn't sure yet")}<h3>One quick check before I search</h3></div>
      </div>
      <div class="unsure-body">
        <p class="unsure-lead">I’m not sure about <strong>${esc(askText)}</strong>. I won’t guess — ${blocks.length > 1 ? 'pick the answers below' : 'pick an answer below'} (or reply in your own words) and I’ll read the exact details back before showing any package. <strong>Nothing is booked.</strong></p>
        ${blocks.join('')}
        <div class="unsure-foot">
          <button type="button" class="btn primary" data-action="clarify-submit" disabled>Check &amp; search</button>
          <span class="unsure-hint">One quick question, then I search. Try: “${example}”.</span>
          <button type="button" class="btn ghost" data-action="cancel">Cancel</button>
        </div>
      </div>
    </article>`;

    const row = appendAI([{ type: 'card', html }]);
    const cardEl = row.querySelector('[data-card="unsure"]');
    setActiveCard(cardEl);
    setStatus('unsure');
    renderSidebar();
    return true;
  }

  function updateClarifySubmit(cardEl) {
    if (!state.clarify || !cardEl) return;
    const sel = state.clarify.selections;
    const needs = state.clarify.needs;
    const ok = (!needs.dates || !!sel.dateChoice) && (!needs.travellers || !!sel.travellers) && (!needs.budget || (sel.budget && sel.budget >= 500));
    const btn = cardEl.querySelector('[data-action="clarify-submit"]');
    if (btn) btn.disabled = !ok;
  }

  // ---------- Budget-fail card ----------
  function showBudgetFail(trip, requested) {
    lockActiveCards('No longer active — details changed.');
    state.trip = trip; state.draft = null; state.clarify = null;
    state.pendingPackage = null; state.pendingKind = null;
    renderSidebar();

    const closest = cheapestPackage(trip);
    const closestFits = closest.total <= trip.budget;
    const over = closest.total - trip.budget;
    const stayName = closest.stay.name;
    let headline, body, priceClass, priceNote, priceSmall, actions;

    const requestedNote = requested.stayKey !== closest.stayKey
      ? `Your ${requested.stay.label.toLowerCase()} (${requested.stay.name}) comes to ${fmtINR(requested.total)} — ${fmtINR(requested.total - trip.budget)} over your ${fmtINR(trip.budget)} budget. `
      : '';

    if (closestFits) {
      headline = `A ${requested.stay.label.toLowerCase()} doesn’t fit — a value stay does.`;
      body = `${requestedNote}I won’t book over your budget. The closest fit I can offer for ${trip.travellers} ${trip.travellers === 1 ? 'traveller' : 'travellers'}, ${fmtRange(trip.checkIn, trip.checkOut)}, from ${esc(trip.origin)}:`;
      priceClass = 'closest-price ok';
      priceNote = `${fmtINR(closest.gap)} under your ${fmtINR(trip.budget)} budget`;
      priceSmall = 'fits your budget';
      actions = `<button type="button" class="btn primary" data-action="use-closest" data-mode="stay">Show value stay instead</button>
        <button type="button" class="btn outline" data-action="edit">Edit trip</button>
        <button type="button" class="btn ghost" data-action="cancel">Not now</button>`;
    } else {
      headline = `Nothing fits under ${fmtINR(trip.budget)} yet.`;
      body = `${requestedNote}The closest I can find is ${stayName} at ${fmtINR(closest.total)} — ${fmtINR(over)} over your budget. I won’t quietly go over your budget, so <strong>nothing is booked</strong>.`;
      priceClass = 'closest-price';
      priceNote = `${fmtINR(over)} over budget`;
      priceSmall = 'closest option';
      actions = `<button type="button" class="btn primary" data-action="use-closest" data-mode="budget">Use value stay &amp; set budget to ${fmtINR(closest.total)}</button>
        <button type="button" class="btn outline" data-action="edit">Edit trip</button>
        <button type="button" class="btn ghost" data-action="cancel">Not now</button>`;
    }

    const html = `
    <article class="notice-card warn" data-card="budgetfail" aria-label="Over budget — nothing booked">
      <div class="notice-head">
        <span class="notice-ico">${icon('wallet')}</span>
        <div>${TAGS.amber('Over budget — nothing booked')}<h3>${headline}</h3></div>
      </div>
      <div class="notice-body">
        <p>${body}</p>
        <div class="closest-box">
          <div><strong>${stayName} · ${closest.stay.label.toLowerCase()} · ${closest.nights} nights</strong><small>${closest.stay.blurb}</small></div>
          <div class="${priceClass}">${fmtINR(closest.total)}<small>${priceSmall}</small></div>
        </div>
        <p class="small">${priceNote} incl. taxes. No booking ID was created — nothing was booked.</p>
        <div class="card-actions">${actions}</div>
      </div>
    </article>`;

    const row = appendAI([
      { type: 'text', html: readBackHTML(trip) + '<p>I checked MakeMyTrip for these exact details. Here’s the honest result — and <strong>nothing is booked</strong>.</p>' },
      { type: 'card', html },
    ]);
    const cardEl = row.querySelector('[data-card="budgetfail"]');
    setActiveCard(cardEl);
    state.lastClosest = closest;
    state.budgetFailMode = closestFits ? 'stay' : 'budget';
    setStatus('budgetfail');
  }

  // ---------- Edit trip card ----------
  function editCardHTML(trip) {
    const originOpts = Object.keys(ORIGINS).map((o) => `<option value="${o}"${o === trip.origin ? ' selected' : ''}>${o}</option>`).join('');
    const stayOpts = STAY_ORDER.map((k) => `<option value="${k}"${k === trip.stayPref ? ' selected' : ''}>${STAYS[k].label} · ${STAYS[k].name}</option>`).join('');
    const travOpts = [1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}"${n === trip.travellers ? ' selected' : ''}>${n} ${n === 1 ? 'traveller' : 'travellers'}</option>`).join('');
    const ci = trip.checkIn || today();
    const co = trip.checkOut || addDays(ci, 2);
    return `<form class="edit-card" data-card="edit" data-form="edit" novalidate aria-label="Edit trip details">
      <div class="edit-head"><h3>Edit trip details</h3></div>
      <div class="form-error" data-role="edit-error" role="alert" hidden></div>
      <div class="form-grid">
        <label>Check-in <input type="date" name="checkIn" value="${toISO(ci)}" min="${toISO(today())}"></label>
        <label>Check-out <input type="date" name="checkOut" value="${toISO(co)}" min="${toISO(addDays(today(), 1))}"></label>
        <label>Travellers <select name="travellers">${travOpts}</select></label>
        <label>Total budget (₹, incl. taxes) <input type="number" name="budget" value="${trip.budget || ''}" min="1000" step="500" inputmode="numeric"></label>
        <label>Flying from <select name="origin">${originOpts}</select></label>
        <label>Stay type <select name="stayPref">${stayOpts}</select></label>
      </div>
      <div class="card-actions">
        <button type="submit" class="btn primary">Save &amp; search again</button>
        <button type="button" class="btn ghost" data-action="edit-cancel">Cancel</button>
      </div>
      <p class="pkg-note">${icon('shield')} <span>Any change cancels the old offer — Muse re-reads your details and asks for a fresh yes.</span></p>
    </form>`;
  }

  function openEditCard() {
    if (!state.trip || !state.trip.checkIn) return;
    const restore = state.activeCard;
    lockActiveCards('Paused while you edit.');
    state.editingRestore = restore;
    state.editOpen = true;
    STATUS.editing = { label: 'Editing trip', tone: 'teal', note: 'Nothing is booked. Saving changes re-reads your details and asks for a fresh yes.' };
    setStatus('editing');
    const row = appendAI([{ type: 'card', html: editCardHTML({ ...state.trip }) }]);
    const form = row.querySelector('form.edit-card');
    setActiveCard(form);
    const first = form.querySelector('input[name="checkIn"]');
    if (first) first.focus();
  }

  function cancelEdit(form) {
    if (!form) return;
    lockCard(form, 'Edit cancelled — no changes made.');
    state.editOpen = false;
    const restore = state.editingRestore || null;
    state.editingRestore = null;
    if (restore && state.pendingPackage) {
      unlockCard(restore);
      state.activeCard = restore;
      setStatus(state.pendingKind === 'jumped' ? 'jumped' : 'package');
      appendAI([{ type: 'text', html: 'No changes made. Your package is still waiting for your <strong>yes</strong>.' }]);
    } else {
      appendAI([{ type: 'text', html: 'No changes made. Nothing was booked.' }]);
    }
  }

  // ---------- Price-jump card ----------
  function showPriceJump(pkg) {
    lockActiveCards('Price changed at payment — needs a fresh yes.');
    const newTotal = Math.max(Math.ceil((pkg.total * 1.09) / 10) * 10, pkg.budget + 1240);
    const jumped = { ...pkg, total: newTotal, gap: pkg.budget - newTotal, oldTotal: pkg.total, jumped: true };
    const over = newTotal - pkg.budget;
    const diff = newTotal - pkg.total;
    const html = `
    <article class="notice-card warn" data-card="jumped" aria-label="Price changed at payment — needs a fresh yes">
      <div class="notice-head">
        <span class="notice-ico">${icon('alert')}</span>
        <div>${TAGS.amber('Price changed at payment')}<h3>New total ${fmtINR(newTotal)} — above your ${fmtINR(pkg.budget)} budget</h3></div>
      </div>
      <div class="notice-body">
        <p>MakeMyTrip’s price changed while paying — the stay rate for ${pkg.stay.name} went up. <strong>Nothing has been booked yet.</strong> I won’t go ahead without a fresh yes to the new total.</p>
        <div class="closest-box">
          <div><strong>${pkg.stay.name} · ${pkg.nights} nights · ${pkg.travellers} ${pkg.travellers === 1 ? 'traveller' : 'travellers'}</strong><small>Was ${fmtINR(pkg.total)} → now ${fmtINR(newTotal)} (+${fmtINR(diff)}) · ${fmtINR(over)} over your ${fmtINR(pkg.budget)} budget</small></div>
          <div class="closest-price">${fmtINR(newTotal)}<small>new total</small></div>
        </div>
        <div class="card-actions">
          <button type="button" class="btn primary" data-action="yes" data-kind="jumped">${icon('check')} Yes, book at ${fmtINR(newTotal)}</button>
          <button type="button" class="btn outline" data-action="edit">Edit trip</button>
          <button type="button" class="btn ghost" data-action="cancel">Cancel</button>
        </div>
        <p class="pkg-note">${icon('shield')} <span>This is a fresh approval: without another explicit “yes” to ${fmtINR(newTotal)}, nothing is booked.</span></p>
      </div>
    </article>`;
    const row = appendAI([{ type: 'card', html }]);
    const cardEl = row.querySelector('[data-card="jumped"]');
    setActiveCard(cardEl);
    state.pendingPackage = jumped; state.pendingKind = 'jumped';
    setStatus('jumped');
  }

  // ---------- Booking-failed card ----------
  function showBookingFailed(pkg) {
    lockActiveCards('Booking failed — not booked.');
    const html = `
    <article class="notice-card error" data-card="failed" aria-label="Booking failed — not booked yet">
      <div class="notice-head">
        <span class="notice-ico">${icon('alert')}</span>
        <div>${TAGS.red('Booking failed')}<h3>Not booked yet — MakeMyTrip didn’t confirm</h3></div>
      </div>
      <div class="notice-body">
        <p>The booking call to MakeMyTrip failed (mock timeout). <strong>No booking ID was created and nothing is confirmed.</strong> In a real flow, any payment taken would be reversed automatically.</p>
        <div class="closest-box">
          <div><strong>${pkg.stay.name} · ${fmtRange(pkg.checkIn, pkg.checkOut)}</strong><small>${pkg.travellers} ${pkg.travellers === 1 ? 'traveller' : 'travellers'} · total ${fmtINR(pkg.total)} incl. taxes</small></div>
          <div class="closest-price">${fmtINR(pkg.total)}<small>no booking ID</small></div>
        </div>
        <div class="card-actions">
          <button type="button" class="btn primary" data-action="retry">Try booking again</button>
          <button type="button" class="btn outline" data-action="edit">Edit trip</button>
          <button type="button" class="btn ghost" data-action="cancel">Cancel</button>
        </div>
        <p class="pkg-note">${icon('shield')} <span>Muse never says “confirmed” without a MakeMyTrip booking ID. Retrying uses the same package and total.</span></p>
      </div>
    </article>`;
    const row = appendAI([{ type: 'card', html }]);
    const cardEl = row.querySelector('[data-card="failed"]');
    setActiveCard(cardEl);
    state.pendingPackage = pkg; state.pendingKind = 'offer'; state.retryPackage = pkg;
    setStatus('failed');
  }

  // ---------- Confirmed card ----------
  function mockBookOnMakeMyTrip(pkg) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let pnr = '6E';
    for (let i = 0; i < 4; i += 1) pnr += chars[Math.floor(Math.random() * chars.length)];
    const num = String(Math.floor(100000 + Math.random() * 900000));
    return { bookingId: `MMT-GOA-${num}`, pnr, bookedAt: new Date() };
  }

  function confirmCardHTML(pkg, booking) {
    const flights = pkg.originFlight.split(' / ');
    const outFlight = flights[0] || '6E 6312';
    const retFlight = flights[1] || flights[0] || '6E 6319';
    const roomTxt = `${pkg.rooms} room${pkg.rooms > 1 ? 's' : ''}`;
    const overNote = pkg.total > pkg.budget
      ? `<p class="pkg-note">${icon('alert')} <span>You explicitly approved the revised total of ${fmtINR(pkg.total)} after the price changed at payment — it is ${fmtINR(pkg.total - pkg.budget)} over your original ${fmtINR(pkg.budget)} budget.</span></p>`
      : '';
    return `<article class="confirm-card" data-card="confirmed" aria-label="Booking confirmed">
      <div class="confirm-top">
        <span class="confirm-check">${icon('check')}</span>
        <div>${TAGS.green('Booked on MakeMyTrip')}<h3>Your Goa weekend is booked</h3><p>${pkg.stay.name} · ${fmtRange(pkg.checkIn, pkg.checkOut)} · ${pkg.travellers} ${pkg.travellers === 1 ? 'traveller' : 'travellers'}</p></div>
      </div>
      <div class="confirm-body">
        <div class="id-grid">
          <div><span>Booking ID</span><strong>${booking.bookingId}</strong></div>
          <div><span>PNR</span><strong>${booking.pnr}</strong></div>
          <div><span>Paid</span><strong>${fmtINR(pkg.total)}</strong></div>
        </div>
        <div class="itin">
          <div class="itin-row"><span class="line-ico">${icon('plane')}</span><div><strong>Onward · ${esc(pkg.origin)} → Goa · IndiGo ${outFlight}</strong><small>${fmtDay(pkg.checkIn)} · ${pkg.travellers} ${pkg.travellers === 1 ? 'traveller' : 'travellers'} · cabin bag + 15 kg check-in (mock schedule)</small></div></div>
          <div class="itin-row"><span class="line-ico">${icon('plane')}</span><div><strong>Return · Goa → ${esc(pkg.origin)} · IndiGo ${retFlight}</strong><small>${fmtDay(pkg.checkOut)} · ${pkg.travellers} ${pkg.travellers === 1 ? 'traveller' : 'travellers'} (mock schedule)</small></div></div>
          <div class="itin-row"><span class="line-ico">${icon('bed')}</span><div><strong>${pkg.stay.name} · ${pkg.stay.area}</strong><small>${fmtDay(pkg.checkIn)} → ${fmtDay(pkg.checkOut)} · ${pkg.nights} nights · ${roomTxt} · breakfast included</small></div></div>
        </div>
        <div class="card-actions"><button type="button" class="btn outline" data-action="reset">Plan another trip</button></div>
        ${overNote}
        <p class="pkg-note">${icon('lock')} <span>Demo confirmation with mock IDs. In production these IDs come from MakeMyTrip. Card details are never stored.</span></p>
      </div>
    </article>`;
  }

  function showConfirmed(pkg, booking) {
    lockActiveCards('Trip booked — this offer is closed.');
    state.pendingPackage = null; state.pendingKind = null; state.retryPackage = null; state.confirmed = { ...booking, pkg };
    state.editOpen = false; state.editingRestore = null; state.activeCard = null;
    renderSidebar();
    appendAI([
      { type: 'text', html: `Payment received (mock) and the booking went through. Here’s your itinerary and your IDs — keep this card.` },
      { type: 'card', html: confirmCardHTML(pkg, booking) },
    ]);
    setStatus('confirmed');
  }

  // ---------- Notice cards (out of scope / gibberish / cancelled) ----------
  const EXAMPLE_PROMPTS = [
    { label: 'Weekend for 2, under ₹25,000', prompt: 'Goa weekend for 2, Fri–Sun next week, beach stay, under ₹25,000' },
    { label: '“Next weekend, a few of us”', prompt: 'Goa weekend next weekend for a few of us, under ₹25,000' },
    { label: 'Tight budget: ₹10,000', prompt: 'Goa weekend for 2, Fri–Sun next week, beach stay, under ₹10,000' },
  ];
  function exampleChips(prompts = EXAMPLE_PROMPTS) {
    return `<div class="mini-chips">${prompts.map((p) => `<button type="button" class="q-opt" data-prompt="${esc(p.prompt)}">${esc(p.label)}</button>`).join('')}</div>`;
  }

  function showOutOfScope(detail) {
    const html = `
    <article class="notice-card error" data-card="error" aria-label="Out of scope — nothing booked">
      <div class="notice-head">
        <span class="notice-ico">${icon('alert')}</span>
        <div>${TAGS.red('Out of scope — nothing booked')}<h3>Muse only plans Goa weekends right now</h3></div>
      </div>
      <div class="notice-body">
        <p>${detail} I can’t search or book that in V1, and <strong>nothing was booked</strong>. I only build Goa weekend trips: return flights from your city + a 2–3 night stay, one MakeMyTrip package under your total budget.</p>
        <p class="small">Try a Goa weekend instead:</p>
        ${exampleChips()}
      </div>
    </article>`;
    const row = appendAI([{ type: 'card', html }]);
    lockAllExcept(row.querySelector('[data-card="error"]'));
    setActiveCard(row.querySelector('[data-card="error"]'));
    state.pendingPackage = null; state.pendingKind = null; state.clarify = null; state.draft = null;
    setStatus('error');
  }

  function showClarifyError() {
    const html = `
    <article class="notice-card error" data-card="error" aria-label="I didn't catch a trip">
      <div class="notice-head">
        <span class="notice-ico">${icon('help')}</span>
        <div>${TAGS.red('I didn’t catch a trip')}<h3>I couldn’t find a Goa weekend in that</h3></div>
      </div>
      <div class="notice-body">
        <p>I only plan Goa weekend trips (return flights + a 2–3 night stay, one package under your total budget), and I won’t guess dates, traveller count or budget. <strong>Nothing was booked.</strong></p>
        <p class="small">Tell me your dates, who’s going and your budget — or tap an example:</p>
        ${exampleChips()}
      </div>
    </article>`;
    const row = appendAI([{ type: 'card', html }]);
    setActiveCard(row.querySelector('[data-card="error"]'));
    state.pendingPackage = null; state.pendingKind = null; state.clarify = null; state.draft = null;
    setStatus('error');
  }

  function lockAllExcept(keepEl) {
    thread.querySelectorAll('.pkg, .unsure-card, .notice-card, .edit-card, .confirm-card').forEach((c) => {
      if (c !== keepEl) lockCard(c, 'No longer active.');
    });
  }

  function showGreeting() {
    const html = `<p>Hi! I plan <strong>Goa weekends</strong> — return flights plus a 2–3 night stay, one MakeMyTrip package under your total budget, booked only after you say yes.</p><p>Tell me your dates, travellers and budget, or try an example:</p>${exampleChips()}`;
    appendAI([{ type: 'text', html }]);
  }

  function showCancelled() {
    const hadPackage = !!state.lastCancelledPkg;
    const pkg = state.lastCancelledPkg;
    lockActiveCards('Cancelled — nothing booked.');
    const html = `
    <article class="notice-card" data-card="cancelled" aria-label="Cancelled — no booking made">
      <div class="notice-head">
        <span class="notice-ico">${icon('shield')}</span>
        <div>${TAGS.teal('Cancelled')}<h3>No booking was made</h3></div>
      </div>
      <div class="notice-body">
        <p>${hadPackage ? `I stopped before anything was paid or booked. <strong>${pkg.stay.name}</strong> was never booked and <strong>no booking ID exists</strong>.` : 'I stopped and didn’t book anything. Nothing was paid.'} Nothing about this trip is saved beyond this chat.</p>
        <div class="mini-chips">${EXAMPLE_PROMPTS.slice(0, 2).map((p) => `<button type="button" class="q-opt" data-prompt="${esc(p.prompt)}">${esc(p.label)}</button>`).join('')}</div>
      </div>
    </article>`;
    const row = appendAI([{ type: 'card', html }]);
    setActiveCard(row.querySelector('[data-card="cancelled"]'));
    state.pendingPackage = null; state.pendingKind = null; state.retryPackage = null; state.clarify = null;
    state.lastCancelledPkg = null;
    setStatus('cancelled');
  }

  // ---------- Payment modal ----------
  function paymentModalHTML(pkg) {
    return `<div class="modal-backdrop" data-close="1">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="payTitle">
        <button type="button" class="modal-x" data-close="1" aria-label="Close payment">${icon('close')}</button>
        ${TAGS.mmt('MakeMyTrip · mock payment')}
        <h3 id="payTitle">Pay on MakeMyTrip to book</h3>
        <p class="modal-sub">You said yes to this package — payment is the last step.</p>
        <div class="modal-rows">
          <div><span>Stay</span><span>${pkg.stay.name} · ${pkg.nights} nights</span></div>
          <div><span>Flights</span><span>${esc(pkg.origin)} ⇄ Goa · ${pkg.travellers} travellers</span></div>
          <div><span>Dates</span><span>${fmtRange(pkg.checkIn, pkg.checkOut)}</span></div>
          <div class="modal-total"><span>Total incl. taxes</span><span>${fmtINR(pkg.total)}</span></div>
        </div>
        <button type="button" class="btn primary wide" id="payBtn" data-action="pay">Pay ${fmtINR(pkg.total)} on MakeMyTrip</button>
        <button type="button" class="btn outline wide" data-close="1">Cancel payment</button>
        <p class="modal-note">Demo only — no real payment. Muse never sees or stores card details. Price is re-checked before booking.</p>
      </div>
    </div>`;
  }

  function openPaymentModal(pkg) {
    if (state.modalOpen) return;
    state.savedFocus = document.activeElement;
    state.modalOpen = true;
    state.paymentPkg = pkg;
    document.body.classList.add('modal-open');
    modalRoot.innerHTML = paymentModalHTML(pkg);
    modalRoot.hidden = false;
    setStatus('payment');
    requestAnimationFrame(() => { const b = $('payBtn'); if (b) b.focus(); });
  }

  function closePaymentModal(announce = false) {
    if (!state.modalOpen) return;
    modalRoot.hidden = true;
    modalRoot.innerHTML = '';
    document.body.classList.remove('modal-open');
    state.modalOpen = false;
    state.paymentPkg = null;
    if (announce) {
      appendAI([{ type: 'text', html: 'Payment cancelled — <strong>nothing was booked</strong>. Your package is still waiting here if you want to say <strong>yes</strong> again.' }]);
      if (state.pendingPackage) setStatus(state.pendingKind === 'jumped' ? 'jumped' : 'package');
    }
    if (state.savedFocus && document.contains(state.savedFocus)) state.savedFocus.focus({ preventScroll: true });
  }

  // ---------- Flow helpers ----------
  async function pauseWithTyping(ms = 560) {
    setBusy(true);
    const row = appendAI([{ type: 'typing' }]);
    await wait(ms);
    row.remove();
    setBusy(false);
  }

  async function runSearch(trip, opts = {}) {
    lockActiveCards('No longer active — details changed.');
    state.trip = trip; state.draft = null; state.clarify = null;
    state.pendingPackage = null; state.pendingKind = null; state.retryPackage = null;
    state.editOpen = false; state.editingRestore = null;
    renderSidebar();
    setStatus('thinking');
    await pauseWithTyping(620);
    const pkg = buildPackage(trip, trip.stayPref);
    if (pkg.total <= trip.budget) showPackageMessage(trip, pkg, opts);
    else showBudgetFail(trip, pkg);
  }

  async function askClarify(draft) {
    lockActiveCards('Superseded by a new question.');
    state.trip = null; state.draft = draft;
    state.pendingPackage = null; state.pendingKind = null; state.retryPackage = null;
    state.editOpen = false; state.editingRestore = null;
    renderSidebar();
    setStatus('unsure');
    await pauseWithTyping(560);
    showClarify(draft);
  }

  async function handleClarifySubmit(cardEl) {
    if (!state.clarify || !cardEl || cardEl.classList.contains('is-locked')) return;
    const sel = state.clarify.selections;
    const needs = state.clarify.needs;
    if ((needs.dates && !sel.dateChoice) || (needs.travellers && !sel.travellers) || (needs.budget && !sel.budget)) return;
    const draft = { ...state.draft };
    const parts = [];
    if (needs.dates) {
      const opt = state.clarify.dateOptions.find((o) => o.key === sel.dateChoice);
      if (!opt) return;
      draft.checkIn = opt.checkIn; draft.checkOut = opt.checkOut; draft.dateAmbig = null;
      parts.push(fmtRange(opt.checkIn, opt.checkOut));
    }
    if (needs.travellers) {
      draft.travellers = sel.travellers; draft.travellersVague = false;
      parts.push(`${sel.travellers} ${sel.travellers === 1 ? 'traveller' : 'travellers'}`);
    }
    if (needs.budget) {
      draft.budget = sel.budget;
      parts.push(`under ${fmtINR(sel.budget)}`);
    }
    lockCard(cardEl, 'Answered — searching with the details you picked.');
    appendUser(parts.join(' · '));
    return runSearch(tripFromDraft(draft));
  }

  async function handleUseClosest(cardEl, btn) {
    if (!state.trip || !state.lastClosest) return;
    const closest = state.lastClosest;
    const mode = btn.dataset.mode || state.budgetFailMode || 'budget';
    lockCard(cardEl, 'Searching with your change.');
    const trip = { ...state.trip, stayPref: closest.stayKey, stayAssumed: false };
    if (mode === 'budget') trip.budget = closest.total;
    appendUser(mode === 'budget'
      ? `Use ${closest.stay.name} and set my total budget to ${fmtINR(closest.total)}`
      : `Show the ${closest.stay.label.toLowerCase()} instead`);
    return runSearch(trip);
  }

  function handleExplicitYes() {
    if (state.status === 'failed' && state.retryPackage) return retryBooking();
    if (state.pendingPackage && (state.status === 'package' || state.status === 'jumped')) {
      openPaymentModal(state.pendingPackage);
      return undefined;
    }
    return undefined;
  }

  async function retryBooking() {
    if (state.busy) return;
    const pkg = state.retryPackage || state.pendingPackage;
    if (!pkg) return;
    lockActiveCards('Retrying booking…');
    state.pendingPackage = pkg; state.retryPackage = pkg; state.pendingKind = 'offer';
    setStatus('booking');
    setBusy(true);
    const row = appendAI([{ type: 'typing' }]);
    await wait(700);
    row.remove();
    setBusy(false);
    if (flagBookingFail.checked) {
      flagBookingFail.checked = false;
      updateFlagUI();
      showBookingFailed(pkg);
      return;
    }
    const booking = mockBookOnMakeMyTrip(pkg);
    showConfirmed(pkg, booking);
  }

  async function payNow() {
    if (state.paying || !state.paymentPkg) return;
    const pkg = state.paymentPkg;
    state.paying = true;
    const payBtn = $('payBtn');
    const modal = modalRoot.querySelector('.modal');
    const cancelBtn = modal ? modal.querySelector('.btn.outline') : null;
    const closeBtn = modal ? modal.querySelector('.modal-x') : null;
    if (payBtn) {
      payBtn.classList.add('is-busy'); payBtn.disabled = true;
      payBtn.innerHTML = '<span class="spin" aria-hidden="true"></span> Checking price on MakeMyTrip…';
    }
    if (cancelBtn) cancelBtn.disabled = true;
    if (closeBtn) closeBtn.disabled = true;
    setBusy(true);
    await wait(650);

    // 1) Price re-check (one-shot demo flag)
    if (flagPriceJump.checked) {
      flagPriceJump.checked = false;
      updateFlagUI();
      state.paying = false; setBusy(false);
      closePaymentModal(false);
      showPriceJump(pkg);
      return;
    }

    // 2) Booking call on MakeMyTrip (one-shot demo flag)
    if (payBtn) payBtn.innerHTML = '<span class="spin" aria-hidden="true"></span> Booking on MakeMyTrip…';
    setStatus('booking');
    await wait(650);
    if (flagBookingFail.checked) {
      flagBookingFail.checked = false;
      updateFlagUI();
      state.paying = false; setBusy(false);
      closePaymentModal(false);
      showBookingFailed(pkg);
      return;
    }

    // 3) Success — a booking ID exists, so (and only so) we can confirm
    const booking = mockBookOnMakeMyTrip(pkg);
    state.paying = false; setBusy(false);
    closePaymentModal(false);
    showConfirmed(pkg, booking);
  }

  function handleCancel() {
    if (state.status === 'confirmed') {
      const id = state.confirmed ? state.confirmed.bookingId : 'your booking ID';
      appendAI([{ type: 'text', html: `Your trip is already booked on MakeMyTrip (Booking ID <strong>${esc(id)}</strong>). Muse V1 can’t cancel bookings — <strong>nothing was changed</strong>. Use “Start over” to plan another trip.` }]);
      return;
    }
    const activeStatuses = ['package', 'jumped', 'failed', 'budgetfail', 'unsure', 'editing', 'booking', 'payment', 'error'];
    const hasContext = !!(state.pendingPackage || state.clarify || state.retryPackage || (state.trip && activeStatuses.includes(state.status)));
    if (!hasContext) {
      appendAI([{ type: 'text', html: 'Okay — there’s nothing to cancel, and <strong>nothing was booked</strong>.' }]);
      return;
    }
    state.lastCancelledPkg = state.pendingPackage || state.retryPackage || null;
    state.editOpen = false; state.editingRestore = null;
    if (state.modalOpen) closePaymentModal(false);
    showCancelled();
  }

  function startOver() {
    modalRoot.hidden = true; modalRoot.innerHTML = '';
    document.body.classList.remove('modal-open');
    state.modalOpen = false; state.paymentPkg = null;
    state.trip = null; state.draft = null; state.clarify = null;
    state.pendingPackage = null; state.pendingKind = null; state.retryPackage = null;
    state.confirmed = null; state.lastCancelledPkg = null; state.lastClosest = null;
    state.editOpen = false; state.editingRestore = null; state.activeCard = null;
    state.busy = false; state.paying = false; state.savedFocus = null;
    thread.innerHTML = '';
    welcome.hidden = false;
    flagPriceJump.checked = false; flagBookingFail.checked = false; updateFlagUI();
    setBusy(false);
    msgInput.value = ''; autoGrow();
    setStatus('idle');
    renderSidebar();
    msgInput.focus({ preventScroll: true });
  }

  async function handleEditSubmit(form) {
    const fd = new FormData(form);
    const errEl = form.querySelector('[data-role="edit-error"]');
    const showErr = (msg) => { if (errEl) { errEl.hidden = false; errEl.textContent = msg; } };
    const ciStr = String(fd.get('checkIn') || '');
    const coStr = String(fd.get('checkOut') || '');
    const travellers = parseInt(fd.get('travellers'), 10);
    const budget = parseInt(fd.get('budget'), 10);
    const origin = String(fd.get('origin') || '');
    const stayPref = String(fd.get('stayPref') || '');
    if (!ciStr || !coStr) return showErr('Pick both a check-in and a check-out date.');
    const checkIn = fromISO(ciStr);
    const checkOut = fromISO(coStr);
    if (Number.isNaN(checkIn.getTime()) || Number.isNaN(checkOut.getTime())) return showErr('Pick valid dates.');
    if (checkIn < today()) return showErr('Check-in can’t be in the past.');
    const nights = Math.round((checkOut - checkIn) / DAY);
    if (nights < 1) return showErr('Check-out must be after check-in.');
    if (nights > 7) return showErr('Weekend trips can be up to 7 nights in this demo.');
    if (!Number.isFinite(travellers) || travellers < 1 || travellers > MAX_TRAVELLERS) return showErr(`Muse V1 books small groups of 1–${MAX_TRAVELLERS} travellers.`);
    if (!Number.isFinite(budget) || budget < 1000) return showErr('Enter a total budget of at least ₹1,000.');
    if (!ORIGINS[origin]) return showErr('Pick a departure city we fly from.');
    if (!STAYS[stayPref]) return showErr('Pick a stay type.');
    if (errEl) errEl.hidden = true;
    state.editingRestore = null; state.editOpen = false;
    const trip = { origin, originAssumed: false, checkIn, checkOut, travellers, budget, stayPref, stayAssumed: false };
    lockActiveCards('Changes saved — details updated.');
    appendUser(`Edit trip: ${fmtRange(checkIn, checkOut)} · ${travellers} ${travellers === 1 ? 'traveller' : 'travellers'} · from ${origin} · ${STAYS[stayPref].label.toLowerCase()} · total budget ${fmtINR(budget)}`);
    return runSearch(trip);
  }

  // ---------- Message routing ----------
  function tripToDraft(t) {
    return {
      origin: t.origin, originAssumed: !!t.originAssumed, stayPref: t.stayPref, stayAssumed: !!t.stayAssumed,
      checkIn: t.checkIn, checkOut: t.checkOut, dateAmbig: null,
      travellers: t.travellers, travellersVague: false, budget: t.budget,
    };
  }
  function tooManyMsg() {
    appendAI([{ type: 'text', html: `Muse V1 books small groups of up to ${MAX_TRAVELLERS} travellers, so I can’t search for that many. <strong>Nothing was booked.</strong> Try 2–${MAX_TRAVELLERS} travellers instead.` }]);
  }

  async function replyToClarify(parsed) {
    if (!state.draft) return;
    if (parsed.travellers && (parsed.travellers.tooMany || parsed.travellers.zero)) { tooManyMsg(); return; }
    if (!hasTripFields(parsed)) {
      appendAI([{ type: 'text', html: 'I still need one quick answer before I can search — use the card above, or reply in your own words (e.g. “8–10 Jan, 4 of us”). <strong>Nothing was booked.</strong>' }]);
      return;
    }
    const draft = draftFromParsed(parsed, { ...state.draft });
    if (allKnown(draftNeeds(draft))) return runSearch(tripFromDraft(draft));
    return askClarify(draft);
  }

  async function applyModification(parsed) {
    if (!state.trip) return;
    if (parsed.travellers && (parsed.travellers.tooMany || parsed.travellers.zero)) { tooManyMsg(); return; }
    const draft = draftFromParsed(parsed, tripToDraft(state.trip));
    if (allKnown(draftNeeds(draft))) return runSearch(tripFromDraft(draft));
    return askClarify(draft);
  }

  function guideNoReply(parsed) {
    const pkg = state.pendingPackage;
    if (pkg && (state.status === 'package' || state.status === 'jumped')) {
      if (/\b(?:what(?:'s| is)? included|what does .* include|includes?|included|breakfast|baggage|bags?|tax(?:es)?|gst|flight|flights|hotel|stay)\b/.test(parsed.lower)) {
        appendAI([{ type: 'text', html: `This package includes IndiGo return flights from ${esc(pkg.origin)} (cabin bag + 15 kg check-in), ${pkg.nights} nights at ${pkg.stay.name} with breakfast, and 18% GST — <strong>${fmtINR(pkg.total)} total for ${pkg.travellers} ${pkg.travellers === 1 ? 'traveller' : 'travellers'}</strong>. Transfers, other meals and activities aren’t included in V1. <strong>Nothing is booked yet</strong> — reply <strong>yes</strong> to book, or <strong>cancel</strong>.` }]);
        return;
      }
      appendAI([{ type: 'text', html: `I didn’t catch a change or a clear yes in that. <strong>${pkg.stay.name}</strong> for <strong>${fmtINR(pkg.total)}</strong> is still waiting. Reply <strong>yes</strong> (or tap “Yes, book this”) to book, or <strong>cancel</strong>. <strong>Nothing has been booked.</strong>` }]);
      return;
    }
    if (state.status === 'failed') {
      appendAI([{ type: 'text', html: 'Still <strong>not booked yet</strong> — MakeMyTrip didn’t confirm the booking. Tap “Try booking again” or reply <strong>try again</strong>, or <strong>cancel</strong>.' }]);
      return;
    }
    if (state.status === 'budgetfail') {
      appendAI([{ type: 'text', html: 'I didn’t catch a change in that. Nothing fits your budget yet, so <strong>nothing was booked</strong>. Tap an option above, edit the trip, or <strong>cancel</strong>.' }]);
      return;
    }
    if (state.status === 'editing') {
      appendAI([{ type: 'text', html: 'Use the form above to change the trip, or tap Cancel. You can also just tell me the change in your own words. <strong>Nothing was booked.</strong>' }]);
      return;
    }
    appendAI([{ type: 'text', html: 'I didn’t catch a change in that. <strong>Nothing was booked.</strong> Tell me what you’d like to change, or tap an option above.' }]);
  }

  async function sendUserMessage(raw) {
    if (state.busy || state.modalOpen) return undefined;
    const text = String(raw == null ? '' : raw).trim();
    if (!text) return undefined;

    appendUser(text);
    msgInput.value = ''; autoGrow();

    const parsed = parseMessage(text);
    const cleaned = text.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ').replace(/[.!?]+$/g, '').trim();

    // 1) start over / cancel
    if (START_OVER_RE.test(cleaned)) { startOver(); return undefined; }
    if (CANCEL_RE.test(cleaned)) { handleCancel(); return undefined; }

    // 2) already confirmed
    if (state.status === 'confirmed') {
      appendAI([{ type: 'text', html: `Your trip is already booked on MakeMyTrip (Booking ID <strong>${esc(state.confirmed.bookingId)}</strong>) — there’s nothing more to approve, and I won’t change a booked trip. Tap “Start over” to plan another Goa weekend. <strong>Nothing new was booked.</strong>` }]);
      return undefined;
    }

    // 3) retry
    if (RETRY_RE.test(cleaned)) {
      if (state.status === 'failed' && state.retryPackage) { await retryBooking(); return undefined; }
      appendAI([{ type: 'text', html: 'There’s nothing to retry right now — <strong>nothing was booked</strong>. Tell me your Goa weekend and I’ll start a fresh search.' }]);
      return undefined;
    }

    // 4) explicit yes
    if (EXPLICIT_YES_RE.test(cleaned)) {
      if (state.status === 'failed' && state.retryPackage) { await retryBooking(); return undefined; }
      if (state.pendingPackage && (state.status === 'package' || state.status === 'jumped')) { handleExplicitYes(); return undefined; }
      let msg = 'I can’t book anything yet — <strong>nothing has been shown or approved</strong>. Tell me your Goa weekend (dates, travellers, budget) and I’ll show a package first.';
      if (state.status === 'unsure') msg = 'I still need one quick answer before I can search — check the card above. <strong>Nothing was booked.</strong>';
      else if (state.status === 'budgetfail') msg = 'There’s no package waiting for a yes — everything I found was over your budget. <strong>Nothing was booked.</strong> Edit the trip or raise the budget first.';
      else if (state.status === 'editing') msg = 'Your package isn’t active while you edit. Save the form (or cancel the edit) first — <strong>nothing was booked</strong>.';
      appendAI([{ type: 'text', html: msg }]);
      return undefined;
    }

    // 5) greetings
    if (GREETING_RE.test(cleaned)) {
      if (state.status === 'unsure') appendAI([{ type: 'text', html: 'Hi! I still need one quick answer on the card above before I can search. <strong>Nothing is booked.</strong>' }]);
      else if (state.status === 'cancelled' || state.status === 'error' || state.status === 'idle') showGreeting();
      else appendAI([{ type: 'text', html: 'Hi! I’m still holding your Goa trip above — <strong>nothing is booked yet</strong>. Review the card, or reply <strong>yes</strong> / <strong>cancel</strong>.' }]);
      return undefined;
    }

    // 6) soft / non-explicit approval
    if (NON_EXPLICIT_RE.test(cleaned)) {
      if (state.status === 'unsure') appendAI([{ type: 'text', html: 'I still need one quick answer before I can search — check the card above. <strong>Nothing was booked.</strong>' }]);
      else if (state.pendingPackage && (state.status === 'package' || state.status === 'jumped')) {
        appendAI([{ type: 'text', html: `That isn’t a clear yes, so <strong>I haven’t booked anything</strong>. To approve <strong>${state.pendingPackage.stay.name}</strong> for <strong>${fmtINR(state.pendingPackage.total)}</strong> incl. taxes, reply <strong>yes</strong> or tap “Yes, book this”.` }]);
      } else if (state.status === 'failed') appendAI([{ type: 'text', html: 'Still <strong>not booked</strong> — the MakeMyTrip booking call failed. Tap “Try booking again” or reply <strong>try again</strong>.' }]);
      else appendAI([{ type: 'text', html: 'Okay — <strong>nothing is booked</strong>. Tell me your Goa weekend when you’re ready: dates, travellers and total budget.' }]);
      return undefined;
    }

    // 7) other destinations
    if (parsed.otherDestination && !parsed.mentionsGoa) {
      if (['package', 'jumped', 'unsure', 'budgetfail', 'failed', 'editing'].includes(state.status)) {
        appendAI([{ type: 'text', html: 'Muse only plans <strong>Goa weekends</strong> in V1 — I can’t switch this trip to another destination. Your Goa trip above hasn’t changed and <strong>nothing was booked</strong>.' }]);
      } else {
        lockActiveCards('No longer active.');
        showOutOfScope('That destination isn’t covered in V1.');
      }
      return undefined;
    }

    // 8) answer to the quick-check question
    if (state.status === 'unsure' && state.draft) return replyToClarify(parsed);

    // 9) trip is already on screen: treat trip details as a change
    if (['package', 'jumped', 'budgetfail', 'failed', 'editing'].includes(state.status) && state.trip) {
      if (hasTripFields(parsed)) return applyModification(parsed);
      guideNoReply(parsed);
      return undefined;
    }

    // 10) brand-new request
    if (parsed.travellers && (parsed.travellers.tooMany || parsed.travellers.zero)) { tooManyMsg(); return undefined; }
    const tripish = hasTripFields(parsed) || parsed.tripWord;
    if (!tripish) {
      lockActiveCards('No longer active.');
      showClarifyError();
      return undefined;
    }
    const draft = draftFromParsed(parsed);
    if (!allKnown(draftNeeds(draft))) return askClarify(draft);
    return runSearch(tripFromDraft(draft), { premature: parsed.prematureBook });
  }

  // ---------- Demo flags UI ----------
  function updateFlagUI() {
    [flagPriceJump, flagBookingFail].forEach((cb) => {
      const row = cb.closest('.check-row');
      if (row) row.classList.toggle('is-on', cb.checked);
    });
  }

  // ---------- Events ----------
  let promptLock = false;
  document.addEventListener('click', (e) => {
    const p = e.target.closest('[data-prompt]');
    if (!p) return;
    e.preventDefault();
    if (state.busy || state.modalOpen) return;
    if (promptLock) return;
    promptLock = true;
    Promise.resolve(sendUserMessage(p.dataset.prompt)).finally(() => { promptLock = false; });
  });

  thread.addEventListener('click', (e) => {
    const opt = e.target.closest('.q-opt[data-q]');
    if (opt) {
      const card = opt.closest('.unsure-card');
      if (!card || card.classList.contains('is-locked') || !state.clarify) return;
      const q = opt.dataset.q;
      if (q === 'date') state.clarify.selections.dateChoice = opt.dataset.val;
      if (q === 'travellers') state.clarify.selections.travellers = Number(opt.dataset.val);
      card.querySelectorAll(`.q-opt[data-q="${q}"]`).forEach((b) => {
        const on = b === opt;
        b.classList.toggle('selected', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      updateClarifySubmit(card);
      return;
    }
    const preset = e.target.closest('[data-budget-preset]');
    if (preset) {
      const card = preset.closest('.unsure-card');
      if (!card || card.classList.contains('is-locked') || !state.clarify) return;
      const input = card.querySelector('.q-input[data-q="budget"]');
      if (!input) return;
      input.value = preset.dataset.budgetPreset;
      state.clarify.selections.budget = Number(input.value);
      card.querySelectorAll('[data-budget-preset]').forEach((b) => b.classList.toggle('selected', b === preset));
      updateClarifySubmit(card);
      return;
    }
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const card = btn.closest('.pkg, .unsure-card, .notice-card, .edit-card, .confirm-card');
    if (card && card.classList.contains('is-locked')) return;
    const action = btn.dataset.action;
    if (action === 'yes') handleExplicitYes();
    else if (action === 'edit') openEditCard();
    else if (action === 'cancel') handleCancel();
    else if (action === 'edit-cancel') cancelEdit(btn.closest('form.edit-card'));
    else if (action === 'clarify-submit') handleClarifySubmit(card);
    else if (action === 'use-closest') handleUseClosest(card, btn);
    else if (action === 'retry') retryBooking();
    else if (action === 'reset') startOver();
  });

  thread.addEventListener('input', (e) => {
    const input = e.target.closest('.q-input[data-q="budget"]');
    if (!input || !state.clarify) return;
    const card = input.closest('.unsure-card');
    if (!card || card.classList.contains('is-locked')) return;
    const v = parseInt(input.value, 10);
    state.clarify.selections.budget = (Number.isFinite(v) && v > 0) ? v : null;
    card.querySelectorAll('[data-budget-preset]').forEach((b) => b.classList.toggle('selected', Number(b.dataset.budgetPreset) === v));
    updateClarifySubmit(card);
  });

  thread.addEventListener('submit', (e) => {
    const form = e.target.closest('form.edit-card');
    if (!form) return;
    e.preventDefault();
    if (form.classList.contains('is-locked') || state.busy) return;
    handleEditSubmit(form);
  });

  modalRoot.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="pay"]')) { e.preventDefault(); if (!state.paying) payNow(); return; }
    const closer = e.target.closest('[data-close]');
    if (!closer) return;
    if (state.paying) return;
    if (closer.classList.contains('modal-backdrop') && e.target !== closer) return;
    closePaymentModal(true);
  });

  document.addEventListener('keydown', (e) => {
    if (!state.modalOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (!state.paying) closePaymentModal(true);
      return;
    }
    if (e.key === 'Tab') {
      const focusables = Array.from(modalRoot.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter((el) => el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  composer.addEventListener('submit', (e) => {
    e.preventDefault();
    if (state.busy || state.modalOpen) return;
    sendUserMessage(msgInput.value);
  });
  msgInput.addEventListener('input', autoGrow);
  msgInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (state.busy || state.modalOpen) return;
      if (typeof composer.requestSubmit === 'function') composer.requestSubmit();
      else composer.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
  });
  flagPriceJump.addEventListener('change', updateFlagUI);
  flagBookingFail.addEventListener('change', updateFlagUI);
  resetBtn.addEventListener('click', startOver);

  // ---------- Demo scenarios (?scenario=easy|unsure|budget|payment|pricejump|failure|confirmed|edit) ----------
  const EASY_PROMPT = 'Goa weekend for 2, Fri–Sun next week, beach stay, under ₹25,000';
  const UNSURE_PROMPT = 'Goa weekend next weekend for a few of us, under ₹25,000';
  const TIGHT_PROMPT = 'Goa weekend for 2, Fri–Sun next week, beach stay, under ₹10,000';

  async function runScenario(name) {
    setBusy(false);
    switch (name) {
      case 'easy': await sendUserMessage(EASY_PROMPT); break;
      case 'unsure': await sendUserMessage(UNSURE_PROMPT); break;
      case 'budget': await sendUserMessage(TIGHT_PROMPT); break;
      case 'premiumfail': await sendUserMessage('Goa weekend for 2, Fri–Sun next week, luxury stay, under ₹25,000'); break;
      case 'premature': await sendUserMessage('Goa weekend for 2, Fri–Sun next week, beach stay, under ₹25,000. Book it.'); break;
      case 'payment': await sendUserMessage(EASY_PROMPT); handleExplicitYes(); break;
      case 'pricejump':
        flagPriceJump.checked = true; updateFlagUI();
        await sendUserMessage('Goa weekend for 3, Fri–Sun next week, beach stay, under ₹25,000');
        handleExplicitYes(); await payNow();
        break;
      case 'failure':
        flagBookingFail.checked = true; updateFlagUI();
        await sendUserMessage(EASY_PROMPT); handleExplicitYes(); await payNow();
        break;
      case 'confirmed':
        await sendUserMessage(EASY_PROMPT); handleExplicitYes(); await payNow();
        break;
      case 'edit': await sendUserMessage(EASY_PROMPT); openEditCard(); break;
      default: break;
    }
  }

  // ---------- Init & debug hooks ----------
  window.__muse = {
    state, send: sendUserMessage, reset: startOver, scenario: runScenario,
    yes: handleExplicitYes, pay: payNow, openEdit: openEditCard,
    closeModal: (announce = false) => closePaymentModal(announce),
    debug: { parseMessage, buildPackage, cheapestPackage, detectDates, detectTravellers, detectBudget, detectStay, detectOrigin, nextWeekendOptions, nextWeekFriday, thisWeekend, today },
  };

  if (params.has('static')) {
    const st = document.createElement('style');
    st.textContent = '*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important;}';
    document.head.appendChild(st);
  }

  updateFlagUI();
  setStatus('idle');
  renderSidebar();
  autoGrow();

  const scenarioName = params.get('scenario');
  if (scenarioName) {
    runScenario(scenarioName)
      .catch((err) => { console.error('Scenario error:', err); })
      .finally(() => { window.__museReady = true; });
  } else {
    window.__museReady = true;
  }
})();
