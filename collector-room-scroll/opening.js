// The selected lid and its hardware share a pivot in the coordinate system of the case.
export function fitCase(slot, index, description) {
  const model = document.createElement("span");
  model.className = "case-relief";
  model.setAttribute("aria-hidden", "true");
  const cap = document.createElement("span");
  cap.className = "case-cap";
  const assets = [];
  for (const name of ["return", "base", "lid", "seam", "fitting"]) {
    const part = new Image();
    part.alt = "";
    part.draggable = false;
    part.className = "part part-" + name;
    part.src = "../collector-room-light/art/cases/" + index + "-" + name + ".webp";
    if (name === "lid") model.append(cap);
    if (name === "fitting") {
      const [x, y, right, bottom] = description.fitting;
      Object.assign(part.style, {
        left: x * 100 + "%", top: y * 100 + "%",
        width: (right - x) * 100 + "%", height: (bottom - y) * 100 + "%"
      });
    }
    const movesWithLid = name === "lid" || (name === "fitting" && description.fastensLid);
    (movesWithLid ? cap : model).append(part);
    assets.push(part);
  }
  slot.querySelector(".case-object").append(model);
  return {model, assets, seam: description.seam};
}

const clamp = value => Math.max(0, Math.min(1, value));
function ramp(time, from, to) {
  const x = clamp((time - from) / (to - from));
  return x * x * (3 - 2 * x);
}

export function openingFilm({slot, caseArt, reduced, deskReady, cover, finish}) {
  const pan = document.querySelector("#pan");
  const scene = document.querySelector("#architecture");
  const wash = document.querySelector("#exposure");
  const width = pan.clientWidth, height = pan.clientHeight;
  const source = slot.getBoundingClientRect();
  const sceneRect = scene.getBoundingClientRect();
  const x = source.x + source.width * .5, y = source.y + source.height * caseArt.seam;
  const phone = width < 681;
  // The approved shelf fills several aspect ratios. Recover the painted object's
  // proportions as the camera settles, especially on the portrait tablet shelf.
  const correction = (1672 / 941) / (sceneRect.width / sceneRect.height);
  const framing = phone ? .84 : height > width ? .65 : .43;
  const zoomX = Math.max(1, Math.min(width * framing / source.width,
    height * .57 * correction / source.height, 3.85));
  const zoomY = Math.max(1, zoomX / correction);
  const targetX = Math.max(width - sceneRect.right * zoomX,
    Math.min(-sceneRect.left * zoomX, width * .50 - x * zoomX));
  const targetY = Math.max(height - sceneRect.bottom * zoomY,
    Math.min(-sceneRect.top * zoomY, height * (phone ? .43 : .47) - y * zoomY));
  const duration = reduced ? 245 : 1430;
  const start = performance.now();
  let frame = 0, covered = false, stopped = false;
  let coverTime = 0;

  function reset() {
    cancelAnimationFrame(frame);
    slot.classList.remove("in-focus");
    pan.classList.remove("following");
    scene.style.removeProperty("transform");
    pan.style.removeProperty("--shade");
    caseArt.model.removeAttribute("style");
    wash.hidden = true;
    wash.removeAttribute("style");
  }
  function switchScene() {
    if (covered) return;
    covered = true;
    cover();
  }
  function complete() {
    if (stopped) return;
    stopped = true;
    switchScene();
    reset();
    finish();
  }
  function tick(now) {
    const t = clamp((now - start) / duration);
    if (!covered) {
      const push = reduced ? 0 : ramp(t, 0, .405);
      const scaleX = 1 + (zoomX - 1) * push, scaleY = 1 + (zoomY - 1) * push;
      const dx = targetX * push, dy = targetY * push;
      const lift = reduced ? 0 : ramp(t, .30, .575);
      const tx = dx + sceneRect.left * (scaleX - 1), ty = dy + sceneRect.top * (scaleY - 1);
      scene.style.transform = `translate3d(${tx}px,${ty}px,0) scale(${scaleX},${scaleY})`;
      pan.style.setProperty("--shade", .44 * push);
      caseArt.model.style.setProperty("--travel", -lift * 3.8 + "%");
      caseArt.model.style.setProperty("--pitch", -lift * 2.5 + "deg");
      caseArt.model.style.setProperty("--return", ramp(t, .27, .31));
      caseArt.model.style.setProperty("--seam", reduced ? 0 : ramp(t, .355, .50));

      const sx = x * scaleX + dx, sy = y * scaleY + dy;
      const reach = Math.hypot(Math.max(sx, width - sx), Math.max(sy, height - sy));
      const spread = ramp(t, .452, .705);
      const rx = source.width * scaleX * .38 + spread * reach * 1.35;
      const ry = 3 + spread * reach * 1.17;
      wash.style.setProperty("--beam", `translate3d(${sx}px,${sy}px,0) scale(${rx / 256},${ry / 256}) translate(-50%,-50%)`);
    }
    const veil = reduced ? ramp(t, 0, .49) : ramp(t, .55, .728);
    if (!covered && veil === 1 && deskReady()) {
      coverTime = now;
      switchScene();
    }
    // The first presented desk frame is fully covered even after a late animation frame.
    const fade = reduced ? .485 : .246;
    const clear = covered ? ramp((now - coverTime) / duration, .016, .016 + fade) : 0;
    wash.style.setProperty("--halo", reduced ? 0 : ramp(t, .41, .64) * (1 - clear));
    wash.style.setProperty("--field", veil * (1 - clear));
    if (clear === 1) complete();
    else frame = requestAnimationFrame(tick);
  }
  pan.classList.add("following");
  slot.classList.add("in-focus");
  wash.hidden = false;
  tick(start);
  return {skip: complete, cancel() { stopped = true; reset(); }};
}
