const $ = id => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (t, a, b) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * x * (x * (6 * x - 15) + 10); };

const pointer = { x: -9999, y: -9999, sx: 0, sy: 0 };

// Gmail's web composer is reported to land on the inbox on phones, so a touch screen hands off to the device's mail app instead.
if (!matchMedia('(hover: hover)').matches) {
  const mail = document.querySelector('#contact a');
  mail.href = 'mailto:harshalj.2108@gmail.com';
  mail.removeAttribute('target');
}

/* The cat turns its head to watch the cursor, and swats at it when it comes too close. */
const cat = { tilt: 0, ex: 0, blink: 3 };
// The cat is fixed to the corner, so its box only changes with the window. Reading it every frame forced a style flush of the whole scene.
let catBox = $('cat').getBoundingClientRect();
addEventListener('resize', () => { catBox = $('cat').getBoundingClientRect(); });
function drawCat(t) {
  const r = catBox;
  const dx = pointer.x > -9000 ? pointer.x - (r.left + r.width / 2) : 0;
  const dy = pointer.x > -9000 ? pointer.y - (r.top + r.height / 2) : 0;
  const k = still ? 1 : .08;
  cat.tilt = lerp(cat.tilt, clamp(dx / innerWidth * 34, -14, 14) + clamp(dy / innerHeight * 8, -5, 5) * -Math.sign(dx || 1), k);
  cat.ex = lerp(cat.ex, clamp(dx / 60, -2.6, 2.6), still ? 1 : .15);
  $('catHead').setAttribute('transform', `rotate(${cat.tilt.toFixed(2)} 26 33)`);
  $('catEyes').setAttribute('transform', `translate(${cat.ex.toFixed(2)} 0)`);
  if (t > cat.blink) cat.blink = t + 2.5 + Math.random() * 4;
  $('catEyes').setAttribute('visibility', t > cat.blink - .12 ? 'hidden' : 'visible');
}

function track(e) {
  pointer.x = e.clientX; pointer.y = e.clientY;
  if (still) return drawCat(performance.now() / 1000);
  const r = catBox;
  if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) $('catPaw').classList.add('swat');
}
// Clearing the class lets a cursor that keeps moving on the cat set off another swat.
$('catPaw').addEventListener('animationend', () => $('catPaw').classList.remove('swat'));
addEventListener('pointermove', track, { passive: true });
addEventListener('pointerdown', track, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { pointer.x = pointer.y = -9999; if (still) drawCat(performance.now() / 1000); });

if (still) drawCat(0);
else {
  const TABLE_TOP = -110, TABLE_Z = -1000;
  // The second room is turned to face the left wall's doorway, which is at world x = -800, z = -850.
  const fromRoom2 = (x, y, z, pitch) => [-800 + z, y, -850 - x, pitch, -90];
  // The third room faces the same way as the world, with its entrance at the second room's right-hand door.
  const fromRoom3 = (x, y, z, pitch = 0, yaw = 0) => [-1800 + x, y, -1650 + z, pitch, yaw];
  const place = (id, s) => { $(id).style.transform = s; };
  const canHover = matchMedia('(hover: hover)').matches;
  const pages = [...document.querySelectorAll('.page')], stops = [...document.querySelectorAll('#plan a')];

  let keys = [], T = {}, sceneScroll = 1, lastWidth = 0, PERSPECTIVE = 1000, dealt = [], dealtNow = -1, here = null;

  /* Everything that needs a layout read happens here, on load and resize, never inside a frame. */
  function measure() {
    const vw = document.documentElement.clientWidth, vh = innerHeight, table = $('table');
    // A wider lens on narrow screens, so the camera can frame a tapestry without backing out of the room.
    PERSPECTIVE = clamp(vw * 1.5, 560, 1000);
    $('stage').style.perspective = PERSPECTIVE + 'px';
    const W = table.offsetWidth, H = table.offsetHeight;
    const s = 560 / W, Tw = W * s, Hw = H * s;
    lastWidth = vw;
    place('table', `translate3d(${-Tw / 2}px, ${TABLE_TOP}px, ${TABLE_Z - Hw / 2}px) rotateX(90deg) scale(${s})`);
    $('edge').style.width = Tw + 'px';
    place('edge', `translate3d(${-Tw / 2}px, ${TABLE_TOP}px, ${TABLE_Z + Hw / 2}px)`);
    const shadow = $('shadow');
    shadow.style.width = Tw + 50 + 'px'; shadow.style.height = Hw + 60 + 'px';
    place('shadow', `translate3d(${-Tw / 2 - 12}px, -1px, ${TABLE_Z - Hw / 2 - 18}px) rotateX(90deg)`);
    const inset = Math.min(38, Tw * .08), legY = TABLE_TOP + 18, near = TABLE_Z + Hw / 2 - inset, far = TABLE_Z - Hw / 2 + inset;
    place('leg1', `translate3d(${-Tw / 2 + inset}px, ${legY}px, ${near}px)`);
    place('leg2', `translate3d(${Tw / 2 - inset - 44}px, ${legY}px, ${near}px)`);
    place('leg3', `translate3d(${-Tw / 2 + inset}px, ${legY}px, ${far}px)`);
    place('leg4', `translate3d(${Tw / 2 - inset - 44}px, ${legY}px, ${far}px)`);
    place('leg5', `translate3d(${-Tw / 2 + inset + 44}px, ${legY}px, ${near}px) rotateY(90deg)`);
    place('leg6', `translate3d(${Tw / 2 - inset - 44}px, ${legY}px, ${near - 44}px) rotateY(-90deg)`);

    // The camera stops where the whole table just fits; an open page then shows at full size, up to the screen's limit.
    const onScreen = Math.min((vw - 16) / W, (vh - 64) / H, 1);
    table.style.setProperty('--read', Math.min(1, vw * .94 / 368, vh * .94 / 520) / onScreen);
    // A page's 19.5px text under 9px on screen can't be read on the table, so scrolling brings each page up in turn.
    dealt = onScreen * 19.5 < 9 ? pages : [];
    $('read').textContent = dealt.length ? 'Keep scrolling to read each page.' : canHover ? 'Click a page to read it.' : 'Tap a page to read it.';
    const fit = Math.min(vw / 720, vh / 1000, 1.1);
    // On a tall screen the gate moves up, so the view fills with gravel rather than empty sky.
    const y0 = Math.max(-430, -960 + vh / (2 * fit));
    // The wall is 1696 away from the entrance; each stop backs off until its tapestry fits the screen.
    const WALL = -1695, narrow = vw < 900, wallStop = (x, y, k) => [x, y, WALL + PERSPECTIVE / k, 0, 0];
    const about = narrow ? wallStop(-210, -345, Math.min(vw * .94 / 640, vh * .85 / 560)) : wallStop(-10, -345, Math.min(vw * .94 / 1080, vh * .9 / 600));
    // On a wide screen, stand two steps (160 each, for an eye height of 345) back from the tight fit, but never back through the door.
    if (!narrow) about[2] = Math.min(about[2] + 320, -60);
    const education = wallStop(340, -405, Math.min(vw * .92 / 340, vh * .85 / 440));
    const turned = [150, -345, -850, 0, -90];
    const atTableTop = fromRoom2(0, TABLE_TOP - PERSPECTIVE * s / onScreen, TABLE_Z, 90);
    // Standing over the table, a right turn puts the camera square to the swing door.
    const facingDoor = [-1800, -345, -850, 0, 0];
    // A wide screen frames the whole skills wall; a narrow one frames a few columns and travels along it.
    const skillsK = narrow ? Math.min(vw * .94 / 300, vh * .9 / 560) : Math.min(vw * .94 / 1180, vh * .9 / 560);
    const skillsStop = x => fromRoom3(x, -339, WALL + PERSPECTIVE / skillsK);
    // The profiles hang on the third room's left wall, centred along it; the camera backs away until they fit.
    const profiles = $('profiles'), profilesW = profiles.offsetWidth;
    place('profiles', `translate3d(-796px, ${narrow ? -600 : -590}px, ${-850 + profilesW / 2}px) rotateY(90deg)`);
    const profilesK = narrow ? Math.min(vw * .92 / 380, vh * .88 / 570) : Math.min(vw * .92 / 1080, vh * .88 / 450);
    const profilesStop = fromRoom3(-796 + PERSPECTIVE / profilesK, narrow ? -327 : -392, -850, 0, -90);
    // From there the camera tilts straight up, sinking towards the floor until the ceiling panel fits. On a very
    // short screen the floor stops it first, so the panel itself shrinks to fit. It's turned to read from the left-facing view.
    const contact = $('contact'), panelW = contact.offsetWidth, panelH = contact.offsetHeight;
    const panelK = Math.min(vw * .92 / panelW, vh * .86 / panelH), toCeiling = Math.min(PERSPECTIVE / panelK, 740), panelFit = panelK * toCeiling / PERSPECTIVE;
    place('contact', `translate3d(${panelH * panelFit / 2}px, -798px, ${-850 + panelW * panelFit / 2}px) rotateY(90deg) rotateX(-90deg) scale(${panelFit})`);
    // Each row: how much scrolling leads to this position (in screen heights), the position, and whether the camera rests there.
    const path = [
      [0, [0, y0, PERSPECTIVE / fit, 0, 0], 'gate'],
      [1.1, [0, -380, 560, 0, 0], 'doors'],
      [.55, [0, -345, -60, 0, 0], 'through'],
      [.6, about, 'read', true],
      [.5, about, 'readAbout', true],
      ...(narrow ? [[.4, education, 'edu', true], [.4, education, 'eduEnd', true]] : []),
      [.7, turned, 'turned', true],
      [.6, turned, 'slid', true],
      [.5, fromRoom2(0, -345, -30, 2), 'passed'],
      [.45, fromRoom2(0, -360, -330, 12), 'inside'],
      [.55, fromRoom2(0, Math.max(-700, -110 - PERSPECTIVE * s * 1.25), -850, 62), 'rise'],
      [.55, atTableTop, 'table', true],
      [.7 + dealt.length * .5, atTableTop, 'tableEnd', true],
      [.65, fromRoom2(0, -345, TABLE_Z, 0), 'upright', true],
      [.7, facingDoor, 'facing', true],
      [.6, facingDoor, 'swung', true],
      [.5, fromRoom3(0, -345, -30), 'passed2'],
      [.55, skillsStop(narrow ? -440 : 0), 'skills', true],
      ...(narrow ? [[1.6, skillsStop(440), 'skillsFar', true]] : []),
      [.5, skillsStop(narrow ? 440 : 0), 'skillsEnd', true],
      [.8, profilesStop, 'profiles', true],
      [.5, profilesStop, 'profilesEnd', true],
      [.95, fromRoom3(0, -798 + toCeiling, -850, -90, -90), 'contact', true],
      // Room to rest, because a phone's collapsing address bar can stop the scroll just short of the end.
      [.3, fromRoom3(0, -798 + toCeiling, -850, -90, -90), 'contactEnd', true],
    ];
    const total = path.reduce((sum, row) => sum + row[0], 0);
    let at = 0;
    T = {};
    keys = path.map(([dist, pos, name, rest]) => { at += dist / total; T[name] = at; return [at, ...pos, rest]; });
    // The camera is still between these pairs, so the words on the wall can render at their true size.
    T.rests = [[T.read, T.readAbout], ...(narrow ? [[T.edu, T.eduEnd]] : []), [narrow ? T.skillsFar : T.skills, T.skillsEnd], [T.profiles, T.profilesEnd], [T.contact, 1]];
    T.readEnd = narrow ? T.eduEnd : T.readAbout;
    sceneScroll = Math.round(vh * total);
    $('track').style.height = sceneScroll + vh + 'px';
    dirty = true;
  }

  /* One smooth curve through the camera positions. It only comes to rest where the path says to. */
  function camAt(t, out) {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1], dt = b[0] - a[0], u = clamp((t - a[0]) / dt, 0, 1);
    const u2 = u * u, u3 = u2 * u;
    for (let c = 1; c < 6; c++) {
      const prev = keys[i - 1], next = keys[i + 2];
      const m0 = prev && !a[6] ? (b[c] - prev[c]) / (b[0] - prev[0]) : 0;
      const m1 = next && !b[6] ? (next[c] - a[c]) / (next[0] - a[0]) : 0;
      out[c - 1] = (2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * dt * m0 + (-2 * u3 + 3 * u2) * b[c] + (u3 - u2) * dt * m1;
    }
    return out;
  }

  const gateParts = [...document.querySelectorAll('.gate')];
  const firstRoom = [...document.querySelectorAll('.one')];
  const tapestries = [...document.querySelectorAll('.tapestry, #skills, #profiles')];
  const upperRoom = ['ceiling', 'back', 'left', 'right', 'hanging', 'swing'].map($);
  let gateShown = true, oneShown = true, roomShown = true, twoShown = true, threeShown = true, sharp = false;
  const show = (els, on) => { for (const el of els) el.style.visibility = on ? '' : 'hidden'; };

  let dirty = true, smooth = scrollY, lastFrame = performance.now(), tick = 0, roomsReady = false;
  const cam = [0, 0, 0, 0, 0];

  function draw() {
    const prog = clamp(smooth / sceneScroll, 0, 1), z = camAt(prog, cam)[2];
    // The cursor shifts the view slightly, but not while reading a wall or looking down at the table.
    const calm = (a, b, c, d) => 1 - ease(prog, a, b) * (1 - ease(prog, c, d));
    const sway = calm(T.through, T.read, T.readEnd, T.turned) * calm(T.inside, T.rise, T.tableEnd, T.upright) * calm(T.passed2, T.skills, 2, 3);
    const yaw = pointer.sx * 1.5 * sway, tip = pointer.sy * .8 * sway;
    $('camera').style.transform = `translateZ(${PERSPECTIVE}px) rotateX(${-cam[3] + tip}deg) rotateY(${cam[4] + yaw}deg) translate3d(${-cam[0]}px, ${-cam[1]}px, ${-z}px)`;
    const open = 3 * ease(prog, 0, T.doors * .13) + 99 * ease(prog, T.doors * .09, T.doors);
    place('door-left', `translate3d(-310px, -610px, 0) rotateY(${open}deg) scale(.5)`);
    place('door-right', `translate3d(310px, -610px, 0) rotateY(${-open}deg) translateX(-310px) scale(.5)`);
    // The sliding doors part once the camera has nearly finished turning to face them.
    const slid = 360 * ease(prog, T.turned - (T.slid - T.turned) * .15, T.slid);
    place('slide-near', `translate3d(-796px, -628px, ${-490 + slid}px) rotateY(90deg)`);
    place('slide-far', `translate3d(-796px, -628px, ${-850 - slid}px) rotateY(90deg)`);
    // The swing door hinges on its far edge and opens away from the camera, with the same small unlatch as the gate.
    const gap = T.swung - T.facing, swung = 3 * ease(prog, T.facing - gap * .2, T.facing + gap * .1) + 99 * ease(prog, T.facing, T.swung);
    place('swing', `translate3d(801px, -628px, -1200px) rotateY(${-90 + swung}deg)`);
    $('hint').style.opacity = 1 - ease(prog, 0, T.doors * .2);
    // Whatever is behind a wall still costs the graphics card, so each part only exists while it can be seen.
    // The second room appears while the camera rests at the tapestries, where preparing it can't show as a stutter.
    const wantGate = z > -40, wantOne = prog < T.inside, wantTwo = prog >= T.read && prog < T.passed2, wantThree = prog >= T.table;
    const wantRoom = prog < T.rise + (T.table - T.rise) * .56 || prog > T.tableEnd;
    if (wantGate !== gateShown) show(gateParts, gateShown = wantGate);
    if (wantOne !== oneShown) show(firstRoom, oneShown = wantOne);
    if (wantTwo !== twoShown) show([$('room2')], twoShown = wantTwo);
    if (wantThree !== threeShown) show([$('room3')], threeShown = wantThree);
    if (wantRoom !== roomShown) show(upperRoom, roomShown = wantRoom);
    const still = T.rests.some(([a, b]) => prog >= a && prog <= b);
    if (still !== sharp) { sharp = still; for (const el of tapestries) el.classList.toggle('sharp', still); }
    $('read').style.opacity = opened ? 0 : ease(prog, T.table - .015, T.table) * (1 - ease(prog, T.tableEnd, T.tableEnd + .015));
    // Scrolling away closes a page, but not while the keyboard is still travelling to the table.
    if (openPage && (scrollY < T.table * sceneScroll - 2 || scrollY > T.tableEnd * sceneScroll + 2)) setOpen(null);
    // Once the camera stops, the table can re-render its text at the size it's actually shown.
    const stopped = prog >= T.table && prog <= T.tableEnd;
    if (stopped !== arrived) $('table').classList.toggle('arrived', arrived = stopped);
    const dealing = dealt.length && stopped ? Math.floor((prog - T.table) / (T.tableEnd - T.table) * (dealt.length + 1) - .5) : -1;
    if (dealing !== dealtNow) { dealtNow = dealing; setOpen(dealt[dealing] ?? null); }
    const reached = stops.findLast(a => prog >= T[a.dataset.at]);
    if (reached !== here) { here?.removeAttribute('aria-current'); reached?.setAttribute('aria-current', 'location'); here = reached; }
    // A resting cursor must not set off a page's hover while the table moves past it mid-flight.
    const near = prog > T.table - .01 && prog < T.tableEnd + .01;
    if (near !== atTable) $('table').classList.toggle('at', atTable = near);
  }

  let openPage = null, opened = false, arrived = false, atTable = false;
  function setOpen(page) {
    openPage?.classList.remove('open');
    openPage = page;
    page?.classList.add('open');
    $('table').classList.toggle('reading', !!page);
    if (page) { opened = true; dirty = true; }
  }

  function frame(now) {
    const dt = Math.min((now - lastFrame) / 1000, .05), t = now / 1000;
    lastFrame = now;
    // Frame-rate independent damping: a notched wheel glides rather than jumps. Until the rooms are ready the camera
    // holds at the gate, then glides to wherever the page has been scrolled.
    const y = roomsReady ? scrollY : 0, gap = y - smooth;
    if (Math.abs(gap) > .04) { smooth += gap * (1 - Math.exp(-dt * 7)); dirty = true; }
    else if (gap) { smooth = y; dirty = true; }
    if (canHover && pointer.x > -9000) {
      const gx = pointer.x / innerWidth - .5, gy = pointer.y / innerHeight - .5, k = 1 - Math.exp(-dt * 3.2);
      if (Math.abs(gx - pointer.sx) + Math.abs(gy - pointer.sy) > .0005) { pointer.sx += (gx - pointer.sx) * k; pointer.sy += (gy - pointer.sy) * k; dirty = true; }
    }
    if (dirty) { draw(); dirty = false; }
    const swing = (Math.sin(t * .8) * 1.1 + pointer.sx * 1.4).toFixed(2);
    // A slow sway doesn't need a touch screen's every frame; every other one keeps the compositor and battery calmer.
    if (canHover || ++tick % 2) {
      if (oneShown) $('hanging1').style.transform = `translate3d(520px, -800px, -560px) rotateZ(${swing}deg)`;
      else if (roomShown) $('hanging').style.transform = `translate3d(-560px, -800px, -760px) rotateZ(${swing}deg)`;
    }
    drawCat(t);
    requestAnimationFrame(frame);
  }

  addEventListener('click', e => {
    if (!atTable) return;
    const page = e.target.closest('.page');
    if (!page) return setOpen(null);
    // A mouse can click a link straight off the table; on a touch screen the first tap only opens the page.
    if (e.target.closest('a')) { if (!canHover && page !== openPage) { e.preventDefault(); setOpen(page); } return; }
    setOpen(page === openPage ? null : page);
  });

  // Keyboard: tabbing onto a page travels to the table and opens that page.
  addEventListener('focusin', e => {
    const page = e.target.closest?.('.page');
    if (page && e.target.matches(':focus-visible')) {
      const slot = dealt.length ? (T.tableEnd - T.table) * (dealt.indexOf(page) + 1) / (dealt.length + 1) : 0;
      scrollTo(0, Math.ceil((T.table + slot) * sceneScroll));
      setOpen(page);
    }
    else if (!page) setOpen(null);
    if (e.target.closest?.('#about') && e.target.matches(':focus-visible')) scrollTo(0, T.read * sceneScroll);
    if (e.target.closest?.('#profiles') && e.target.matches(':focus-visible')) scrollTo(0, Math.ceil(T.profiles * sceneScroll));
    if (e.target.closest?.('#contact') && e.target.matches(':focus-visible')) scrollTo(0, sceneScroll);
  });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') setOpen(null);
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.page')) { e.preventDefault(); setOpen(e.target === openPage ? null : e.target); }
  });

  // The floor plan fades the view out, lands on the stop, and fades back in, rather than racing through every room.
  $('plan').addEventListener('click', e => {
    const stop = e.target.closest('a');
    if (!stop) return;
    e.preventDefault();
    $('plan').hidePopover?.();
    document.documentElement.classList.add('jumping');
    setTimeout(async () => {
      await rooms;
      const y = Math.ceil((T[stop.dataset.at] ?? T.read) * sceneScroll);
      scrollTo(0, y);
      smooth = y;
      dirty = true;
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      document.documentElement.classList.remove('jumping');
    }, 220);
  });

  addEventListener('resize', () => {
    // Phone address bars resize the window on every scroll; only a real width change matters.
    if (canHover || document.documentElement.clientWidth !== lastWidth) measure();
  });

  measure();
  place('hanging1', 'translate3d(520px, -800px, -560px)');
  place('hanging', 'translate3d(-560px, -800px, -760px)');
  smooth = scrollY;
  // The cover lifts as soon as the gate can be drawn. The rest keeps loading behind the shut doors, which open once
  // every image is decoded. Measured with tools/frames.mjs, first sight of a decoded room no longer stutters,
  // so the camera no longer visits every position behind the cover first.
  const decoded = imgs => Promise.all(imgs.map(i => i.decode().catch(() => {})));
  const gateImgs = [...document.querySelectorAll('img.gate, #front img')];
  const rooms = decoded([...document.images].filter(i => !gateImgs.includes(i))).then(() => {
    roomsReady = true;
    dirty = true;
    document.documentElement.classList.add('rooms');
  });
  // A reload part-way along the route starts there, so it waits for the rooms rather than flying past them.
  Promise.all([decoded(gateImgs), document.fonts.ready, scrollY > 2 && rooms]).then(async () => {
    measure();
    smooth = roomsReady ? scrollY : 0;
    draw();
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    document.documentElement.classList.add('ready');
    lastFrame = performance.now();
    requestAnimationFrame(frame);
  });
}
