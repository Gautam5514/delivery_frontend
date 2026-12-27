"use client";

import { useEffect, useRef, useState } from "react";

// Water in a container: a WebGL picture of it, and a surface that is simulated, so
// it swings when the level changes and ripples under the pointer. Draws only
// while it is on screen. Without WebGL 2 the water is a plain gradient.

const COLUMNS = 128;
const CLIP_STEP = 4;
const MAX_DPR = 1.5;

const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uSurface;  // height of the water in px, for each column
uniform vec2 uSize;          // px
uniform float uDpr, uTime, uSwell, uBubbles;
out vec4 color;

float surfaceAt(float x) {
  float i = clamp(x / uSize.x, 0.0, 1.0) * ${COLUMNS - 1}.0;
  int a = int(floor(i));
  return mix(texelFetch(uSurface, ivec2(a, 0), 0).r,
             texelFetch(uSurface, ivec2(min(a + 1, ${COLUMNS - 1}), 0), 0).r, fract(i));
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

// The net of light that a moving surface throws into the water.
float caustics(vec2 uv) {
  vec2 p = mod(uv * 6.28318, 6.28318) - 250.0;
  vec2 i = p;
  float c = 1.0;
  for (int n = 0; n < 4; n++) {
    float t = uTime * 0.55 * (1.0 - 3.5 / float(n + 1));
    i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + t) / 0.005), p.y / (cos(i.y + t) / 0.005)));
  }
  c = 1.17 - pow(c / 4.0, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 1.0);
}

float bubbles(vec2 p, float cell, float speed, float seed) {
  p.y -= uTime * speed;
  vec2 id = floor(p / cell);
  float r = hash(id + seed);
  if (r > 0.3) return 0.0;
  float radius = cell * (0.035 + 0.07 * hash(id + seed + 7.0));
  vec2 center = (id + 0.5) * cell;
  center.x += (hash(id + seed + 3.0) - 0.5) * cell * 0.5 + sin(uTime * 1.6 + r * 60.0) * cell * 0.06;
  float d = length(p - center);
  float rim = smoothstep(radius, radius - 1.2, d) * (0.25 + 0.75 * smoothstep(radius * 0.35, radius, d));
  float glint = smoothstep(radius * 0.4, 0.0, length(p - center - radius * vec2(-0.35, 0.35)));
  return rim * 0.55 + glint * 0.8;
}

void main() {
  vec2 p = gl_FragCoord.xy / uDpr;
  float front = surfaceAt(p.x);
  // The far edge of the surface, seen slightly from above.
  float tilt = uSwell * (1.1 + 0.5 * sin(p.x * 0.011 - uTime * 0.9));
  float back = front + tilt + uSwell * 0.45 * sin(p.x * 0.027 + uTime * 1.3);
  float depth = front - p.y;

  float inBack = smoothstep(-0.7, 0.7, back - p.y);
  float inFront = smoothstep(-0.7, 0.7, depth);
  if (inBack <= 0.0 && inFront <= 0.0) { color = vec4(0.0); return; }

  // Top of the water: pale, catching the sky.
  float across = clamp((p.y - front) / max(back - front, 0.5), 0.0, 1.0);
  float shimmer = 0.5 + 0.5 * sin(p.x * 0.06 + uTime * 1.8 + sin(p.x * 0.023 - uTime));
  vec3 top = mix(vec3(0.33, 0.75, 0.95), vec3(0.72, 0.92, 0.99), across * 0.7 + shimmer * 0.3);

  // Body: clear near the surface, deep below.
  float d = clamp(depth / max(uSize.y, 1.0), 0.0, 1.0);
  vec3 body = mix(vec3(0.075, 0.55, 0.86), vec3(0.03, 0.40, 0.76), smoothstep(0.0, 0.35, d));
  body = mix(body, vec3(0.02, 0.24, 0.55), smoothstep(0.3, 1.0, d));

  float scale = clamp(uSize.y * 0.8, 90.0, 260.0);
  vec2 bend = vec2(sin(p.y * 0.03 + uTime * 0.7), cos(p.x * 0.025 + uTime * 0.6)) * 4.0;
  float light = caustics((p + bend) / vec2(scale, scale * 0.8));
  body += vec3(0.42, 0.72, 0.78) * light * 0.36 * exp(-d * 2.6) * smoothstep(0.0, 14.0, depth);

  // Shafts of light from above.
  float x = p.x + depth * 0.45;
  float shaft = pow(0.5 + 0.5 * sin(x * 0.021 + uTime * 0.22), 5.0) + 0.6 * pow(0.5 + 0.5 * sin(x * 0.043 - uTime * 0.31), 7.0);
  body += vec3(0.25, 0.5, 0.55) * shaft * 0.16 * exp(-d * 2.2);

  float rising = bubbles(p, 46.0, 30.0, 1.0) + bubbles(p + 19.0, 27.0, 19.0, 5.0) * 0.7;
  body += vec3(0.75, 0.93, 1.0) * rising * uBubbles * 0.6 * smoothstep(2.0, 16.0, depth);

  // Where water meets glass: a bright line with a soft glow under it.
  body += vec3(0.55, 0.8, 0.85) * exp(-abs(depth - 1.0) * 0.9) * 0.75;
  body += vec3(0.12, 0.3, 0.32) * exp(-max(depth, 0.0) / 9.0) * 0.6;

  float alpha = max(inFront, inBack * 0.8);
  color = vec4(mix(top, body, inFront) * alpha, alpha);
}`;

const compile = (gl) => {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error("Water:", gl.getProgramInfoLog(program));
    return null;
  }
  return program;
};

/**
 * `level` is how full it is, 0 to 1. `children` is text on top: it is shown dark
 * above the surface and white below it, cut exactly along the waves. Fills its
 * parent, which must be positioned; the pointer is followed on the parent.
 * `from` is the level it starts at, so it can rise into view when it appears.
 */
export default function Water({ level, from = level, bubbles = false, children }) {
  const canvasRef = useRef(null);
  const wetRef = useRef(null);
  const target = useRef({ level, bubbles });
  const start = useRef(from);
  const wake = useRef(null);
  const [plain, setPlain] = useState(false);

  useEffect(() => {
    target.current = { level, bubbles };
    wake.current?.();
  }, [level, bubbles]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas.parentElement.parentElement;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");

    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
    const program = gl && compile(gl);
    let uniforms = null;
    let texture = null;
    if (program) {
      gl.useProgram(program);
      uniforms = Object.fromEntries(["uSize", "uDpr", "uTime", "uSwell", "uBubbles"].map((n) => [n, gl.getUniformLocation(program, n)]));
      texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.NEAREST);
      for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
    }

    const heights = new Float32Array(COLUMNS);  // ripples, px
    const speeds = new Float32Array(COLUMNS);
    const surface = new Float32Array(COLUMNS);
    let width = 0, height = 0, dpr = 1;
    let shown = start.current, flow = 0, foam = 0;
    let frame = 0, last = 0, time = 40, visible = false, lost = !program;

    const step = () => {
      // Two passes per frame let waves travel fast without becoming unstable.
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < COLUMNS; i++) {
          const left = heights[Math.max(0, i - 1)], right = heights[Math.min(COLUMNS - 1, i + 1)];
          speeds[i] = (speeds[i] + (left + right - 2 * heights[i]) * 0.22 - heights[i] * 0.0022) * 0.991;
        }
        for (let i = 0; i < COLUMNS; i++) heights[i] += speeds[i];
      }
    };

    /** Push the surface at x (px). Volume stays the same: what goes down there comes up elsewhere. */
    const push = (x, force) => {
      const middle = (x / width) * COLUMNS, spread = Math.max(2.5, COLUMNS * 0.028);
      let sum = 0;
      for (let i = 0; i < COLUMNS; i++) {
        const amount = force * Math.exp(-(((i - middle) / spread) ** 2));
        speeds[i] += amount;
        sum += amount;
      }
      for (let i = 0; i < COLUMNS; i++) speeds[i] -= sum / COLUMNS;
    };

    const draw = (now) => {
      frame = 0;
      if (!width || !height) return;
      const passed = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      const goal = target.current;
      const calm = still.matches;
      if (calm) {
        shown = goal.level;
        heights.fill(0);
        foam = goal.bubbles ? 1 : 0;
      } else {
        time += passed;
        const before = flow;
        flow += ((goal.level - shown) * 9 - flow * 5.2) * passed;
        shown += flow * passed;
        // Water that is poured in or let out swings from side to side.
        const jolt = (flow - before) * height * 0.035;
        for (let i = 0; i < COLUMNS; i++) speeds[i] += jolt * Math.cos((i / COLUMNS) * Math.PI * 2 + time * 0.6);
        foam += ((goal.bubbles ? 1 : 0) - foam) * passed * 2;
        step();
      }

      const swell = Math.min(7, height * 0.022) * Math.min(1, Math.max(0, shown) * 12);
      const wet = wetRef.current; // the text may come and go
      const points = [];
      // Close to full there is less room to swing.
      const limit = height * Math.min(0.24, 0.03 + Math.max(0, 1 - shown) * 1.2);
      for (let i = 0; i < COLUMNS; i++) {
        const x = (i / (COLUMNS - 1)) * width;
        const wave = swell * (
          0.62 * Math.sin(x * 0.0135 + time * 1.25) +
          0.38 * Math.sin(x * 0.0262 - time * 1.7 + 1.3) +
          0.16 * Math.sin(x * 0.061 + time * 2.6)
        );
        // Full means full: at the very top there is no gap left for waves.
        const base = shown * (height + (shown > 0.97 ? swell * 3 : 0));
        surface[i] = shown <= 0.002 ? -20 : base + wave + limit * Math.tanh(heights[i] / limit);
        if (wet && (i % CLIP_STEP === 0 || i === COLUMNS - 1)) points.push(`${x.toFixed(1)}px ${(height - surface[i]).toFixed(1)}px`);
      }
      if (wet) wet.style.clipPath = `polygon(${points.join(",")},${width}px ${height}px,0px ${height}px)`;

      if (!lost) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, COLUMNS, 1, 0, gl.RED, gl.FLOAT, surface);
        gl.uniform2f(uniforms.uSize, width, height);
        gl.uniform1f(uniforms.uDpr, dpr);
        gl.uniform1f(uniforms.uTime, time);
        gl.uniform1f(uniforms.uSwell, swell);
        gl.uniform1f(uniforms.uBubbles, foam);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } else {
        canvas.style.setProperty("--level", `${Math.max(0, height - shown * height)}px`);
      }
      const empty = goal.level === 0 && shown < 0.002 && Math.abs(flow) < 0.002;
      if (!calm && !empty) schedule();
    };
    const schedule = () => {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
    };
    wake.current = schedule;

    const resize = new ResizeObserver(([entry]) => {
      ({ width, height } = entry.contentRect);
      dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      schedule();
    });
    resize.observe(canvas);
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    });
    seen.observe(canvas);

    let lastX = null;
    const follow = (event) => {
      if (!width || still.matches) return;
      const box = canvas.getBoundingClientRect();
      const x = event.clientX - box.left, y = event.clientY - box.top;
      const moved = lastX === null ? 0 : Math.min(40, Math.abs(x - lastX));
      lastX = x;
      // Strongest at the surface, still felt a little way off.
      const near = Math.exp(-(((y - (height - shown * height)) / (height * 0.3)) ** 2));
      if (moved) push(x, -moved * 0.028 * near);
    };
    const leave = () => { lastX = null; };
    const press = (event) => {
      if (still.matches || !width) return;
      push(event.clientX - canvas.getBoundingClientRect().left, -2.2 * Math.min(1, height / 200));
    };
    const onLost = (event) => {
      event.preventDefault();
      lost = true;
      setPlain(true);
    };
    if (!program) setPlain(true);

    host.addEventListener("pointermove", follow);
    host.addEventListener("dragover", follow);
    host.addEventListener("pointerleave", leave);
    host.addEventListener("pointerdown", press);
    canvas.addEventListener("webglcontextlost", onLost);
    document.addEventListener("visibilitychange", schedule);
    still.addEventListener("change", schedule);
    return () => {
      cancelAnimationFrame(frame);
      wake.current = null;
      resize.disconnect();
      seen.disconnect();
      host.removeEventListener("pointermove", follow);
      host.removeEventListener("dragover", follow);
      host.removeEventListener("pointerleave", leave);
      host.removeEventListener("pointerdown", press);
      canvas.removeEventListener("webglcontextlost", onLost);
      document.removeEventListener("visibilitychange", schedule);
      still.removeEventListener("change", schedule);
      if (program) {
        gl.deleteTexture(texture);
        gl.deleteProgram(program);
      }
    };
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0">
      {children && <div className="absolute inset-0 text-zinc-950">{children}</div>}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
        style={plain ? { background: "linear-gradient(#1592dc, #0a4f9e) 0 var(--level, 100%) / 100% 100% no-repeat" } : undefined}
      />
      {children && (
        <div ref={wetRef} aria-hidden="true" className="absolute inset-0 text-white" style={{ clipPath: "inset(100% 0 0 0)" }}>
          {children}
        </div>
      )}
    </div>
  );
}
