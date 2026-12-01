(() => {
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // меню
  const nav = document.querySelector('.top');
  const onScroll = () => nav.classList.toggle('solid', scrollY > 30);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // плавное появление
  const reveal = $$('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(list => list.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -6% 0px' });
    reveal.forEach(el => io.observe(el));
  } else reveal.forEach(el => el.classList.add('in'));

  // вкладки услуг
  $$('.tabs').forEach(bar => {
    const tabs = $$('button', bar);
    const show = n => tabs.forEach((t, i) => {
      t.setAttribute('aria-selected', i === n);
      t.tabIndex = i === n ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = i !== n;
    });
    tabs.forEach((t, i) => {
      t.onclick = () => show(i);
      t.onkeydown = e => {
        const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (d) { const n = (i + d + tabs.length) % tabs.length; show(n); tabs[n].focus(); }
      };
    });
    show(0);
  });

  // свечение за курсором
  $$('.card').forEach(c => c.addEventListener('pointermove', e => {
    const r = c.getBoundingClientRect();
    c.style.setProperty('--x', e.clientX - r.left + 'px');
    c.style.setProperty('--y', e.clientY - r.top + 'px');
  }));

  // увеличение фото
  const box = document.getElementById('lightbox');
  if (box && box.showModal) {
    const img = box.querySelector('img');
    $$('.zoom').forEach(b => b.onclick = () => {
      img.src = b.dataset.full; img.alt = b.querySelector('img').alt; box.showModal();
    });
    box.onclick = e => { if (e.target !== img) box.close(); };
  }

  // ролики: без звука по кругу, пока видны; по нажатию — крупно со звуком
  const player = document.getElementById('player'), big = player.querySelector('video');
  const visible = new Set(), minis = $$('.video video');
  const start = v => {
    if (calm || player.open || document.hidden) return;
    if (!v.src) v.src = v.dataset.src;
    v.muted = true; v.play().catch(() => {});
  };
  if ('IntersectionObserver' in window) {
    const watch = new IntersectionObserver(list => list.forEach(e => {
      if (e.isIntersecting) { visible.add(e.target); start(e.target); }
      else { visible.delete(e.target); e.target.pause(); }
    }), { threshold: .25 });
    minis.forEach(v => watch.observe(v));
  }
  document.addEventListener('visibilitychange', () => visible.forEach(v => document.hidden ? v.pause() : start(v)));
  $$('button[data-video]').forEach(b => b.onclick = () => {
    minis.forEach(v => v.pause());
    big.src = b.dataset.video; big.poster = b.querySelector('video').poster; big.muted = false;
    player.showModal(); big.play().catch(() => {});
  });
  player.querySelector('button').onclick = () => player.close();
  player.onclick = e => { if (e.target === player) player.close(); };
  player.addEventListener('close', () => {
    big.pause(); big.removeAttribute('src'); big.load();
    visible.forEach(start);
  });

  // звёздное небо
  const cv = document.getElementById('stars'), g = cv.getContext('2d');
  let w, h, stars = [], comet = null, last = 0;
  const size = () => {
    const k = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight; cv.width = w * k; cv.height = h * k; g.setTransform(k, 0, 0, k, 0, 0);
    stars = Array.from({ length: Math.min(230, Math.round(w * h / 6500)) }, () => ({
      x: Math.random() * w, y: Math.random() * h, r: Math.random() ** 2 * 1.5 + .3,
      p: Math.random() * 6.28, s: .5 + Math.random(), c: Math.random() < .16 ? '232,201,122' : Math.random() < .2 ? '192,132,252' : '230,226,255'
    }));
  };
  const draw = t => {
    g.clearRect(0, 0, w, h);
    for (const s of stars) {
      const y = ((s.y - scrollY * s.r * .06) % h + h) % h;
      g.fillStyle = `rgba(${s.c},${calm ? .7 : .45 + .45 * Math.sin(s.p + t / 900 * s.s)})`;
      g.beginPath(); g.arc(s.x, y, s.r, 0, 6.29); g.fill();
    }
    if (comet) {
      const { x, y } = comet, tail = g.createLinearGradient(x, y, x - 130, y - 60);
      tail.addColorStop(0, `rgba(255,241,196,${comet.a})`); tail.addColorStop(1, 'rgba(255,241,196,0)');
      g.strokeStyle = tail; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 130, y - 60); g.stroke();
      comet.x += 9; comet.y += 4.2; comet.a -= .016; if (comet.a <= 0) comet = null;
    } else if (Math.random() < .004) comet = { x: Math.random() * w * .7, y: Math.random() * h * .4, a: .9 };
  };
  const loop = t => { if (t - last > 30) { draw(t); last = t; } requestAnimationFrame(loop); };
  size(); draw(0);
  let timer; addEventListener('resize', () => { if (innerWidth === w && Math.abs(innerHeight - h) < 120) return; clearTimeout(timer); timer = setTimeout(() => { size(); draw(0); }, 150); });
  if (!calm) requestAnimationFrame(loop);
})();
