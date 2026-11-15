import { createJourney } from "./journey.js";
import { projects } from "./assets/project-data.js";

(() => {
  const root = document.documentElement;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const compact = matchMedia("(max-height: 540px)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const narrow = matchMedia("(max-width: 800px)");
  const lifetime = new AbortController();
  const listen = (el, type, handler, options = {}) => el?.addEventListener(type, handler, { ...options, signal: lifetime.signal });
  const header = document.querySelector(".site-header");
  const menu = document.querySelector(".site-menu");
  const menuTrigger = document.querySelector("[data-menu-open]");
  const torDialog = document.querySelector("#tor-access-dialog");
  const projectDialog = document.querySelector("#project-dialog");
  const study = document.querySelector(".identity-study");
  const canvas = document.querySelector("#signature-canvas");
  const sceneLayer = document.querySelector(".signature-scene");
  const assemblyButton = document.querySelector("[data-assembly-toggle]");
  const progress = document.querySelector(".reading-progress span");
  const featured = ["conectei", "universedigital", "voltslab"].map(id => projects.find(project => project.id === id));
  const slides = [...document.querySelectorAll(".showcase-slide")];
  const showcase = document.querySelector(".showcase");
  const journey = createJourney();
  const animations = new Set();
  const pointer = { x: 0, y: 0 };
  const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
  let signature, opener, layout, previousHash = "";
  let scheduled = 0, introFrame = 0, activeProject = -1;
  let loading = false, failed = false, disposed = false;
  let assemblyProgress = motion.matches ? 1 : 0;

  function animate(element, frames, options = {}) {
    if (motion.matches || !element?.animate) return;
    const animation = element.animate(frames, { duration: 900, easing: "cubic-bezier(.16,1,.3,1)", ...options });
    animations.add(animation);
    animation.finished.catch(() => {}).finally(() => animations.delete(animation));
  }

  function syncMode() {
    const enhanced = !motion.matches && !compact.matches;
    root.classList.toggle("has-showcase", enhanced);
    const showSignature = enhanced && Boolean(signature) && !failed;
    root.classList.toggle("has-signature", showSignature);
    root.classList.toggle("has-journey", showSignature);
    sceneLayer.classList.toggle("is-ready", showSignature);
    if (!enhanced) root.classList.remove("signature-pending");
    if (!enhanced) {
      slides.forEach(slide => { slide.inert = false; slide.removeAttribute("aria-hidden"); });
    }
    activeProject = -1;
    measure();
  }

  function measure() {
    if (disposed) return;
    const y = window.scrollY;
    layout = {
      width: window.innerWidth, height: window.innerHeight,
      maxScroll: Math.max(1, root.scrollHeight - window.innerHeight),
      chapters: [...document.querySelectorAll("main section[id]")].map(section => ({ id: section.id, top: section.getBoundingClientRect().top + y })),
      showcaseTop: showcase.getBoundingClientRect().top + y,
      showcaseHeight: showcase.offsetHeight,
    };
    journey.measure();
    signature?.resize(layout.width, layout.height);
    requestUpdate();
  }

  function selectProject(index, chapterProgress) {
    if (!root.classList.contains("has-showcase")) return;
    index = clamp(index || 0, 0, featured.length - 1);
    showcase.style.setProperty("--chapter-progress", chapterProgress || 0);
    if (index === activeProject) return;
    const direction = index > activeProject ? 1 : -1;
    activeProject = index;
    const project = featured[index];
    slides.forEach((slide, i) => {
      slide.classList.toggle("is-active", i === index);
      slide.classList.toggle("is-before", i < index);
      slide.inert = i !== index;
      slide.setAttribute("aria-hidden", String(i !== index));
    });
    document.querySelectorAll(".showcase-nav a").forEach((link, i) => {
      if (i === index) link.setAttribute("aria-current", "step");
      else link.removeAttribute("aria-current");
    });
    document.querySelector("[data-featured-name]").textContent = project.name;
    document.querySelector("[data-featured-category]").textContent = project.category;
    document.querySelector("[data-featured-description]").textContent = project.summary;
    const link = document.querySelector("[data-featured-open]");
    link.href = `projetos/${project.id}/`;
    link.dataset.projectOpen = project.id;
    document.querySelector("[data-featured-index]").textContent = `${String(index + 1).padStart(2, "0")} / 03`;
    animate(document.querySelector(".showcase-caption"), [
      { opacity: 0, transform: `translateY(${direction * 20}px)`, filter: "blur(5px)" },
      { opacity: 1, transform: "none", filter: "blur(0px)" },
    ], { duration: 850 });
  }

  function update() {
    scheduled = 0;
    if (!layout || disposed) return;
    const y = window.scrollY;
    header.classList.toggle("is-scrolled", y > 20);
    progress.style.transform = `scaleX(${clamp(y / layout.maxScroll)})`;
    let chapter = "inicio";
    layout.chapters.forEach(item => { if (item.top < y + window.innerHeight * .35) chapter = item.id; });
    document.querySelectorAll(".desktop-nav a").forEach(link => {
      if (link.hash === `#${chapter}`) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
    const state = journey.state(y, assemblyProgress, motion.matches || compact.matches);
    selectProject(state.projectIndex, state.chapterProgress);
    const active = state.active && !document.hidden && !menu.open && !projectDialog.open && !torDialog?.open && !motion.matches && !compact.matches;
    if (active && !signature && !loading && !failed) loadSignature();
    signature?.update({ ...state, active, pointer, focusIndex: activeProject });
  }

  function requestUpdate() { if (!scheduled && !disposed) scheduled = requestAnimationFrame(update); }
  function failScene() {
    failed = true;
    cancelAnimationFrame(introFrame);
    root.classList.remove("has-signature", "has-journey", "signature-pending");
    sceneLayer.classList.remove("is-ready");
    canvas.dataset.ready = "false";
    setTimeout(() => { signature?.dispose(); signature = undefined; }, 0);
  }
  function assemble(target, duration = 1600) {
    cancelAnimationFrame(introFrame);
    if (motion.matches) { assemblyProgress = target; requestUpdate(); return; }
    const from = assemblyProgress, start = performance.now();
    function tick(time) {
      if (disposed || document.hidden) { assemblyProgress = target; return; }
      const p = clamp((time - start) / duration);
      assemblyProgress = from + (target - from) * (1 - (1 - p) ** 3);
      requestUpdate();
      if (p < 1) introFrame = requestAnimationFrame(tick);
    }
    introFrame = requestAnimationFrame(tick);
  }
  async function loadSignature() {
    loading = true;
    try {
      const { createSignature } = await import("./assets/signature.js");
      if (disposed) return;
      signature = createSignature(canvas, {
        onReady() {
          const visible = !motion.matches && !compact.matches;
          root.classList.toggle("has-signature", visible);
          root.classList.toggle("has-journey", visible);
          root.classList.remove("signature-pending");
          sceneLayer.classList.toggle("is-ready", visible);
          if (window.scrollY < 100) assemble(1, 1800); else assemblyProgress = 1;
          requestUpdate();
        },
        onError: failScene,
      });
      signature.update({ ...journey.state(window.scrollY, assemblyProgress, motion.matches), pointer, active: true });
      signature.resize(layout.width, layout.height);
    } catch { failScene(); }
  }
  listen(assemblyButton, "click", () => {
    const separated = assemblyButton.getAttribute("aria-pressed") !== "true";
    assemblyButton.setAttribute("aria-pressed", String(separated));
    assemblyButton.firstChild.textContent = separated ? "Reunir peças " : "Separar peças ";
    assemble(separated ? 0 : 1);
  });
  listen(study, "pointermove", event => {
    if (motion.matches || !finePointer.matches || event.pointerType === "touch") return;
    const bounds = study.getBoundingClientRect();
    pointer.x = clamp(((event.clientX - bounds.left) / bounds.width - .5) * 2, -1, 1);
    pointer.y = clamp(((event.clientY - bounds.top) / bounds.height - .5) * 2, -1, 1);
    requestUpdate();
  }, { passive: true });
  listen(study, "pointerleave", () => { pointer.x = pointer.y = 0; requestUpdate(); });

  function closeMenu() { menu.close(); }
  listen(menuTrigger, "click", () => {
    menu.showModal(); menuTrigger.setAttribute("aria-expanded", "true"); requestUpdate();
    animate(menu.querySelector("nav"), [{ transform: "translateY(25px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 550 });
  });
  listen(document.querySelector("[data-menu-close]"), "click", closeMenu);
  listen(menu, "close", () => { menuTrigger.setAttribute("aria-expanded", "false"); requestUpdate(); });
  menu.querySelectorAll("a").forEach(link => listen(link, "click", closeMenu));
  listen(narrow, "change", () => { if (!narrow.matches) closeMenu(); });
  root.classList.add("has-navigation");

  function fillList(host, values) {
    host.replaceChildren(...values.map(value => { const li = document.createElement("li"); li.textContent = value; return li; }));
  }
  function openProject(id, trigger, push = true) {
    const project = projects.find(item => item.id === id);
    if (!project) return;
    opener = trigger || document.querySelector(`[data-project-open="${id}"]`);
    document.querySelector("#project-dialog-title").textContent = project.name;
    document.querySelector("[data-dialog-category]").textContent = project.category;
    document.querySelector("[data-dialog-summary]").textContent = project.summary;
    const image = document.querySelector("[data-dialog-image]");
    image.src = project.image; image.alt = project.imageAlt || `Apresentação do projeto ${project.name}`;
    fillList(document.querySelector("[data-dialog-highlights]"), project.highlights);
    const metrics = document.querySelector("[data-dialog-metrics]");
    metrics.replaceChildren(...(project.metrics || []).map(metric => {
      const block = document.createElement("p"), strong = document.createElement("strong"), label = document.createElement("span"), note = document.createElement("small");
      strong.textContent = metric.value; label.textContent = metric.label; note.textContent = metric.note;
      block.append(strong, label, note); return block;
    }));
    document.querySelector("[data-dialog-case]").href = `projetos/${id}/`;
    document.querySelector("[data-dialog-visit]").href = project.url;
    if (push) { previousHash = location.hash; history.pushState({ project: id }, "", `#projeto-${id}`); }
    if (!projectDialog.open) projectDialog.showModal();
    projectDialog.querySelector(".project-dialog__scroll").scrollTop = 0;
    requestUpdate();
  }
  listen(document, "click", event => {
    const link = event.target.closest("[data-project-open]");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault(); openProject(link.dataset.projectOpen, link);
  });
  listen(document.querySelector("[data-project-close]"), "click", () => projectDialog.close());
  listen(projectDialog, "close", () => {
    if (location.hash.startsWith("#projeto-")) history.replaceState(null, "", `${location.pathname}${location.search}${previousHash}`);
    opener?.focus({ preventScroll: true }); requestUpdate();
  });
  listen(window, "popstate", () => {
    if (location.hash.startsWith("#projeto-")) openProject(location.hash.slice(9), null, false);
    else if (projectDialog.open) projectDialog.close();
  });
  if (location.hash.startsWith("#projeto-")) openProject(location.hash.slice(9), null, false);
  [menu, projectDialog, torDialog].filter(Boolean).forEach(dialog => {
    listen(dialog, "click", event => {
      if (event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
    });
    listen(dialog, "keydown", event => {
      if (event.key !== "Tab") return;
      const targets = [...dialog.querySelectorAll('a[href], button, [tabindex="0"]')]
        .filter(element => !element.disabled && element.getClientRects().length);
      const first = targets[0], last = targets.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first?.focus();
      }
    });
  });

  const cards = [...document.querySelectorAll(".catalog-card")];
  document.querySelectorAll("[data-filter]").forEach(button => listen(button, "click", () => {
    const filter = button.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach(item => item.setAttribute("aria-pressed", String(item === button)));
    let visible = 0;
    cards.forEach(card => {
      card.hidden = filter !== "all" && card.dataset.projectKind !== filter;
      if (!card.hidden) { animate(card, [{ opacity: .2, transform: "translateY(20px)" }, { opacity: 1, transform: "none" }], { duration: 600, delay: visible * 45 }); visible++; }
    });
    document.querySelector("[data-catalog-count]").textContent = `${visible} ${visible === 1 ? "projeto" : "projetos"}`;
    measure();
  }));

  const observer = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting }) => {
    if (!isIntersecting) return;
    observer.unobserve(target);
    animate(target, [{ opacity: .2, transform: "translateY(30px)", filter: "blur(6px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { duration: 1000 });
  }), { threshold: .15 });
  document.querySelectorAll(".index-heading h2, .build-note h2, .about__copy h2, .contact h2, .catalog-card").forEach(element => observer.observe(element));
  if (window.scrollY < 40 && !location.hash) document.querySelectorAll(".hero-line").forEach((line, i) => animate(line, [{ opacity: .1, transform: "translateY(38px)", filter: "blur(9px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { duration: 1150, delay: 100 + i * 105 }));

/* PRESERVED ACCESS HELPERS */
  function setupAddressCopy({
    container,
    button,
    address,
    code,
    label,
    status,
    isActive,
  }) {
    let feedbackTimer = 0;
    let copying = false;
    let attempt = 0;

    function resetFeedback() {
      attempt++;
      copying = false;
      button.removeAttribute("aria-busy");
      clearTimeout(feedbackTimer);
      feedbackTimer = 0;
      if (status.textContent === "Copie e cole no Tor Browser.") return;
      button.removeAttribute("data-copied");
      label.textContent = "Copiar endereço";
      status.textContent = "Copie e cole no Tor Browser.";
    }

    // Copy only the configured destination, preserving selection, focus and scroll.
    function fallbackCopy() {
      const focused = document.activeElement;
      const selection = window.getSelection();
      const ranges = Array.from({ length: selection.rangeCount }, (_, i) =>
        selection.getRangeAt(i).cloneRange(),
      );
      const buffer = document.createElement("textarea");
      buffer.className = "network-copy-buffer";
      buffer.value = address;
      buffer.readOnly = true;
      buffer.tabIndex = -1;
      buffer.setAttribute("aria-label", "Endereço Onion para copiar");
      // A modal makes the rest of the page inert; the buffer must stay inside it.
      container.append(buffer);
      try {
        buffer.focus({ preventScroll: true });
        buffer.select();
        buffer.setSelectionRange(0, address.length);
        return document.execCommand("copy");
      } catch {
        return false;
      } finally {
        buffer.remove();
        focused?.focus({ preventScroll: true });
        selection.removeAllRanges();
        ranges.forEach((range) => selection.addRange(range));
      }
    }

    listen(button, "click", async () => {
      if (copying) return;
      resetFeedback();
      const currentAttempt = attempt;
      copying = true;
      button.setAttribute("aria-busy", "true");
      let copied = false;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(address);
          copied = true;
        }
      } catch {
        // Permissions and non-secure contexts can refuse the modern API.
      }
      // A late permission response must not steal focus after closing the dialog.
      if (disposed || currentAttempt !== attempt) return;
      if (!isActive()) {
        resetFeedback();
        return;
      }
      if (!copied) copied = fallbackCopy();
      copying = false;
      button.removeAttribute("aria-busy");
      if (disposed) return;
      if (copied) {
        button.setAttribute("data-copied", "");
        label.textContent = "Copiado";
        status.textContent = "Copiado // pronto para colar.";
      } else {
        // A manual path remains available when both clipboard methods are blocked.
        code.focus({ preventScroll: true });
        const range = document.createRange();
        range.selectNodeContents(code);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent = "Selecione e copie o endereço acima.";
      }
      if (copied) {
        if (!document.hidden && isActive())
          feedbackTimer = setTimeout(resetFeedback, 3600);
        else resetFeedback();
      }
    });
    button.hidden = false;
    return resetFeedback;
  }

  function setupTorAccess() {
    if (!torDialog?.showModal) return () => {};
    let trigger;
    const section = document.querySelector(".network-layer");
    const resetFeedback = setupAddressCopy({
      container: torDialog,
      button: torDialog.querySelector("[data-tor-copy]"),
      address: torDialog
        .querySelector("[data-tor-destination]")
        .getAttribute("href"),
      code: torDialog.querySelector("#tor-access-address"),
      label: torDialog.querySelector("[data-tor-copy-label]"),
      status: torDialog.querySelector("[data-tor-copy-status]"),
      isActive: () => torDialog.open,
    });
    document.querySelectorAll("[data-tor-access]").forEach((link) => {
      // Without enhancement this remains a normal, navigable Onion link.
      link.setAttribute("role", "button");
      link.setAttribute("aria-haspopup", "dialog");
      link.setAttribute("aria-controls", torDialog.id);
      link.setAttribute("aria-expanded", "false");
      const open = (event) => {
        event.preventDefault();
        if (torDialog.open) return;
        trigger = link;
        resetFeedback();
        torDialog.showModal();
        torDialog.querySelector(".tor-access__scroll").scrollTop = 0;
        link.setAttribute("aria-expanded", "true");
        section?.classList.add("is-suspended");
        requestUpdate();
      };
      // Modified clicks also show the guide; no browser detection is involved.
      listen(link, "click", open);
      listen(link, "auxclick", (event) => {
        if (event.button === 1) open(event);
      });
      listen(link, "keydown", (event) => {
        if (event.key === " ") open(event);
      });
    });
    listen(torDialog.querySelector("[data-tor-close]"), "click", () =>
      torDialog.close(),
    );
    listen(torDialog, "close", () => {
      resetFeedback();
      trigger?.setAttribute("aria-expanded", "false");
      trigger?.focus({ preventScroll: true });
      section?.classList.toggle("is-suspended", document.hidden);
      requestUpdate();
    });
    return resetFeedback;
  }
  const disposeTorAccess = setupTorAccess();

  function setupOnionMirror() {
    const section = document.querySelector(".network-layer");
    const button = section?.querySelector("[data-copy-onion]");
    if (!button) return () => {};
    const resetFeedback = setupAddressCopy({
      container: section,
      button,
      address: section.querySelector("[data-onion-link]").getAttribute("href"),
      code: section.querySelector("#onion-address"),
      label: section.querySelector("[data-copy-label]"),
      status: section.querySelector("[data-copy-status]"),
      isActive: () => Boolean(button.closest(".is-inview")),
    });

    const entrance = new IntersectionObserver(
      (entries) => {
        entries.forEach(({ target, isIntersecting }) => {
          target.classList.toggle("is-inview", isIntersecting);
          if (isIntersecting) target.classList.add("is-revealed");
          else if (target.contains(button)) resetFeedback();
        });
      },
      { threshold: 0.08 },
    );
    section
      .querySelectorAll("[data-network-enter]")
      .forEach((el) => entrance.observe(el));
    const suspend = () => {
      section.classList.toggle(
        "is-suspended",
        document.hidden || torDialog?.open,
      );
      if (document.hidden) resetFeedback();
    };
    listen(document, "visibilitychange", suspend);
    listen(window, "pageshow", suspend);
    listen(window, "pagehide", () => {
      section.classList.add("is-suspended");
      resetFeedback();
    });
    return () => {
      entrance.disconnect();
      resetFeedback();
    };
  }
  const disposeOnionMirror = setupOnionMirror();

  listen(window, "scroll", requestUpdate, { passive: true });
  listen(window, "resize", measure, { passive: true });
  listen(window, "pageshow", measure);
  listen(window, "hashchange", requestUpdate);
  listen(document, "visibilitychange", requestUpdate);
  listen(compact, "change", syncMode);
  listen(motion, "change", () => {
    animations.forEach(animation => animation.cancel());
    cancelAnimationFrame(introFrame); assemblyProgress = 1; pointer.x = pointer.y = 0;
    const enabled = Boolean(signature) && !failed && !motion.matches;
    root.classList.remove("signature-pending");
    root.classList.toggle("has-signature", enabled); root.classList.toggle("has-journey", enabled);
    sceneLayer.classList.toggle("is-ready", enabled); syncMode();
  });
  const resizeObserver = new ResizeObserver(measure);
  resizeObserver.observe(document.querySelector("main"));
  document.fonts?.ready.then(measure);
  listen(window, "pagehide", event => {
    if (event.persisted) { signature?.update({ active: false }); return; }
    disposed = true; cancelAnimationFrame(scheduled); cancelAnimationFrame(introFrame);
    observer.disconnect(); resizeObserver.disconnect(); disposeOnionMirror(); disposeTorAccess();
    animations.forEach(animation => animation.cancel()); signature?.dispose(); lifetime.abort();
  });
  document.querySelector("[data-year]").textContent = new Date().getFullYear();
  root.dataset.ready = "true";
  syncMode();
})();
