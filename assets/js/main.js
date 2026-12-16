/* Portfolio motion — GSAP + ScrollTrigger + SplitText, smooth scroll by Lenis */
(() => {
  gsap.registerPlugin(ScrollTrigger, SplitText);

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];

  /* ---------- Smooth scroll (Lenis driven by GSAP's ticker) ---------- */
  let lenis = null;
  if (!reduceMotion) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // Anchor links go through Lenis so they glide instead of jumping
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const target = $(a.getAttribute("href"));
      if (!target) return;
      e.preventDefault();
      lenis ? lenis.scrollTo(target, { duration: 1.4 }) : target.scrollIntoView();
    });
  });

  /* ---------- Footer clock (Boston) ---------- */
  const clock = $(".footer__time");
  const tick = () => {
    clock.textContent = new Date().toLocaleTimeString("en-US", {
      timeZone: "America/New_York", hour: "2-digit", minute: "2-digit",
    }) + " Boston";
  };
  tick(); setInterval(tick, 30_000);

  /* ---------- Theme toggle ---------- */
  // The initial theme is set by the inline script in <head>; this handles changes.
  const root = document.documentElement;
  const toggle = $(".theme-toggle");
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

  const applyTheme = (theme) => {
    root.dataset.theme = theme;
    toggle.setAttribute("aria-label", `Switch to ${theme === "dark" ? "light" : "dark"} theme`);
  };
  applyTheme(root.dataset.theme);

  toggle.addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("theme", next); } catch (e) {}

    // No View Transitions support (or reduced motion): switch instantly
    if (!document.startViewTransition || reduceMotion) return applyTheme(next);

    // New theme expands as a circle from the toggle until it covers the farthest corner
    const r = toggle.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

    document.startViewTransition(() => applyTheme(next)).ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 700, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" }
      );
    });
  });

  // Follow the OS setting live, unless the visitor picked a theme themselves
  systemDark.addEventListener("change", (e) => {
    let saved = null;
    try { saved = localStorage.getItem("theme"); } catch (err) {}
    if (!saved) applyTheme(e.matches ? "dark" : "light");
  });

  /* ---------- Job accordion ---------- */
  $$(".job").forEach((job) => {
    const btn = $(".job__row", job);
    const body = $(".job__body", job);
    btn.addEventListener("click", () => {
      const open = !job.classList.contains("is-open");
      job.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", open);
      gsap.to(body, {
        height: open ? "auto" : 0,
        duration: reduceMotion ? 0 : 0.7,
        ease: "expo.inOut",
        onComplete: () => ScrollTrigger.refresh(), // page height changed
      });
    });
  });

  if (reduceMotion) {
    $(".loader")?.remove();
    $$("[data-count]").forEach((el) => (el.textContent = el.dataset.count));
    return; // everything below is decorative motion
  }

  // SplitText measures glyphs, so wait for the web fonts before setting up motion
  document.body.classList.add("is-loading");
  document.fonts.ready.then(() => {
    /* ---------- Custom cursor ---------- */
    if (finePointer) {
      const cursor = $(".cursor");
      const xTo = gsap.quickTo(cursor, "x", { duration: 0.35, ease: "power3" });
      const yTo = gsap.quickTo(cursor, "y", { duration: 0.35, ease: "power3" });
      window.addEventListener("pointermove", (e) => { xTo(e.clientX); yTo(e.clientY); });
      $$("a, button").forEach((el) => {
        el.addEventListener("pointerenter", () => cursor.classList.add("is-hover"));
        el.addEventListener("pointerleave", () => cursor.classList.remove("is-hover"));
      });
    }

    /* ---------- Magnetic elements ---------- */
    // quickTo gives us a reusable, interruptible tween per axis — calling it
    // every pointermove just retargets the running tween instead of stacking new ones.
    function onMagnetMove(e, el, xTo, yTo) {
      // Offset from centre, normalised to -1..1 so big and small elements feel alike,
      // then scaled to a capped travel distance (max 14px).
      const r = el.getBoundingClientRect();
      // Subtract the current translation so we measure from the element's resting centre,
      // otherwise the element "chases" its own movement.
      const cx = r.left - gsap.getProperty(el, "x") + r.width / 2;
      const cy = r.top - gsap.getProperty(el, "y") + r.height / 2;
      const nx = (e.clientX - cx) / (r.width / 2);
      const ny = (e.clientY - cy) / (r.height / 2);
      const max = 14;
      xTo(gsap.utils.clamp(-1, 1, nx) * max);
      yTo(gsap.utils.clamp(-1, 1, ny) * max * 0.6);
    }

    if (finePointer) {
      $$("[data-magnetic]").forEach((el) => {
        const xTo = gsap.quickTo(el, "x", { duration: 0.6, ease: "elastic.out(1, 0.4)" });
        const yTo = gsap.quickTo(el, "y", { duration: 0.6, ease: "elastic.out(1, 0.4)" });
        el.addEventListener("pointermove", (e) => onMagnetMove(e, el, xTo, yTo));
        el.addEventListener("pointerleave", () => { xTo(0); yTo(0); });
      });
    }

    /* ---------- Intro: counter → curtain → hero ---------- */
    lenis.stop();

    const heroSplit = SplitText.create(".hero__title .line", { type: "chars" });
    gsap.set(heroSplit.chars, { yPercent: 110 });
    gsap.set([".hero__label", ".hero__bottom > *", ".nav"], { autoAlpha: 0, y: 16 });

    const counter = { v: 0 };
    const intro = gsap.timeline({
      defaults: { ease: "expo.out" },
      onComplete: () => { document.body.classList.remove("is-loading"); lenis.start(); },
    });
    intro
      .to(counter, {
        v: 100, duration: 1.2, ease: "power2.inOut",
        onUpdate: () => ($(".loader__count").textContent = Math.round(counter.v)),
      })
      .to(".loader", { yPercent: -100, duration: 1, ease: "expo.inOut" })
      .set(".loader", { display: "none" })
      .to(heroSplit.chars, { yPercent: 0, duration: 1.2, stagger: 0.025 }, "-=0.45")
      .to([".nav", ".hero__label", ".hero__bottom > *"], { autoAlpha: 1, y: 0, duration: 1, stagger: 0.08 }, "-=0.9");

    /* ---------- Hero parallax on scroll ---------- */
    gsap.to(".hero__title", {
      yPercent: -25, ease: "none",
      scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true },
    });

    /* ---------- About: words light up as you read ---------- */
    const aboutSplit = SplitText.create("[data-reveal-words]", { type: "words" });
    gsap.fromTo(aboutSplit.words, { opacity: 0.12 }, {
      opacity: 1, stagger: 0.1, ease: "none",
      scrollTrigger: { trigger: ".about__lead", start: "top 80%", end: "bottom 45%", scrub: true },
    });

    /* ---------- Count-up stats ---------- */
    $$("[data-count]").forEach((el) => {
      const end = parseFloat(el.dataset.count);
      const decimals = parseInt(el.dataset.decimals || "0", 10);
      const obj = { v: 0 };
      gsap.to(obj, {
        v: end, duration: 1.6, ease: "power3.out",
        onUpdate: () => (el.textContent = obj.v.toFixed(decimals)),
        scrollTrigger: { trigger: el, start: "top 85%", once: true },
      });
    });

    /* ---------- Generic fade-up, batched so siblings stagger together ---------- */
    gsap.set("[data-fade]", { autoAlpha: 0, y: 40 });
    ScrollTrigger.batch("[data-fade]", {
      start: "top 88%",
      once: true,
      onEnter: (els) => gsap.to(els, { autoAlpha: 1, y: 0, duration: 1, ease: "expo.out", stagger: 0.1 }),
    });

    /* ---------- Marquee that reacts to scroll velocity ---------- */
    const track = $(".marquee__track");
    track.innerHTML += track.innerHTML; // duplicate for a seamless loop
    const loop = gsap.to(track, { xPercent: -50, duration: 40, ease: "none", repeat: -1 });
    lenis.on("scroll", ({ velocity }) => {
      const boost = 1 + Math.min(Math.abs(velocity) / 8, 4);
      gsap.to(loop, { timeScale: velocity < 0 ? -boost : boost, duration: 0.3, overwrite: true });
    });

    /* ---------- Projects: pinned horizontal scroll (desktop only) ---------- */
    const mm = gsap.matchMedia();
    mm.add("(min-width: 901px)", () => {
      const pTrack = $(".projects__track");
      const cards = $$(".card", pTrack);
      const current = $(".projects__current");
      const distance = () => pTrack.scrollWidth - (window.innerWidth - pTrack.getBoundingClientRect().left) + 40;

      const scrollTween = gsap.to(pTrack, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: {
          trigger: ".projects",
          pin: ".projects__pin",
          start: "top top",
          end: () => "+=" + distance(),
          scrub: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const i = Math.min(cards.length, Math.floor(self.progress * cards.length) + 1);
            current.textContent = String(i).padStart(2, "0");
          },
        },
      });

      // Each card's image drifts inside its frame while the track moves
      cards.forEach((card) => {
        gsap.fromTo($("img", card), { xPercent: -6 }, {
          xPercent: 6, ease: "none",
          scrollTrigger: {
            trigger: card, containerAnimation: scrollTween,
            start: "left right", end: "right left", scrub: true,
          },
        });
      });
    });
    mm.add("(max-width: 900px)", () => {
      gsap.set(".card", { autoAlpha: 0, y: 50 });
      ScrollTrigger.batch(".card", {
        start: "top 90%", once: true,
        onEnter: (els) => gsap.to(els, { autoAlpha: 1, y: 0, duration: 1, ease: "expo.out" }),
      });
    });

    /* ---------- Contact headline: lines rise in ---------- */
    SplitText.create("[data-split]", {
      type: "lines", mask: "lines", autoSplit: true,
      onSplit: (self) => gsap.from(self.lines, {
        yPercent: 100, duration: 1.2, ease: "expo.out", stagger: 0.12,
        scrollTrigger: { trigger: ".contact", start: "top 60%" },
      }),
    });

    /* ---------- Active nav link ---------- */
    $$(".nav__links a").forEach((link) => {
      ScrollTrigger.create({
        trigger: link.getAttribute("href"),
        start: "top 50%", end: "bottom 50%",
        onToggle: ({ isActive }) => link.classList.toggle("is-active", isActive),
      });
    });

    ScrollTrigger.refresh();
  });
})();
