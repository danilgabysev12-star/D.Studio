/* =====================================================================
   D.Studio — интерактив
   Один делегированный обработчик кликов, кастомный курсор, частицы,
   живые счётчики, фильтры и два последовательных окна заказа.
   ===================================================================== */

(function () {
  'use strict';

  const DATA = window.PORTFOLIO_DATA || {};
  const SERVICES = Array.isArray(DATA.services) ? DATA.services : [];
  const CONCEPTS = Array.isArray(DATA.concepts) ? DATA.concepts : [];
  const START = DATA.START || 'start';
  const GROWTH = DATA.GROWTH || 'growth';

  const html = document.documentElement;
  const body = document.body;

  const $ = (selector, scope) => (scope || document).querySelector(selector);
  const $$ = (selector, scope) => Array.prototype.slice.call((scope || document).querySelectorAll(selector));

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouch = window.matchMedia('(hover: none), (pointer: coarse)').matches ||
    ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

  html.classList.add(isTouch ? 'touch-device' : 'mouse-device');

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const VIEWS = ['home', 'services', 'templates', 'about', 'advantages'];

  const ICON_MAP = {
    layout: 'window', wordpress: 'window', blocks: 'window',
    rocket: 'rocket',
    target: 'target', search: 'target',
    user: 'user', 'user-check': 'user', users: 'users',
    file: 'file', rss: 'file',
    'book-open': 'book',
    head: 'heart', heart: 'heart',
    scale: 'scales', stamp: 'briefcase',
    home: 'home', building: 'building', shop: 'store',
    sparkles: 'sparkle', lotus: 'sparkle', flower: 'flower',
    palette: 'palette', image: 'image', camera: 'camera',
    coffee: 'cup',
    layers: 'layers', grid: 'layers',
    leaf: 'leaf',
    'hard-hat': 'settings', settings: 'settings', sliders: 'sliders',
    droplet: 'droplet',
    truck: 'truck', move: 'move',
    gift: 'gift',
    baby: 'smile',
    dumbbell: 'dumbbell',
    music: 'music',
    calendar: 'calendar', 'calendar-clock': 'calendar',
    briefcase: 'briefcase',
    sitemap: 'sitemap', network: 'sitemap',
    'shopping-cart': 'cart',
    list: 'list',
    'credit-card': 'card',
    code: 'code', 'code-2': 'code',
    inbox: 'inbox',
    'graduation-cap': 'cap',
    lock: 'lock',
    calculator: 'calculator',
    'map-pin': 'pin',
    globe: 'globe',
    refresh: 'refresh', 'refresh-ccw': 'refresh',
    headphones: 'headphones',
    'trending-up': 'trend',
    // интерфейсные иконки
    arrow: 'arrow',
    expand: 'expand',
    sparkle: 'sparkle',
    send: 'send',
    phone: 'phone',
    max: 'max',
    copy: 'copy',
    close: 'close',
    check: 'check',
    shield: 'shield'
  };

  function makeIcon(name, extraClass) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'icon' + (extraClass ? ' ' + extraClass : ''));
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', '#i-' + (ICON_MAP[name] || 'window'));
    svg.appendChild(use);
    return svg;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function normalize(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* ------------------------------------------------------------------
     1. Плавная смена вкладок
     ------------------------------------------------------------------ */
  const views = VIEWS.map((name) => document.getElementById('view-' + name)).filter(Boolean);
  const navLinks = $$('.nav__link');
  const mobileLinks = $$('.mobile-nav__link');
  let currentView = 'home';

  function updateNav(name) {
    navLinks.concat(mobileLinks).forEach((link) => {
      const active = link.dataset.tab === name;
      link.classList.toggle('is-active', active);
      if (active) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function switchView(name, options) {
    const opts = options || {};
    if (VIEWS.indexOf(name) === -1) return;
    if (name === currentView && !opts.force) {
      closeMobileNav();
      return;
    }
    currentView = name;

    views.forEach((view) => {
      const active = view.dataset.view === name;
      view.hidden = !active;
      view.classList.remove('view--active');
      if (active) {
        // перезапускаем анимацию появления
        void view.offsetWidth;
        view.classList.add('view--active');
      }
    });

    updateNav(name);
    closeMobileNav();

    if (opts.scroll !== false) {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    }

    try {
      window.history.replaceState(null, '', '#' + name);
    } catch (err) {
      /* file:// — просто игнорируем */
    }

    const target = document.getElementById('view-' + name);
    if (target) {
      window.requestAnimationFrame(() => {
        revealObserve(target);
        checkReveals(target);
      });
      window.setTimeout(() => {
        revealObserve(target);
        checkReveals(target);
      }, 320);
      window.setTimeout(() => checkReveals(target), 900);
    }
  }

  /* ------------------------------------------------------------------
     2. Появление блоков при скролле
     ------------------------------------------------------------------ */
  let revealObserver = null;

  function setupReveal() {
    if (!('IntersectionObserver' in window)) {
      $$('.reveal').forEach((node) => node.classList.add('is-in'));
      return;
    }
    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

    $$('.reveal').forEach((node) => revealObserver.observe(node));
  }

  function revealObserve(scope) {
    if (!revealObserver) return;
    $$('.reveal', scope).forEach((node) => {
      if (!node.classList.contains('is-in')) revealObserver.observe(node);
    });
    checkReveals(scope);
  }

  // Страховка для вкладок, которые были скрыты в момент создания
  // IntersectionObserver: показываем всё, что уже попало в экран.
  function checkReveals(scope) {
    const nodes = $$('.reveal:not(.is-in)', scope || document);
    if (!nodes.length) return;
    const viewport = window.innerHeight || 800;
    nodes.forEach((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;
      if (rect.top < viewport * 0.94 && rect.bottom > -60) {
        node.classList.add('is-in');
        if (revealObserver) revealObserver.unobserve(node);
      }
    });
  }

  /* ------------------------------------------------------------------
     3. Каталог услуг: рендер, поиск, фильтры
     ------------------------------------------------------------------ */
  const groupsHost = $('#service-groups');
  const searchInput = $('#service-search');
  const searchClear = $('[data-search-clear]');
  const resultsText = $('#results');
  const emptyBox = $('#service-empty');
  const chips = $$('.chip');
  const filterState = { group: 'all', query: '' };

  const GROUP_META = {
    [START]: { title: 'Старт', note: 'Быстрый вход: визитки, лендинги, сайты для частной практики' },
    [GROWTH]: { title: 'Рост', note: 'Системы и масштаб: каталоги, кабинеты, интеграции, поддержка' }
  };

  function createServiceCard(service) {
    const card = document.createElement('article');
    card.className = 's-card glass reveal';
    card.dataset.service = service.id;
    card.dataset.group = service.section;
    card.dataset.search = normalize([
      service.name,
      service.shortDesc,
      service.desc,
      service.category,
      service.price
    ].join(' '));
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', service.name + ', ' + service.price + ' — открыть описание услуги');

    const top = el('div', 's-card__top');
    const iconWrap = el('span', 's-card__icon');
    iconWrap.appendChild(makeIcon(service.icon));
    top.appendChild(iconWrap);
    top.appendChild(el('span', 's-card__tag', service.category));

    const title = el('h3', 's-card__title', service.name);
    const text = el('p', 's-card__text', service.desc || service.shortDesc);

    const foot = el('div', 's-card__foot');
    foot.appendChild(el('span', 's-card__price', service.price));
    const cta = el('span', 's-card__cta');
    cta.appendChild(document.createTextNode('Заказать'));
    cta.appendChild(makeIcon('arrow', 'icon--sm'));

    foot.appendChild(cta);

    card.appendChild(top);
    card.appendChild(title);
    card.appendChild(text);
    card.appendChild(foot);
    return card;
  }

  function renderServices() {
    if (!groupsHost) return;
    groupsHost.replaceChildren();

    [START, GROWTH].forEach((key) => {
      const meta = GROUP_META[key] || { title: key, note: '' };
      const list = SERVICES.filter((service) => service.section === key);
      if (!list.length) return;

      const group = el('section', 's-group');
      group.dataset.group = key;
      group.setAttribute('aria-label', 'Раздел ' + meta.title);

      const head = el('header', 's-group__head');
      head.appendChild(el('h3', 's-group__title', meta.title));
      head.appendChild(el('p', 's-group__meta', meta.note));
      head.appendChild(el('span', 's-group__badge', list.length + ' услуг'));

      const grid = el('div', 's-grid');
      list.forEach((service) => grid.appendChild(createServiceCard(service)));

      group.appendChild(head);
      group.appendChild(grid);
      groupsHost.appendChild(group);
    });

    const counts = {
      all: SERVICES.length,
      start: SERVICES.filter((s) => s.section === START).length,
      growth: SERVICES.filter((s) => s.section === GROWTH).length
    };
    $$('.chip__count').forEach((node, index) => {
      const keys = ['all', 'start', 'growth'];
      node.textContent = counts[keys[index]] ?? 0;
    });

    applyFilters();
  }

  function applyFilters() {
    if (!groupsHost) return;
    const q = filterState.query;
    let visibleTotal = 0;

    $$('.s-group', groupsHost).forEach((group) => {
      const groupName = group.dataset.group;
      const groupAllowed = filterState.group === 'all' || filterState.group === groupName;
      let visibleInGroup = 0;

      $$('.s-card', group).forEach((card) => {
        const matches = !q || (card.dataset.search || '').indexOf(q) !== -1;
        const show = groupAllowed && matches;
        card.classList.toggle('is-hidden', !show);
        if (show) visibleInGroup += 1;
      });

      group.classList.toggle('is-hidden', visibleInGroup === 0);
      visibleTotal += visibleInGroup;
    });

    if (resultsText) {
      if (q) {
        resultsText.textContent = 'Найдено ' + visibleTotal + ' из ' + SERVICES.length + ' услуг';
      } else if (filterState.group === 'all') {
        resultsText.textContent = 'Все ' + SERVICES.length + ' услуг · выберите карточку для подробностей';
      } else {
        resultsText.textContent = 'Показано ' + visibleTotal + ' услуг в разделе';
      }
    }
    if (emptyBox) emptyBox.hidden = visibleTotal !== 0;
  }

  function resetSearch() {
    filterState.query = '';
    if (searchInput) searchInput.value = '';
    if (searchClear) searchClear.hidden = true;
    applyFilters();
  }

  function initServiceEvents() {
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        filterState.query = normalize(searchInput.value);
        if (searchClear) searchClear.hidden = searchInput.value.length === 0;
        applyFilters();
      });
      searchInput.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
          resetSearch();
          searchInput.blur();
        }
      });
    }
  }

  /* ------------------------------------------------------------------
     4. Концепт-работы
     ------------------------------------------------------------------ */
  function createTemplateCard(concept) {
    const card = document.createElement('article');
    card.className = 't-card glass t-card--' + concept.layout + ' reveal';
    card.dataset.template = concept.id;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', concept.title + ', ' + concept.niche + ' — открыть на весь экран');

    const thumb = el('div', 't-thumb');
    thumb.setAttribute('aria-hidden', 'true');

    const nav = el('div', 't-thumb__nav');
    nav.appendChild(el('i'));
    nav.appendChild(el('i'));
    nav.appendChild(el('i'));
    nav.appendChild(el('span', null, 'D.Studio · 2026'));

    const body = el('div', 't-thumb__body');
    body.appendChild(el('span', 't-thumb__eye', concept.niche));
    body.appendChild(el('strong', 't-thumb__name', concept.title));
    body.appendChild(el('span', 't-thumb__line'));
    body.appendChild(el('span', 't-thumb__line t-thumb__line--short'));
    body.appendChild(el('span', 't-thumb__cta', 'Смотреть сайт'));

    const cardsRow = el('div', 't-thumb__cards');
    cardsRow.appendChild(el('i'));
    cardsRow.appendChild(el('i'));
    cardsRow.appendChild(el('i'));

    thumb.appendChild(nav);
    thumb.appendChild(body);
    thumb.appendChild(cardsRow);

    const meta = el('div', 't-meta');
    meta.appendChild(el('p', 't-niche', concept.niche));
    meta.appendChild(el('h3', 't-title', concept.title));
    meta.appendChild(el('p', 't-desc', concept.desc));

    const open = el('span', 't-open');
    open.appendChild(document.createTextNode('Открыть на весь экран'));
    open.appendChild(makeIcon('expand', 'icon--sm'));
    meta.appendChild(open);

    card.appendChild(thumb);
    card.appendChild(meta);
    return card;
  }

  function renderTemplates() {
    const host = $('#template-grid');
    if (!host) return;
    host.replaceChildren();
    CONCEPTS.forEach((concept) => host.appendChild(createTemplateCard(concept)));

    const cta = document.createElement('article');
    cta.className = 't-cta glass reveal';
    cta.dataset.service = 'g01';
    cta.setAttribute('role', 'button');
    cta.setAttribute('tabindex', '0');
    cta.setAttribute('aria-label', 'Нужен свой концепт? Обсудить бизнес-сайт');

    const top = el('div', 't-cta__top');
    const mark = el('span', 't-cta__mark');
    mark.appendChild(makeIcon('sparkle'));
    top.appendChild(mark);
    top.appendChild(el('span', 't-cta__eyebrow', 'Индивидуальный дизайн'));

    cta.appendChild(top);
    cta.appendChild(el('h3', 't-cta__title', 'Нужен свой концепт?'));
    cta.appendChild(el('p', 't-cta__text', 'Возьму настроение концепта и соберу сайт под ваш бренд, нишу и задачи. От идеи до запуска — в одном месте.'));

    const ctaRow = el('span', 't-cta__action');
    ctaRow.appendChild(document.createTextNode('Обсудить проект'));
    ctaRow.appendChild(makeIcon('arrow', 'icon--sm'));
    cta.appendChild(ctaRow);
    host.appendChild(cta);
  }

  function buildConcept(concept) {
    const preview = concept.preview || {};
    const root = el('div', 'concept concept--' + concept.layout);

    const nav = el('nav', 'concept__nav');
    nav.setAttribute('aria-label', 'Навигация концепта');
    nav.appendChild(el('span', 'concept__logo', concept.title));
    const links = el('ul', 'concept__links');
    (preview.nav || []).forEach((label) => links.appendChild(el('li', null, label)));
    nav.appendChild(links);
    nav.appendChild(el('span', 'concept__navcta', 'Связаться'));

    const hero = el('header', 'concept__hero');
    hero.appendChild(el('p', 'concept__eyebrow', preview.eyebrow));
    hero.appendChild(el('h1', 'concept__title', preview.title));
    hero.appendChild(el('p', 'concept__sub', preview.sub));
    const actions = el('div', 'concept__actions');
    actions.appendChild(el('span', 'concept__btn', preview.cta));
    if (preview.ghost) actions.appendChild(el('span', 'concept__btn concept__btn--ghost', preview.ghost));
    hero.appendChild(actions);

    const art = el('div', 'concept__art');
    art.setAttribute('aria-hidden', 'true');

    const stats = el('section', 'concept__stats');
    (preview.stats || []).forEach((item) => {
      const stat = el('div', 'concept__stat');
      stat.appendChild(el('b', null, item.value));
      stat.appendChild(el('span', null, item.label));
      stats.appendChild(stat);
    });

    const cards = el('section', 'concept__cards');
    (preview.cards || []).forEach((item) => {
      const card = el('article', 'concept__card');
      card.appendChild(el('h3', null, item.title));
      card.appendChild(el('p', null, item.text));
      cards.appendChild(card);
    });

    const foot = el('footer', 'concept__foot');
    foot.appendChild(el('span', null, preview.note || concept.niche));
    const made = el('span');
    made.appendChild(document.createTextNode('Сделано в '));
    made.appendChild(el('em', null, 'D.Studio'));
    foot.appendChild(made);

    root.appendChild(nav);
    root.appendChild(hero);
    root.appendChild(art);
    root.appendChild(stats);
    root.appendChild(cards);
    root.appendChild(foot);
    return root;
  }

  /* ------------------------------------------------------------------
     5. Полноэкранный просмотр
     ------------------------------------------------------------------ */
  const pview = $('#pview');
  const pviewContent = $('#pview-content');
  const pviewTitle = $('#pview-title');
  let previewService = 'g01';
  let previewTrigger = null;
  let previewClosing = false;

  function openPreview(id) {
    const concept = CONCEPTS.find((item) => item.id === id);
    if (!concept || !pview || !pviewContent) return;

    previewTrigger = document.activeElement;
    previewService = concept.service || 'g01';
    pviewContent.replaceChildren(buildConcept(concept));
    if (pviewTitle) pviewTitle.textContent = concept.title + ' · ' + concept.niche;

    previewClosing = false;
    pview.hidden = false;
    pview.classList.remove('is-closing');
    pviewContent.scrollTop = 0;
    updateBodyLock();

    const closeBtn = $('[data-close="pview"]', pview);
    if (closeBtn) closeBtn.focus({ preventScroll: true });

    if (pview.requestFullscreen) {
      pview.requestFullscreen().catch(() => { /* остаётся полноэкранный оверлей */ });
    }
  }

  function closePreview() {
    if (!pview || pview.hidden || previewClosing) return;
    previewClosing = true;

    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }

    pview.classList.add('is-closing');
    const finish = () => {
      pview.hidden = true;
      pview.classList.remove('is-closing');
      pviewContent.replaceChildren();
      previewClosing = false;
      updateBodyLock();
      if (previewTrigger && typeof previewTrigger.focus === 'function') {
        previewTrigger.focus({ preventScroll: true });
      }
    };
    if (reduceMotion) {
      finish();
    } else {
      window.setTimeout(finish, 320);
    }
  }

  /* ------------------------------------------------------------------
     6. Окна заказа
     ------------------------------------------------------------------ */
  const orderOverlay = $('#order-overlay');
  const orderContent = $('#order-content');
  const orderDialog = orderOverlay ? $('.order', orderOverlay) : null;
  let currentService = null;
  let orderTrigger = null;
  let orderClosing = false;
  let typeTimer = null;
  let typeToken = 0;

  function buildOrderStepOne(service) {
    const step = el('div', 'order__step');

    step.appendChild(el('p', 'order__eyebrow', 'Услуга · ' + service.category));
    const heading = el('h3', 'order__title', service.name);
    heading.id = 'order-title';
    step.appendChild(heading);

    const descWrap = el('div', 'order__desc-wrap');
    const desc = el('p', 'order__desc');
    desc.id = 'order-desc';
    const typed = el('span', 'order__typed');
    const caret = el('span', 'type-caret');
    caret.setAttribute('aria-hidden', 'true');
    desc.appendChild(typed);
    desc.appendChild(caret);
    descWrap.appendChild(desc);

    const priceRow = el('div', 'order__price-row');
    const price = el('span', 'price-tag');
    price.appendChild(el('span', 'price-tag__value', service.price));
    price.appendChild(el('span', 'price-tag__label', 'стоимость'));
    priceRow.appendChild(price);

    const orderBtn = el('button', 'btn');
    orderBtn.type = 'button';
    orderBtn.dataset.action = 'to-contacts';
    orderBtn.appendChild(el('span', null, 'Заказать'));
    orderBtn.appendChild(makeIcon('arrow', 'icon--sm'));
    priceRow.appendChild(orderBtn);

    step.appendChild(descWrap);
    step.appendChild(priceRow);
    step.appendChild(el('p', 'order__hint', 'Дальше — два клика и прямой контакт: Telegram, WhatsApp или Max. Без формы и ожидания.'));
    return { node: step, typed: typed, caret: caret, text: service.desc || service.shortDesc || '' };
  }

  function typeText(node, text, token) {
    window.clearTimeout(typeTimer);
    if (!node) return;
    if (reduceMotion) {
      node.textContent = text;
      return;
    }
    let index = 0;
    node.textContent = '';
    const tick = () => {
      if (token !== typeToken) return;
      if (index >= text.length) return;
      node.textContent += text.charAt(index);
      index += 1;
      typeTimer = window.setTimeout(tick, 14);
    };
    typeTimer = window.setTimeout(tick, 520);
  }

  function openOrder(serviceId) {
    const service = SERVICES.find((item) => item.id === serviceId);
    if (!service || !orderOverlay || !orderContent) return;

    typeToken += 1;
    window.clearTimeout(typeTimer);
    orderClosing = false;
    currentService = service;
    orderTrigger = document.activeElement;

    const built = buildOrderStepOne(service);
    orderContent.replaceChildren(built.node);

    orderOverlay.hidden = false;
    orderOverlay.classList.remove('is-closing');
    updateBodyLock();

    const closeBtn = $('[data-close="order"]', orderOverlay);
    if (closeBtn) closeBtn.focus({ preventScroll: true });

    typeText(built.typed, built.text, typeToken);
  }

  function showOrderContacts(service) {
    if (!orderContent) return;
    typeToken += 1;
    window.clearTimeout(typeTimer);

    const step = el('div', 'order__step');
    step.appendChild(el('p', 'order__eyebrow', 'Связь · ' + service.category));
    const heading = el('h3', 'order__title', service.name);
    heading.id = 'order-title';
    step.appendChild(heading);

    const lead = el('p', 'order__lead', 'Выберите удобный способ связи — отвечу лично и предложу точную смету по этой услуге.');
    lead.id = 'order-desc';
    step.appendChild(lead);

    const list = el('div', 'contact-list');

    const tg = el('div', 'contact-card contact-card--tg');
    const tgLink = el('a', 'contact-card__link');
    tgLink.href = 'https://t.me/FAST_CC';
    tgLink.target = '_blank';
    tgLink.rel = 'noopener noreferrer';
    const tgIcon = el('span', 'contact-card__icon');
    tgIcon.appendChild(makeIcon('send'));
    tgLink.appendChild(tgIcon);
    const tgMeta = el('span', 'contact-card__meta');
    tgMeta.appendChild(el('span', 'contact-card__label', 'Telegram'));
    tgMeta.appendChild(el('span', 'contact-card__value', '@FAST_CC'));
    tgLink.appendChild(tgMeta);
    tg.appendChild(tgLink);
    list.appendChild(tg);

    const wa = el('div', 'contact-card contact-card--wa');
    const waLink = el('a', 'contact-card__link');
    waLink.href = 'https://wa.me/79241628305';
    waLink.target = '_blank';
    waLink.rel = 'noopener noreferrer';
    const waIcon = el('span', 'contact-card__icon');
    waIcon.appendChild(makeIcon('phone'));
    waLink.appendChild(waIcon);
    const waMeta = el('span', 'contact-card__meta');
    waMeta.appendChild(el('span', 'contact-card__label', 'WhatsApp'));
    waMeta.appendChild(el('span', 'contact-card__value', '+7 (924) 162-83-05'));
    waLink.appendChild(waMeta);
    wa.appendChild(waLink);
    list.appendChild(wa);

    const mx = el('div', 'contact-card contact-card--max');
    const mxLink = el('a', 'contact-card__link');
    mxLink.href = 'tel:+79241628305';
    const mxIcon = el('span', 'contact-card__icon');
    mxIcon.appendChild(makeIcon('max'));
    mxLink.appendChild(mxIcon);
    const mxMeta = el('span', 'contact-card__meta');
    mxMeta.appendChild(el('span', 'contact-card__label', 'Max'));
    mxMeta.appendChild(el('span', 'contact-card__value', '+7 (924) 162-83-05'));
    mxLink.appendChild(mxMeta);
    mx.appendChild(mxLink);

    const copyBtn = el('button', 'copy-btn');
    copyBtn.type = 'button';
    copyBtn.dataset.copy = '+7 (924) 162-83-05';
    copyBtn.setAttribute('aria-label', 'Скопировать номер для Max');
    copyBtn.appendChild(makeIcon('copy', 'icon--sm'));
    copyBtn.appendChild(el('span', null, 'Копировать'));
    mx.appendChild(copyBtn);
    list.appendChild(mx);

    step.appendChild(list);
    step.appendChild(el('p', 'order__note', 'Пишите сразу с задачей: ниша, срок и что должен делать сайт. Так я отвечу точнее и быстрее.'));

    const back = el('button', 'btn btn--ghost order__back');
    back.type = 'button';
    back.dataset.action = 'back';
    back.appendChild(makeIcon('arrow', 'icon--sm'));
    back.appendChild(el('span', null, 'Назад к описанию'));
    step.appendChild(back);

    orderContent.replaceChildren(step);

    const closeBtn = $('[data-close="order"]', orderOverlay);
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function closeOrder() {
    if (!orderOverlay || orderOverlay.hidden || orderClosing) return;
    orderClosing = true;
    typeToken += 1;
    window.clearTimeout(typeTimer);

    orderOverlay.classList.add('is-closing');
    const finish = () => {
      orderOverlay.hidden = true;
      orderOverlay.classList.remove('is-closing');
      if (orderContent) orderContent.replaceChildren();
      currentService = null;
      orderClosing = false;
      updateBodyLock();
      if (orderTrigger && typeof orderTrigger.focus === 'function') {
        orderTrigger.focus({ preventScroll: true });
      }
    };
    if (reduceMotion) {
      finish();
    } else {
      window.setTimeout(finish, 300);
    }
  }

  function copyText(text, button) {
    const done = () => {
      if (!button) return;
      const label = $('span', button);
      button.classList.add('is-copied');
      if (label) label.textContent = 'Скопировано';
      window.setTimeout(() => {
        button.classList.remove('is-copied');
        if (label) label.textContent = 'Копировать';
      }, 2200);
    };

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', 'readonly');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
      done();
    } catch (err) {
      /* копирование недоступно — молча выходим */
    }
    document.body.removeChild(area);
  }

  function updateBodyLock() {
    const mobileOpen = $('#mobile-nav') && $('#mobile-nav').classList.contains('is-open');
    const orderOpen = orderOverlay && !orderOverlay.hidden;
    const previewOpen = pview && !pview.hidden;
    body.classList.toggle('is-locked', Boolean(mobileOpen || orderOpen || previewOpen));
  }

  /* ------------------------------------------------------------------
     7. Мобильное меню
     ------------------------------------------------------------------ */
  const mobileNav = $('#mobile-nav');
  const burger = $('[data-burger]');

  function setMobileNav(open) {
    if (!mobileNav || !burger) return;
    mobileNav.classList.toggle('is-open', open);
    mobileNav.setAttribute('aria-hidden', String(!open));
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    updateBodyLock();
    if (open) {
      const first = $('.mobile-nav__link', mobileNav);
      if (first) window.setTimeout(() => first.focus({ preventScroll: true }), 260);
    }
  }

  function closeMobileNav() {
    if (!mobileNav || !mobileNav.classList.contains('is-open')) return;
    setMobileNav(false);
  }

  /* ------------------------------------------------------------------
     8. Кастомный курсор
     ------------------------------------------------------------------ */
  function initCursor() {
    const cursor = $('.cursor');
    if (!cursor || isTouch || reduceMotion) return;

    const dot = $('.cursor__dot', cursor);
    const ring = $('.cursor__ring', cursor);
    if (!dot || !ring) return;

    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let dotX = mouseX;
    let dotY = mouseY;
    let ringX = mouseX;
    let ringY = mouseY;
    let visible = false;

    const show = () => {
      if (!visible) {
        visible = true;
        cursor.classList.add('is-visible');
        html.classList.add('cursor-ready');
      }
    };

    window.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      mouseX = event.clientX;
      mouseY = event.clientY;
      show();
    }, { passive: true });

    document.addEventListener('pointerover', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      const interactive = target.closest('a, button, input, [role="button"], .s-card, .pick, .t-card');
      cursor.classList.toggle('is-hover', Boolean(interactive));
    }, { passive: true });

    document.addEventListener('pointerleave', () => {
      visible = false;
      cursor.classList.remove('is-visible');
    });

    document.addEventListener('mouseleave', () => {
      visible = false;
      cursor.classList.remove('is-visible');
    });

    function frame() {
      dotX += (mouseX - dotX) * 0.32;
      dotY += (mouseY - dotY) * 0.32;
      ringX += (mouseX - ringX) * 0.11;
      ringY += (mouseY - ringY) * 0.11;
      if (visible) {
        dot.style.left = dotX + 'px';
        dot.style.top = dotY + 'px';
        ring.style.left = ringX + 'px';
        ring.style.top = ringY + 'px';
      }
      window.requestAnimationFrame(frame);
    }
    window.requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------
     9. Живые счётчики
     ------------------------------------------------------------------ */
  function animateCounter(node) {
    const target = Number(node.dataset.count || 0);
    const suffix = node.dataset.suffix || '';
    if (reduceMotion) {
      node.textContent = String(target) + suffix;
      return;
    }
    const duration = 1900;
    const start = performance.now();

    const step = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      node.textContent = String(Math.round(target * eased)) + suffix;
      if (progress < 1) {
        window.requestAnimationFrame(step);
      } else {
        node.textContent = String(target) + suffix;
      }
    };
    window.requestAnimationFrame(step);
  }

  function initCounters() {
    const counters = $$('[data-count]');
    if (!counters.length) return;
    if (!('IntersectionObserver' in window)) {
      counters.forEach(animateCounter);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.4 });
    counters.forEach((node) => observer.observe(node));
  }

  /* ------------------------------------------------------------------
     10. Печать имени D.Studio
     ------------------------------------------------------------------ */
  function typeBrand() {
    const node = $('#brand-typing');
    if (!node) return;
    const brand = 'D.Studio';
    if (reduceMotion) {
      node.textContent = brand;
      return;
    }
    let index = 0;
    node.textContent = '';
    const tick = () => {
      if (index < brand.length) {
        node.textContent += brand.charAt(index);
        index += 1;
        window.setTimeout(tick, index === 1 ? 520 : 165);
      }
    };
    window.setTimeout(tick, 480);
  }

  /* ------------------------------------------------------------------
     11. Частицы на Canvas
     ------------------------------------------------------------------ */
  function initParticles() {
    const canvas = document.getElementById('hero-canvas');
    if (!canvas || reduceMotion) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const small = window.matchMedia('(max-width: 768px)').matches;
    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let particles = [];
    let running = true;
    let raf = 0;
    let frameCount = 0;

    function glowSprite(colorInner) {
      const sprite = document.createElement('canvas');
      sprite.width = 64;
      sprite.height = 64;
      const g = sprite.getContext('2d');
      const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, colorInner);
      gradient.addColorStop(0.35, colorInner.replace(/[\d.]+\)$/, '0.28)'));
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gradient;
      g.fillRect(0, 0, 64, 64);
      return sprite;
    }

    const goldSprite = glowSprite('rgba(242, 222, 156, 0.85)');
    const blueSprite = glowSprite('rgba(120, 152, 220, 0.7)');

    function resize() {
      width = canvas.clientWidth || canvas.parentElement.clientWidth;
      height = canvas.clientHeight || canvas.parentElement.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
    }

    function build() {
      const count = small ? 26 : 72;
      particles = [];
      for (let i = 0; i < count; i += 1) {
        const gold = Math.random() > 0.35;
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: (small ? 0.7 : 0.9) + Math.random() * (small ? 1.1 : 1.9),
          vx: (Math.random() - 0.5) * (small ? 0.10 : 0.16),
          vy: (Math.random() - 0.5) * (small ? 0.10 : 0.16) - 0.03,
          alpha: 0.25 + Math.random() * 0.5,
          sprite: gold ? goldSprite : blueSprite,
          phase: Math.random() * Math.PI * 2,
          wobble: 0.15 + Math.random() * 0.4
        });
      }
    }

    function draw() {
      raf = window.requestAnimationFrame(draw);
      if (!running) return;
      frameCount += 1;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.x += p.vx + Math.sin(frameCount * 0.002 + p.phase) * p.wobble * 0.02;
        p.y += p.vy;

        if (p.x < -20) p.x = width + 20;
        if (p.x > width + 20) p.x = -20;
        if (p.y < -20) p.y = height + 20;
        if (p.y > height + 20) p.y = -20;

        const size = p.r * 9;
        ctx.globalAlpha = p.alpha;
        ctx.drawImage(p.sprite, p.x - size / 2, p.y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
    }

    resize();
    window.addEventListener('resize', () => {
      window.clearTimeout(canvas._resizeTimer);
      canvas._resizeTimer = window.setTimeout(resize, 180);
    });

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        running = entries[0].isIntersecting && !document.hidden;
      }, { threshold: 0 });
      observer.observe(canvas);
    }

    document.addEventListener('visibilitychange', () => {
      running = !document.hidden;
    });

    draw();
  }

  /* ------------------------------------------------------------------
     12. Один обработчик всех кликов
     ------------------------------------------------------------------ */
  function initGlobalClicks() {
    document.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;

      // бургер
      if (target.closest('[data-burger]')) {
        const open = !(mobileNav && mobileNav.classList.contains('is-open'));
        setMobileNav(open);
        return;
      }

      // клик по пустому месту мобильного меню закрывает его
      if (mobileNav && event.target === mobileNav) {
        closeMobileNav();
        return;
      }

      // клик по фону окна заказа
      if (orderOverlay && event.target === orderOverlay) {
        closeOrder();
        return;
      }

      // закрытие окон
      const closer = target.closest('[data-close]');
      if (closer) {
        const which = closer.dataset.close;
        if (which === 'order') closeOrder();
        if (which === 'pview') closePreview();
        return;
      }

      // кнопки внутри окна заказа
      const action = target.closest('[data-action]');
      if (action) {
        const kind = action.dataset.action;
        if (kind === 'to-contacts' && currentService) {
          showOrderContacts(currentService);
          return;
        }
        if (kind === 'back' && currentService) {
          const built = buildOrderStepOne(currentService);
          typeToken += 1;
          orderContent.replaceChildren(built.node);
          typeText(built.typed, built.text, typeToken);
          const closeBtn = $('[data-close="order"]', orderOverlay);
          if (closeBtn) closeBtn.focus({ preventScroll: true });
          return;
        }
      }

      // копирование номера Max
      const copyBtn = target.closest('[data-copy]');
      if (copyBtn) {
        copyText(copyBtn.dataset.copy, copyBtn);
        return;
      }

      // фильтры
      const chip = target.closest('[data-filter]');
      if (chip) {
        filterState.group = chip.dataset.filter;
        chips.forEach((node) => {
          const active = node === chip;
          node.classList.toggle('is-active', active);
          node.setAttribute('aria-pressed', String(active));
        });
        applyFilters();
        return;
      }

      // очистка поиска
      if (target.closest('[data-search-clear]')) {
        resetSearch();
        if (searchInput) searchInput.focus({ preventScroll: true });
        return;
      }

      // навигация по вкладкам
      const tab = target.closest('[data-tab]');
      if (tab) {
        event.preventDefault();
        switchView(tab.dataset.tab);
        return;
      }

      // заказ из концепта
      if (target.closest('[data-preview-order]')) {
        const serviceId = previewService;
        closePreview();
        window.setTimeout(() => openOrder(serviceId), reduceMotion ? 0 : 360);
        return;
      }

      // полноэкранный концепт
      const template = target.closest('[data-template]');
      if (template) {
        openPreview(template.dataset.template);
        return;
      }

      // любая услуга -> окно 1
      const serviceTrigger = target.closest('[data-service]');
      if (serviceTrigger) {
        openOrder(serviceTrigger.dataset.service);
      }
    });
  }

  /* ------------------------------------------------------------------
     13. Клавиатура
     ------------------------------------------------------------------ */
  function trapFocus(event, container) {
    if (!container) return;
    const focusable = $$(
      'a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])',
      container
    ).filter((node) => node.offsetParent !== null || node === document.activeElement);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function initKeyboard() {
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (pview && !pview.hidden) {
          closePreview();
          return;
        }
        if (orderOverlay && !orderOverlay.hidden) {
          closeOrder();
          return;
        }
        closeMobileNav();
        return;
      }

      if (event.key === 'Tab') {
        if (pview && !pview.hidden) {
          trapFocus(event, pview);
          return;
        }
        if (orderOverlay && !orderOverlay.hidden) {
          trapFocus(event, orderDialog);
          return;
        }
        if (mobileNav && mobileNav.classList.contains('is-open')) {
          trapFocus(event, mobileNav);
        }
      }

      if ((event.key === 'Enter' || event.key === ' ') && event.target instanceof Element) {
        const card = event.target.closest('[data-service], [data-template]');
        if (card && card.getAttribute('tabindex') === '0') {
          event.preventDefault();
          card.click();
        }
      }
    });

    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && pview && !pview.hidden && !previewClosing) {
        closePreview();
      }
    });
  }

  /* ------------------------------------------------------------------
     14. Шапка и hash
     ------------------------------------------------------------------ */
  function initHeader() {
    const header = $('#site-header');
    if (!header) return;
    const onScroll = () => {
      header.classList.toggle('is-scrolled', window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  function initHash() {
    const raw = (window.location.hash || '').replace('#', '');
    if (VIEWS.indexOf(raw) !== -1) {
      switchView(raw, { scroll: false, force: true });
    } else {
      updateNav('home');
    }
    window.addEventListener('hashchange', () => {
      const name = (window.location.hash || '').replace('#', '');
      if (VIEWS.indexOf(name) !== -1) switchView(name, { scroll: false });
    });
  }

  /* ------------------------------------------------------------------
     15. Инициализация
     ------------------------------------------------------------------ */
  function init() {
    renderServices();
    renderTemplates();
    initServiceEvents();
    initCounters();
    initCursor();
    initParticles();
    initKeyboard();
    initHeader();
    initGlobalClicks();
    typeBrand();
    setupReveal();
    checkReveals(document);
    initHash();

    let revealTick = false;
    const onRevealScroll = () => {
      if (revealTick) return;
      revealTick = true;
      window.requestAnimationFrame(() => {
        revealTick = false;
        checkReveals(document);
      });
    };
    window.addEventListener('scroll', onRevealScroll, { passive: true });
    window.addEventListener('resize', onRevealScroll, { passive: true });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 960) closeMobileNav();
    }, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Публичные хелперы не нужны: всё работает через делегирование.
})();
