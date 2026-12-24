/* Cabelo 3D em WebGL2 puro: cada fio é uma fita instanciada, a forma é calculada no shader. */
const Hair = (() => {
  const COMMON = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec2 q;            // x: 0..1 ao longo do fio, y: -1..1 na largura
layout(location=1) in vec4 s1; layout(location=2) in vec4 s2;
uniform vec2 res; uniform float time, dist, zoom; uniform vec2 rot, shift;
out vec3 vT; out vec3 vC; out float vV, vShade, vShine, vRnd, vGlow;
vec3 spin(vec3 p){ float c=cos(rot.x),s=sin(rot.x); p.xz=mat2(c,-s,s,c)*p.xz; c=cos(rot.y);s=sin(rot.y); p.yz=mat2(c,-s,s,c)*p.yz; return p; }
vec4 proj(vec3 p){ float a=res.x/res.y; return vec4(p.x*zoom/a+shift.x*(dist-p.z), p.y*zoom+shift.y*(dist-p.z), (-p.z)*.25*(dist-p.z)*.5, dist-p.z); }
void ribbon(vec3 a, vec3 b, float w){
  vec4 A=proj(a),B=proj(b); vec2 d=(B.xy/B.w-A.xy/A.w)*res; d=length(d)<1e-5?vec2(0,1):normalize(d);
  float px=max(w*zoom*res.y*.5/A.w,.75)*step(1e-6,w);
  A.xy+=vec2(-d.y,d.x)*q.y*px/res*2.*A.w; gl_Position=A; vT=normalize(b-a); vV=q.y; }
`;
  const FRAG = `#version 300 es
precision highp float;
in vec3 vT; in vec3 vC; in float vV, vShade, vShine, vRnd, vGlow; uniform vec3 glow; out vec4 o;
void main(){
  vec3 T=normalize(vT), L=normalize(vec3(-.35,.75,.75)), V=vec3(0,0,1), H=normalize(L+V);
  float tl=dot(T,L), th=dot(T,H)+(vRnd-.5)*.16;
  float dif=.42+.58*sqrt(max(0.,1.-tl*tl));
  float s1=pow(sqrt(max(0.,1.-th*th)),110.), th2=th+.16, s2=pow(sqrt(max(0.,1.-th2*th2)),28.);
  vec3 c=vC*(.72+.56*vRnd)*dif*vShade*(1.-.35*vV*vV);
  c+=vShine*vShade*(1.-.62*smoothstep(.25,.95,dot(vC,vec3(.33))))*(s1*vec3(1.,.93,.82)*.42+s2*vC*.95);
  c=mix(c,glow*1.25,vGlow);
  o=vec4(pow(c,vec3(.92)),1.);
}`;
  const LOCK = COMMON + `
uniform vec4 A1,A2,B1,B2; uniform vec3 Ar,At,Br,Bt; uniform float prog; uniform vec2 wind;
const float TAU=6.2831853;
vec3 shape(float u, vec4 P, vec4 S){   // P: frizz, cacho, voltas, volume  S: brilho, comprimento, densidade, mecha
  float a=s1.x*TAU, r=sqrt(s1.y);
  vec2 own=vec2(cos(a),sin(a)*.62)*r;
  float cid=floor(s1.z*16.); float ca=cid*2.39996, cr=sqrt((cid+.5)/16.);
  vec2 cen=vec2(cos(ca),sin(ca)*.62)*cr;
  float fall=smoothstep(0.,.35,u);
  vec2 base=mix(own, cen+own*.24*(1.1-.55*u), S.w*fall);
  float env=.36*(.8+.38*sin(u*2.7))*(1.-.38*u*u)*mix(1.,P.w,fall);
  vec3 p=vec3(base.x*env, 1.28-2.5*u*S.y*(.93+.09*s2.x), base.y*env);
  float ph=u*P.z*TAU+mix(a,ca,.35+.65*S.w)+s2.y*(1.-S.w)*1.6, R=P.y*smoothstep(.04,.4,u)*(1.-.2*u);
  p.x+=cos(ph)*R; p.z+=sin(ph)*R;
  p.x+=.10*sin(u*3.4+.4)*S.y; p.z+=.26*sin(u*4.6+.3)*S.y;
  float wild=1.+2.6*step(.93,s2.z), f=P.x*wild*smoothstep(.02,.75,u);
  float k=7.+s2.x*13.;
  p.x+=f*(.052*sin(u*k+s1.x*40.)+.024*sin(u*k*2.7+s2.y*50.)+.075*(s1.w-.5)*u);
  p.z+=f*(.052*cos(u*k*1.1+s1.w*40.)+.02*sin(u*k*2.9+s2.x*60.));
  p.y+=f*.05*sin(u*k*.8+s2.w*30.);
  p.x+=(wind.x*.22+.018*sin(time*1.1+u*3.+s2.y*1.5))*u*u; p.z+=(wind.y*.16+.014*cos(time*.9+u*4.+s2.x*2.))*u*u;
  return p; }
float front(float u){ return smoothstep(-.13,.13,prog*1.3-.15-u); }
vec3 pos(float u){ return spin(mix(shape(u,A1,A2),shape(u,B1,B2),front(u))); }
void main(){
  float u=q.x, k=front(u); vec4 S=mix(A2,B2,k);
  float alive=step(s2.w, mix(A2.z,B2.z,front(.2+.6*s1.z)));
  float w=.0062*(.65+.7*s1.w)*(1.-.75*smoothstep(.7,1.,u))*alive;
  ribbon(pos(u),pos(u+.012),w);
  vec3 ca=mix(Ar,At,smoothstep(.1,.85,u+(s2.x-.5)*.35)), cb=mix(Br,Bt,smoothstep(.1,.85,u+(s2.x-.5)*.35));
  vC=mix(ca,cb,k); vC*=vC*.35+.75;
  float a=s1.x*TAU; vec3 n=vec3(cos(a),0.,sin(a)); float c=cos(rot.x),s=sin(rot.x); n.xz=mat2(c,-s,s,c)*n.xz;
  vShade=mix(.42,1.12,smoothstep(-.7,.9,dot(n,normalize(vec3(-.45,0.,.9))))*(.4+.6*sqrt(s1.y)))*mix(.7,1.,smoothstep(0.,.14,u));
  vShine=S.x; vRnd=s2.y;
  float d=(prog*1.3-.15-u)/.05; vGlow=.8*exp(-d*d)*step(.004,prog)*step(prog,.996)*step(.25,s2.x);
}`;
  const NAME = COMMON + `
uniform sampler2D paths; uniform float comb, loose, sy, sx; uniform vec2 mouse; uniform vec3 cr, ct;
vec4 P(float row,float u){ float x=clamp(u,0.,1.)*95., i=floor(x); ivec2 a=ivec2(int(i),int(row)); return mix(texelFetch(paths,a,0),texelFetch(paths,ivec2(min(a.x+1,95),a.y),0),x-i); }
vec3 pos(float u){
  float row=s1.z, a=s1.x*6.2831853+u*(2.2+1.6*s2.x), r=sqrt(s1.y);
  float uu=mix(-.004*s2.x,1.+.006*s2.y,u); vec4 c=P(row,uu); vec2 n=vec2(-c.w,c.z);
  float wisp=step(.86,s2.z), e=pow(abs(u*2.-1.),4.);
  float R=.0125*(1.+.12*e)*(1.+wisp*(.35+.5*e));
  vec3 p=vec3(c.xy+n*cos(a)*r*R, sin(a)*r*R*1.6);
  p.xy+=wisp*.006*vec2(sin(u*11.+s2.x*40.+time*.7),cos(u*9.+s2.y*40.+time*.6));
  p.xy+=c.zw*e*.008*(s2.w-.4);
  // solto: ondas longas atravessando a tela
  float g=u*2.-1.;
  vec3 f=vec3(g*3.9+(s2.x-.5)*1.2, (s1.w-.5)*2.6+.42*sin(g*2.6+s1.w*5.+time*.35)+.12*sin(g*7.+s2.y*30.+time*.5), (s2.y-.5)*1.4+.35*cos(g*3.+s1.w*8.));
  float t=smoothstep(0.,1.,clamp(comb*1.9-.55*(c.x/1.2+.5)-.35*s2.w,0.,1.)); t*=1.-loose*smoothstep(.0,.9,s2.w*.6+loose*.6);
  p=mix(f,p,t);
  vec2 d=p.xy-mouse; float m=exp(-dot(d,d)*22.); p.xy+=normalize(d+1e-4)*m*.11*(.35+s2.w)+vec2(sin(u*20.+s2.x*30.+time*2.),cos(u*17.+s2.y*30.+time*2.))*m*.03; p.z+=m*.2*s2.x;
  p.x*=sx; p.y=p.y*sy+.008*sin(time+p.x*1.4+s2.x*2.); return spin(p); }
void main(){
  float u=q.x; ribbon(pos(u),pos(u+.01),.0036*(.6+.8*s1.w)*(1.-.7*smoothstep(.82,1.,abs(u*2.-1.))));
  float a=s1.x*6.2831853+u*(2.2+1.6*s2.x);
  vC=mix(cr,ct,smoothstep(.0,1.,s2.y*.75+.35*sin(u*5.+s1.w*6.)*.5+.1)); vC*=vC*.35+.75;
  vShade=mix(.4,1.15,smoothstep(-.8,.9,sin(a)*.8+cos(a)*.35)*(.35+.65*sqrt(s1.y))); vShine=1.5; vRnd=.5+(s2.x-.5)*.6;
  float d=(P(s1.z,u).x+P(s1.z,u).y*.27-(mod(time-3.2,7.)*.62-.75))/.07; vGlow=.75*step(3.2,time)*exp(-d*d);
}`;
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);

  function engine(canvas, vs, strands, segs, rows) {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" });
    if (!gl) return null;
    const prog = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, FRAG]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(sh)); return null; }
      gl.attachShader(prog, sh);
    }
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return null; }
    gl.useProgram(prog);
    const q = []; for (let i = 0; i <= segs; i++) q.push(i / segs, -1, i / segs, 1);
    let x = 7; const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647;
    const inst = new Float32Array(strands * 8);
    for (let i = 0; i < strands; i++) for (let j = 0; j < 8; j++) inst[i * 8 + j] = j === 2 && rows ? rows[i % rows.length] : rnd();
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(q), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, inst, gl.STATIC_DRAW);
    for (const l of [1, 2]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, (l - 1) * 16); gl.vertexAttribDivisor(l, 1); }
    gl.enable(gl.DEPTH_TEST);
    const loc = {}, U = (n, v) => { const l = loc[n] ??= gl.getUniformLocation(prog, n); Array.isArray(v) ? gl["uniform" + v.length + "fv"](l, v) : gl.uniform1f(l, v); };
    const size = () => {
      const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * d), hh = Math.round(canvas.clientHeight * d);
      if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; }
      gl.viewport(0, 0, w, hh); U("res", [w || 1, hh || 1]); return w / (hh || 1);
    };
    const draw = () => { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (segs + 1) * 2, strands); };
    return { gl, U, size, draw };
  }

  /* Monograma da logo da Nayara, com as medidas do arquivo original (altura 1) */
  function logoPaths() {
    const k = ([x, y]) => [(x - 508.5) / 404, .5 - y / 404];
    const strokes = [[[290.5, 404], [290.5, 4]], [[290.5, 4], [581, 404]], [[371, 13], [547.5, 260]], [[547.5, 260], [727, 4]], [[727, 4], [727, 404]]].map(p => p.map(k));
    const share = [10, 12, 8, 8, 10], rows = share.flatMap((n, r) => Array(n).fill(r)), data = new Float32Array(strokes.length * 96 * 4);
    strokes.forEach(([a, b], r) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let i = 0; i < 96; i++) { const t = i / 95; data.set([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / l, (b[1] - a[1]) / l], (r * 96 + i) * 4); } });
    return { data, rows, n: strokes.length };
  }

  /* molde: elemento da página que marca onde o monograma fica */
  function logo(canvas, molde, small) {
    const P = logoPaths(), e = engine(canvas, NAME, small ? 2600 : 5200, small ? 60 : 84, P.rows); if (!e) return null;
    const { gl, U } = e;
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 96, P.n, 0, gl.RGBA, gl.FLOAT, P.data);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
    U("cr", rgb("#1d0a06")); U("ct", rgb("#97502a")); U("glow", rgb("#c87a40")); U("dist", 6);
    return { render(s) {
      const a = e.size(), zoom = 2.6, c = canvas.getBoundingClientRect(), r = molde.getBoundingClientRect(), k = r.height / c.height * 12 / zoom;
      const sx = (r.left + r.width / 2 - c.left) / c.width * 2 - 1, sy = 1 - (r.top + r.height / 2 - c.top) / c.height * 2;
      U("zoom", zoom); U("sx", k); U("sy", k); U("shift", [sx, sy]); U("time", s.time); U("comb", s.comb); U("loose", s.loose); U("rot", [s.mx * .2, -s.my * .12]);
      U("mouse", [(s.hx - sx) * 6 / zoom * a / k, (s.hy - sy) * 6 / zoom / k]); e.draw();
    } };
  }
  function lock(canvas, small) {
    const e = engine(canvas, LOCK, small ? 2600 : 5200, small ? 44 : 60); if (!e) return null;
    const { U } = e; U("dist", 5);
    return { render(s) {
      const a = e.size(); U("zoom", Math.min(3.35, 3.35 * Math.max(a, .3) / .62)); U("shift", [-.11, 0]); U("time", s.time); U("rot", s.rot); U("wind", s.wind); U("prog", s.prog); U("glow", s.glow);
      const A = s.A, B = s.B; U("A1", A.slice(0, 4)); U("A2", A.slice(4, 8)); U("Ar", A.slice(8, 11)); U("At", A.slice(11, 14));
      U("B1", B.slice(0, 4)); U("B2", B.slice(4, 8)); U("Br", B.slice(8, 11)); U("Bt", B.slice(11, 14)); e.draw();
    } };
  }
  return { logo, lock, rgb };
})();
