/* global mascotSvg, LUNCH_LINES, TOP_UP_LINES, MENU_CATEGORIES, filterMenu, drawMenu */
(() => {
  const $ = id => document.getElementById(id);
  const root = document.documentElement;
  const widget = document.querySelector('.widget');
  const controls = $('controls');
  const swatches = [...controls.querySelectorAll('[data-color]')];
  const sizes = [...$('sizes').querySelectorAll('button')];
  const system = matchMedia('(prefers-color-scheme: dark)');
  let lunchIndex = 0;
  let manual = false;

  function theme(dark) {
    root.dataset.theme = dark ? 'dark' : 'light';
    $('theme').setAttribute('aria-label', dark ? 'ใช้ธีมสว่าง' : 'ใช้ธีมมืด');
  }
  try { manual = localStorage.getItem('theme-dark') !== null; } catch {}
  theme(root.dataset.theme ? root.dataset.theme === 'dark' : system.matches);
  system.addEventListener('change', event => { if (!manual) theme(event.matches); });
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => reducedMotion.matches;

  // Theme: the new palette grows out of the button as a circle.
  let switching = false;
  $('theme').onclick = () => {
    if (switching) return;
    manual = true;
    const dark = root.dataset.theme !== 'dark';
    try { localStorage.setItem('theme-dark', String(dark)); } catch {}
    const button = $('theme');
    if (!calm()) {
      button.classList.remove('pop');
      void button.offsetWidth;
      button.classList.add('pop');
    }
    if (calm() || !document.startViewTransition) return theme(dark);
    const box = button.getBoundingClientRect();
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    switching = true;
    root.classList.add('vt-theme');
    const transition = document.startViewTransition(() => theme(dark));
    transition.ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 800, easing: 'cubic-bezier(.76,0,.24,1)', pseudoElement: '::view-transition-new(root)' },
      );
    }).catch(() => {});
    transition.finished.finally(() => { root.classList.remove('vt-theme'); switching = false; });
  };
  document.querySelector('a[href="#versions"]').onclick = () => {
    document.querySelector('#versions details').open = true;
  };

  document.querySelectorAll('details').forEach(details => {
    const summary = details.querySelector('summary');
    let animation;
    let expanded = details.open;
    summary.addEventListener('click', event => {
      if (reducedMotion.matches || !details.animate) {
        if (animation) animation.cancel();
        animation = null;
        details.style.height = '';
        details.style.overflow = '';
        details.removeAttribute('data-closing');
        details.open = expanded;
        expanded = !expanded;
        return;
      }
      event.preventDefault();
      const start = details.getBoundingClientRect().height;
      if (animation) animation.cancel();
      expanded = !expanded;
      details.open = true;
      details.toggleAttribute('data-closing', !expanded);
      details.style.overflow = 'hidden';
      details.style.height = '';
      const end = expanded ? details.getBoundingClientRect().height : summary.getBoundingClientRect().height;
      details.style.height = `${start}px`;
      animation = details.animate([{ height: `${start}px` }, { height: `${end}px` }], {
        duration: expanded ? 520 : 380,
        easing: 'cubic-bezier(.16, 1, .3, 1)',
      });
      animation.onfinish = () => {
        details.open = expanded;
        details.style.height = '';
        details.style.overflow = '';
        details.removeAttribute('data-closing');
        animation = null;
      };
    });
  });

  // Download: arrow drops into the tray, fill sweeps, then a check and a burst.
  const burstColors = ['#ff6957', '#ffd36a', '#bef3fa', '#787aff', '#c4d4ca'];
  function burst(el) {
    if (calm()) return;
    const box = el.getBoundingClientRect();
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    for (let i = 0; i < 14; i++) {
      const dot = document.createElement('i');
      dot.className = 'burst';
      dot.style.left = x + 'px';
      dot.style.top = y + 'px';
      dot.style.background = burstColors[i % burstColors.length];
      document.body.append(dot);
      const angle = (i / 14) * Math.PI * 2 + Math.random() * .4;
      const dist = 34 + Math.random() * 30;
      dot.animate([
        { transform: 'translate3d(0,0,0) scale(1)', opacity: 1 },
        { transform: `translate3d(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist}px, 0) scale(0)`, opacity: 0 },
      ], { duration: 700 + Math.random() * 300, easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = () => dot.remove();
    }
  }
  for (const link of document.querySelectorAll('a.download, a.version')) {
    let timers = [];
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
      timers.forEach(clearTimeout);
      link.classList.remove('is-done');
      void link.offsetWidth;
      link.classList.add('is-loading');
      const primary = link.classList.contains('download');
      const wait = calm() ? 0 : primary ? 1300 : 750;
      timers = [
        setTimeout(() => {
          link.classList.replace('is-loading', 'is-done');
          burst(link.querySelector('.dl-icon'));
          $('feedback').textContent = 'เริ่มดาวน์โหลดแล้ว';
        }, wait),
        setTimeout(() => link.classList.remove('is-done'), wait + 2200),
      ];
    });
  }

  // Magnetic pull on the main download button.
  const magnet = $('dl-primary-link');
  if (matchMedia('(hover: hover)').matches) {
    magnet.addEventListener('pointermove', event => {
      if (calm()) return;
      const box = magnet.getBoundingClientRect();
      const dx = (event.clientX - box.left - box.width / 2) * .18;
      const dy = (event.clientY - box.top - box.height / 2) * .3;
      magnet.style.translate = `${dx}px ${dy}px`;
    });
    magnet.addEventListener('pointerleave', () => { magnet.style.translate = ''; });
  }

  // Scroll reveals, staggered within each group.
  const groups = [
    ['.preview-header'], ['.feature-grid > section'],
    ['.section-title'], ['.steps li'], ['.alternatives-heading'], ['.quick-link'],
    ['#faq > h2'], ['#faq details'], ['#versions > h2'], ['#versions details'], ['.footer-brand, .footer-col, .disclaimer'],
  ];
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('in');
      reveal.unobserve(entry.target);
      const delay = parseFloat(getComputedStyle(entry.target).getPropertyValue('--d')) || 0;
      setTimeout(() => entry.target.classList.add('settled'), 1200 + delay * 1000);
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: .12 });
  if (!calm()) {
    for (const [selector] of groups) {
      document.querySelectorAll(selector).forEach((el, i) => {
        el.classList.add('reveal');
        el.style.setProperty('--d', (i * .08) + 's');
        reveal.observe(el);
      });
    }
    const once = (el, threshold) => new IntersectionObserver(([entry], observer) => {
      if (entry.isIntersecting) { el.classList.add('in'); observer.disconnect(); }
    }, { threshold }).observe(el);
    once(document.querySelector('.site-footer'), .05);
    once(document.querySelector('.footer-word'), .35);
    const guide = document.querySelector('.guide');
    guide.classList.add('reveal-guide');
    new IntersectionObserver(([entry], observer) => {
      if (entry.isIntersecting) { guide.classList.add('in'); observer.disconnect(); }
    }, { threshold: 0 }).observe(guide);
  }

  // Scroll progress + gentle parallax, one rAF per frame.
  const bar = document.querySelector('.progress');
  const school = document.querySelector('.school');
  let ticking = false;
  function onScroll() {
    ticking = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    if (!calm() && scrollY < innerHeight * 1.5) school.style.translate = `0 ${(scrollY * -.08).toFixed(1)}px`;
  }
  addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  function pick(hex) {
    const [r,g,b] = hex.slice(1).match(/../g).map(pair => {
      const v = parseInt(pair, 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    const luma = 0.2126*r + 0.7152*g + 0.0722*b;
    const dark = luma < 0.18;
    const style = widget.style;
    const ink = dark ? (luma >= .17 ? '#fff' : '#fff9ed') : (luma > .26 ? '#242323' : '#000');
    const tint = hex === '#ff6957' ? '#ff907f' : hex === '#242323' ? '#393737'
      : 'color-mix(in srgb, ' + hex + ' 81%, ' + (dark ? 'black' : 'white') + ')';
    style.setProperty('--surface', hex);
    style.setProperty('--color', ink);
    style.setProperty('--refresh', dark ? '#ffd36a' : '#242323');
    style.setProperty('--arrow', dark ? '#242323' : 'white');
    style.setProperty('--tint', tint);
    $('custom').value = hex;
    for (const button of swatches) button.setAttribute('aria-pressed', String(button.dataset.color === hex));
    $('dark').setAttribute('aria-pressed', String(hex === '#242323'));
    $('light').setAttribute('aria-pressed', String(hex === '#ff6957'));
    const custom = !swatches.some(button => button.dataset.color === hex);
    $('custom').parentElement.style.backgroundColor = custom ? hex : '';
    $('custom').parentElement.style.color = custom ? ink : '';
  }

  // Balance counts to its new value instead of jumping.
  let shown = Number($('range').value), counter = 0;
  function countTo(target) {
    cancelAnimationFrame(counter);
    if (calm() || shown === target) {
      shown = target;
      $('balance').textContent = '฿' + target.toFixed(2);
      return;
    }
    const from = shown, start = performance.now(), duration = 650;
    const step = now => {
      const t = Math.min(1, (now - start) / duration);
      shown = from + (target - from) * (1 - (1 - t) ** 4);
      $('balance').textContent = '฿' + shown.toFixed(2);
      if (t < 1) counter = requestAnimationFrame(step);
      else shown = target;
    };
    counter = requestAnimationFrame(step);
  }

  function renderPhrase() {
    const phrases = Number($('range').value) < 25 ? TOP_UP_LINES : LUNCH_LINES;
    const text = $('lunch').hidden ? '' : phrases[lunchIndex % phrases.length];
    if ($('lunch-line').textContent !== text) $('lunch-line').textContent = text;
  }

  function render() {
    const value = Number($('range').value);
    const size = widget.dataset.size;
    const spent = $('spent').checked;
    const extras = $('extras').checked;
    const showPhrase = !extras && $('phrases').checked && size !== '2x1';
    const big = size === '4x3';
    const balance = '฿' + value.toFixed(2);
    countTo(value);
    $('amount').value = '฿' + value;
    $('range').setAttribute('aria-valuetext', value + ' บาท');
    $('pet').hidden = !$('buddy').checked || (showPhrase && size === '2x2');
    $('pet').innerHTML = mascotSvg(balance, spent);
    $('today').textContent = spent ? '฿65.00' : '฿0.00';
    $('last').parentElement.hidden = !spent;
    widget.querySelector('.stats').hidden = !extras;
    widget.classList.toggle('compact', size.endsWith('x1'));
    widget.classList.toggle('plain', !extras && !showPhrase);
    $('detail').hidden = !extras || big;
    $('detail').textContent = 'ใช้วันนี้ ' + $('today').textContent;
    $('lunch').hidden = !showPhrase;
    renderPhrase();
    for (const button of sizes) button.setAttribute('aria-pressed', String(button.dataset.size === size));
  }

  for (const button of sizes) button.onclick = () => {
    widget.dataset.size = button.dataset.size;
    render();
  };
  $('lunch').onclick = () => {
    lunchIndex++;
    renderPhrase();
  };
  for (const button of swatches) {
    button.style.background = button.dataset.color;
    if (button.dataset.color === '#242323') button.style.setProperty('--check', 'white');
    button.onclick = () => pick(button.dataset.color);
  }
  $('dark').onclick = () => pick('#242323');
  $('light').onclick = () => pick('#ff6957');
  controls.oninput = event => {
    if (event.target === $('custom')) pick(event.target.value);
    else render();
  };
  $('reload').onclick = () => {
    $('reload').classList.remove('spin');
    $('balance').classList.remove('tick');
    void $('reload').offsetWidth;
    $('reload').classList.add('spin');
    $('balance').classList.add('tick');
    setTimeout(() => { $('reload').classList.remove('spin'); $('balance').classList.remove('tick'); }, 650);
    $('range').value = Number($('range').value) >= 200 ? '45' : '535';
    render();
    $('feedback').textContent = 'อัปเดตตัวอย่างแล้ว ' + $('amount').value;
  };
  $('reset').onclick = () => {
    controls.reset();
    lunchIndex = 0;
    widget.dataset.size = '4x3';
    pick('#ff6957');
    render();
    $('feedback').textContent = 'คืนค่าเดิมแล้ว';
  };
  render();
  pick('#ff6957');

  // These controls only illustrate the app policy. The site never requests
  // notification permission and doesn't receive any account data.
  $('all-alerts').prepend(...[...$('recent-alerts').children].map(item => item.cloneNode(true)));
  $('open-inbox').onclick = () => {
    $('alert-history').showModal();
    $('open-inbox').classList.add('read');
  };
  $('close-inbox').onclick = () => $('alert-history').close();
  function showSchedule() {
    const enabled = $('notify-demo').checked;
    const start = $('notify-start').value;
    const end = $('notify-end').value;
    const interval = Number($('sync-interval').value);
    $('notify-start').disabled = $('notify-end').disabled = !enabled;
    $('notify-note').textContent = !enabled ? 'ปิดการแจ้งเตือนแล้ว'
      : !start || !end ? 'เลือกเวลาเริ่มและสิ้นสุด'
      : start === end ? 'ตั้งเวลาเท่ากันเพื่อรับแจ้งเตือนทั้งวัน'
      : 'แจ้งเตือน ' + start + '–' + end + (end < start ? ' ข้ามวัน' : '') + ' นอกช่วงนี้ดูย้อนหลังได้ที่กระดิ่ง';
    $('sync-note').textContent = interval === 0 ? 'ปิดการเช็กเบื้องหลังแล้ว'
      : 'เช็กเบื้องหลัง 07:00–16:00 น. เวลาไทย ' + (interval < 15
        ? 'Android อาจเว้นช่วงนานกว่า ' + interval + ' นาที'
        : 'Android อาจเลื่อนรอบได้');
  }
  document.querySelector('.alert-demo').addEventListener('input', showSchedule);
  showSchedule();

  const picker = $('dish-picker');
  const categories = new Set();
  let names = [];
  let previousName;
  let pool;
  let drawTimer;

  function updatePool() {
    clearTimeout(drawTimer);
    $('draw').removeAttribute('aria-disabled');
    document.querySelector('.menu-demo').classList.remove('drawing', 'drawn');
    pool = filterMenu([...categories], names);
    $('choose-dishes').querySelector('span').textContent = names.length ? 'เลือกไว้ ' + names.length + ' เมนู' : 'เลือกเมนูเอง';
    $('pool-count').textContent = 'สุ่มจาก ' + pool.length + ' เมนู';
    $('dish').textContent = 'ให้ชามนี้ช่วยเลือกสิ';
    $('draw').querySelector('span').textContent = 'สุ่มเลย';
    for (const button of $('categories').children) {
      const value = button.value;
      button.setAttribute('aria-pressed', String(value ? categories.has(value) : !categories.size));
    }
  }

  for (const category of ['', ...MENU_CATEGORIES]) {
    const button = document.createElement('button');
    button.textContent = category || 'ทุกหมวด';
    button.value = category;
    button.onclick = () => {
      if (!category) categories.clear();
      else if (categories.has(category)) categories.delete(category);
      else categories.add(category);
      if (names.length) names = filterMenu([...categories], names).map(item => item.name);
      updatePool();
    };
    $('categories').append(button);
  }
  updatePool();

  const selectedNames = () => [...$('dishes').querySelectorAll(':checked')].map(box => box.value);
  function updatePicker() {
    const count = selectedNames().length;
    $('clear-dishes').disabled = !count;
    $('apply-dishes').textContent = count ? 'ใช้ ' + count + ' เมนู' : 'ใช้ทั้งหมดในหมวด';
  }
  $('choose-dishes').onclick = () => {
    $('dish-search').value = '';
    $('no-dishes').hidden = true;
    const rows = filterMenu([...categories]).map(({ name, category }) => {
      const label = document.createElement('label');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.value = name;
      box.checked = names.includes(name);
      const group = document.createElement('small');
      group.textContent = category;
      label.append(box, name, group);
      return label;
    });
    $('dishes').replaceChildren(...rows);
    $('dishes').scrollTop = 0;
    updatePicker();
    picker.showModal();
  };
  $('dish-search').oninput = event => {
    const term = event.target.value.trim();
    for (const label of $('dishes').children) {
      label.hidden = !label.querySelector('input').value.includes(term);
    }
    $('no-dishes').hidden = !!$('dishes').querySelector('label:not([hidden])');
  };
  $('dishes').onchange = updatePicker;
  $('clear-dishes').onclick = () => {
    for (const box of $('dishes').querySelectorAll(':checked')) box.checked = false;
    updatePicker();
  };
  $('close-picker').onclick = () => picker.close();
  $('apply-dishes').onclick = () => {
    names = selectedNames();
    updatePool();
    picker.close();
  };

  $('draw').onclick = () => {
    if ($('draw').hasAttribute('aria-disabled')) return;
    const choice = drawMenu(pool, previousName);
    const demo = document.querySelector('.menu-demo');
    demo.classList.remove('drawn');
    const revealDish = () => {
      previousName = choice.name;
      $('dish').textContent = previousName;
      $('draw').querySelector('span').textContent = 'สุ่มอีกที';
      $('draw').removeAttribute('aria-disabled');
      demo.classList.remove('drawing');
      demo.classList.add('drawn');
      burst(demo.querySelector('img'));
    };
    if (calm()) return revealDish();
    $('draw').setAttribute('aria-disabled', 'true');
    $('draw').querySelector('span').textContent = 'กำลังสุ่ม…';
    demo.classList.add('drawing');
    drawTimer = setTimeout(revealDish, 620);
  };
})();
