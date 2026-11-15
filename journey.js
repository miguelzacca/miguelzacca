/* One persistent MZ: identity → aperture → identity. Native scroll is the score. */
const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const mix = (a, b, p) => a + (b - a) * p;
const smooth = (p) => p * p * (3 - 2 * p);
const form = {
  resolved: { cross: 1, angle: [0.14, -0.52, -0.04] },
  exploded: { cross: 0.88, angle: [0.4, 0.9, -0.18] },
  helix: { cross: 0.78, angle: [0.55, 1.75, -0.16] },
  spine: { cross: 0.8, angle: [0.2, -0.65, 0.12] },
  frame: { cross: 0.24, angle: [0, 0, 0] },
  corners: { cross: 0.24, angle: [0, 0, 0] },
};

function documentRect(element) {
  if (!element) return null;
  const r = element.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  const y = finite(window.scrollY);
  return {
    x: finite(r.left) + r.width / 2,
    y: finite(r.top) + y + r.height / 2,
    width: r.width,
    height: r.height,
    top: finite(r.top) + y,
    bottom: finite(r.top) + y + r.height,
  };
}

export function createJourney() {
  const hero = document.querySelector(".hero__sculpture");
  const showcase = document.querySelector(".showcase");
  const screen = document.querySelector(".showcase-screen") ||
    document.querySelector("[data-project-frame]");
  const chapters = [...document.querySelectorAll(".showcase-chapter")];
  const catalog = document.querySelector(".project-index");
  const about = document.querySelector(".about-monogram");
  const end = document.querySelector(".contact-emblem");
  let keys = [];
  let chapterMarks = [];
  let chapterEnd = 1;
  let width = 1;
  let height = 1;
  let mobile = false;
  let heroRect;
  let catalogQuietRange = null;

  const fixed = (x, y, scale) => ({ x, y, scale });
  const unit = (r) => Math.max(0.01, Math.min(r.width / 6.8, r.height / 5.2));
  const point = (r, at, scale = unit(r)) => fixed(r.x, r.y - at, scale);

  // The sticky screen owns the aperture dimensions. Measuring it live keeps the
  // members registered with the image both while pinned and as the stage exits.
  function screenBounds() {
    const r = screen?.getBoundingClientRect();
    const gap = mobile ? 10 : 22;
    const w = Math.max(1, finite(r?.width, width * 0.68));
    const h = Math.max(1, finite(r?.height, w / 1.6));
    return {
      x: finite(r?.left, (width - w) / 2) + w / 2,
      y: finite(r?.top, (height - h) / 2) + h / 2,
      scale: (w + gap) / 6.12,
      ratio: (w + gap) / (h + gap),
    };
  }

  function measure() {
    width = Math.max(1, finite(window.innerWidth, 1));
    height = Math.max(1, finite(window.innerHeight, 1));
    mobile = width <= 700;
    keys = [];
    chapterMarks = [];
    heroRect = documentRect(hero) || {
      x: width * 0.72, y: height * 0.54,
      width: width * 0.4, height: height * 0.5,
      top: height * 0.29, bottom: height * 0.79,
    };
    const add = (at, pose, bounds, options = {}) => {
      keys.push({
        at: Math.max(0, finite(at)), pose, bounds,
        ...form[pose], ratio: 1.74, ...options,
      });
    };
    const showRect = documentRect(showcase);
    const chapterRects = chapters.map(documentRect).filter(Boolean);
    const catalogRect = documentRect(catalog);
    const aboutRect = documentRect(about);
    const endRect = documentRect(end);
    catalogQuietRange = catalogRect ? {
      start: catalogRect.top - height * 0.8,
      end: catalogRect.bottom - height * 0.2,
    } : null;
    const hiddenDock = fixed(width - (mobile ? 10 : 24), height * 0.5, mobile ? 8 : 14);

    add(0, "resolved", point(heroRect, 0), { identity: true });
    const lift = Math.max(40, heroRect.top + heroRect.height * 0.12);
    add(lift, "resolved", point(heroRect, lift), { identity: true });
    let lastVisible = lift;

    if (showRect && screen) {
      const firstChapter = chapterRects[0] || showRect;
      const first = Math.max(lift + 160, firstChapter.top - height * 0.08);
      const release = Math.max(lift + 55, Math.min(first - height * 0.32, showRect.top - height * 0.54));
      const travel = Math.max(50, first - release);
      const frame = screenBounds();
      // Close-up to wide: pieces leave the identity as a complete object, orbit
      // once through the reserved screen area, then become its actual aperture.
      add(release, "exploded", fixed(frame.x, height * 0.5, unit(heroRect) * 1.04), {
        angle: [0.48, 1.15, -0.2], arc: mobile ? 0.025 : -0.07,
      });
      add(release + travel * 0.42, "helix", fixed(frame.x, height * 0.53, Math.min(frame.scale * 0.7, height * 0.1)), {
        angle: [0.58, 2.15, -0.19], arc: mobile ? -0.025 : 0.045,
      });
      add(first - travel * 0.2, "corners", frame, { live: screenBounds });
      add(first, "frame", frame, { live: screenBounds });

      // Root uses these same marks for the image/caption change. At the exact
      // mark the aperture is open, so the next project arrives between members;
      // both reverse scroll and direct navigation resolve to the same pose.
      chapterMarks = chapterRects.map((r) => r.top - height * 0.35);
      if (!chapterMarks.length) chapterMarks = [showRect.top - height * 0.35];
      chapterMarks.slice(1).forEach((mark, i) => {
        const previous = i ? chapterMarks[i] : first;
        const next = chapterMarks[i + 2] ?? mark + height * 0.75;
        const availableBefore = Math.max(25, mark - previous);
        const availableAfter = Math.max(25, next - mark);
        const opening = Math.min(height * 0.13, availableBefore * 0.26);
        const closing = Math.min(height * 0.16, availableAfter * 0.28);
        add(mark - opening, "frame", frame, { live: screenBounds });
        add(mark, "corners", frame, { live: screenBounds });
        add(mark + closing, "frame", frame, { live: screenBounds });
      });
      const lastChapter = chapterRects.at(-1) || showRect;
      chapterEnd = Math.max(chapterMarks.at(-1) + 1, lastChapter.bottom - height * 0.35);
      lastVisible = Math.max(first + height * 0.22, showRect.bottom - height, chapterEnd - height * 0.22);
      add(lastVisible, "frame", frame, { live: screenBounds });
    }

    // The catalog is a reading surface. Nothing follows its rows or crosses
    // their titles; the sculpture retires completely until a reserved slot.
    const hideAt = Math.max(lastVisible + 60, (catalogRect?.top ?? lastVisible + height) - height * 0.62);
    add(hideAt, "spine", hiddenDock, { transit: true });
    let parkedAt = hideAt;

    if (aboutRect) {
      const arrival = Math.max(parkedAt + 100, aboutRect.y - height * 0.48);
      const prepare = Math.max(parkedAt + 35, Math.min(arrival - height * 0.27, aboutRect.top - height * 0.52));
      add(prepare, "helix", point(aboutRect, prepare, unit(aboutRect) * 0.82), {
        angle: [0.5, 1.35, -0.16],
      });
      add(arrival, "resolved", point(aboutRect, arrival, unit(aboutRect) * 1.1), {
        angle: [0.14, -0.52, -0.04],
      });
      const hold = Math.max(arrival + 60, aboutRect.bottom - height * 0.1);
      add(hold, "resolved", point(aboutRect, hold, unit(aboutRect) * 1.1));
      parkedAt = hold + height * 0.17;
      add(parkedAt, "spine", hiddenDock, { transit: true });
    }

    if (endRect) {
      const finale = Math.max(parkedAt + 100, endRect.y - height * 0.56);
      const prepare = Math.max(parkedAt + 35, finale - height * 0.34);
      add(prepare, "exploded", point(endRect, prepare, unit(endRect) * 0.88), {
        angle: [0.3, 0.7, -0.14],
      });
      add(finale, "resolved", point(endRect, finale, unit(endRect) * 1.08));
      const contact = documentRect(document.querySelector("#contato"));
      const footer = documentRect(document.querySelector(".site-footer"));
      const finish = Math.max(finale + 1, (footer?.bottom ?? contact?.bottom ?? endRect.bottom) - height);
      add(finish, "resolved", point(endRect, finish, unit(endRect) * 1.08));
    }
    keys.sort((a, b) => a.at - b.at);
    // Responsive layouts can collapse two destinations onto the same pixel.
    // Keep the last authored state there, avoiding zero-length transitions.
    keys = keys.filter((key, i) => i === keys.length - 1 || keys[i + 1].at !== key.at);
  }

  function state(scrollY, assemblyProgress = 1, reducedMotion = false) {
    if (!keys.length) measure();
    const y = Math.max(0, finite(scrollY));
    let projectIndex = 0;
    chapterMarks.forEach((mark, i) => { if (y >= mark) projectIndex = i; });
    const chapterStart = chapterMarks[projectIndex] ?? 0;
    const chapterStop = chapterMarks[projectIndex + 1] ?? chapterEnd;
    const chapterProgress = clamp((y - chapterStart) / Math.max(1, chapterStop - chapterStart));
    let index = 0;
    while (index < keys.length - 2 && y >= keys[index + 1].at) index += 1;
    const a = keys[index];
    const b = keys[index + 1] || a;
    const raw = clamp((y - a.at) / Math.max(1, b.at - a.at));
    const p = smooth(raw);
    // Read the sticky target once, shared by the two adjacent keyframes.
    const live = a.live || b.live ? screenBounds() : null;
    const source = a.live ? live : a.bounds;
    const target = b.live ? live : b.bounds;
    const ratio = Math.max(0.1, mix(source.ratio || a.ratio, target.ratio || b.ratio, p));
    const shape = {
      mode: "journey", fromPose: a.pose, toPose: b.pose, morph: p,
      unitScale: Math.max(0.01, mix(source.scale, target.scale, p)),
      frameAspect: ratio, crossSection: mix(a.cross, b.cross, p),
      rotation: a.angle.map((angle, i) => mix(angle, b.angle[i], p)),
      bounds: {
        x: mix(source.x, target.x, p) + Math.sin(raw * Math.PI) * width * (b.arc || 0),
        y: mix(source.y, target.y, p), width, height,
      },
      opacity: a.transit && b.transit ? 0 : a.transit
        ? smooth(clamp((raw - 0.72) / 0.28)) : b.transit
          ? 1 - smooth(clamp(raw / 0.28)) : 1,
      reducedMotion: Boolean(reducedMotion), active: !reducedMotion,
      pointerStrength: a.pose === "resolved" && b.pose === "resolved" ? 1 : 0,
      score: index, projectIndex, chapterProgress,
    };
    if (a.identity && b.identity) {
      shape.fromPose = "exploded";
      shape.toPose = "resolved";
      shape.morph = clamp(finite(assemblyProgress, 1));
    } else if (a.identity && assemblyProgress < 0.5) {
      shape.fromPose = "exploded";
    }
    shape.bounds.y -= Math.max(0, y - keys.at(-1).at);
    if (catalogQuietRange && y >= catalogQuietRange.start && y <= catalogQuietRange.end) {
      shape.opacity = 0;
    }
    const radius = shape.unitScale * Math.max(4.8, 3.06 / ratio + 1);
    shape.active = !reducedMotion && shape.opacity > 0 &&
      shape.bounds.y + radius > 0 && shape.bounds.y - radius < height;
    if (!shape.active) shape.opacity = 0;
    return shape;
  }

  return {
    measure, state,
    get size() { return { width, height }; },
  };
}
