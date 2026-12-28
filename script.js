// ---------- Tracking: paste the IDs here to switch it on. Empty means nothing loads. ----------
const META_PIXEL_ID = ''; // digits only, from Meta Events Manager
const GA_ID = ''; // starts with G-, from Google Analytics

const loadScript = (src) => document.head.append(Object.assign(document.createElement('script'), { src, async: true }));
if (META_PIXEL_ID) {
  const fbq = (window.fbq = (...args) => (fbq.callMethod ? fbq.callMethod(...args) : fbq.queue.push(args)));
  Object.assign(fbq, { push: fbq, loaded: true, version: '2.0', queue: [] });
  window._fbq = fbq;
  loadScript('https://connect.facebook.net/en_US/fbevents.js');
  fbq('init', META_PIXEL_ID);
  fbq('track', 'PageView');
}
if (GA_ID) {
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  loadScript(`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`);
  window.gtag('js', new Date());
  window.gtag('config', GA_ID);
}
// A click on any booking link. It counts intent, not a finished booking (that happens on Google Calendar).
document.querySelectorAll('a[href*="calendar.app.google"]').forEach((link) => link.addEventListener('click', () => {
  window.fbq?.('track', 'Contact');
  window.gtag?.('event', 'book_call_click');
}));

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Batches scroll/resize work into one update per frame.
const onFrame = (fn) => {
  let pending = false;
  const run = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      fn();
    });
  };
  window.addEventListener('scroll', run, { passive: true });
  window.addEventListener('resize', run);
  fn();
};

// ---------- Mobile menu ----------
const menuButton = document.querySelector('.menu-button');
const mobileMenu = document.querySelector('.mobile-menu');

const setMenu = (open) => {
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  mobileMenu.hidden = !open;
};
menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
mobileMenu.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !mobileMenu.hidden) {
    setMenu(false);
    menuButton.focus();
  }
});

// ---------- Header turns cream after you start scrolling ----------
const header = document.querySelector('.site-header');
onFrame(() => header.classList.toggle('is-scrolled', window.scrollY > 40));

// ---------- Reveal on scroll (with reduced motion it is a plain fade, see CSS) ----------
const revealTargets = document.querySelectorAll('[data-reveal]');
if (!('IntersectionObserver' in window)) {
  revealTargets.forEach((el) => el.classList.add('is-in'));
} else {
  const revealer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          revealer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15, rootMargin: '0px 0px -8% 0px' }
  );
  revealTargets.forEach((el) => revealer.observe(el));
}

// ---------- Videos play only while on screen ----------
// With reduced motion they never autoplay: they show their still frame and play controls instead.
const videos = document.querySelectorAll(reduceMotion ? 'video.lazy-video' : '.lazy-video:not(.lp-stage *)');
if (reduceMotion) {
  videos.forEach((video) => {
    video.controls = true;
    video.preload = 'metadata';
  });
} else if (videos.length && 'IntersectionObserver' in window) {
  const player = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const video = entry.target;
        if (entry.isIntersecting) {
          if (video.preload === 'none') video.preload = 'auto';
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      });
    },
    { threshold: 0.25 }
  );
  videos.forEach((v) => player.observe(v));
}

// ---------- Phone orbit: turns slowly by itself while on screen; hovering, pressing or keyboard focus holds it still ----------
const orbit = document.querySelector('.lp-phones');
if (orbit && !reduceMotion && 'IntersectionObserver' in window) {
  const SECONDS_PER_PHONE = 7;
  const phones = [...orbit.querySelectorAll('.phone')];
  const videoOf = (phone) => phone.querySelector('video');
  let turn = 0; // which phone is in front; fractions are in between
  let onScreen = false;
  let before = 0;
  let pointed = false; // mouse over a phone, or a finger held on one

  const place = () => phones.forEach((phone, i) => {
    const eased = turn - Math.sin(turn * 2 * Math.PI) * 0.13; // lingers when a phone is in front
    const angle = ((i - eased) / phones.length) * 2 * Math.PI;
    const depth = (Math.cos(angle) + 1) / 2;
    phone.style.setProperty('--x', Math.sin(angle).toFixed(4));
    phone.style.setProperty('--d', depth.toFixed(4));
    phone.style.zIndex = Math.round(depth * 100);
    // Only the near phones play; the far ones hold their frame to save battery and data
    const video = videoOf(phone);
    if (depth > 0.5) {
      if (video.paused) video.play().catch(() => {});
    } else if (!video.paused) video.pause();
  });
  const tick = (now) => {
    if (!onScreen) return;
    const held = pointed || orbit.querySelector('.phone :focus-visible');
    // Cap the step so the orbit does not jump after the tab was in the background
    if (!held) turn = (turn + Math.min(now - before, 50) / 1000 / SECONDS_PER_PHONE) % phones.length;
    before = now;
    place();
    requestAnimationFrame(tick);
  };
  new IntersectionObserver((entries) => {
    const visible = entries[entries.length - 1].isIntersecting;
    if (visible === onScreen) return;
    onScreen = visible;
    if (visible) {
      before = performance.now();
      requestAnimationFrame(tick);
    } else phones.forEach((phone) => videoOf(phone).pause());
  }).observe(orbit);

  // Touch fires these on press and release, a mouse on hover in and out
  phones.forEach((phone) => {
    phone.addEventListener('pointerenter', () => { pointed = true; });
    phone.addEventListener('pointerleave', () => { pointed = false; });
  });

  // Tabbing to a phone brings it to the front
  phones.forEach((phone, i) => phone.addEventListener('focusin', (e) => {
    if (e.target.matches(':focus-visible')) turn = i;
  }));
}

// ---------- Client names switch the results panel below them ----------
const clientButtons = document.querySelectorAll('[data-client]');
const resultPanels = document.querySelectorAll('[data-panel]');
clientButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const id = button.dataset.client;
    clientButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    resultPanels.forEach((p) => { p.hidden = p.dataset.panel !== id; });
    countUp(document.querySelector(`[data-panel="${id}"]`));
    document.getElementById('results').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  });
});

// Each name's small video plays while you hover or focus it
clientButtons.forEach((button) => {
  const thumb = button.querySelector('video');
  if (!thumb) return;
  const play = () => { if (!reduceMotion) thumb.play().catch(() => {}); };
  const stop = () => thumb.pause();
  button.addEventListener('pointerenter', play);
  button.addEventListener('pointerleave', stop);
  button.addEventListener('focus', play);
  button.addEventListener('blur', stop);
});

// Result numbers count up from 0 to their value, keeping the sign, % and commas.
// Placeholders like [00] have no digits to count, so they are left alone.
function countUp(panel) {
  if (!panel || reduceMotion) return;
  panel.querySelectorAll('.stat-num').forEach((el) => {
    const final = el.dataset.final || el.textContent;
    el.dataset.final = final;
    const m = final.match(/^([^\d\[]*)([\d,]+)(.*)$/);
    if (!m) return;
    const target = Number(m[2].replace(/,/g, ''));
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min((now - start) / 1200, 1);
      const value = Math.round(target * (1 - Math.pow(1 - t, 3)));
      el.textContent = m[1] + (m[2].includes(',') ? value.toLocaleString('en-US') : value) + m[3];
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

// The first panel counts up the first time it scrolls into view
const resultsBox = document.getElementById('results');
if (resultsBox) {
  const firstView = new IntersectionObserver((entries) => {
    if (!entries[0].isIntersecting) return;
    firstView.disconnect();
    countUp(resultsBox.querySelector('[data-panel]:not([hidden])'));
  }, { threshold: 0.3 });
  firstView.observe(resultsBox);
}

// Hero logo tiles and floating phones open that client's results (the client button scrolls there)
document.querySelectorAll('[data-goto]').forEach((link) => {
  link.addEventListener('click', (e) => {
    const button = document.querySelector(`[data-client="${link.dataset.goto}"]`);
    if (!button) return;
    e.preventDefault();
    button.click();
  });
});

// ---------- English / 中文 ----------
// Each [data-i18n] element keeps its English HTML; Chinese is looked up by that English text.
// To change a translation, edit the right-hand side below. If the English changes, update its key too
// (an unmatched element just stays in English).
const ZH = {
  'Work': '作品',
  'Clients': '客戶',
  'Book a free call': '預約免費通話',
  'The free call': '免費通話',
  'Contact': '聯絡我們',
  'Book My Free 20-Min Call': '預約免費 20 分鐘通話',
  'Book my free 20-min call': '預約免費 20 分鐘通話',
  'Pay for ads': '花錢投廣告，',
  'that': '就要',
  'convert': '帶來客人',
  'Likes don’t fill tables. We make the Reels, run your Meta ads, and show you every month what each new guest cost. For restaurants and local shops in New York.':
    '按讚數填不滿座位。我們製作 Reels、投放 Meta 廣告，每個月讓你看到每位新客人的成本。專為紐約的餐廳與在地小店打造。',
  'Working with': '合作客戶',
  'Gyuzo BBQ': '牛蔵燒肉',
  'Nan Xiang Dumplings': '南翔',
  'Leave with 3 fixes for this week. Hire us or not.': '帶走 3 個這週就能用的改進方法，不聘用我們也可以。',
  'You talk to Alex, who makes the work.': '和你通話的是親自製作內容的 Alex。',
  'Gyuzo BBQ: cost per new guest <strong>down 36%</strong>': '牛蔵燒肉：每位新客人的成本<strong>降低 36%</strong>',
  '<b>Gyuzo BBQ</b>Summer cocktails': '<b>牛蔵燒肉</b>夏日調酒',
  '<b>Gyuzo BBQ</b>Birthday Club': '<b>牛蔵燒肉</b>生日俱樂部',
  '<b>Nan Xiang Dumplings</b>Rainbow soup dumplings': '<b>南翔</b>彩虹小籠包',
  '<b>Gyuzo BBQ</b>Happy hour': '<b>牛蔵燒肉</b>歡樂時光',
  '<b>Gyuzo BBQ</b>Unlimited premium cuts': '<b>牛蔵燒肉</b>頂級肉品吃到飽',
  'Our clients': '我們的客戶',
  'Tap a name to see the results.': '點選名稱查看成果。',
  'Every Reel is made to bring in guests, then judged by what each one cost. You approve everything before it goes live.':
    '每支 Reel 都為了帶來客人而做，再用每位新客人的成本來檢驗。每則內容上線前都由你確認。',
  'RESULT: March-September 2026': '成果：2026 年 3 月至 9 月',
  'Gyuzo Japanese BBQ': '牛蔵日式燒肉',
  'cost per new guest, $11.84 → $7.54': '每位新客人的成本，$11.84 → $7.54',
  'new guests from ads, on 8% more spend': '廣告帶來的新客人，預算只多 8%',
  'guests added to a list they can reach for free': '位客人加入名單，之後可免費聯繫',
  'Sound familiar?': '是不是很熟悉？',
  '→ You pay for ads, but tables stay empty.': '→ 花了廣告費，座位還是空的。',
  '→ You boosted a post and can’t tell if it worked.': '→ 加推了貼文，卻不知道有沒有效。',
  '→ No time to film, edit and post.': '→ 沒時間拍攝、剪輯和發布。',
  '→ Reports full of likes, nothing about guests.': '→ 報告只有按讚數，沒有客人數。',
  'What we fix': '我們幫你解決',
  '<strong>Reels that give people a reason to come in.</strong> Shot and edited for your menu and your block.':
    '<strong>讓人想上門的 Reels。</strong>依照你的菜單和街區拍攝剪輯。',
  '<strong>Meta ads aimed at your neighborhood.</strong> Not the whole city.':
    '<strong>鎖定你附近街區的 Meta 廣告。</strong>而不是整個城市。',
  '<strong>One number every month:</strong> what each new guest cost you.':
    '<strong>每個月一個數字：</strong>每位新客人花了你多少。',
  'THE FREE CALL': '免費通話',
  '20 minutes. See where your ad money goes.': '20 分鐘，看清廣告費花到哪裡。',
  'You leave with 3 fixes, whether you hire us or not. You talk to Alex, who makes the work.':
    '不論是否聘用我們，你都會帶走 3 個改進方法。和你通話的是 Alex，也就是親自製作內容的人。',
  '<strong>Your last 10 posts.</strong> Which ones brought people in, and why.':
    '<strong>你最近的 10 則貼文。</strong>哪些真的帶來客人，以及原因。',
  '<strong>Your ads, if you run any.</strong> Who sees them and what a new guest costs.':
    '<strong>你的廣告（如果有投放）。</strong>誰看到了，每位新客人的成本是多少。',
  '<strong>3 fixes for this week.</strong> Written down, yours to keep.':
    '<strong>這週就能用的 3 個改進方法。</strong>寫下來給你，歸你所有。',
  'Put your budget behind ads that <em>convert</em>.': '把預算花在能<em>帶來客人</em>的廣告上。',
  'A free 20-minute call with Alex. We look at your posts and ads together, and you leave with 3 fixes for this week.':
    '和 Alex 免費通話 20 分鐘。我們一起看你的貼文和廣告，你會帶走 3 個這週就能用的改進方法。',
  '© 2026 Moxy.art': '© 2026 Moxy.art',
  'Brooklyn, NY · Creative marketing for local businesses': '紐約布魯克林 · 為在地商家打造的創意行銷',
};
const i18nEls = [...document.querySelectorAll('[data-i18n]')].map((el) => ({
  el,
  en: el.innerHTML,
  key: el.innerHTML.replace(/\s+/g, ' ').trim(),
}));
const enTitle = document.title;
const setLang = (lang) => {
  const zh = lang === 'zh';
  i18nEls.forEach(({ el, en, key }) => { el.innerHTML = zh && ZH[key] ? ZH[key] : en; });
  document.documentElement.lang = zh ? 'zh-Hant' : 'en';
  document.title = zh ? 'Moxy.art · 為紐約餐廳與在地小店帶來客人的廣告' : enTitle;
  try { localStorage.setItem('lang', lang); } catch (e) { /* private mode: just don't remember */ }
};
const langSelect = document.getElementById('lang-select');
if (langSelect) {
  let saved = 'en';
  try { saved = localStorage.getItem('lang') || 'en'; } catch (e) { /* ignore */ }
  langSelect.value = saved;
  if (saved === 'zh') setLang('zh');
  langSelect.addEventListener('change', () => setLang(langSelect.value));
}
