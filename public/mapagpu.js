// separado do client.js

import {
  C_COAST,
  C_FOC,
  C_FOCB,
  C_LAND,
  C_WHITE,
  FH,
  FW,
  S,
  TERC,
  cam,
  ch,
  cw,
  darken,
  fDisp,
  fLand,
  fReg,
  focusCont,
  focusNat,
  fogLit,
  fogOn,
  gfx,
  glG,
  glHl,
  glOK,
  glTex,
  grayc,
  hi32,
  hiC,
  mapTheme,
  natRGB,
  phase,
  pixProv,
  putRect,
  regions,
  style,
} from './client.js';

const hiDirty = new Set();
let hL = new Uint8Array(0),
  hR = new Int16Array(0),
  hD = new Int16Array(0),
  hUT = new Int32Array(0),
  hWX = new Float32Array(0);
const hVT = new Int32Array(6),
  hWY = new Float32Array(6),
  kR = new Int16Array(40),
  kD = new Int16Array(40),
  kRW = new Float32Array(40),
  kDW = new Float32Array(40);
const hiWant = () => gfx === 'ultra' && glOK !== true && style === 'pixels' && !!fReg && phase !== 'menu' && cam.k / S >= 1.6;
const GL_VS = '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}';
const GL_F1 = `#version 300 es
precision highp float;precision highp int;precision highp usampler2D;
uniform usampler2D uF;uniform vec2 uRes,uCam;uniform float uK,uS,uDpr;uniform ivec2 uFS;out uvec4 o;
int wrapI(int a,int m){return a-m*int(floor(float(a)/float(m)));}
ivec4 ft(int u,int v){return ivec4(texelFetch(uF,ivec2(wrapI(u,uFS.x),wrapI(v,uFS.y)),0));}
void main(){
  float xc=gl_FragCoord.x/uDpr,yc=(uRes.y-gl_FragCoord.y)/uDpr,inv=uS/uK,fx=(xc-uCam.x)*inv-.5,fy=(yc-uCam.y)*inv-.5;
  int u0=int(floor(fx)),v0=int(floor(fy));
  int rid[36];int did[36];float wt[36];int n=0;float tot=0.,land=0.;
  for(int ty=0;ty<6;ty++){int vv=v0-2+ty;float wy=max(0.,1.-abs(float(vv)-fy)/1.5);if(wy==0.)continue;
    for(int tx=0;tx<6;tx++){int uu=u0-2+tx;float w=wy*max(0.,1.-abs(float(uu)-fx)/1.5);if(w==0.)continue;tot+=w;
      ivec4 p=ft(uu,vv);int rg=p.r+p.g*256;if(rg==0)continue;land+=w;rid[n]=rg;did[n]=p.b;wt[n]=w;n++;}}
  // costa: interpolação bilinear do raster (preserva ilhas, canais e detalhes finos); o voto largo só suaviza as divisas entre setores
  {float wx=fx-float(u0),wy1=fy-float(v0);
    float bil=(ft(u0,v0).r+ft(u0,v0).g>0?(1.-wx)*(1.-wy1):0.)+(ft(u0+1,v0).r+ft(u0+1,v0).g>0?wx*(1.-wy1):0.)+(ft(u0,v0+1).r+ft(u0,v0+1).g>0?(1.-wx)*wy1:0.)+(ft(u0+1,v0+1).r+ft(u0+1,v0+1).g>0?wx*wy1:0.);
    if(bil<.5||n==0){o=uvec4(0u);return;}}
  int br=0,bd=0;float bwr=-1.,bwd=-1.;
  for(int i=0;i<n;i++){float sr=0.;for(int j=0;j<n;j++){if(rid[j]==rid[i])sr+=wt[j];}
    if(sr>bwr){bwr=sr;br=rid[i];}}
  for(int i=0;i<n;i++)if(rid[i]==br){float sd=0.;for(int j=0;j<n;j++)if(rid[j]==br&&did[j]==did[i])sd+=wt[j];if(sd>bwd){bwd=sd;bd=did[i];}} // a nação sai do MESMO setor vencedor: sem fatias soltas entre setores
  o=uvec4(uint(br&255),uint(br>>8),uint(bd),1u);
}`;
const GL_F2 = `#version 300 es
precision highp float;precision highp int;precision highp usampler2D;
uniform usampler2D uC;uniform sampler2D uPal,uTA,uTF,uTS;uniform vec3 uTer[8];uniform vec2 uRes;uniform float uDpr;uniform int uFocus,uProv,uTW;uniform bool uTerM;out vec4 o;
ivec4 cf(ivec2 p){p=clamp(p,ivec2(0),ivec2(uRes)-1);return ivec4(texelFetch(uC,p,0));}
vec4 tab(sampler2D t,int r){return texelFetch(t,ivec2(r%uTW,r/uTW),0);}
vec3 gray(vec3 c){float y=(c.r*.3+c.g*.59+c.b*.11)*.62+.2039;return vec3(y*.98,y,y*1.02);}
vec3 fogLit(vec3 c){float m=(c.r+c.g+c.b)/3.;return clamp((vec3(m)+(c-vec3(m))*1.18)*.9,0.,1.);}
void main(){
  ivec2 fc=ivec2(gl_FragCoord.xy);ivec4 c=cf(fc);if(c.a==0){o=vec4(0.);return;}
  int r=c.r+c.g*256-1,d=c.b;vec4 ta=tab(uTA,r);
  vec3 base=texelFetch(uPal,ivec2(d,0),0).rgb;
  int tb=int(ta.b*255.+.5);
  bool grayed=(uFocus>0&&d>0&&d!=uFocus)||(d>0&&tb>=128);
  if(uTerM&&d>0){base=uTer[tb&127];}
  if(grayed)base=gray(base);
  if(!grayed&&ta.g>.5)base=fogLit(base);
  int off=max(1,int(uDpr+.5));
  ivec2 dirs[4]=ivec2[4](ivec2(-1,0),ivec2(1,0),ivec2(0,-1),ivec2(0,1));
  bool coast=false,nat=false,prov=false,fe=false;
  for(int q=0;q<4;q++){ivec4 n=cf(fc+dirs[q]*off);if(n.a==0){coast=true;break;}
    int dq=n.b,rq=n.r+n.g*256-1;
    if(dq!=d){nat=true;if(uFocus>0&&(d==uFocus||dq==uFocus))fe=true;}else if(uProv>0&&rq!=r&&r>rq)prov=true;}
  vec3 col=base;
  int xi=int(floor(gl_FragCoord.x/uDpr)),yi=int(floor((uRes.y-gl_FragCoord.y)/uDpr));
  if(coast)col=vec3(5.,13.,24.)/255.;else if(fe)col=vec3(1.,.843,.212);
  else if(nat)col=uFocus>0?vec3(.678,.651,.604):vec3(.957,.969,.984);
  else if(prov)col=base*(uProv==1?.8:.6);
  else if(ta.r>.5&&((xi+yi)&7)<4)col=base*.68;
  vec4 hf=tab(uTF,r);if(hf.a>0.)col=mix(col,hf.rgb,hf.a);
  float w=ta.a*255./40.;
  if(w>0.){vec4 hs=tab(uTS,r);float dd=max(1.,w*.8*uDpr);bool edge=false;
    for(int k=0;k<8;k++){float a=float(k)*.785398;ivec4 n=cf(fc+ivec2(round(vec2(cos(a),sin(a))*dd)));if(n.a==0||n.r+n.g*256-1!=r){edge=true;break;}}
    if(edge)col=mix(col,hs.rgb,hs.a);}
  o=vec4(col,1.);
}`;
function glTexMk(name, w, h, ifmt, fmt, type, filter) {
  const g = glG,
    t = g.createTexture();
  g.bindTexture(g.TEXTURE_2D, t);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
  g.texImage2D(g.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, null);
  if (glTex[name]) g.deleteTexture(glTex[name].t);
  glTex[name] = {t, w, h};
  return t;
}
function glPackRect(u0, v0, u1, v1) {
  const w = u1 - u0 + 1,
    h = v1 - v0 + 1,
    b = new Uint8Array(w * h * 4);
  let o = 0;
  for (let v = v0; v <= v1; v++)
    for (let u = u0; u <= u1; u++) {
      const p = v * FW + u,
        r = fLand[p] && fReg[p] >= 0 ? fReg[p] + 1 : 0;
      b[o++] = r & 255;
      b[o++] = r >> 8;
      b[o++] = fDisp[p];
      b[o++] = 0;
    }
  return b;
}
const cssCache = new Map();
function cssRGBA(s) {
  let o = cssCache.get(s);
  if (o) return o;
  let m;
  if ((m = /^#([0-9a-f]{3})$/i.exec(s))) o = [...m[1]].map((x) => parseInt(x + x, 16) / 255).concat(1);
  else if ((m = /^#([0-9a-f]{6})$/i.exec(s))) o = [0, 2, 4].map((i) => parseInt(m[1].substr(i, 2), 16) / 255).concat(1);
  else if ((m = /^rgba?\(([^)]+)\)$/.exec(s))) {
    const p = m[1].split(',').map(Number);
    o = [p[0] / 255, p[1] / 255, p[2] / 255, p.length > 3 ? p[3] : 1];
  } else o = [1, 1, 1, 1];
  cssCache.set(s, o);
  return o;
}
function grayCss(s) {
  const c = cssRGBA(s),
    y = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) * 0.62 + 0.2;
  return `rgba(${(y * 250) | 0},${(y * 255) | 0},${(y * 255) | 0},${c[3]})`;
}
function glHlAdd(r, fa, stroke, w) {
  let e = glHl.get(r.id);
  if (!e) {
    e = {f: null, s: null, w: 0};
    glHl.set(r.id, e);
  }
  if (fa) {
    const n = cssRGBA(fa);
    if (!e.f) e.f = n.slice();
    else {
      const a = n[3] + e.f[3] * (1 - n[3]);
      if (a > 0) for (let i = 0; i < 3; i++) e.f[i] = (n[i] * n[3] + e.f[i] * e.f[3] * (1 - n[3])) / a;
      e.f[3] = a;
    }
  }
  if (stroke) {
    e.s = cssRGBA(stroke);
    e.w = w;
  }
}
function hiPaint(x0, y0, x1, y1) {
  x0 = Math.max(0, x0);
  y0 = Math.max(0, y0);
  x1 = Math.min(cw - 1, x1);
  y1 = Math.min(ch - 1, y1);
  if (x1 < x0 || y1 < y0) return;
  const bw = x1 - x0 + 3,
    bh = y1 - y0 + 3,
    n = bw * bh;
  if (hL.length < n) {
    hL = new Uint8Array(n);
    hR = new Int16Array(n);
    hD = new Int16Array(n);
  }
  const inv = S / cam.k,
    ox = cam.x,
    oy = cam.y,
    TR = 3; // núcleo triangular de raio 3 pixels finos (6x6 amostras): alisa degraus de vários pixels
  if (hUT.length < bw * 6) {
    hUT = new Int32Array(bw * 6);
    hWX = new Float32Array(bw * 6);
  }
  for (let i = 0; i < bw; i++) {
    const fx = (x0 - 1 + i + 0.5 - ox) * inv - 0.5,
      u0 = Math.floor(fx);
    for (let t = 0; t < 6; t++) {
      const uu = u0 - 2 + t;
      hUT[i * 6 + t] = ((uu % FW) + FW) % FW;
      hWX[i * 6 + t] = Math.max(0, 1 - Math.abs(uu - fx) / TR);
    }
  }
  for (let j = 0; j < bh; j++) {
    const fy = (y0 - 1 + j + 0.5 - oy) * inv - 0.5,
      v0 = Math.floor(fy);
    for (let t = 0; t < 6; t++) {
      const vv = v0 - 2 + t;
      hVT[t] = (((vv % FH) + FH) % FH) * FW;
      hWY[t] = Math.max(0, 1 - Math.abs(vv - fy) / TR);
    }
    const wy1 = fy - v0,
      wyb0 = 1 - wy1;
    for (let i = 0; i < bw; i++) {
      const id = j * bw + i,
        ib = i * 6;
      let land = 0,
        tot = 0,
        nr = 0,
        nd = 0;
      for (let ty = 0; ty < 6; ty++) {
        const wy = hWY[ty],
          row = hVT[ty];
        if (wy === 0) continue;
        for (let tx = 0; tx < 6; tx++) {
          const w = wy * hWX[ib + tx];
          if (w === 0) continue;
          tot += w;
          const p = row + hUT[ib + tx];
          if (!fLand[p]) continue;
          land += w;
          const r = fReg[p],
            d = fDisp[p];
          let q = 0;
          while (q < nr && kR[q] !== r) q++;
          if (q === nr) {
            kR[q] = r;
            kRW[q] = 0;
            nr++;
          }
          kRW[q] += w;
          q = 0;
          while (q < nd && kD[q] !== d) q++;
          if (q === nd) {
            kD[q] = d;
            kDW[q] = 0;
            nd++;
          }
          kDW[q] += w;
        }
      }
      let isl = false;
      if (land / tot < 0.5) {
        // ilhotas menores que o núcleo: mantém se a interpolação simples (4 amostras) diz que é terra
        if (land / tot >= 0.02) {
          const fx = (x0 - 1 + i + 0.5 - ox) * inv - 0.5,
            u0 = Math.floor(fx),
            wx = fx - u0,
            ua = ((u0 % FW) + FW) % FW,
            ub = ua + 1 === FW ? 0 : ua + 1,
            r0 = hVT[2],
            r1 = hVT[3];
          const bil = (fLand[r0 + ua] ? (1 - wx) * wyb0 : 0) + (fLand[r0 + ub] ? wx * wyb0 : 0) + (fLand[r1 + ua] ? (1 - wx) * wy1 : 0) + (fLand[r1 + ub] ? wx * wy1 : 0);
          isl = bil >= 0.5;
        }
        if (!isl) {
          hL[id] = 0;
          hR[id] = -1;
          hD[id] = 0;
          continue;
        }
      }
      let br = -1,
        bwr = -1,
        bd = 0,
        bwd = -1;
      for (let q = 0; q < nr; q++)
        if (kRW[q] > bwr) {
          bwr = kRW[q];
          br = kR[q];
        }
      for (let q = 0; q < nd; q++)
        if (kDW[q] > bwd) {
          bwd = kDW[q];
          bd = kD[q];
        }
      hL[id] = 1;
      hR[id] = br;
      hD[id] = bd;
    }
  }
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const id = (y - y0 + 1) * bw + (x - x0 + 1),
        o = y * cw + x;
      if (!hL[id]) {
        hi32[o] = 0;
        continue;
      }
      const d = hD[id],
        r = hR[id];
      let base = d ? natRGB[d] : C_LAND;
      if (mapTheme === 'terreno' && d && r >= 0) {
        const t = TERC[regions[r].ter];
        base = (0xff000000 | (t[2] << 16) | (t[1] << 8) | t[0]) >>> 0;
      }
      if ((focusNat && d && d !== focusNat) || (focusCont >= 0 && d && r >= 0 && regions[r].cont !== focusCont)) base = grayc(base);
      else if (fogOn && d && r >= 0 && regions[r].fg) base = fogLit(base);
      let col = base,
        nat = false,
        prov = false,
        coast = false,
        fE = false;
      for (let q = 0; q < 4; q++) {
        const nb = id + (q === 0 ? -1 : q === 1 ? 1 : q === 2 ? -bw : bw);
        if (!hL[nb]) {
          coast = true;
          break;
        }
        const dq = hD[nb];
        if (dq !== d) {
          nat = true;
          if (focusNat && (d === focusNat || dq === focusNat)) fE = true;
        } else if (pixProv && hR[nb] !== r && r > hR[nb]) prov = true;
      }
      if (coast) col = C_COAST;
      else if (fE) col = C_FOC;
      else if (nat) col = focusNat ? C_FOCB : C_WHITE;
      else if (prov) col = darken(base, pixProv === 1 ? 0.8 : 0.6);
      else if (r >= 0 && regions[r].stripe && ((x + y) & 7) < 4) col = darken(base, 0.68);
      hi32[o] = col;
    }
  putRect(hiC.getContext('2d'), hi32, cw, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
}

function regPaths(r) {
  const f = new Path2D(),
    l = new Path2D(),
    q = 1 / S,
    u0 = Math.max(0, (r.box[0] - 1) * S),
    u1 = Math.min(FW - 1, (r.box[2] + 2) * S),
    v0 = Math.max(0, (r.box[1] - 1) * S),
    v1 = Math.min(FH - 1, (r.box[3] + 2) * S),
    id = r.id;
  const inR = (u, v) => u >= 0 && v >= 0 && u < FW && v < FH && fReg[v * FW + u] === id;
  for (let v = v0; v <= v1; v++) {
    let u = u0;
    while (u <= u1) {
      if (fReg[v * FW + u] === id) {
        let e = u;
        while (e + 1 <= u1 && fReg[v * FW + e + 1] === id) e++;
        f.rect(u * q, v * q, (e - u + 1) * q, q);
        u = e + 1;
      } else u++;
    }
  }
  for (let v = v0; v <= v1; v++)
    for (let u = u0; u <= u1; u++) {
      if (fReg[v * FW + u] !== id) continue;
      const x = u * q,
        y = v * q;
      if (!inR(u - 1, v)) {
        l.moveTo(x, y);
        l.lineTo(x, y + q);
      }
      if (!inR(u + 1, v)) {
        l.moveTo(x + q, y);
        l.lineTo(x + q, y + q);
      }
      if (!inR(u, v - 1)) {
        l.moveTo(x, y);
        l.lineTo(x + q, y);
      }
      if (!inR(u, v + 1)) {
        l.moveTo(x, y + q);
        l.lineTo(x + q, y + q);
      }
    }
  r.fill = f;
  r.line = l;
}

export {GL_F1, GL_F2, GL_VS, glHlAdd, glPackRect, glTexMk, grayCss, hiDirty, hiPaint, hiWant, regPaths};
