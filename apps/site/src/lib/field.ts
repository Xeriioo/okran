/**
 * The sun over the sea of dots, on the GPU. The sea rolls with the same three
 * swells as the app's (`dot-sea.tsx` in @okran/ui); the sun is a halftone disc
 * that goes down behind it. Every dot is one point: its place is worked out in
 * the vertex shader, so a frame costs two draw calls and no upload.
 */

const SEA_ROWS = 46;
/** Dots each side of the middle in a row of sea: enough for a 2560 pixel screen. */
const SEA_REACH = 150;
/** Dots across the sun. */
const SUN_GRID = 96;

const SHARED = `#version 300 es
precision highp float;
uniform vec2 u_size;
uniform float u_ratio;
uniform float u_time;
uniform float u_horizon;
uniform vec3 u_sun; // x, y, radius
uniform vec3 u_pointer; // x, y, strength
out float v_alpha;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
void place(vec2 at, float size) {
  gl_Position = vec4(at.x / u_size.x * 2.0 - 1.0, 1.0 - at.y / u_size.y * 2.0, 0.0, 1.0);
  gl_PointSize = size * u_ratio;
}`;

const SEA = `${SHARED}
in vec2 a_dot; // place from the middle, row

float swell(float across, float row, float t) {
  return sin(across * 0.05 + row * 0.5 - t * 1.1) * 0.6
    + sin(across * 0.021 - row * 0.31 + t * 0.7) * 0.7
    + sin(across * 0.03 + row * 0.2 + t * 0.5) * 0.4;
}

void main() {
  float row = a_dot.y;
  float near = row / ${(SEA_ROWS - 1).toFixed(1)};
  float depth = u_size.y - u_horizon;
  float line = u_horizon + 6.0 + depth * 1.08 * pow(near, 1.75);
  float gap = 7.5 + 24.0 * pow(near, 1.25);
  float x = u_size.x * 0.5 + (a_dot.x + mod(row, 2.0) * 0.5) * gap;
  float wave = swell(a_dot.x * 9.0, row, u_time);

  vec2 away = (vec2(x, line) - u_pointer.xy) * vec2(1.0, 1.8);
  float lift = exp(-dot(away, away) / 14000.0) * u_pointer.z;
  float y = line - (wave + lift * 1.4) * (3.0 + 20.0 * near);

  // The sun's path on the water: wider and more broken the nearer it gets
  float up = clamp((u_horizon + u_sun.z - u_sun.y) / u_sun.z, 0.0, 1.0);
  float width = u_sun.z * (0.34 + near * 0.95);
  float path = exp(-pow((x - u_sun.x) / width, 2.0)) * up;
  float glint = smoothstep(-0.2, 1.3, wave) * (0.45 + 0.55 * hash(a_dot + floor(u_time * 1.6)));

  float light = 0.05 + 0.3 * max(0.0, (wave + 1.2) / 2.6) + lift * 0.22 + path * glint * 0.95;
  v_alpha = min(light, 1.0) * min(1.0, row / 5.0 + 0.3);
  place(vec2(x, y), (1.2 + 1.7 * near) * (1.0 + path * glint * 0.7));
}`;

const SUN = `${SHARED}
in vec2 a_dot; // place on the disc, -1 to 1

void main() {
  float radius = length(a_dot);
  vec2 at = u_sun.xy + a_dot * u_sun.z;
  float cell = 2.0 * u_sun.z / ${SUN_GRID.toFixed(1)};

  // Lit from above, thinning towards the bottom in bands like the logo's rows
  float low = clamp((at.y - (u_horizon - u_sun.z * 1.05)) / (u_sun.z * 1.05), 0.0, 1.0);
  float band = sin(low * 26.0 + u_time * 0.5) * 0.5 + 0.5;
  float grain = hash(floor(a_dot * 48.0) + floor(u_time * 2.0 + hash(a_dot) * 8.0));
  float full = mix(0.94, 0.42, smoothstep(0.25, 1.0, low)) - band * 0.22 * low - grain * 0.1;

  vec2 away = at - u_pointer.xy;
  float push = exp(-dot(away, away) / 5200.0) * u_pointer.z;
  at += normalize(away + 0.001) * push * 16.0;

  float edge = 1.0 - smoothstep(0.965, 1.0, radius);
  // The water line moves a little, so the disc does not end on a ruler
  float line = u_horizon + sin(at.x * 0.035 + u_time) * 2.5;
  v_alpha = edge * step(at.y, line) * (1.0 - push * 0.35);
  place(at, max(1.0, cell * full));
}`;

const PAINT = `#version 300 es
precision mediump float;
uniform vec4 u_color;
in float v_alpha;
out vec4 color;
void main() {
  if (v_alpha < 0.01) discard;
  float alpha = v_alpha * u_color.a;
  color = vec4(u_color.rgb * alpha, alpha);
}`;

export interface FieldState {
  /** Where the water starts, as a share of the height. */
  horizon: number;
  /** The sun's radius in CSS pixels. */
  radius: number;
  /** 0 with the sun up, 1 with it under. */
  set: number;
  /** The middle of the sun, as a share of the width. */
  x: number;
}

function compile(gl: WebGL2RenderingContext, vertex: string) {
  const program = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, PAINT],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) {
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "a_dot");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    return null;
  }
  const at = (name: string) => gl.getUniformLocation(program, name);
  return {
    color: at("u_color"),
    horizon: at("u_horizon"),
    pointer: at("u_pointer"),
    program,
    ratio: at("u_ratio"),
    size: at("u_size"),
    sun: at("u_sun"),
    time: at("u_time"),
  };
}

function upload(gl: WebGL2RenderingContext, dots: number[]) {
  const array = gl.createVertexArray();
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dots), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return { array, count: dots.length / 2 };
}

function seaDots(): number[] {
  const dots: number[] = [];
  for (let row = 0; row < SEA_ROWS; row += 1) {
    for (let place = -SEA_REACH; place <= SEA_REACH; place += 1) {
      dots.push(place, row);
    }
  }
  return dots;
}

function sunDots(): number[] {
  const dots: number[] = [];
  for (let row = 0; row < SUN_GRID; row += 1) {
    for (let column = 0; column < SUN_GRID; column += 1) {
      const x = ((column + 0.5) / SUN_GRID) * 2 - 1;
      const y = ((row + 0.5) / SUN_GRID) * 2 - 1;
      if (Math.hypot(x, y) < 1) {
        dots.push(x, y);
      }
    }
  }
  return dots;
}

/** The element's text colour as numbers, whatever notation the theme uses. */
function inkOf(element: Element): [number, number, number] {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d");
  if (!context) {
    return [1, 1, 1];
  }
  context.fillStyle = getComputedStyle(element).color;
  context.fillRect(0, 0, 1, 1);
  const [r = 255, g = 255, b = 255] = context.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}

/**
 * Draws into `canvas` until it leaves the page. `read` is asked on every frame
 * where the sun is. Returns false when the browser has no WebGL2.
 */
export function startField(
  canvas: HTMLCanvasElement,
  read: (size: { height: number; width: number }) => FieldState
): boolean {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    powerPreference: "low-power",
  });
  const sea = gl && compile(gl, SEA);
  const sun = gl && compile(gl, SUN);
  if (!(gl && sea && sun)) {
    return false;
  }
  const seaPoints = upload(gl, seaDots());
  const sunPoints = upload(gl, sunDots());
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let ink = inkOf(canvas);
  let request = 0;
  let visible = false;
  let last = 0;
  let clock = 12;
  let shown: number | null = null;
  const pointer = { goal: 0, strength: 0, x: 0, y: 0 };

  const frame = (now: number) => {
    request = visible ? requestAnimationFrame(frame) : 0;
    const step = Math.min((now - last) / 1000, 0.1);
    last = now;
    const { clientHeight: height, clientWidth: width } = canvas;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const [columns, rows] = [
      Math.round(width * ratio),
      Math.round(height * ratio),
    ];
    if (canvas.width !== columns || canvas.height !== rows) {
      canvas.width = columns;
      canvas.height = rows;
    }
    const state = read({ height, width });
    clock += still.matches ? 0 : step;
    // Rises on arrival, then follows the page closely
    shown ??= still.matches ? state.set : 1.05;
    shown += (state.set - shown) * (1 - Math.exp(-step * 4.5));
    pointer.strength +=
      (pointer.goal - pointer.strength) * (1 - Math.exp(-step * 5));

    // Whole pixels for each dot of the sun, or its grid beats against the screen's
    const snap = (value: number) => Math.round(value * ratio) / ratio;
    const radius =
      (Math.max(1 / ratio, snap((2 * state.radius) / SUN_GRID)) * SUN_GRID) / 2;
    const horizon = height * state.horizon;
    const middle = snap(horizon - radius * 0.3 + shown * radius * 1.36);
    gl.viewport(0, 0, columns, rows);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const [look, points] of [
      [sun, sunPoints],
      [sea, seaPoints],
    ] as const) {
      gl.useProgram(look.program);
      gl.uniform2f(look.size, width, height);
      gl.uniform1f(look.ratio, ratio);
      gl.uniform1f(look.time, clock);
      gl.uniform1f(look.horizon, horizon);
      gl.uniform3f(look.sun, snap(width * state.x), middle, radius);
      gl.uniform3f(look.pointer, pointer.x, pointer.y, pointer.strength);
      gl.uniform4f(look.color, ...ink, 1);
      gl.bindVertexArray(points.array);
      gl.drawArrays(gl.POINTS, 0, points.count);
    }
  };

  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true;
    if (visible && request === 0) {
      last = performance.now();
      request = requestAnimationFrame(frame);
    }
  }).observe(canvas);
  new MutationObserver(() => {
    ink = inkOf(canvas);
  }).observe(document.documentElement, { attributeFilter: ["class"] });
  addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType === "touch" || still.matches) {
        return;
      }
      const box = canvas.getBoundingClientRect();
      pointer.x = event.clientX - box.left;
      pointer.y = event.clientY - box.top;
      pointer.goal = pointer.y > 0 && pointer.y < box.height ? 1 : 0;
    },
    { passive: true }
  );
  return true;
}
