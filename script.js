const menu = document.querySelector("#site-menu");
const toggle = document.querySelector("[data-menu-open]");
const torDialog = document.querySelector("#tor-access-dialog");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const listen = (el, type, handler, options) => el.addEventListener(type, handler, options);

if (menu.showModal) {
  toggle.hidden = false;
  listen(toggle, "click", () => menu.showModal());
  listen(menu, "click", (event) => {
    if (event.target.closest("a, button")) menu.close();
  });
  listen(matchMedia("(max-width: 50rem)"), "change", () => menu.close());
}
[menu, torDialog].filter(Boolean).forEach((dialog) => {
  listen(dialog, "click", (event) => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    )
      dialog.close();
  });
  listen(dialog, "keydown", (event) => {
    if (event.key !== "Tab") return;
    const targets = [...dialog.querySelectorAll('a[href], button, [tabindex="0"]')].filter(
      (element) => !element.disabled && element.getClientRects().length,
    );
    const first = targets[0],
      last = targets.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  });
});

// Preserve old bookmarks without reintroducing the project gallery.
const oldSections = new Map([
  ["#trabalhos", "#empresas"],
  ["#projetos", "#empresas"],
  ["#engenharia", "#conectei"],
]);
if (oldSections.has(location.hash)) location.replace(oldSections.get(location.hash));

const navLinks = document.querySelectorAll(".main-nav a[href^='#']");
const activeSection = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      for (const link of navLinks) {
        if (link.hash === "#" + entry.target.id) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
    }
  },
  { rootMargin: "-25% 0px -70% 0px" },
);
document.querySelectorAll("main > section").forEach((section) => activeSection.observe(section));

const entrance = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  entry.target.classList.add("is-revealed");
  entrance.disconnect();
});
entrance.observe(document.querySelector(".network-console"));

// The public Tor guide never probes the service.
function setupAddressCopy({ container, button, address, code, label, status, isActive }) {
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
    if (currentAttempt !== attempt) return;
    if (!isActive()) {
      resetFeedback();
      return;
    }
    if (!copied) copied = fallbackCopy();
    copying = false;
    button.removeAttribute("aria-busy");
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
      if (!document.hidden && isActive()) feedbackTimer = setTimeout(resetFeedback, 3600);
      else resetFeedback();
    }
  });
  button.hidden = false;
  return resetFeedback;
}

function setupTorAccess() {
  if (!torDialog?.showModal) return;
  let trigger;
  const resetFeedback = setupAddressCopy({
    container: torDialog,
    button: torDialog.querySelector("[data-tor-copy]"),
    address: torDialog.querySelector("[data-tor-destination]").getAttribute("href"),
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
  listen(torDialog.querySelector("[data-tor-close]"), "click", () => torDialog.close());
  listen(torDialog, "close", () => {
    resetFeedback();
    trigger?.setAttribute("aria-expanded", "false");
    trigger?.focus({ preventScroll: true });
  });
}
setupTorAccess();

function setupOnionMirror() {
  const section = document.querySelector(".network-layer");
  const button = section?.querySelector("[data-copy-onion]");
  if (!button) return;
  const resetFeedback = setupAddressCopy({
    container: section,
    button,
    address: section.querySelector("[data-onion-link]").getAttribute("href"),
    code: section.querySelector("#onion-address"),
    label: section.querySelector("[data-copy-label]"),
    status: section.querySelector("[data-copy-status]"),
    isActive: () => !torDialog.open,
  });
  listen(window, "pagehide", resetFeedback);
}
setupOnionMirror();

// Offscreen, unsupported and reduced-motion presentations use the same poster.
// JavaScript only drives the 3D scene. DOM parallax uses CSS view timelines.
function enhanceSculpture() {
  const canvas = document.querySelector("#signature-canvas");
  const piece = canvas.parentElement;
  const fold = document.querySelector(".fold");
  const mounts = new Set();
  const dial = document.querySelector(".dial");
  const spin = document.querySelector("#spin");
  let model,
    loading = false,
    failed = false,
    visible = false;
  let width = 0,
    pixels = 0,
    frame = 0,
    previous = 0;
  let angle = 0,
    target = 0,
    speed = 0,
    drag;
  let intro = !location.hash && window.scrollY < 5 && !motion.matches;
  let started;
  function wake() {
    if (model && visible && !frame && !document.hidden && !motion.matches)
      frame = requestAnimationFrame(draw);
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    previous = 0;
  }
  function fallback() {
    stop();
    dial.hidden = true;
    canvas.parentElement.classList.remove("live");
    piece.append(canvas);
    intro = false;
    drag = null;
    model?.dispose();
    model = null;
    pixels = 0;
  }
  async function update() {
    if (motion.matches) return fallback();
    if (!visible || document.hidden) return stop();
    if (model) return wake();
    if (loading || failed) return;
    loading = true;
    try {
      // Prioritize the poster on slow connections; failure still permits 3D.
      const poster = document.querySelector(".piece img");
      if (!poster.complete) await poster.decode().catch(() => {});
      if (!visible || motion.matches || document.hidden) return;
      const { createSculpture } = await import("/assets/signature.js");
      if (motion.matches || !visible || document.hidden) return;
      model = createSculpture(canvas);
      wake();
    } catch {
      failed = true;
      fallback();
    } finally {
      loading = false;
    }
  }
  function draw(now) {
    frame = 0;
    const mount = mounts.has(piece) ? piece : fold;
    const bounds = mount.getBoundingClientRect();
    width = mount.clientWidth;
    if (!width) return;
    // Both forms share one renderer and the same 116 fins. The static images
    // stay in their slots when the canvas moves, preserving the layout.
    if (canvas.parentElement !== mount) {
      canvas.parentElement.classList.remove("live");
      mount.append(canvas);
    }
    const size = Math.min(1280, Math.round(width * Math.min(2, Math.max(1.4, window.devicePixelRatio))));
    if (size !== pixels) {
      model.resize(size);
      pixels = size;
    }
    if (mount === fold) {
      const travel = (window.innerHeight - bounds.top) / (window.innerHeight + bounds.height);
      model.drawMark(Math.max(-0.48, Math.min(0.48, (travel - 0.5) * 1.3)));
      fold.classList.add("live");
      return;
    }
    // Closed-form critically damped spring, retaining velocity on interruption.
    const dt = previous ? Math.min((now - previous) / 1000, 0.07) : 0.016;
    previous = now;
    const delta = angle - target;
    const decay = Math.exp(-15 * dt);
    const impulse = speed + 15 * delta;
    angle = target + (delta + impulse * dt) * decay;
    speed = (speed - 15 * impulse * dt) * decay;
    const moving = Math.abs(angle - target) > 0.04 || Math.abs(speed) > 0.4;
    if (!moving) {
      angle = target;
      speed = 0;
    }
    started ??= now;
    const time = Math.min(1, (now - started) / 1700);
    const progress = Math.max(0, Math.min(1, window.scrollY / window.innerHeight));
    if (time === 1 || progress > 0.02) intro = false;
    const wave = intro ? Math.sin(time * Math.PI) ** 2 : 0;
    const yaw = (angle * Math.PI) / 180;
    model.draw({
      x: 0.34 * wave + progress * 1.28,
      y: yaw + progress * 0.64,
      phase: 0.93 * wave + progress * 2.45 + 0.42 * yaw,
      spread: 0.09 * progress,
    });
    piece.classList.add("live");
    dial.hidden = false;
    if (moving || intro) wake();
  }
  listen(spin, "input", () => {
    intro = false;
    angle = target = spin.valueAsNumber;
    speed = 0;
    wake();
  });
  listen(document.querySelector("#reset"), "click", () => {
    intro = false;
    target = 0;
    spin.value = 0;
    wake();
  });
  listen(canvas, "pointerdown", (event) => {
    if (canvas.parentElement !== piece || !event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    intro = false;
    target = angle;
    speed = 0;
    drag = { x: event.clientX, t: event.timeStamp, velocity: 0, id: event.pointerId };
  });
  listen(canvas, "pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    const change = ((event.clientX - drag.x) / width) * 270;
    const dt = Math.max(8, event.timeStamp - drag.t);
    drag.velocity = 0.6 * drag.velocity + (0.4 * change * 1000) / dt;
    drag.x = event.clientX;
    drag.t = event.timeStamp;
    angle = target = Math.min(180, Math.max(-180, angle + change));
    spin.value = Math.round(angle);
    wake();
  });
  listen(canvas, "lostpointercapture", (event) => {
    if (drag?.id !== event.pointerId) return;
    if (event.timeStamp - drag.t < 75) {
      speed = Math.min(480, Math.max(-480, drag.velocity));
      target = Math.min(180, Math.max(-180, angle + speed * 0.14));
      spin.value = Math.round(target);
    }
    drag = null;
    wake();
  });
  listen(canvas, "pointercancel", () => {
    drag = null;
  });
  listen(canvas, "webglcontextlost", (event) => {
    event.preventDefault();
    failed = true;
    fallback();
  });
  listen(canvas, "webglcontextrestored", () => {
    failed = false;
    update();
  });
  const resize = new ResizeObserver(wake);
  const visibility = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) mounts.add(entry.target);
      else mounts.delete(entry.target);
    }
    visible = mounts.size > 0;
    update();
  });
  for (const mount of [piece, fold]) {
    resize.observe(mount);
    visibility.observe(mount);
  }
  listen(window, "scroll", wake, { passive: true });
  listen(window, "pagehide", stop);
  listen(window, "pageshow", update);
  listen(document, "visibilitychange", update);
  listen(motion, "change", update);
}
if (!navigator.connection?.saveData && window.WebGL2RenderingContext) enhanceSculpture();
