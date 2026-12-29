// Draws the cat with WebGL 2: a skinned mesh, layered fur, painted eyes and nose, whiskers and a soft shadow.
'use strict';
// The coat is one picture split into six tiles, each a flat view of part of the cat.
const TILE = 320, ATLAS_W = TILE * 3, ATLAS_H = TILE * 2;
const TILES = {
  face:  { i: 0, u: p => (p[0] + 0.7) / 1.4, v: p => (p[1] - 1.0) / 1.4, at: (u, v) => [u * 1.4 - 0.7, v * 1.4 + 1.0, 1.2] },
  nape:  { i: 1, u: p => (p[0] + 0.7) / 1.4, v: p => (p[1] - 1.0) / 1.4, at: (u, v) => [u * 1.4 - 0.7, v * 1.4 + 1.0, 0.5] },
  chest: { i: 2, u: p => (p[0] + 0.7) / 1.4, v: p => p[1] / 1.4, at: (u, v) => [u * 1.4 - 0.7, v * 1.4, 0.7] },
  left:  { i: 3, u: p => (p[2] + 2.6) / 3.8, v: p => (p[1] + 0.1) / 1.7, at: (u, v) => [0.35, v * 1.7 - 0.1, u * 3.8 - 2.6] },
  right: { i: 4, u: p => (p[2] + 2.6) / 3.8, v: p => (p[1] + 0.1) / 1.7, at: (u, v) => [-0.35, v * 1.7 - 0.1, u * 3.8 - 2.6] },
  back:  { i: 5, u: p => p[0] + 0.5, v: p => (p[2] + 2.6) / 3.8, at: (u, v) => [u - 0.5, 1.2, v * 3.8 - 2.6] },
};

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec3 aInfo;
layout(location=3) in uvec4 aBone; layout(location=4) in vec4 aWeight;
uniform vec4 uBones[78]; uniform mat4 uView; uniform float uFur; uniform float uLayers;
out vec3 vRest; out vec3 vN; out vec3 vRestN; out vec3 vInfo; out float vT; out vec3 vWorld;
mat4x3 bone(uint b){ int i=int(b)*3; vec4 a=uBones[i],c=uBones[i+1],d=uBones[i+2];
  return mat4x3(vec3(a.x,c.x,d.x),vec3(a.y,c.y,d.y),vec3(a.z,c.z,d.z),vec3(a.w,c.w,d.w)); }
void main(){
  mat4x3 m = bone(aBone.x)*aWeight.x+bone(aBone.y)*aWeight.y+bone(aBone.z)*aWeight.z+bone(aBone.w)*aWeight.w;
  float t = uLayers>1. ? float(gl_InstanceID)/(uLayers-1.) : 0.;
  vec3 n = normalize(mat3(m)*aNor), p = m*vec4(aPos,1.);
  // Fur leans back along the body and sags a little at the tips.
  vec3 lay = mat3(m)*normalize(vec3(aNor.x*.2,-.45,-.75));
  float len = uFur*aInfo.y;
  p += (n + (lay*.75+vec3(0,-.25,0))*t*t)*len*t;
  vRest=aPos; vRestN=aNor; vN=normalize(n+lay*t*.35); vInfo=aInfo; vT=t; vWorld=p;
  gl_Position = uView*vec4(p,1.);
}`;

const FS = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 vRest,vN,vRestN,vInfo,vWorld; in float vT; out vec4 o;
uniform sampler2D uCoat; uniform int uMode; uniform float uFur;
uniform vec3 uLight,uEye,uEye2,uNose,uEarIn; uniform vec4 uFace; // lid opening L,R, pupil width, smile
uniform vec2 uGaze; uniform mat3 uViewRot; uniform vec3 uHead; uniform float uDense;
float hash(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
vec3 tile(float i, vec2 uv){ uv=clamp(uv,.004,.996); return texture(uCoat,vec2((mod(i,3.)+uv.x)/3.,(floor(i/3.)+uv.y)/2.)).rgb; }
vec3 coat(vec3 p, vec3 n){
  vec2 h=vec2((p.x+.7)/1.4,(p.y-1.)/1.4), s=vec2((p.z+2.6)/3.8,(p.y+.1)/1.7);
  vec3 head=mix(tile(1.,h),tile(0.,h),smoothstep(-.12,.12,p.z-uHead.z+.22*n.z));
  vec3 body=mix(tile(4.,s),tile(3.,s),smoothstep(-.03,.03,p.x));
  body=mix(body,tile(5.,vec2(p.x+.5,(p.z+2.6)/3.8)),smoothstep(.72,.95,n.y)*smoothstep(.85,1.,p.y));
  body=mix(body,tile(2.,vec2((p.x+.7)/1.4,p.y/1.4)),smoothstep(.5,.8,n.z)*smoothstep(.25,.42,p.z));
  return mix(body,head,smoothstep(.35,.65,vInfo.x));
}
void main(){
  if(uMode==1){ o=vec4(vRest.x/1.6+.5,vRest.y/2.6+.05,vRest.z/4.6+.6,1.); return; }
  if(uMode==2){ o=vec4(vRestN*.5+.5,1.); return; }
  vec3 N=normalize(vN), c=coat(vRest,vRestN);
  float isHead=step(.5,vInfo.x), front=isHead*smoothstep(.15,.35,vRestN.z)*step(uHead.z,vRest.z), ear=vInfo.z;
  vec2 f=vRest.xy-uHead.xy; float side=sign(f.x);
  // Eyes
  vec2 e=(vec2(abs(f.x),f.y)-vec2(.205,.005)); { float a=.17*smoothstep(.1,.6,side>0.?uFace.x:uFace.y); e=mat2(cos(a),-sin(a),sin(a),cos(a))*e; } e/=vec2(.118,.122);
  float open=side>0.?uFace.x:uFace.y, r=length(e);
  float lid=mix(-.35,1.05,open)-e.x*e.x*mix(-.35,.35,open), low=mix(-.62,-1.1,open)+e.x*e.x*mix(.55,.1,open);
  float eye=front*(1.-smoothstep(.93,1.,r))*smoothstep(low-.05,low+.05,e.y)*(1.-smoothstep(lid-.05,lid+.05,e.y));
  float socket=front*(1.-smoothstep(1.0,1.16,r));
  float nd=0.; { vec2 q=f-vec2(0.,-.150); float w=mix(.012,.052,smoothstep(-.045,.022,q.y)); nd=front*(1.-smoothstep(w-.008,w+.006,abs(q.x)))*smoothstep(-.05,-.036,q.y)*(1.-smoothstep(.018,.032,q.y)); }
  float bare=max(max(socket*step(.05,open),nd),0.);
  // Fur strands: each has its own height, so layers thin out towards the tips.
  float density=mix(80.,92.,isHead)*uDense; vec3 g=vRest*density; g.y*=.8;
  float strand=hash(floor(g));
  float strand2=hash(floor(g*.5+7.));
  if(vT>0.){ if(bare>.4 || vT>mix(strand,strand2,.35)*1.12-.02) discard; }
  float depth=mix(.76,1.07,pow(vT,.7)); depth=mix(1.,depth,clamp(uFur*vInfo.y*22.,0.,1.));
  // Inner ear
  float inner=ear*smoothstep(.1,.5,vRestN.z)*step(uHead.y+.27,vRest.y);
  vec2 ec=vec2(abs(vRest.x)-.275,vRest.y-uHead.y-.25); float ea=ec.x*.955-ec.y*.296; 
  inner*=1.-smoothstep(.06,.105,abs(ea)/(1.-clamp(ec.y/.52,0.,.85)));
  c=mix(c,uEarIn,inner*.72);
  c*=mix(.93,1.05,strand2);
  vec3 L=normalize(uLight); float d=dot(N,L);
  float wrap=smoothstep(-.75,.9,d); vec3 V=uViewRot*N; float rim=pow(1.-clamp(V.z,0.,1.),2.6);
  float ao=mix(.80,1.,smoothstep(0.,.55,vWorld.y))*mix(.88,1.,smoothstep(-1.,.4,N.y));
  vec3 lit=c*mix(vec3(.72,.72,.80),vec3(1.15,1.12,1.07),wrap)*ao*depth;
  lit+=rim*(.05+.16*(1.-dot(c,vec3(.33))))*vec3(1.,.98,1.02)*smoothstep(-.4,.6,N.y+.4);
  if(isHead>.5){
    // Mouth: two small curves under the nose
    vec2 q=vec2(abs(f.x),f.y+.205); float curve=abs(length(q-vec2(.045,.018+uFace.w*.012))-.045);
    float m=front*(1.-smoothstep(.004,.013,curve))*step(q.y,.022+uFace.w*.012);
    m=max(m,front*(1.-smoothstep(.003,.010,abs(f.x)))*step(-.215,f.y)*step(f.y,-.175));
    lit=mix(lit,lit*.30+vec3(.05,.02,.02),m*.8);
    lit=mix(lit,uNose*mix(.78,1.12,smoothstep(-.19,-.13,f.y)),nd);
    // A dark lash line around the eye, or a closed-lid curve
    float line=front*max((1.-smoothstep(.0,.11,abs(r-1.02)))*step(.05,open)*smoothstep(low-.12,low,e.y)*(1.-smoothstep(lid,lid+.12,e.y)),
                         (1.-smoothstep(.05,.13,abs(e.y-lid)))*step(abs(e.x),.98)*step(r,1.12));
    lit=mix(lit,vec3(.07,.055,.06),clamp(line,0.,1.)*.92);
    if(eye>0.){
      vec3 iris=side>0.?uEye:uEye2; vec2 pq=e-uGaze*.30;
      vec3 ec2=iris*mix(.62,1.28,smoothstep(.75,-.85,e.y)); ec2=mix(ec2,iris*1.35+.05,(1.-smoothstep(.0,.35,abs(length(pq)-.52)))*.28);
      float pup=1.-smoothstep(.9,1.02,length(pq/vec2(uFace.z,.78)));
      ec2=mix(ec2,vec3(.02,.02,.03),pup); ec2*=mix(1.,.38,smoothstep(.76,1.,r)); ec2*=mix(.62,1.,smoothstep(lid,lid-.35,e.y));
      ec2=mix(ec2,vec3(1.),1.-smoothstep(.17,.23,length(vec2(e.x*side,e.y)-vec2(-.30,.36))));
      ec2=mix(ec2,vec3(1.),.65*(1.-smoothstep(.07,.12,length(vec2(e.x*side,e.y)-vec2(.30,-.36)))));
      lit=mix(lit,ec2,eye);
    }
  }
  o=vec4(clamp(lit,0.,1.),1.);
}`;

const WVS = `#version 300 es
precision highp float; layout(location=0) in vec4 aP; layout(location=1) in vec4 aD;
uniform vec4 uBones[78]; uniform mat4 uView; uniform vec2 uPx; uniform float uTwitch; out float vA;
void main(){ int i=12; vec3 q=aP.xyz; q.y+=aP.w*aP.w*(uTwitch-.05); vec4 p=vec4(q,1.);
  vec4 a=uView*vec4(dot(uBones[i],p),dot(uBones[i+1],p),dot(uBones[i+2],p),1.);
  vec4 t=vec4(aP.xyz+aD.xyz*.05,1.); vec4 b=uView*vec4(dot(uBones[i],t),dot(uBones[i+1],t),dot(uBones[i+2],t),1.);
  vec2 dir=normalize((b.xy-a.xy)/uPx+1e-5), nrm=vec2(-dir.y,dir.x);
  a.xy+=nrm*aD.w*uPx*mix(1.5,.5,aP.w); vA=1.-aP.w*.6; gl_Position=a; }`;
const WFS = `#version 300 es
precision highp float; in float vA; out vec4 o; uniform vec3 uCol; void main(){ float a=vA*.75; o=vec4(uCol*a,a); }`;
const SVS = `#version 300 es
precision highp float; layout(location=0) in vec2 aP; uniform mat4 uView; uniform vec4 uS; out vec2 v;
void main(){ v=aP; gl_Position=uView*vec4(uS.x+aP.x*uS.z,0.,uS.y+aP.y*uS.w,1.); }`;
const SFS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform float uA; void main(){ float a=pow(max(0.,1.-dot(v,v)),1.6)*uA; o=vec4(0.,0.,0.,a); }`;

class CatRenderer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false });
    if (!gl) throw new Error('This Mac cannot show 3D graphics in a web view.');
    this.canvas = canvas;
    this.cat = this.program(VS, FS); this.whisk = this.program(WVS, WFS); this.shade = this.program(SVS, SFS);
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.quad = this.vao([[new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2]]);
    this.look = { eye: [0.75, 0.62, 0.2], eye2: null, nose: [0.86, 0.52, 0.52], earIn: [0.93, 0.68, 0.66], fur: 0.055, whisker: [1, 1, 1] };
    this.layers = 14; this.yaw = 0; this.tilt = 0.36; this.scale = 0.30; this.centre = [0, 0.98];
  }
  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const name = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }
  vao(attrs, index) {
    const gl = this.gl, v = gl.createVertexArray(), buffers = []; gl.bindVertexArray(v);
    attrs.forEach(([data, size, int], i) => {
      const b = gl.createBuffer(); buffers.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(i);
      int ? gl.vertexAttribIPointer(i, size, gl.UNSIGNED_BYTE, 0, 0) : gl.vertexAttribPointer(i, size, gl.FLOAT, false, 0, 0);
    });
    if (index) { const b = gl.createBuffer(); buffers.push(b); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); }
    gl.bindVertexArray(null); v.buffers = buffers; return v;
  }
  free(v) { if (v) { v.buffers.forEach(b => this.gl.deleteBuffer(b)); this.gl.deleteVertexArray(v); } }
  setShape(shape) {
    this.free(this.body); this.free(this.hair);
    this.shape = { ...DEFAULT_SHAPE, ...shape };
    const m = this.mesh = buildCat(this.shape);
    this.body = this.vao([[m.pos, 3], [m.nor, 3], [m.info, 3], [m.bone, 4, true], [m.weight, 4]], m.index);
    const P = [], D = [], z = HEAD[2] + 0.36 + this.shape.snout, y = HEAD[1] - 0.18;
    for (const s of [1, -1]) for (let k = 0; k < 4; k++) {
      const a = [s * 0.12, y - k * 0.026 + 0.03, z + 0.02], dir = V.norm([s, 0.22 - k * 0.15, -0.42 - k * 0.03]), L = 0.52 - 0.05 * Math.abs(k - 1), S = 7;
      const pt = t => [...V.add(a, V.mul(dir, L * t)), t];
      for (let i = 0; i < S; i++) for (const [j, w] of [[i, 1], [i, -1], [i + 1, 1], [i + 1, 1], [i, -1], [i + 1, -1]]) { P.push(...pt(j / S)); D.push(...dir, w); }
    }
    this.hair = this.vao([[new Float32Array(P), 4], [new Float32Array(D), 4]]); this.hairCount = P.length / 4;
  }
  setCoat(rgba) {
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ATLAS_W, ATLAS_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.length));
  }
  view() {
    // Column-major: spin the cat, tilt the camera down, then flatten to the canvas.
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), ct = Math.cos(this.tilt), st = Math.sin(this.tilt);
    const asp = this.canvas.width / this.canvas.height, k = this.scale * 2, kx = k / asp, D = 0.12, oy = -this.centre[1] * ct * k, ox = -this.centre[0] * kx;
    const R = [[c, 0, s], [st * s, ct, -st * c], [-ct * s, st, ct * c]];
    // Rows of R: screen right, screen up, towards the viewer.
    R[1] = [s * st, ct, -c * st]; R[2] = [-s * ct, st, c * ct]; R[0] = [c, 0, s];
    this.rot = [R[0][0], R[1][0], R[2][0], R[0][1], R[1][1], R[2][1], R[0][2], R[1][2], R[2][2]];
    return [R[0][0] * kx, R[1][0] * k, -R[2][0] * D, 0, R[0][1] * kx, R[1][1] * k, -R[2][1] * D, 0, R[0][2] * kx, R[1][2] * k, -R[2][2] * D, 0, ox, oy, 0, 1];
  }
  draw(pose, mode = 0) {
    const gl = this.gl, L = this.look; if (!this.body) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const view = this.view();
    if (!mode) {
      gl.useProgram(this.shade.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
      gl.uniformMatrix4fv(this.shade.u.uView, false, view); gl.uniform4fv(this.shade.u.uS, pose.shadow); gl.uniform1f(this.shade.u.uA, pose.shadowAlpha);
      gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND);
    }
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.useProgram(this.cat.p); const u = this.cat.u;
    gl.uniform4fv(u.uBones, pose.bones); gl.uniformMatrix4fv(u.uView, false, view); gl.uniformMatrix3fv(u.uViewRot, false, this.rot);
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), l = [-0.45, 0.95, 0.75];
    gl.uniform3f(u.uLight, c * l[0] - s * l[2], l[1], s * l[0] + c * l[2]);
    gl.uniform1f(u.uFur, L.fur); gl.uniform1f(u.uLayers, mode ? 1 : this.layers); gl.uniform1i(u.uMode, mode); gl.uniform1f(u.uDense, this.dense || 1); gl.uniform1i(u.uCoat, 0);
    gl.uniform3fv(u.uEye, L.eye); gl.uniform3fv(u.uEye2, L.eye2 || L.eye); gl.uniform3fv(u.uNose, L.nose); gl.uniform3fv(u.uEarIn, L.earIn);
    gl.uniform4fv(u.uFace, pose.face); gl.uniform2fv(u.uGaze, pose.gaze); gl.uniform3fv(u.uHead, HEAD);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.bindVertexArray(this.body); gl.drawElementsInstanced(gl.TRIANGLES, this.mesh.count, gl.UNSIGNED_INT, 0, mode ? 1 : this.layers);
    gl.disable(gl.CULL_FACE);
    if (!mode) {
      gl.useProgram(this.whisk.p); gl.enable(gl.BLEND); const w = this.whisk.u;
      gl.uniform4fv(w.uBones, pose.bones); gl.uniformMatrix4fv(w.uView, false, view); gl.uniform1f(w.uTwitch, pose.whisker || 0);
      { const q = Math.max(1, this.canvas.height * this.scale / 170); gl.uniform2f(w.uPx, q / this.canvas.width, q / this.canvas.height); }; gl.uniform3fv(w.uCol, L.whisker);
      gl.bindVertexArray(this.hair); gl.drawArrays(gl.TRIANGLES, 0, this.hairCount); gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  }
  /** Which point of the resting cat is under a canvas pixel? Used for painting. */
  pick(pose, x, y) {
    const gl = this.gl, a = new Uint8Array(4), b = new Uint8Array(4), py = this.canvas.height - 1 - y;
    this.draw(pose, 1); gl.readPixels(x, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, a);
    this.draw(pose, 2); gl.readPixels(x, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b);
    this.draw(pose);
    if (a[3] < 200) return null;
    return { p: [(a[0] / 255 - 0.5) * 1.6, (a[1] / 255 - 0.05) * 2.6, (a[2] / 255 - 0.6) * 4.6], n: [b[0] / 127.5 - 1, b[1] / 127.5 - 1, b[2] / 127.5 - 1] };
  }
}
