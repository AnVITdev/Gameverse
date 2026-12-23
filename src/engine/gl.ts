// WebGL post-processing layer on top of the 2D game canvas.
// GLSL passes: bright pass -> soft bloom blur -> final grade (RGB split, scanlines,
// heat shimmer, CRT curve, VHS glitch, film grain, vignette, flash).
// If WebGL is missing, the layer stays off and the 2D canvas shows as before.
import type { Stage } from './core';

export interface PostStyle {
  bloom?: number; // bloom strength (0 = off)
  thr?: number; // brightness threshold for bloom
  chroma?: number; // RGB split
  scan?: number; // scanlines
  grain?: number; // film grain
  vig?: number; // extra vignette
  curve?: number; // CRT screen curve
  heat?: number; // heat shimmer
  glitch?: number; // horizontal VHS tearing
  flash?: number; // white flash
  sat?: number; // saturation (1 = as drawn)
  con?: number; // contrast (1 = as drawn)
  tint?: [number, number, number];
  zoom?: number;
}

export interface PostFX {
  readonly on: boolean;
  set(p: Partial<PostStyle>): void;
  render(t: number, extra?: Partial<PostStyle>): void;
  dispose(): void;
}

const VS = 'attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}';

const FS_BRIGHT = `precision mediump float;varying vec2 v;uniform sampler2D uT;uniform float uThr;
void main(){vec3 c=texture2D(uT,v).rgb;float l=max(c.r,max(c.g,c.b));float k=smoothstep(uThr,uThr+.25,l);gl_FragColor=vec4(c*k,1.);}`;

const FS_BLUR = `precision mediump float;varying vec2 v;uniform sampler2D uT;uniform vec2 uDir;
void main(){vec3 s=texture2D(uT,v).rgb*.227;
s+=(texture2D(uT,v+uDir*1.385).rgb+texture2D(uT,v-uDir*1.385).rgb)*.316;
s+=(texture2D(uT,v+uDir*3.231).rgb+texture2D(uT,v-uDir*3.231).rgb)*.070;
gl_FragColor=vec4(s,1.);}`;

const FS_FINAL = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v;
uniform sampler2D uSrc,uBloom;
uniform vec2 uRes;
uniform float uT,uBloomA,uChroma,uScan,uGrain,uVig,uCurve,uHeat,uGlitch,uFlash,uSat,uCon,uZoom;
uniform vec3 uTint;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  vec2 uv=(v-.5)/uZoom+.5;
  vec2 c=uv*2.-1.;
  c*=1.+uCurve*c.yx*c.yx;
  uv=c*.5+.5;
  float tq=floor(uT*16.);
  float band=step(1.-uGlitch*.3,h(vec2(floor(uv.y*36.),tq)));
  uv.x+=band*(h(vec2(floor(uv.y*80.),tq+7.))-.5)*.085*uGlitch;
  uv+=vec2(sin(uv.y*44.+uT*6.5),cos(uv.x*36.+uT*4.7))*.0016*uHeat;
  float ok=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
  vec2 d=uv-.5;
  vec2 ca=d*(uChroma*(.0022+dot(d,d)*.013));
  vec3 col=vec3(texture2D(uSrc,uv+ca).r,texture2D(uSrc,uv).g,texture2D(uSrc,uv-ca).b)*ok;
  col+=texture2D(uBloom,uv).rgb*ok*uBloomA;
  col*=1.-uScan*(.5+.5*sin(uv.y*uRes.y*3.14159265));
  col*=uTint;
  float lum=dot(col,vec3(.299,.587,.114));
  col=mix(vec3(lum),col,uSat);
  col=(col-.5)*uCon+.5;
  col*=1.-uVig*smoothstep(.3,.95,length(c)*1.12);
  col+=(h(uv*uRes+fract(uT)*91.)-.5)*uGrain;
  col+=uFlash;
  gl_FragColor=vec4(clamp(col,0.,1.),1.);
}`;

const DEF: Required<PostStyle> = {
  bloom: 0.5,
  thr: 0.62,
  chroma: 0.3,
  scan: 0.03,
  grain: 0.04,
  vig: 0.2,
  curve: 0,
  heat: 0,
  glitch: 0,
  flash: 0,
  sat: 1.08,
  con: 1.04,
  tint: [1, 1, 1],
  zoom: 1,
};

interface Prog {
  p: WebGLProgram;
  a: number;
  u: Record<string, WebGLUniformLocation | null>;
}

export function postFX(st: Stage, style: PostStyle = {}): PostFX {
  const base: Required<PostStyle> = { ...DEF, ...style };
  const glc = document.createElement('canvas');
  glc.className = 'g-canvas g-gl';
  glc.width = st.w;
  glc.height = st.h;

  let gl: WebGLRenderingContext | null = null;
  try {
    gl = (glc.getContext('webgl2') || glc.getContext('webgl')) as WebGLRenderingContext | null;
  } catch {
    gl = null;
  }

  const noop: PostFX = {
    on: false,
    set(p) {
      Object.assign(base, p);
    },
    render() {},
    dispose() {
      glc.remove();
    },
  };
  if (!gl) return noop;

  const G = gl;
  const compile = (type: number, src: string) => {
    const s = G.createShader(type);
    if (!s) return null;
    G.shaderSource(s, src);
    G.compileShader(s);
    if (!G.getShaderParameter(s, G.COMPILE_STATUS)) {
      G.deleteShader(s);
      return null;
    }
    return s;
  };
  const makeProg = (fs: string): Prog | null => {
    const vs = compile(G.VERTEX_SHADER, VS);
    const f = compile(G.FRAGMENT_SHADER, fs);
    if (!vs || !f) return null;
    const p = G.createProgram();
    if (!p) return null;
    G.attachShader(p, vs);
    G.attachShader(p, f);
    G.bindAttribLocation(p, 0, 'a');
    G.linkProgram(p);
    G.deleteShader(vs);
    G.deleteShader(f);
    if (!G.getProgramParameter(p, G.LINK_STATUS)) {
      G.deleteProgram(p);
      return null;
    }
    const u: Record<string, WebGLUniformLocation | null> = {};
    const n = G.getProgramParameter(p, G.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const info = G.getActiveUniform(p, i);
      if (info) u[info.name] = G.getUniformLocation(p, info.name);
    }
    return { p, a: 0, u };
  };

  const pBright = makeProg(FS_BRIGHT);
  const pBlur = makeProg(FS_BLUR);
  const pFinal = makeProg(FS_FINAL);
  if (!pBright || !pBlur || !pFinal) {
    G.getExtension('WEBGL_lose_context')?.loseContext();
    return noop;
  }

  const buf = G.createBuffer();
  G.bindBuffer(G.ARRAY_BUFFER, buf);
  G.bufferData(G.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), G.STATIC_DRAW);
  G.enableVertexAttribArray(0);
  G.vertexAttribPointer(0, 2, G.FLOAT, false, 0, 0);

  const mkTex = (w: number, h: number) => {
    const t = G.createTexture();
    if (!t) return null;
    G.bindTexture(G.TEXTURE_2D, t);
    G.texParameteri(G.TEXTURE_2D, G.TEXTURE_MIN_FILTER, G.LINEAR);
    G.texParameteri(G.TEXTURE_2D, G.TEXTURE_MAG_FILTER, G.LINEAR);
    G.texParameteri(G.TEXTURE_2D, G.TEXTURE_WRAP_S, G.CLAMP_TO_EDGE);
    G.texParameteri(G.TEXTURE_2D, G.TEXTURE_WRAP_T, G.CLAMP_TO_EDGE);
    G.texImage2D(G.TEXTURE_2D, 0, G.RGBA, w, h, 0, G.RGBA, G.UNSIGNED_BYTE, null);
    return t;
  };
  const mkFbo = (t: WebGLTexture | null) => {
    const f = G.createFramebuffer();
    if (!f || !t) return null;
    G.bindFramebuffer(G.FRAMEBUFFER, f);
    G.framebufferTexture2D(G.FRAMEBUFFER, G.COLOR_ATTACHMENT0, G.TEXTURE_2D, t, 0);
    if (G.checkFramebufferStatus(G.FRAMEBUFFER) !== G.FRAMEBUFFER_COMPLETE) {
      G.deleteFramebuffer(f);
      return null;
    }
    return f;
  };

  const BW = Math.max(64, st.w >> 2);
  const BH = Math.max(36, st.h >> 2);
  const texSrc = mkTex(st.w, st.h);
  const texA = mkTex(BW, BH);
  const texB = mkTex(BW, BH);
  const fbA = mkFbo(texA);
  const fbB = mkFbo(texB);
  G.bindFramebuffer(G.FRAMEBUFFER, null);
  if (!texSrc || !texA || !texB || !fbA || !fbB) {
    G.getExtension('WEBGL_lose_context')?.loseContext();
    return noop;
  }

  const pass = (pr: Prog, fb: WebGLFramebuffer | null, w: number, h: number, tex: WebGLTexture, set: () => void) => {
    G.bindFramebuffer(G.FRAMEBUFFER, fb);
    G.viewport(0, 0, w, h);
    G.useProgram(pr.p);
    G.activeTexture(G.TEXTURE0);
    G.bindTexture(G.TEXTURE_2D, tex);
    set();
    G.drawArrays(G.TRIANGLE_STRIP, 0, 4);
  };
  const u1f = (pr: Prog, k: string, v: number) => G.uniform1f(pr.u[k] ?? null, v);
  const u1i = (pr: Prog, k: string, v: number) => G.uniform1i(pr.u[k] ?? null, v);
  const u2f = (pr: Prog, k: string, x: number, y: number) => G.uniform2f(pr.u[k] ?? null, x, y);

  let on = true;
  let v: Required<PostStyle> = { ...base };

  glc.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    on = false;
    glc.classList.remove('on');
  });

  st.wrap.appendChild(glc);

  const render = (t: number, extra?: Partial<PostStyle>) => {
    if (!on || G.isContextLost()) return;
    v = extra ? { ...base, ...extra } : base;

    // keep the overlay exactly on top of the 2D canvas
    const cs = st.canvas.style;
    if (glc.style.width !== cs.width || glc.style.height !== cs.height) {
      glc.style.width = cs.width;
      glc.style.height = cs.height;
    }
    if (!glc.classList.contains('on')) glc.classList.add('on');

    // 1. upload the frame
    G.activeTexture(G.TEXTURE0);
    G.bindTexture(G.TEXTURE_2D, texSrc);
    G.pixelStorei(G.UNPACK_FLIP_Y_WEBGL, 1);
    G.texImage2D(G.TEXTURE_2D, 0, G.RGBA, G.RGBA, G.UNSIGNED_BYTE, st.canvas);

    // 2. bright pass into half-quarter res
    G.disable(G.BLEND);
    pass(pBright, fbA, BW, BH, texSrc, () => {
      u1i(pBright, 'uT', 0);
      u1f(pBright, 'uThr', v.thr);
    });

    // 3. two soft blur rounds (H, V) with growing radius
    for (let i = 0; i < 2; i++) {
      const k = i === 0 ? 1 : 1.8;
      pass(pBlur, fbB, BW, BH, texA, () => {
        u1i(pBlur, 'uT', 0);
        u2f(pBlur, 'uDir', k / BW, 0);
      });
      pass(pBlur, fbA, BW, BH, texB, () => {
        u1i(pBlur, 'uT', 0);
        u2f(pBlur, 'uDir', 0, k / BH);
      });
    }

    // 4. final composite + grade
    pass(pFinal, null, st.w, st.h, texSrc, () => {
      G.activeTexture(G.TEXTURE1);
      G.bindTexture(G.TEXTURE_2D, texA);
      u1i(pFinal, 'uSrc', 0);
      u1i(pFinal, 'uBloom', 1);
      u2f(pFinal, 'uRes', st.w, st.h);
      u1f(pFinal, 'uT', t);
      u1f(pFinal, 'uBloomA', v.bloom);
      u1f(pFinal, 'uChroma', v.chroma);
      u1f(pFinal, 'uScan', v.scan);
      u1f(pFinal, 'uGrain', v.grain);
      u1f(pFinal, 'uVig', v.vig);
      u1f(pFinal, 'uCurve', v.curve);
      u1f(pFinal, 'uHeat', v.heat);
      u1f(pFinal, 'uGlitch', v.glitch);
      u1f(pFinal, 'uFlash', v.flash);
      u1f(pFinal, 'uSat', v.sat);
      u1f(pFinal, 'uCon', v.con);
      u1f(pFinal, 'uZoom', v.zoom);
      const tn = v.tint;
      G.uniform3f(pFinal.u.uTint ?? null, tn[0], tn[1], tn[2]);
      G.activeTexture(G.TEXTURE0);
    });
  };

  return {
    get on() {
      return on;
    },
    set(p) {
      Object.assign(base, p);
    },
    render,
    dispose() {
      on = false;
      G.getExtension('WEBGL_lose_context')?.loseContext();
      glc.remove();
    },
  };
}
