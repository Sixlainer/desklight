import manifest from "./appmeta/manifest.json";

const APP = manifest.id;
const API = `http://${__BUSY_ADDR__}/api`;

const WHITE = "#FFFFFFFF";
const DIM = "#FFFFFF80";
const TRACK = "#FFFFFF24";
const OFF_GLASS = "#3A3A40";
const BASE = "#8A8A92";
const ALERT = "#FF7060FF";

const BAR_X = 17;
const BAR_Y = 11;
const BAR_W = 55;
const BAR_H = 4;

const TICK_MS = 250;
const POLL_EVERY = 8;
const SETTINGS_EVERY = 8;
const SETTINGS_EVERY_LIVE = 20;
const QUIET_MS = 1500;
const OFFLINE_AFTER = 3;

const DEMO_MIN_K = 2200;
const DEMO_MAX_K = 6500;

type Element = Record<string, unknown>;
type Mode = "bright" | "warm";
type Link = "setup" | "connecting" | "live" | "offline" | "denied" | "missing";

interface Light {
  on: boolean;
  level: number;
  kelvin: number;
  minK: number;
  maxK: number;
  tunable: boolean;
  name: string;
}

interface Config {
  url: string;
  token: string;
  entities: string[];
  step: number;
}

const STOPS: [number, number, number, number][] = [
  [2000, 255, 138, 40],
  [2700, 255, 178, 92],
  [4000, 255, 222, 176],
  [5200, 248, 242, 255],
  [6500, 206, 226, 255],
];

function tint(kelvin: number): [number, number, number] {
  if (kelvin <= STOPS[0][0]) return [STOPS[0][1], STOPS[0][2], STOPS[0][3]];
  for (let i = 1; i < STOPS.length; i += 1) {
    const a = STOPS[i - 1];
    const b = STOPS[i];
    if (kelvin <= b[0]) {
      const t = (kelvin - a[0]) / (b[0] - a[0]);
      return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
    }
  }
  const last = STOPS[STOPS.length - 1];
  return [last[1], last[2], last[3]];
}

function hex(rgb: [number, number, number], gain: number): string {
  let out = "#";
  for (const part of rgb) {
    const value = Math.max(0, Math.min(255, Math.round(part * gain)));
    out += (value < 16 ? "0" : "") + value.toString(16).toUpperCase();
  }
  return out;
}

const BULB = [
  "......R......",
  "..R.......R..",
  "....GGGGG....",
  "...GGHHGGG...",
  "r..GHHGGGG..r",
  "...GHGGGGG...",
  "...GGGGGGG...",
  "....GGGGG....",
  "....GGGGG....",
  ".....GGG.....",
  ".....BBB.....",
  ".....BBB.....",
  "......B......",
];

function bulb(light: Light): string {
  const rays = !light.on ? 0 : light.level >= 67 ? 2 : light.level >= 34 ? 1 : 0;
  const rows = BULB.map((row) => {
    let out = row;
    if (rays < 2) out = out.split("R").join(".");
    if (rays < 1) out = out.split("r").join(".");
    return out;
  });
  const color = tint(light.kelvin);
  const gain = 0.3 + (0.7 * light.level) / 100;
  const glass = light.on ? hex(color, gain) : OFF_GLASS;
  const shine = light.on ? hex([255, 255, 255], 0.45 + (0.55 * light.level) / 100) : "#55555C";
  const ray = hex(color, 0.9);
  return [
    "! XPM2",
    "13 13 6 1",
    ". c none",
    `G c ${glass}`,
    `H c ${shine}`,
    `B c ${BASE}`,
    `R c ${ray}`,
    `r c ${ray}`,
  ]
    .concat(rows)
    .join("\n");
}

function text(
  id: string,
  value: string,
  x: number,
  y: number,
  font: string,
  color: string,
  align: string,
): Element {
  return { id, type: "text", text: value, font, color, x, y, align, z_index: 3 };
}

function rect(
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  colors: string[],
  radius: number,
  z: number,
): Element {
  return {
    id,
    type: "rectangle",
    x,
    y,
    width,
    height,
    radius,
    fill: colors.length > 1 ? "gradient_h" : "solid",
    fill_colors: colors,
    border_width: 0,
    z_index: z,
  };
}

function lightFrame(light: Light, mode: Mode): Element[] {
  const elements: Element[] = [{ id: "bulb", type: "xpmbitmap", data: bulb(light), x: 1, y: 1, z_index: 2 }];
  const color = tint(light.kelvin);

  if (!light.on) {
    elements.push(text("value", "OFF", BAR_X, -1, "normal", DIM, "top_left"));
    elements.push(text("mode", "START", 72, 1, "small", DIM, "top_right"));
    elements.push(rect("track", BAR_X, BAR_Y, BAR_W, BAR_H, [TRACK], 2, 1));
    return elements;
  }

  if (mode === "bright") {
    const width = Math.max(2, Math.round((light.level * BAR_W) / 100));
    elements.push(text("value", `${light.level}%`, BAR_X, -1, "normal", WHITE, "top_left"));
    elements.push(text("mode", "BRIGHT", 72, 1, "small", DIM, "top_right"));
    elements.push(rect("track", BAR_X, BAR_Y, BAR_W, BAR_H, [TRACK], 2, 1));
    elements.push(rect("fill", BAR_X, BAR_Y, width, BAR_H, [hex(color, 0.35) + "FF", hex(color, 1) + "FF"], 2, 2));
    return elements;
  }

  const span = Math.max(1, light.maxK - light.minK);
  const at = Math.round(((light.kelvin - light.minK) / span) * (BAR_W - 3));
  elements.push(text("value", `${light.kelvin}K`, BAR_X, -1, "normal", hex(color, 1) + "FF", "top_left"));
  elements.push(text("mode", "WARM", 72, 1, "small", DIM, "top_right"));
  elements.push(
    rect("scale", BAR_X, BAR_Y, BAR_W, BAR_H, [hex(tint(light.minK), 0.8) + "FF", hex(tint(light.maxK), 0.8) + "FF"], 2, 1),
  );
  elements.push(rect("knob", BAR_X + Math.max(0, Math.min(BAR_W - 3, at)), BAR_Y - 1, 3, BAR_H + 2, [WHITE], 1, 3));
  return elements;
}

function noticeFrame(title: string, hint: string, color: string, step: number): Element[] {
  const idle: Light = { on: step % 4 < 2, level: 40, kelvin: 2700, minK: 2200, maxK: 6500, tunable: true, name: "" };
  return [
    { id: "bulb", type: "xpmbitmap", data: bulb(idle), x: 1, y: 1, z_index: 2 },
    text("title", title, BAR_X, -1, "small", color, "top_left"),
    text("hint", hint, BAR_X, 6, "small", DIM, "top_left"),
  ];
}

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function num(value: unknown): number | undefined {
  return typeof value === "number" && value === value ? value : undefined;
}

function readConfig(values: Record<string, unknown>): Config {
  let url = str(values.ha_url);
  while (url.endsWith("/")) url = url.slice(0, -1);
  if (url !== "" && url.indexOf("://") < 0) url = `http://${url}`;
  const entities: string[] = [];
  for (const part of str(values.entity).split(",")) {
    const id = part.trim();
    if (id === "") continue;
    const full = id.indexOf(".") < 0 ? `light.${id}` : id;
    if (entities.indexOf(full) < 0) entities.push(full);
  }
  const step = Number(str(values.step));
  return { url, token: str(values.ha_token), entities, step: step >= 1 && step <= 25 ? step : 5 };
}

function readLight(body: string, previous: Light): Light | null {
  let data: { state?: unknown; attributes?: Record<string, unknown> };
  try {
    data = JSON.parse(body) as typeof data;
  } catch {
    return null;
  }
  const state = str(data.state);
  if (state !== "on" && state !== "off") return null;
  const attrs = data.attributes ?? {};
  const brightness = num(attrs.brightness);
  const minK = num(attrs.min_color_temp_kelvin);
  const maxK = num(attrs.max_color_temp_kelvin);
  const kelvin = num(attrs.color_temp_kelvin);
  const tunable = minK !== undefined && maxK !== undefined && maxK > minK;
  return {
    on: state === "on",
    level: brightness === undefined ? previous.level : Math.max(1, Math.min(100, Math.round((brightness * 100) / 255))),
    kelvin: kelvin === undefined ? previous.kelvin : kelvin,
    minK: tunable ? minK : previous.minK,
    maxK: tunable ? maxK : previous.maxK,
    tunable,
    name: str(attrs.friendly_name) || previous.name,
  };
}

function merge(found: Light[], previous: Light): Light {
  if (found.length === 1) return found[0];
  const lit = found.filter((item) => item.on);
  const tunable = found.filter((item) => item.tunable);
  let level = previous.level;
  if (lit.length > 0) {
    let sum = 0;
    for (const item of lit) sum += item.level;
    level = Math.round(sum / lit.length);
  }
  let minK = previous.minK;
  let maxK = previous.maxK;
  if (tunable.length > 0) {
    minK = Math.max.apply(null, tunable.map((item) => item.minK));
    maxK = Math.min.apply(null, tunable.map((item) => item.maxK));
  }
  const source = lit.filter((item) => item.tunable)[0] ?? tunable[0];
  const kelvin = source ? source.kelvin : previous.kelvin;
  return {
    on: lit.length > 0,
    level,
    kelvin: Math.max(minK, Math.min(maxK, kelvin)),
    minK,
    maxK,
    tunable: tunable.length > 0 && maxK > minK,
    name: `${found.length} lights`,
  };
}

function main(): void {
  let config: Config = { url: "", token: "", entities: [], step: 5 };
  let light: Light = { on: true, level: 60, kelvin: 2700, minK: DEMO_MIN_K, maxK: DEMO_MAX_K, tunable: true, name: "" };
  let link: Link = "connecting";
  let demo = false;
  let mode: Mode = "bright";
  let stopped = false;
  let tick = 0;
  let failures = 0;
  let quietUntil = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  let loading = false;
  let polling = false;
  let sending = false;
  let wantPower: boolean | null = null;
  let wantLevel: number | null = null;
  let wantKelvin: number | null = null;

  let drawing = false;
  let redraw = false;
  let lastFrame = "";
  let lastIds = "";
  let lastNote = "";
  const known: Record<string, Element> = {};

  const report = (err: unknown) =>
    console.error(`${APP}: ${err instanceof Error ? err.message : String(err)}`);

  function configured(): boolean {
    return config.url !== "" && config.token !== "" && config.entities.length > 0;
  }

  function active(): boolean {
    return demo || link === "live";
  }

  function frame(): Element[] {
    if (active()) return lightFrame(light, mode);
    if (link === "setup") return noticeFrame("Set up in", "app settings", WHITE, tick >> 1);
    if (link === "denied") return noticeFrame("Bad token", "OK for demo", ALERT, 0);
    if (link === "missing") return noticeFrame("No such light", "OK for demo", ALERT, 0);
    if (link === "offline") return noticeFrame("No reply", "OK for demo", ALERT, 0);
    return noticeFrame(`Connecting${"...".slice(0, (tick >> 1) % 4)}`, " ", WHITE, tick >> 1);
  }

  function note(): string {
    if (demo) return "Demo";
    if (link === "live") return light.name || config.entities[0];
    if (link === "setup") return "Open the app settings";
    return "Home Assistant";
  }

  async function draw(elements: Element[], caption: string): Promise<void> {
    const next = JSON.stringify(elements);
    if (next === lastFrame && caption === lastNote) return;

    const present: Record<string, boolean> = {};
    for (const element of elements) present[String(element.id)] = true;
    const ids = Object.keys(present).join(",");
    let batch = elements;
    if (ids !== lastIds) {
      batch = elements.concat(
        Object.keys(known)
          .filter((id) => !present[id])
          .map((id) => Object.assign({}, known[id], { x: -300, y: -300 })),
      );
    }
    for (const element of elements) known[String(element.id)] = element;
    if (caption !== lastNote) {
      batch = batch.concat([
        { id: "back_name", type: "text", text: caption, font: "normal", color: WHITE, x: 80, y: 30, align: "center", display: "back" },
        { id: "back_keys", type: "text", text: "START on/off   OK warmth", font: "small", color: WHITE, x: 80, y: 52, align: "center", display: "back" },
      ]);
    }
    const response = await fetch(`${API}/display/draw`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ application_name: APP, priority: 50, elements: batch }),
    });
    await response.text();
    lastIds = ids;
    lastFrame = next;
    lastNote = caption;
  }

  function paint(): void {
    if (stopped) return;
    if (drawing) {
      redraw = true;
      return;
    }
    drawing = true;
    draw(frame(), note())
      .catch(report)
      .then(() => {
        drawing = false;
        if (redraw) {
          redraw = false;
          paint();
        }
      });
  }

  function ask(path: string, body?: string): Promise<{ status: number; body: string }> {
    return fetch(`${config.url}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
      body,
    }).then(
      (response) => response.text().then((value) => ({ status: response.status, body: value })),
      () => ({ status: 0, body: "" }),
    );
  }

  function failed(status: number): void {
    if (status === 401 || status === 403) link = "denied";
    else if (status === 404) link = "missing";
    else {
      failures += 1;
      if (failures >= OFFLINE_AFTER) link = "offline";
    }
  }

  function poll(): void {
    if (polling || sending || demo || !configured()) return;
    polling = true;
    const ids = config.entities;
    const found: Light[] = [];
    let bad = 200;
    const read = (index: number): Promise<void> => {
      if (index >= ids.length) return Promise.resolve();
      return ask(`/api/states/${ids[index]}`).then((reply) => {
        if (reply.status !== 200) {
          bad = reply.status;
          return;
        }
        const item = readLight(reply.body, light);
        if (item) found.push(item);
        return read(index + 1);
      });
    };
    read(0).then(() => {
      polling = false;
      if (stopped || demo || ids !== config.entities) return;
      if (bad !== 200) {
        failed(bad);
        paint();
        return;
      }
      if (found.length === 0) {
        link = "missing";
        paint();
        return;
      }
      const next = merge(found, light);
      failures = 0;
      const pending = wantPower !== null || wantLevel !== null || wantKelvin !== null;
      if (link !== "live" || (!pending && !sending && Date.now() > quietUntil)) light = next;
      link = "live";
      if (!light.tunable) mode = "bright";
      paint();
    });
  }

  function flush(): void {
    if (sending || demo || link !== "live") return;
    if (wantPower === null && wantLevel === null && wantKelvin === null) return;

    let service = "turn_on";
    const data: Record<string, unknown> = { entity_id: config.entities };
    if (wantPower === false) service = "turn_off";
    else {
      if (wantLevel !== null) data.brightness_pct = wantLevel;
      if (wantKelvin !== null) data.color_temp_kelvin = wantKelvin;
    }
    wantPower = null;
    wantLevel = null;
    wantKelvin = null;

    sending = true;
    ask(`/api/services/light/${service}`, JSON.stringify(data)).then((reply) => {
      sending = false;
      if (stopped) return;
      quietUntil = Date.now() + QUIET_MS;
      if (reply.status === 200) failures = 0;
      else {
        failed(reply.status);
        paint();
      }
      flush();
    });
  }

  function touched(): void {
    quietUntil = Date.now() + QUIET_MS;
    paint();
    flush();
  }

  function turn(delta: number): void {
    if (!light.on) {
      if (delta < 0) return;
      light.on = true;
      wantPower = true;
      wantLevel = light.level;
      touched();
      return;
    }
    if (mode === "bright") {
      const next = Math.max(1, Math.min(100, (light.level === 1 && delta > 0 ? 0 : light.level) + delta * config.step));
      if (next === light.level) return;
      light.level = next;
      wantLevel = next;
    } else {
      const span = light.maxK - light.minK;
      const step = Math.max(50, Math.round(span / 20 / 50) * 50);
      const next = Math.max(light.minK, Math.min(light.maxK, light.kelvin + delta * step));
      if (next === light.kelvin) return;
      light.kelvin = next;
      wantKelvin = next;
    }
    touched();
  }

  function toggle(): void {
    light.on = !light.on;
    wantPower = light.on;
    if (light.on) wantLevel = light.level;
    else {
      wantLevel = null;
      wantKelvin = null;
    }
    touched();
  }

  async function loadSettings(): Promise<void> {
    if (loading) return;
    loading = true;
    try {
      const response = await fetch(`${API}/apps/settings?app_id=${APP}`);
      const doc = JSON.parse(await response.text()) as { values?: Record<string, unknown> };
      const next = readConfig(doc.values ?? {});
      const changed = next.url !== config.url || next.token !== config.token || next.entities.join() !== config.entities.join();
      config = next;
      if (!configured()) link = "setup";
      else if (changed || link === "setup") {
        failures = 0;
        link = "connecting";
        demo = false;
        wantPower = null;
        wantLevel = null;
        wantKelvin = null;
      }
    } catch (err) {
      report(err);
    }
    loading = false;
  }

  function cycle(): void {
    timer = undefined;
    if (stopped) return;
    tick += 1;
    const settled = demo || link === "live";
    if (tick % (settled ? SETTINGS_EVERY_LIVE : SETTINGS_EVERY) === 0) void loadSettings().then(paint);
    if (!demo) {
      if (link === "live" ? tick % POLL_EVERY === 0 : tick % POLL_EVERY === 1) poll();
      if (link === "setup" || link === "connecting") paint();
    }
    timer = setTimeout(cycle, TICK_MS);
  }

  void loadSettings().then(() => {
    if (stopped) return;
    paint();
    poll();
    cycle();
  });

  const unbind = listen("input", (event) => {
    if (stopped) return;

    if (event.key === "encoder") {
      if (active()) turn(event.delta);
      return;
    }
    if (event.action !== "short") return;

    if (event.key === "back") {
      stopped = true;
      if (timer !== undefined) clearTimeout(timer);
      setTimeout(unbind, 0);
      return;
    }

    if (!active()) {
      if (event.key === "ok" && link !== "connecting") {
        demo = true;
        paint();
      }
      return;
    }

    if (event.key === "start") toggle();
    else if (event.key === "ok" && light.on && light.tunable) {
      mode = mode === "bright" ? "warm" : "bright";
      paint();
    }
  });
}

main();
