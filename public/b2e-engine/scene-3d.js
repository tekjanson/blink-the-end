(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.B2eScene3d = api;
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.scene3d = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function (root) {
  "use strict";

  // WebView 74 safe: strict ES5 syntax (var/function only, <= 480 LOC).
  // B2E Engine — Zero-Dependency WebGL1/WebGL2 HD-2D Scene Renderer (8-light + pluggable textures).

  var MAX_LIGHTS = 8;
  var _canvas = null, _gl = null, _meshProg = null, _standeeProg = null, _shadowProg = null;
  var _boxVerts = null, _meshBatchVbo = null, _shadowBatchVbo = null, _quadVbo = null;
  var _texCache = {}, _procBuilders = {}, _procSynced = false, _greybox = false;
  var _lastStats = { meshCount: 0, meshDrawCalls: 0, shadowCount: 0, shadowDrawCalls: 0, standeeDrawCalls: 0, totalDrawCalls: 0 };
  var _lastVP = new Float32Array(16);
  var _lastView = { w: 1280, h: 720, wy0: 0, vh: 720, camX: 0, camY: 10, camZ: 14, effWidthM: 22.5, pxPerM: 52 };

  try { if (typeof window !== "undefined" && window.location && /[?&]greybox=1\b/.test(window.location.search || "")) _greybox = true; } catch (e) {}

  function setGreybox(on) { _greybox = Boolean(on); }
  function isGreybox() { return _greybox; }

  function registerProceduralTexture(key, builderFn, opts) {
    if (!key || typeof key !== "string") return false;
    var o = opts || {}, fn = typeof builderFn === "function" ? builderFn : (builderFn && builderFn.draw);
    if (typeof fn !== "function") return false;
    var sz = (typeof builderFn === "object" && builderFn && builderFn.size) || o.size;
    var rep = (typeof builderFn === "object" && builderFn && builderFn.repeat !== undefined) ? builderFn.repeat : o.repeat;
    _procBuilders[key] = { size: Number(sz) || 256, repeat: rep !== false, draw: fn };
    if (_texCache[key] && _gl) { try { _gl.deleteTexture(_texCache[key]); } catch (e) {} }
    delete _texCache[key];
    return true;
  }
  function syncExternalTexturePack() {
    var pack = root && root.B2eScene3dTextures;
    if (pack && typeof pack.getAllBuilders === "function") {
      var all = pack.getAllBuilders(), keys = Object.keys(all);
      for (var i = 0; i < keys.length; i += 1) { if (!Object.prototype.hasOwnProperty.call(_procBuilders, keys[i])) _procBuilders[keys[i]] = all[keys[i]]; }
      _procSynced = true;
    } else if (!_procBuilders["granite-curb"]) {
      _procBuilders["granite-curb"] = { size: 64, repeat: true, draw: function (c, w, h) { c.fillStyle = "#8a8680"; c.fillRect(0, 0, w, h); c.fillStyle = "rgba(255,250,242,0.18)"; c.fillRect(0, 0, w, 3); c.fillStyle = "rgba(16,14,12,0.30)"; c.fillRect(0, h - 3, w, 3); } };
    }
  }
  function listProceduralTextures() { syncExternalTexturePack(); return Object.keys(_procBuilders).sort(); }

  function mat4Perspective(out, fovYRad, aspect, near, far) {
    var f = 1.0 / Math.tan(fovYRad * 0.5), nf = 1.0 / (near - far);
    out.fill(0); out[0] = f / aspect; out[5] = f; out[10] = (far + near) * nf; out[11] = -1; out[14] = (2 * far * near) * nf;
    return out;
  }

  function mat4LookAt(out, ex, ey, ez, tx, ty, tz) {
    var zx = ex - tx, zy = ey - ty, zz = ez - tz, zl = Math.sqrt(zx * zx + zy * zy + zz * zz) || 1;
    zx /= zl; zy /= zl; zz /= zl;
    var xx = zz, xz = -zx, xl = Math.sqrt(xx * xx + xz * xz) || 1;
    xx /= xl; xz /= xl;
    var yx = zy * xz, yy = zz * xx - zx * xz, yz = -zy * xx;
    out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0; out[4] = 0; out[5] = yy; out[6] = zy; out[7] = 0;
    out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
    out[12] = -(xx * ex + xz * ez); out[13] = -(yx * ex + yy * ey + yz * ez); out[14] = -(zx * ex + zy * ey + zz * ez); out[15] = 1;
    return out;
  }

  function mat4Multiply(out, a, b) {
    for (var c = 0; c < 4; c += 1) {
      var b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      for (var r = 0; r < 4; r += 1) out[c * 4 + r] = a[r] * b0 + a[4 + r] * b1 + a[8 + r] * b2 + a[12 + r] * b3;
    }
    return out;
  }

  function mat4Invert(out, m) {
    var a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3], a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
    var a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11], a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
    var b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10;
    var b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    var b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30;
    var b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    var det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return null;
    det = 1.0 / det;
    out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return out;
  }

  function compileShader(gl, type, src) {
    var sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { if (typeof console !== "undefined" && console.warn) console.warn("B2eScene3d shader:", gl.getShaderInfoLog(sh)); gl.deleteShader(sh); return null; }
    return sh;
  }
  function createProgram(gl, vsSrc, fsSrc) {
    var vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc), fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { gl.deleteProgram(pr); return null; }
    return pr;
  }

  var MESH_VS = "attribute vec3 aPos;attribute vec3 aNorm;attribute vec2 aUv;" +
    "uniform mat4 uVP;uniform vec3 uCenter;uniform vec3 uSize;uniform vec2 uUvScale;" +
    "varying vec3 vWorldPos;varying vec3 vNorm;varying vec2 vUv;" +
    "void main(){vec3 wp=uCenter+aPos*uSize;vWorldPos=wp;vNorm=aNorm;vUv=aUv*uUvScale;gl_Position=uVP*vec4(wp,1.0);}";

  var MESH_FS = "precision mediump float;" +
    "varying vec3 vWorldPos;varying vec3 vNorm;varying vec2 vUv;" +
    "uniform sampler2D uTex;uniform float uUseTex;uniform vec3 uColor;uniform float uAlpha;uniform float uEmissive;" +
    "uniform vec3 uSunDir;uniform vec3 uSunCol;uniform vec3 uAmbSky;uniform vec3 uAmbGnd;" +
    "uniform vec3 uFogCol;uniform float uFogNear;uniform float uFogFar;uniform vec3 uCamPos;" +
    "uniform float uGreybox;uniform float uTime;uniform float uWave;" +
    "uniform int uLightCount;uniform vec3 uLightPos[8];uniform vec3 uLightCol[8];uniform vec2 uLightRI[8];" +
    "void main(){" +
    "vec2 uv=vUv;if(uWave>0.5)uv+=vec2(uTime*0.035,sin(vWorldPos.x*0.6+uTime*1.4)*0.04);" +
    "vec3 base=uUseTex>0.5?texture2D(uTex,uv).rgb*mix(vec3(1.0),uColor*1.68,0.46):uColor;" +
    "if(uGreybox>0.5){" +
    "vec2 gp=abs(vNorm.y)>0.5?vWorldPos.xz:(abs(vNorm.z)>0.5?vWorldPos.xy:vWorldPos.zy);" +
    "vec2 g1=abs(fract(gp-0.5)-0.5)/0.035;float l1=1.0-min(min(g1.x,g1.y),1.0);" +
    "vec2 g5=abs(fract(gp*0.2-0.5)-0.5)/0.012;float l5=1.0-min(min(g5.x,g5.y),1.0);" +
    "vec3 gb=mix(uColor*0.72+0.16,vec3(0.92,0.95,0.98),l1*0.44);" +
    "base=mix(gb,vec3(1.0,0.86,0.35),l5*0.68);}" +
    "vec3 n=normalize(vNorm);float ndl=max(dot(n,normalize(uSunDir)),0.0);" +
    "float isWall=1.0-step(0.5,abs(n.y));float wAo=mix(1.0,mix(0.62,1.0,clamp((vWorldPos.y-0.12)/0.65,0.0,1.0)),isWall);" +
    "vec3 hemi=mix(uAmbGnd,uAmbSky,n.y*0.5+0.5)*mix(1.06,0.86,isWall);" +
    "vec3 lit=base*wAo*(hemi*0.76+uSunCol*ndl*0.60)+base*uEmissive*0.85;" +
    "for(int i=0;i<8;i++){if(i<uLightCount){" +
    "vec3 lv=uLightPos[i]-vWorldPos;float dist=length(lv);" +
    "float att=max(0.0,1.0-dist/max(0.1,uLightRI[i].x));att=att*att*uLightRI[i].y;" +
    "lit+=base*uLightCol[i]*att*max(dot(n,normalize(lv)),0.24)*1.45;}}" +
    "if(uWave>0.5){float gl=pow(max(0.0,sin(vWorldPos.x*1.9+uTime*2.1)*cos(vWorldPos.z*2.3-uTime*1.6)),6.0);lit+=vec3(0.55,0.72,0.90)*gl*0.35;}" +
    "float fog=uGreybox>0.5?0.0:clamp((length(vWorldPos-uCamPos)-uFogNear)/max(1.0,uFogFar-uFogNear),0.0,0.70);" +
    "gl_FragColor=vec4(mix(lit,uFogCol,fog),uAlpha);}";

  var STANDEE_VS = "attribute vec2 aQuad;uniform mat4 uVP;uniform vec3 uBase;uniform vec2 uSize;" +
    "uniform float uFlipX;uniform float uFlat;uniform float uTime;uniform float uSway;varying vec2 vUv;varying vec3 vWorldPos;" +
    "void main(){vec3 wp;if(uFlat>0.5){wp=vec3(uBase.x+aQuad.x*uSize.x,uBase.y,uBase.z+aQuad.y*uSize.y);vUv=aQuad+0.5;}" +
    "else{float sway=(uSway>0.001)?sin(uTime*1.85+uBase.x*0.75+uBase.z*0.55)*uSway*max(0.0,aQuad.y+0.5)*uSize.y:0.0;" +
    "wp=vec3(uBase.x+aQuad.x*uSize.x+sway,uBase.y+(aQuad.y+0.5)*uSize.y,uBase.z);" +
    "vUv=vec2(uFlipX>0.5?(0.5-aQuad.x):(aQuad.x+0.5),0.5-aQuad.y);}" +
    "vWorldPos=wp;gl_Position=uVP*vec4(wp,1.0);}";

  var STANDEE_FS = "precision mediump float;varying vec2 vUv;varying vec3 vWorldPos;uniform sampler2D uTex;" +
    "uniform vec3 uTint;uniform float uAlpha;uniform float uShadow;uniform float uGreybox;uniform float uFlash;" +
    "uniform vec3 uSunCol;uniform vec3 uAmbSky;uniform vec3 uAmbGnd;" +
    "uniform int uLightCount;uniform vec3 uLightPos[8];uniform vec3 uLightCol[8];uniform vec2 uLightRI[8];" +
    "void main(){if(uShadow>0.5){vec2 d=(vUv-0.5)*2.0;float r2=dot(d,d);if(r2>1.0)discard;" +
    "gl_FragColor=vec4(0.03,0.04,0.08,(1.0-r2)*uAlpha);return;}" +
    "vec4 t=texture2D(uTex,vUv);if(t.a<0.35)discard;vec3 col=t.rgb*uTint;" +
    "vec3 sLit=mix(uAmbGnd,uAmbSky,0.65)*0.95+uSunCol*0.36;" +
    "for(int i=0;i<8;i++){if(i<uLightCount){vec3 lv=uLightPos[i]-vWorldPos;float dist=length(lv);" +
    "float att=max(0.0,1.0-dist/max(0.1,uLightRI[i].x));att=att*att*uLightRI[i].y;sLit+=uLightCol[i]*att*0.85;}}" +
    "if(uGreybox>0.5)col=mix(uTint*0.86,t.rgb,0.30);else col*=clamp(sLit,vec3(0.55),vec3(1.45));" +
    "if(uFlash>0.01)col=mix(col,vec3(1.0,0.96,0.86),uFlash);" +
    "gl_FragColor=vec4(col,t.a*uAlpha);}";

  var SHADOW_VS = "attribute vec3 aSPos;attribute vec2 aSUv;attribute float aSAlp;uniform mat4 uVP;varying vec2 vUv;varying float vAlp;" +
    "void main(){vUv=aSUv;vAlp=aSAlp;gl_Position=uVP*vec4(aSPos,1.0);}";
  var SHADOW_FS = "precision mediump float;varying vec2 vUv;varying float vAlp;" +
    "void main(){vec2 d=(vUv-0.5)*2.0;float r2=dot(d,d);if(r2>1.0)discard;gl_FragColor=vec4(0.03,0.04,0.08,(1.0-r2)*vAlp);}";

  function buildBoxVertices() {
    var faces = [
      { n: [0, 1, 0], v: [[-0.5, 0.5, -0.5, 0, 0], [0.5, 0.5, -0.5, 1, 0], [0.5, 0.5, 0.5, 1, 1], [-0.5, 0.5, 0.5, 0, 1]] },
      { n: [0, -1, 0], v: [[-0.5, -0.5, 0.5, 0, 0], [0.5, -0.5, 0.5, 1, 0], [0.5, -0.5, -0.5, 1, 1], [-0.5, -0.5, -0.5, 0, 1]] },
      { n: [0, 0, 1], v: [[-0.5, 0.5, 0.5, 0, 0], [0.5, 0.5, 0.5, 1, 0], [0.5, -0.5, 0.5, 1, 1], [-0.5, -0.5, 0.5, 0, 1]] },
      { n: [0, 0, -1], v: [[0.5, 0.5, -0.5, 0, 0], [-0.5, 0.5, -0.5, 1, 0], [-0.5, -0.5, -0.5, 1, 1], [0.5, -0.5, -0.5, 0, 1]] },
      { n: [1, 0, 0], v: [[0.5, 0.5, 0.5, 0, 0], [0.5, 0.5, -0.5, 1, 0], [0.5, -0.5, -0.5, 1, 1], [0.5, -0.5, 0.5, 0, 1]] },
      { n: [-1, 0, 0], v: [[-0.5, 0.5, -0.5, 0, 0], [-0.5, 0.5, 0.5, 1, 0], [-0.5, -0.5, 0.5, 1, 1], [-0.5, -0.5, -0.5, 0, 1]] },
    ];
    var out = [], idx = [0, 3, 2, 0, 2, 1];
    for (var i = 0; i < faces.length; i += 1) {
      for (var k = 0; k < 6; k += 1) {
        var pt = faces[i].v[idx[k]];
        out.push(pt[0], pt[1], pt[2], faces[i].n[0], faces[i].n[1], faces[i].n[2], pt[3], pt[4]);
      }
    }
    return new Float32Array(out);
  }

  function makeCanvasTex(gl, size, drawFn, repeat) {
    var cv = document.createElement("canvas"); cv.width = size; cv.height = size;
    drawFn(cv.getContext("2d"), size, size);
    var tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }
  function getProceduralTexture(gl, key) {
    if (!key) return null;
    if (!_procSynced) syncExternalTexturePack();
    if (_texCache[key]) return _texCache[key];
    var spec = _procBuilders[key];
    if (!spec || typeof spec.draw !== "function") return null;
    return (_texCache[key] = makeCanvasTex(gl, spec.size || 256, spec.draw, spec.repeat !== false));
  }
  function ensureGl(w, h) {
    if (!_canvas && typeof document !== "undefined") _canvas = document.createElement("canvas");
    if (!_canvas) return null;
    if (!_gl) {
      var opts = { alpha: true, depth: true, antialias: true, premultipliedAlpha: false, preserveDrawingBuffer: false };
      _gl = _canvas.getContext("webgl2", opts) || _canvas.getContext("webgl", opts) || _canvas.getContext("experimental-webgl", opts);
      if (!_gl) return null;
      _meshProg = createProgram(_gl, MESH_VS, MESH_FS); _standeeProg = createProgram(_gl, STANDEE_VS, STANDEE_FS); _shadowProg = createProgram(_gl, SHADOW_VS, SHADOW_FS);
      _boxVerts = buildBoxVertices(); _meshBatchVbo = _gl.createBuffer(); _shadowBatchVbo = _gl.createBuffer(); _quadVbo = _gl.createBuffer();
      _gl.bindBuffer(_gl.ARRAY_BUFFER, _quadVbo);
      _gl.bufferData(_gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, 0.5]), _gl.STATIC_DRAW);
      syncExternalTexturePack(); getProceduralTexture(_gl, "granite-curb");
    }
    var tw = Math.max(2, Math.round(w)), th = Math.max(2, Math.round(h));
    if (_canvas.width !== tw || _canvas.height !== th) { _canvas.width = tw; _canvas.height = th; }
    return _gl;
  }
  function getImageTexture(gl, key, img, dynamic) {
    if (!img) return null;
    if (typeof img.complete === "boolean" && !img.complete) return null;
    var ck = "img:" + key, hit = _texCache[ck], w = img.naturalWidth || img.width || 0, h = img.naturalHeight || img.height || 0;
    if (w < 2 || h < 2) return null;
    if (hit && hit._srcImg === img && !dynamic) return hit;
    var tex = hit || gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); } catch (e) { if (!hit) gl.deleteTexture(tex); return null; }
    if (!hit) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      _texCache[ck] = tex;
    }
    tex._srcImg = img;
    return tex;
  }
  function selectNearestLights(lights, refX, refZ, maxCount) {
    var list = Array.isArray(lights) ? lights : [], cap = Math.max(1, Math.min(MAX_LIGHTS, Number(maxCount) || MAX_LIGHTS));
    if (list.length <= cap) return list.slice();
    var rx = Number(refX) || 0, rz = Number(refZ) || 0, scored = [], out = [];
    for (var i = 0; i < list.length; i += 1) { var l = list[i]; if (!l) continue; var dx = (Number(l.x) || 0) - rx, dz = (Number(l.z) || 0) - rz; scored.push({ light: l, d2: dx * dx + dz * dz }); }
    scored.sort(function (a, b) { return a.d2 - b.d2; });
    for (var k = 0; k < scored.length && k < cap; k += 1) out.push(scored[k].light);
    return out;
  }
  function uploadLights(gl, prog, lights, count) {
    gl.uniform1i(gl.getUniformLocation(prog, "uLightCount"), _greybox ? 0 : count);
    for (var i = 0; i < count; i += 1) {
      var l = lights[i];
      gl.uniform3f(gl.getUniformLocation(prog, "uLightPos[" + i + "]"), l.x, l.y, l.z);
      gl.uniform3fv(gl.getUniformLocation(prog, "uLightCol[" + i + "]"), l.color);
      gl.uniform2f(gl.getUniformLocation(prog, "uLightRI[" + i + "]"), l.radius || l.r || 9, l.intensity || 1);
    }
  }
  function disableAttribs(gl, locs) { for (var i = 0; i < locs.length; i += 1) { if (locs[i] >= 0) gl.disableVertexAttribArray(locs[i]); } }

  function renderFrame(ctx2d, compiled, opts) {
    if (!ctx2d || !compiled || !opts) return false;
    var W = Math.max(2, opts.W || 1280), H = Math.max(2, opts.H || 720);
    var wy0 = opts.wy0 || 0, vh = Math.max(120, opts.vh || H), dpr = Math.min(2, opts.dpr || 1);
    var gl = ensureGl(W * dpr, vh * dpr);
    if (!gl || !_meshProg || !_standeeProg) return false;

    var specApi = root.B2eSceneSpec, pxPerM = (specApi && specApi.PX_PER_M) || 52;
    var worldW = (specApi && specApi.WORLD_W) || 1920, worldH = (specApi && specApi.WORLD_H) || 1080;
    var focusX = (Number(opts.focusWx) - worldW * 0.5) / pxPerM, focusZ = (Number(opts.focusWy) - worldH * 0.5) / pxPerM;
    var aspect = W / vh, camCfg = compiled.camera || {};
    var pitchRad = (((typeof opts.pitchDeg === "number" ? opts.pitchDeg : (camCfg.pitchDeg || 36))) * Math.PI) / 180;
    var baseFov = typeof opts.vFovDeg === "number" ? opts.vFovDeg : (camCfg.vFovDeg || 36);
    var vFovRad = ((aspect < 0.85 ? Math.max(baseFov, 44) : baseFov) * Math.PI) / 180;
    var targetWidthM = aspect < 0.85 ? (typeof opts.portraitWidthM === "number" ? opts.portraitWidthM : (camCfg.portraitWidthM || 11.0)) : (typeof opts.landscapeWidthM === "number" ? opts.landscapeWidthM : (camCfg.landscapeWidthM || 19.5));
    var halfW = targetWidthM * 0.5, tanHalfH = Math.tan(vFovRad * 0.5);
    var dist = Math.max(6.5, Math.min(44, halfW / Math.max(0.20, tanHalfH * aspect)));
    if (typeof opts.camDistMult === "number" && opts.camDistMult > 0.2) dist = Math.max(4.5, Math.min(58, dist * opts.camDistMult));
    var clampedX = typeof opts.camTargetX === "number" ? opts.camTargetX : (halfW * 0.9 >= 17 ? 0 : Math.max(-18 + halfW * 0.65, Math.min(18 - halfW * 0.65, focusX)));
    var targetY = typeof opts.targetY === "number" ? opts.targetY : 0.65;
    var minTZ = typeof camCfg.minTargetZ === "number" ? camCfg.minTargetZ : -1.6;
    var maxTZ = typeof camCfg.maxTargetZ === "number" ? camCfg.maxTargetZ : 2.6;
    var targetZ = typeof opts.camTargetZ === "number" ? opts.camTargetZ : Math.max(minTZ, Math.min(maxTZ, focusZ * 0.55 + 0.55));
    var yawRad = ((typeof opts.camYawDeg === "number" ? opts.camYawDeg : 0) * Math.PI) / 180;
    var hDist = Math.cos(pitchRad) * dist;
    var camX = clampedX + Math.sin(yawRad) * hDist, camY = targetY + Math.sin(pitchRad) * dist, camZ = targetZ + Math.cos(yawRad) * hDist;

    var proj = new Float32Array(16), view = new Float32Array(16);
    mat4Perspective(proj, vFovRad, aspect, 0.5, 110); mat4LookAt(view, camX, camY, camZ, clampedX, targetY, targetZ);
    mat4Multiply(_lastVP, proj, view);
    var effW = 2 * dist * tanHalfH * aspect;
    _lastView = { w: W, h: H, wy0: wy0, vh: vh, camX: camX, camY: camY, camZ: camZ, effWidthM: Number(effW.toFixed(2)), pxPerM: W / Math.max(1, effW) };

    var th = compiled.theme || {}, sky = _greybox ? [0.16, 0.20, 0.27] : (th.skyHorizon || [0.56, 0.39, 0.27]);
    gl.viewport(0, 0, _canvas.width, _canvas.height);
    if (opts.transparentSky && !_greybox) gl.clearColor(0, 0, 0, 0); else gl.clearColor(sky[0], sky[1], sky[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(_meshProg);
    var mu = function (n) { return gl.getUniformLocation(_meshProg, n); };
    var uTex = mu("uTex"), uUseTex = mu("uUseTex"), uColor = mu("uColor"), uAlpha = mu("uAlpha"), uWave = mu("uWave"), uEmissive = mu("uEmissive");
    gl.uniformMatrix4fv(mu("uVP"), false, _lastVP);
    gl.uniform3fv(mu("uSunDir"), th.sunDir || [-0.46, 0.7, 0.54]); gl.uniform3fv(mu("uSunCol"), th.sunColor || [1, 0.86, 0.66]);
    gl.uniform3fv(mu("uAmbSky"), th.ambientSky || [0.46, 0.50, 0.62]); gl.uniform3fv(mu("uAmbGnd"), th.ambientGround || [0.24, 0.19, 0.17]);
    gl.uniform3fv(mu("uFogCol"), th.fogColor || [0.34, 0.26, 0.24]); gl.uniform1f(mu("uFogNear"), th.fogNear || 20); gl.uniform1f(mu("uFogFar"), th.fogFar || 54);
    gl.uniform3f(mu("uCamPos"), camX, camY, camZ); gl.uniform1f(mu("uGreybox"), _greybox ? 1.0 : 0.0); gl.uniform1f(mu("uTime"), Number(opts.timeSec) || 0);
    var nearLights = selectNearestLights(compiled.lights || [], focusX, focusZ, MAX_LIGHTS), lCount = nearLights.length;
    uploadLights(gl, _meshProg, nearLights, lCount);

    gl.bindBuffer(gl.ARRAY_BUFFER, _meshBatchVbo);
    var aPos = gl.getAttribLocation(_meshProg, "aPos"), aNorm = gl.getAttribLocation(_meshProg, "aNorm"), aUv = gl.getAttribLocation(_meshProg, "aUv");
    if (aPos >= 0) { gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 32, 0); }
    if (aNorm >= 0) { gl.enableVertexAttribArray(aNorm); gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, 32, 12); }
    if (aUv >= 0) { gl.enableVertexAttribArray(aUv); gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 32, 24); }
    var meshes = compiled.meshes || [], bKey = _greybox ? "gb" : "tex", meshDraws = 0;
    if (!compiled._batchCache) compiled._batchCache = {};
    var groups = compiled._batchCache[bKey];
    if (!groups) {
      groups = groupMeshesForBatching(meshes, _greybox);
      for (var gci = 0; gci < groups.length; gci += 1) {
        var cg = groups[gci], cMeshes = cg.meshes, cBuf = new Float32Array(cMeshes.length * 36 * 8), off = 0;
        for (var cmi = 0; cmi < cMeshes.length; cmi += 1) {
          var cm = cMeshes[cmi], ru = cm.repeatU || 1, rv = cm.repeatV || 1, rs = cm.rampSlope;
          for (var vi = 0; vi < 288; vi += 8) {
            var vx = cm.cx + _boxVerts[vi] * cm.w, vy = cm.cy + _boxVerts[vi + 1] * cm.h, vz = cm.cz + _boxVerts[vi + 2] * cm.d;
            if (rs && _boxVerts[vi + 1] > 0) {
              var uR = (rs.dir === "w" || rs.dir === "west") ? (0.5 - _boxVerts[vi])
                : ((rs.dir === "s" || rs.dir === "south") ? (_boxVerts[vi + 2] + 0.5)
                : ((rs.dir === "n" || rs.dir === "north") ? (0.5 - _boxVerts[vi + 2]) : (_boxVerts[vi] + 0.5)));
              vy = rs.y0 + (rs.y1 - rs.y0) * Math.max(0, Math.min(1, uR));
            }
            cBuf[off] = vx; cBuf[off + 1] = vy; cBuf[off + 2] = vz;
            cBuf[off + 3] = _boxVerts[vi + 3]; cBuf[off + 4] = _boxVerts[vi + 4]; cBuf[off + 5] = _boxVerts[vi + 5];
            cBuf[off + 6] = _boxVerts[vi + 6] * ru; cBuf[off + 7] = _boxVerts[vi + 7] * rv; off += 8;
          }
        }
        cg.verts = cBuf;
      }
      compiled._batchCache[bKey] = groups;
    }
    gl.uniform3f(mu("uCenter"), 0, 0, 0); gl.uniform3f(mu("uSize"), 1, 1, 1); gl.uniform2f(mu("uUvScale"), 1, 1);
    for (var gi = 0; gi < groups.length; gi += 1) {
      var grp = groups[gi], pTex = !_greybox && grp.textureKey ? getProceduralTexture(gl, grp.textureKey) : null;
      gl.bufferData(gl.ARRAY_BUFFER, grp.verts, gl.STATIC_DRAW);
      gl.uniform3fv(uColor, grp.color); gl.uniform1f(uAlpha, grp.alpha); gl.uniform1f(uWave, grp.wave ? 1.0 : 0.0); gl.uniform1f(uEmissive, _greybox ? 0.0 : (grp.emissive || 0.0));
      if (pTex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pTex); gl.uniform1i(uTex, 0); gl.uniform1f(uUseTex, 1.0); } else gl.uniform1f(uUseTex, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, grp.meshes.length * 36); meshDraws += 1;
    }
    var mPlats = compiled.movingPlatforms || [], mfApi = root.B2eMotionFeel;
    if (mPlats.length > 0) {
      gl.bufferData(gl.ARRAY_BUFFER, _boxVerts, gl.DYNAMIC_DRAW);
      var pTexMp = !_greybox ? getProceduralTexture(gl, "timber-deck") : null;
      if (pTexMp) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pTexMp); gl.uniform1i(uTex, 0); gl.uniform1f(uUseTex, 1.0); } else gl.uniform1f(uUseTex, 0.0);
      gl.uniform1f(uWave, 0.0); gl.uniform1f(uAlpha, 1.0); gl.uniform1f(uEmissive, 0.0); gl.uniform2f(mu("uUvScale"), 1, 1);
      for (var mpi = 0; mpi < mPlats.length; mpi += 1) {
        var mpDef = mPlats[mpi], mpPos = (mfApi && mfApi.sampleMovingPlatform) ? mfApi.sampleMovingPlatform(mpDef, Number(opts.timeSec) || 0) : { x: mpDef.x0, y: mpDef.y0, z: mpDef.z0, w: mpDef.w || 2.6, d: mpDef.d || 2.2, h: mpDef.h || 0.34 };
        gl.uniform3f(mu("uCenter"), mpPos.x, mpPos.y - mpPos.h * 0.5, mpPos.z);
        gl.uniform3f(mu("uSize"), mpPos.w, mpPos.h, mpPos.d);
        gl.uniform3fv(uColor, mpDef.color || [0.80, 0.62, 0.32]);
        gl.drawArrays(gl.TRIANGLES, 0, 36); meshDraws += 1;
      }
    }
    disableAttribs(gl, [aPos, aNorm, aUv]);

    var getImg = opts.getImage || function () { return null; };
    gl.useProgram(_standeeProg);
    var su = function (n) { return gl.getUniformLocation(_standeeProg, n); };
    var sBase = su("uBase"), sSize = su("uSize"), sFlipX = su("uFlipX"), sFlat = su("uFlat"), sTime = su("uTime"), sSway = su("uSway");
    var sTex = su("uTex"), sTint = su("uTint"), sAlpha = su("uAlpha"), sShadow = su("uShadow"), sGreybox = su("uGreybox"), sFlash = su("uFlash");
    var swayMult = typeof opts.windSwayMult === "number" ? opts.windSwayMult : 1.0;
    gl.uniformMatrix4fv(su("uVP"), false, _lastVP); gl.uniform1f(sTime, Number(opts.timeSec) || 0); gl.uniform1f(sSway, 0.0);
    gl.uniform3fv(su("uSunCol"), th.sunColor || [1, 0.86, 0.66]); gl.uniform3fv(su("uAmbSky"), th.ambientSky || [0.46, 0.50, 0.62]); gl.uniform3fv(su("uAmbGnd"), th.ambientGround || [0.24, 0.19, 0.17]);
    uploadLights(gl, _standeeProg, nearLights, lCount);
    gl.bindBuffer(gl.ARRAY_BUFFER, _quadVbo);
    var saQuad = gl.getAttribLocation(_standeeProg, "aQuad");
    if (saQuad >= 0) { gl.enableVertexAttribArray(saQuad); gl.vertexAttribPointer(saQuad, 2, gl.FLOAT, false, 0, 0); }

    var allStandees = (compiled.standees || []).slice(), dyn = Array.isArray(opts.dynamicStandees) ? opts.dynamicStandees : [];
    for (var di = 0; di < dyn.length; di += 1) { if (dyn[di]) allStandees.push(dyn[di]); }
    allStandees.sort(function (a, b) { return a.z - b.z; });
    var resolvedTex = new Array(allStandees.length), resolvedImg = new Array(allStandees.length);
    for (var rti = 0; rti < allStandees.length; rti += 1) {
      var rst = allStandees[rti], rImg = rst.image || getImg(rst.key);
      var rTex = rst.textureKey ? getProceduralTexture(gl, rst.textureKey) : getImageTexture(gl, rst.key + (rst.cacheTag || ""), rImg, Boolean(rst.dynamic));
      if (!rTex && _greybox) rTex = getProceduralTexture(gl, "granite-curb");
      resolvedImg[rti] = rImg; resolvedTex[rti] = rTex;
    }

    gl.depthMask(false);
    if (!_greybox) {
      var decals = compiled.decals || [];
      for (var dci = 0; dci < decals.length; dci += 1) {
        var dc = decals[dci], dTex = getImageTexture(gl, dc.key, getImg(dc.key), false);
        if (!dTex) continue;
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, dTex); gl.uniform1i(sTex, 0);
        gl.uniform3f(sBase, dc.x, dc.y || 0.015, dc.z); gl.uniform2f(sSize, dc.w, dc.d);
        gl.uniform1f(sFlipX, 0); gl.uniform1f(sFlat, 1.0); gl.uniform3f(sTint, 1, 1, 1);
        gl.uniform1f(sAlpha, dc.alpha || 0.85); gl.uniform1f(sShadow, 0); gl.uniform1f(sGreybox, 0); gl.uniform1f(sFlash, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
    }
    var shadowVerts = [], shCount = 0;
    for (var shi = 0; shi < allStandees.length; shi += 1) {
      var sst = allStandees[shi];
      if (sst.noShadow || !resolvedTex[shi]) continue;
      var sy0 = (typeof sst.groundY === "number" ? sst.groundY : sst.y) + 0.018;
      var lift = Math.max(0, (sst.y || 0) - (typeof sst.groundY === "number" ? sst.groundY : sst.y));
      var altSc = Math.max(0.44, 1.0 - lift * 0.42), shBaseW = typeof sst.shadowW === "number" ? sst.shadowW : sst.width_m;
      var sw = Math.max(0.38, shBaseW * 0.90 * altSc), sd = Math.max(0.22, shBaseW * 0.40 * altSc);
      var shAlp = (typeof sst.shadowAlpha === "number" ? sst.shadowAlpha : 0.44) * altSc;
      var sx0 = sst.x - sw * 0.5, sx1 = sst.x + sw * 0.5, sz0 = sst.z - sd * 0.5, sz1 = sst.z + sd * 0.5;
      shadowVerts.push(sx0, sy0, sz0, 0, 0, shAlp, sx1, sy0, sz0, 1, 0, shAlp, sx1, sy0, sz1, 1, 1, shAlp, sx0, sy0, sz0, 0, 0, shAlp, sx1, sy0, sz1, 1, 1, shAlp, sx0, sy0, sz1, 0, 1, shAlp);
      shCount += 1;
    }
    var shDraws = 0;
    if (shCount > 0 && _shadowProg) {
      disableAttribs(gl, [saQuad]);
      gl.useProgram(_shadowProg); gl.uniformMatrix4fv(gl.getUniformLocation(_shadowProg, "uVP"), false, _lastVP);
      gl.bindBuffer(gl.ARRAY_BUFFER, _shadowBatchVbo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shadowVerts), gl.DYNAMIC_DRAW);
      var aSPos = gl.getAttribLocation(_shadowProg, "aSPos"), aSUv = gl.getAttribLocation(_shadowProg, "aSUv"), aSAlp = gl.getAttribLocation(_shadowProg, "aSAlp");
      if (aSPos >= 0) { gl.enableVertexAttribArray(aSPos); gl.vertexAttribPointer(aSPos, 3, gl.FLOAT, false, 24, 0); }
      if (aSUv >= 0) { gl.enableVertexAttribArray(aSUv); gl.vertexAttribPointer(aSUv, 2, gl.FLOAT, false, 24, 12); }
      if (aSAlp >= 0) { gl.enableVertexAttribArray(aSAlp); gl.vertexAttribPointer(aSAlp, 1, gl.FLOAT, false, 24, 20); }
      gl.drawArrays(gl.TRIANGLES, 0, shCount * 6);
      disableAttribs(gl, [aSPos, aSUv, aSAlp]); shDraws = 1;
      gl.useProgram(_standeeProg); gl.bindBuffer(gl.ARRAY_BUFFER, _quadVbo);
      if (saQuad >= 0) { gl.enableVertexAttribArray(saQuad); gl.vertexAttribPointer(saQuad, 2, gl.FLOAT, false, 0, 0); }
    }

    gl.depthMask(true);
    var stDraws = 0;
    for (var sti = 0; sti < allStandees.length; sti += 1) {
      var st = allStandees[sti], sImg = resolvedImg[sti], tex = resolvedTex[sti];
      if (!tex) continue;
      var wM = st.width_m;
      if (sImg && !st.fixedWidth && (sImg.naturalWidth || sImg.width) && (sImg.naturalHeight || sImg.height)) {
        wM = st.height_m * ((sImg.naturalWidth || sImg.width) / Math.max(1, sImg.naturalHeight || sImg.height));
      }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(sTex, 0);
      gl.uniform3f(sBase, st.x, st.y, st.z); gl.uniform2f(sSize, wM, st.height_m);
      gl.uniform1f(sFlipX, st.flipX ? 1.0 : 0.0); gl.uniform1f(sFlat, 0.0); gl.uniform1f(sSway, (Number(st.windSway) || 0) * swayMult);
      var tint = st.tint || (_greybox ? (st.kind === "hero" ? [0.25, 0.85, 1.0] : (st.kind === "humanoid" ? [1.0, 0.78, 0.25] : [0.85, 0.88, 0.94])) : [1, 1, 1]);
      gl.uniform3fv(sTint, tint); gl.uniform1f(sAlpha, st.alpha != null ? st.alpha : 1);
      gl.uniform1f(sShadow, 0); gl.uniform1f(sGreybox, _greybox ? 1.0 : 0.0); gl.uniform1f(sFlash, st.flash || 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6); stDraws += 1;
    }
    disableAttribs(gl, [saQuad]);
    _lastStats = { meshCount: meshes.length, meshDrawCalls: meshDraws, shadowCount: shCount, shadowDrawCalls: shDraws, standeeDrawCalls: stDraws, totalDrawCalls: meshDraws + shDraws + stDraws };

    ctx2d.save(); ctx2d.drawImage(_canvas, 0, wy0, W, vh);
    if (_greybox) drawGreyboxLabels(ctx2d, compiled, allStandees);
    ctx2d.restore();
    return true;
  }

  function projectMeters(x, y, z) {
    var m = _lastVP;
    var cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13];
    var cz = m[2] * x + m[6] * y + m[10] * z + m[14], cw = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (Math.abs(cw) < 0.0001) cw = 0.0001;
    return { sx: ((cx / cw) * 0.5 + 0.5) * _lastView.w, sy: _lastView.wy0 + (0.5 - (cy / cw) * 0.5) * _lastView.vh, pxPerMeter: _lastView.pxPerM * (16 / Math.max(4, cw)), ndcZ: cz / cw };
  }

  function projectWorld(wx, wy, wz) {
    var specApi = root.B2eSceneSpec, pxPerM = (specApi && specApi.PX_PER_M) || 52;
    var worldW = (specApi && specApi.WORLD_W) || 1920, worldH = (specApi && specApi.WORLD_H) || 1080;
    return projectMeters((Number(wx) - worldW * 0.5) / pxPerM, (Number(wz) || 0) / pxPerM, (Number(wy) - worldH * 0.5) / pxPerM);
  }

  function drawGreyboxLabels(ctx, compiled, standees) {
    ctx.save(); ctx.font = "700 11px ui-monospace, SFMono-Regular, Menlo, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (var i = 0; i < standees.length; i += 1) {
      var st = standees[i];
      if (!st.label) continue;
      var top = projectMeters(st.x, st.y + st.height_m + 0.28, st.z);
      if (top.sx < 24 || top.sx > _lastView.w - 24 || top.sy < _lastView.wy0 + 18 || top.sy > _lastView.wy0 + _lastView.vh - 18) continue;
      var tw = ctx.measureText(st.label).width + 10;
      ctx.fillStyle = "rgba(8,12,22,0.84)"; ctx.strokeStyle = st.kind === "hero" ? "#38bdf8" : (st.kind === "humanoid" ? "#facc15" : "#94a3b8"); ctx.lineWidth = 1.2;
      ctx.fillRect(top.sx - tw * 0.5, top.sy - 9, tw, 18); ctx.strokeRect(top.sx - tw * 0.5, top.sy - 9, tw, 18);
      ctx.fillStyle = "#f8fafc"; ctx.fillText(st.label, top.sx, top.sy);
    }
    var badge = "GREYBOX 1m GRID | " + (compiled.title || compiled.archetype) + " | W=" + _lastView.effWidthM + "m";
    var bw = ctx.measureText(badge).width + 16;
    ctx.fillStyle = "rgba(8,12,22,0.88)"; ctx.fillRect(14, _lastView.wy0 + 48, bw, 22);
    ctx.strokeStyle = "#facc15"; ctx.strokeRect(14, _lastView.wy0 + 48, bw, 22);
    ctx.textAlign = "left"; ctx.fillStyle = "#fde047"; ctx.fillText(badge, 22, _lastView.wy0 + 59);
    ctx.restore();
  }

  function groupMeshesForBatching(meshes, greybox) {
    var list = Array.isArray(meshes) ? meshes : [], map = {}, out = [];
    for (var i = 0; i < list.length; i += 1) {
      var m = list[i], col = m.color || [0.45, 0.45, 0.48], alpha = m.alpha != null ? m.alpha : 1, wave = Boolean(m.wave), em = Number(m.emissive) || 0;
      var tk = greybox ? "" : (m.textureKey || "");
      var key = tk + "|" + col[0].toFixed(2) + "," + col[1].toFixed(2) + "," + col[2].toFixed(2) + "|" + alpha.toFixed(2) + "|" + (wave ? 1 : 0) + "|" + Math.round(em * 10);
      if (!map[key]) { map[key] = { key: key, textureKey: tk, color: col, alpha: alpha, wave: wave, emissive: em, meshes: [] }; out.push(map[key]); }
      map[key].meshes.push(m);
    }
    return out;
  }

  function screenToGroundMeters(sx, sy, groundY) {
    var inv = new Float32Array(16);
    if (!mat4Invert(inv, _lastVP)) return null;
    var ndcX = (Number(sx) / Math.max(1, _lastView.w)) * 2 - 1;
    var ndcY = 1 - ((Number(sy) - _lastView.wy0) / Math.max(1, _lastView.vh)) * 2;
    function unproj(z) {
      var x = inv[0] * ndcX + inv[4] * ndcY + inv[8] * z + inv[12];
      var y = inv[1] * ndcX + inv[5] * ndcY + inv[9] * z + inv[13];
      var pz = inv[2] * ndcX + inv[6] * ndcY + inv[10] * z + inv[14];
      var w = inv[3] * ndcX + inv[7] * ndcY + inv[11] * z + inv[15] || 1;
      return [x / w, y / w, pz / w];
    }
    var p0 = unproj(-1), p1 = unproj(1), dy = p1[1] - p0[1];
    if (Math.abs(dy) < 0.0001) return null;
    var gy = typeof groundY === "number" ? groundY : 0, t = (gy - p0[1]) / dy;
    if (t < 0 || t > 1) return null;
    return { x: Number((p0[0] + (p1[0] - p0[0]) * t).toFixed(3)), y: gy, z: Number((p0[2] + (p1[2] - p0[2]) * t).toFixed(3)) };
  }

  return {
    MAX_LIGHTS: MAX_LIGHTS,
    setGreybox: setGreybox, isGreybox: isGreybox, renderFrame: renderFrame,
    projectWorld: projectWorld, projectMeters: projectMeters, screenToGroundMeters: screenToGroundMeters,
    registerProceduralTexture: registerProceduralTexture,
    listProceduralTextures: listProceduralTextures,
    selectNearestLights: selectNearestLights,
    groupMeshesForBatching: groupMeshesForBatching,
    getLastRenderStats: function () { return Object.assign({}, _lastStats); },
    getLastView: function () { return Object.assign({}, _lastView); },
  };
});
