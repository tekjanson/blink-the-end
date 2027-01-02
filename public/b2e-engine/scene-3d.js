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

  // WebView 74 safe: strict ES5 syntax (var/function only).
  // B2E Engine — Zero-Dependency WebGL1/WebGL2 HD-2D Scene Renderer (<= 650 lines).

  var _canvas = null, _gl = null, _meshProg = null, _standeeProg = null, _shadowProg = null;
  var _boxVerts = null, _meshBatchVbo = null, _shadowBatchVbo = null, _quadVbo = null, _texCache = {}, _procBuilt = false, _greybox = false;
  var _lastStats = { meshCount: 0, meshDrawCalls: 0, shadowCount: 0, shadowDrawCalls: 0, standeeDrawCalls: 0, totalDrawCalls: 0 };
  var _lastVP = new Float32Array(16);
  var _lastView = { w: 1280, h: 720, wy0: 0, vh: 720, camX: 0, camY: 10, camZ: 14, effWidthM: 22.5, pxPerM: 52 };

  try {
    if (typeof window !== "undefined" && window.location && /[?&]greybox=1\b/.test(window.location.search || "")) _greybox = true;
  } catch (e) {}

  function setGreybox(on) { _greybox = Boolean(on); }
  function isGreybox() { return _greybox; }

  function mat4Perspective(out, fovYRad, aspect, near, far) {
    var f = 1.0 / Math.tan(fovYRad * 0.5), nf = 1.0 / (near - far);
    out[0] = f / aspect; out[1] = 0; out[2] = 0; out[3] = 0;
    out[4] = 0; out[5] = f; out[6] = 0; out[7] = 0;
    out[8] = 0; out[9] = 0; out[10] = (far + near) * nf; out[11] = -1;
    out[12] = 0; out[13] = 0; out[14] = (2 * far * near) * nf; out[15] = 0;
    return out;
  }

  function mat4LookAt(out, ex, ey, ez, tx, ty, tz) {
    var zx = ex - tx, zy = ey - ty, zz = ez - tz;
    var zl = Math.sqrt(zx * zx + zy * zy + zz * zz) || 1;
    zx /= zl; zy /= zl; zz /= zl;
    var xx = zz, xz = -zx, xl = Math.sqrt(xx * xx + xz * xz) || 1;
    xx /= xl; xz /= xl;
    var yx = zy * xz, yy = zz * xx - zx * xz, yz = -zy * xx;
    out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
    out[4] = 0; out[5] = yy; out[6] = zy; out[7] = 0;
    out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
    out[12] = -(xx * ex + xz * ez);
    out[13] = -(yx * ex + yy * ey + yz * ez);
    out[14] = -(zx * ex + zy * ey + zz * ez);
    out[15] = 1;
    return out;
  }

  function mat4Multiply(out, a, b) {
    for (var c = 0; c < 4; c += 1) {
      var b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      for (var r = 0; r < 4; r += 1) {
        out[c * 4 + r] = a[r] * b0 + a[4 + r] * b1 + a[8 + r] * b2 + a[12 + r] * b3;
      }
    }
    return out;
  }

  function compileShader(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      if (typeof console !== "undefined" && console.warn) console.warn("B2eScene3d shader:", gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    var vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    var fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    var pr = gl.createProgram();
    gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { gl.deleteProgram(pr); return null; }
    return pr;
  }

  var MESH_VS = "attribute vec3 aPos;attribute vec3 aNorm;attribute vec2 aUv;" +
    "uniform mat4 uVP;uniform vec3 uCenter;uniform vec3 uSize;uniform vec2 uUvScale;" +
    "varying vec3 vWorldPos;varying vec3 vNorm;varying vec2 vUv;" +
    "void main(){vec3 wp=uCenter+aPos*uSize;vWorldPos=wp;vNorm=aNorm;vUv=aUv*uUvScale;gl_Position=uVP*vec4(wp,1.0);}";

  var MESH_FS = "precision mediump float;" +
    "varying vec3 vWorldPos;varying vec3 vNorm;varying vec2 vUv;" +
    "uniform sampler2D uTex;uniform float uUseTex;uniform vec3 uColor;uniform float uAlpha;" +
    "uniform vec3 uSunDir;uniform vec3 uSunCol;uniform vec3 uAmbSky;uniform vec3 uAmbGnd;" +
    "uniform vec3 uFogCol;uniform float uFogNear;uniform float uFogFar;uniform vec3 uCamPos;" +
    "uniform float uGreybox;uniform float uTime;uniform float uWave;" +
    "uniform int uLightCount;uniform vec3 uLightPos[4];uniform vec3 uLightCol[4];uniform vec2 uLightRI[4];" +
    "void main(){" +
    "vec2 uv=vUv;if(uWave>0.5)uv+=vec2(uTime*0.035,sin(vWorldPos.x*0.6+uTime*1.4)*0.04);" +
    "vec3 base=uUseTex>0.5?texture2D(uTex,uv).rgb*mix(vec3(1.0),uColor*1.55,0.22):uColor;" +
    "if(uGreybox>0.5){" +
    "vec2 gp=abs(vNorm.y)>0.5?vWorldPos.xz:(abs(vNorm.z)>0.5?vWorldPos.xy:vWorldPos.zy);" +
    "vec2 g1=abs(fract(gp-0.5)-0.5)/0.035;float l1=1.0-min(min(g1.x,g1.y),1.0);" +
    "vec2 g5=abs(fract(gp*0.2-0.5)-0.5)/0.012;float l5=1.0-min(min(g5.x,g5.y),1.0);" +
    "vec3 gb=mix(uColor*0.72+0.16,vec3(0.92,0.95,0.98),l1*0.44);" +
    "base=mix(gb,vec3(1.0,0.86,0.35),l5*0.68);}" +
    "vec3 n=normalize(vNorm);float ndl=max(dot(n,normalize(uSunDir)),0.0);" +
    "vec3 hemi=mix(uAmbGnd,uAmbSky,n.y*0.5+0.5);" +
    "vec3 lit=base*(hemi*0.76+uSunCol*ndl*0.60);" +
    "for(int i=0;i<4;i++){if(i<uLightCount){" +
    "vec3 lv=uLightPos[i]-vWorldPos;float dist=length(lv);" +
    "float att=max(0.0,1.0-dist/max(0.1,uLightRI[i].x));att=att*att*uLightRI[i].y;" +
    "lit+=base*uLightCol[i]*att*max(dot(n,normalize(lv)),0.24)*1.45;}}" +
    "if(uWave>0.5){float gl=pow(max(0.0,sin(vWorldPos.x*1.9+uTime*2.1)*cos(vWorldPos.z*2.3-uTime*1.6)),6.0);lit+=vec3(0.55,0.72,0.90)*gl*0.35;}" +
    "float fog=uGreybox>0.5?0.0:clamp((length(vWorldPos-uCamPos)-uFogNear)/max(1.0,uFogFar-uFogNear),0.0,0.70);" +
    "gl_FragColor=vec4(mix(lit,uFogCol,fog),uAlpha);}";

  var STANDEE_VS = "attribute vec2 aQuad;uniform mat4 uVP;uniform vec3 uBase;uniform vec2 uSize;" +
    "uniform float uFlipX;uniform float uFlat;varying vec2 vUv;varying vec3 vWorldPos;" +
    "void main(){vec3 wp;if(uFlat>0.5){wp=vec3(uBase.x+aQuad.x*uSize.x,uBase.y,uBase.z+aQuad.y*uSize.y);vUv=aQuad+0.5;}" +
    "else{wp=vec3(uBase.x+aQuad.x*uSize.x,uBase.y+(aQuad.y+0.5)*uSize.y,uBase.z);" +
    "vUv=vec2(uFlipX>0.5?(0.5-aQuad.x):(aQuad.x+0.5),0.5-aQuad.y);}" +
    "vWorldPos=wp;gl_Position=uVP*vec4(wp,1.0);}";

  var STANDEE_FS = "precision mediump float;varying vec2 vUv;varying vec3 vWorldPos;uniform sampler2D uTex;" +
    "uniform vec3 uTint;uniform float uAlpha;uniform float uShadow;uniform float uGreybox;uniform float uFlash;" +
    "uniform vec3 uSunCol;uniform vec3 uAmbSky;uniform vec3 uAmbGnd;" +
    "uniform int uLightCount;uniform vec3 uLightPos[4];uniform vec3 uLightCol[4];uniform vec2 uLightRI[4];" +
    "void main(){if(uShadow>0.5){vec2 d=(vUv-0.5)*2.0;float r2=dot(d,d);if(r2>1.0)discard;" +
    "gl_FragColor=vec4(0.03,0.04,0.08,(1.0-r2)*uAlpha);return;}" +
    "vec4 t=texture2D(uTex,vUv);if(t.a<0.35)discard;vec3 col=t.rgb*uTint;" +
    "vec3 sLit=mix(uAmbGnd,uAmbSky,0.65)*0.95+uSunCol*0.36;" +
    "for(int i=0;i<4;i++){if(i<uLightCount){vec3 lv=uLightPos[i]-vWorldPos;float dist=length(lv);" +
    "float att=max(0.0,1.0-dist/max(0.1,uLightRI[i].x));att=att*att*uLightRI[i].y;sLit+=uLightCol[i]*att*0.85;}}" +
    "if(uGreybox>0.5)col=mix(uTint*0.86,t.rgb,0.30);else col*=clamp(sLit,vec3(0.55),vec3(1.45));" +
    "if(uFlash>0.01)col=mix(col,vec3(1.0,0.96,0.86),uFlash);" +
    "gl_FragColor=vec4(col,t.a*uAlpha);}";

  var SHADOW_VS = "attribute vec3 aSPos;attribute vec2 aSUv;uniform mat4 uVP;varying vec2 vUv;" +
    "void main(){vUv=aSUv;gl_Position=uVP*vec4(aSPos,1.0);}";
  var SHADOW_FS = "precision mediump float;varying vec2 vUv;uniform float uAlpha;" +
    "void main(){vec2 d=(vUv-0.5)*2.0;float r2=dot(d,d);if(r2>1.0)discard;gl_FragColor=vec4(0.03,0.04,0.08,(1.0-r2)*uAlpha);}";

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
    var cv = document.createElement("canvas");
    cv.width = size; cv.height = size;
    drawFn(cv.getContext("2d"), size, size);
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }

  function buildProceduralTextures(gl) {
    if (_procBuilt) return;
    _procBuilt = true;
    _texCache["road-asphalt-dashes"] = makeCanvasTex(gl, 512, function (c, w, h) {
      c.fillStyle = "#2b2e36"; c.fillRect(0, 0, w, h);
      for (var i = 0; i < 3600; i += 1) {
        c.fillStyle = (i % 3 === 0) ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.16)";
        c.fillRect((i * 73) % w, (i * 151) % h, 2, 2);
      }
      c.strokeStyle = "rgba(12,14,18,0.42)"; c.lineWidth = 2;
      c.beginPath(); c.moveTo(40, 64); c.lineTo(118, 92); c.lineTo(154, 138);
      c.moveTo(312, 330); c.lineTo(396, 358); c.lineTo(442, 412); c.stroke();
      c.fillStyle = "rgba(234,179,8,0.72)";
      c.fillRect(28, h * 0.48, 130, 11); c.fillRect(284, h * 0.48, 130, 11);
      c.fillStyle = "rgba(10,12,16,0.22)";
      c.fillRect(0, h * 0.24, w, 24); c.fillRect(0, h * 0.74, w, 24);
    }, true);
    _texCache["sidewalk-brick"] = makeCanvasTex(gl, 256, function (c, w, h) {
      c.fillStyle = "#6e4e42"; c.fillRect(0, 0, w, h);
      for (var r = 0; r < 8; r += 1) {
        var off = (r % 2) * 32;
        for (var col = -1; col <= 4; col += 1) {
          var v = (r * 13 + col * 7) & 3;
          c.fillStyle = v === 0 ? "#8a5a48" : (v === 1 ? "#7d4f3f" : (v === 2 ? "#92624d" : "#74493b"));
          c.fillRect(col * 64 + off + 2, r * 32 + 2, 60, 28);
        }
      }
    }, true);
    _texCache["granite-curb"] = makeCanvasTex(gl, 256, function (c, w, h) {
      c.fillStyle = "#8a8680"; c.fillRect(0, 0, w, h);
      for (var i = 0; i < 1600; i += 1) {
        c.fillStyle = (i % 2 === 0) ? "rgba(255,255,255,0.08)" : "rgba(20,18,16,0.10)";
        c.fillRect((i * 41) % w, (i * 97) % h, 3, 2);
      }
      c.strokeStyle = "rgba(32,30,28,0.45)"; c.lineWidth = 3;
      c.beginPath(); c.moveTo(128, 0); c.lineTo(128, h); c.stroke();
    }, true);
    _texCache["timber-deck"] = makeCanvasTex(gl, 256, function (c, w, h) {
      c.fillStyle = "#5c3f28"; c.fillRect(0, 0, w, h);
      for (var pr = 0; pr < 8; pr += 1) {
        var py = pr * 32;
        var pv = (pr * 7) & 3;
        c.fillStyle = pv === 0 ? "#6d4b30" : (pv === 1 ? "#63432b" : (pv === 2 ? "#735135" : "#5a3d27"));
        c.fillRect(0, py + 1, w, 29);
        c.fillStyle = "rgba(32,20,12,0.55)";
        c.fillRect(0, py + 30, w, 2);
        for (var gLine = 0; gLine < 4; gLine += 1) {
          c.fillStyle = gLine % 2 === 0 ? "rgba(255,220,175,0.07)" : "rgba(26,16,8,0.10)";
          c.fillRect(0, py + 5 + gLine * 6, w, 2);
        }
        var seamX = ((pr * 97 + 42) % (w - 24)) + 12;
        c.fillStyle = "rgba(28,18,10,0.48)";
        c.fillRect(seamX, py + 1, 2, 29);
      }
    }, true);
    _texCache["limestone-ashlar"] = makeCanvasTex(gl, 256, function (c, w, h) {
      c.fillStyle = "#443f38"; c.fillRect(0, 0, w, h);
      for (var lr = 0; lr < 4; lr += 1) {
        var lOff = (lr % 2) * 64;
        for (var lc = -1; lc <= 2; lc += 1) {
          var lv = (lr * 5 + lc * 3) & 3;
          c.fillStyle = lv === 0 ? "#6f695e" : (lv === 1 ? "#787166" : (lv === 2 ? "#666056" : "#5e584f"));
          c.fillRect(lc * 128 + lOff + 2, lr * 64 + 2, 124, 60);
          c.fillStyle = "rgba(255,245,228,0.06)";
          c.fillRect(lc * 128 + lOff + 2, lr * 64 + 2, 124, 5);
          c.fillStyle = "rgba(18,15,12,0.16)";
          c.fillRect(lc * 128 + lOff + 2, lr * 64 + 58, 124, 4);
        }
      }
    }, true);
    _texCache["plain-brick"] = makeCanvasTex(gl, 256, function (c, w, h) {
      c.fillStyle = "#562d26"; c.fillRect(0, 0, w, h);
      for (var r = 0; r < 16; r += 1) {
        var off = (r % 2) * 21;
        for (var col = -1; col <= 7; col += 1) {
          var v = (r * 17 + col * 11) & 3;
          c.fillStyle = v === 0 ? "#68372e" : (v === 1 ? "#5a2f28" : (v === 2 ? "#703c32" : "#4f2922"));
          c.fillRect(col * 42 + off + 1, r * 16 + 1, 40, 14);
        }
      }
      c.fillStyle = "#3c3937"; c.fillRect(0, h - 42, w, 42);
      c.fillStyle = "#585550"; c.fillRect(0, h - 46, w, 6);
    }, true);
    _texCache["brownstone-facade"] = makeCanvasTex(gl, 512, function (c, w, h) {
      c.fillStyle = "#5d3129"; c.fillRect(0, 0, w, h);
      for (var r = 0; r < 32; r += 1) {
        var off = (r % 2) * 21;
        for (var col = -1; col <= 13; col += 1) {
          var v = (r * 17 + col * 11) % 4;
          c.fillStyle = v === 0 ? "#6d3a30" : (v === 1 ? "#5d3129" : (v === 2 ? "#764035" : "#522b24"));
          c.fillRect(col * 42 + off + 1, r * 16 + 1, 40, 14);
        }
      }
      c.fillStyle = "#484542"; c.fillRect(0, h - 88, w, 88);
      c.fillStyle = "#6e6a64"; c.fillRect(0, h - 94, w, 10);
      for (var wr = 0; wr < 2; wr += 1) {
        for (var wc = 0; wc < 3; wc += 1) {
          var wx = 44 + wc * 162, wy = 56 + wr * 180;
          c.fillStyle = "#6e6a64"; c.fillRect(wx - 8, wy - 12, 92, 14);
          c.fillStyle = "#202736"; c.fillRect(wx, wy, 76, 122);
          if ((wr + wc) % 2 === 0) { c.fillStyle = "rgba(251,191,36,0.34)"; c.fillRect(wx + 6, wy + 6, 64, 110); }
          c.strokeStyle = "#d6cec2"; c.lineWidth = 4; c.strokeRect(wx + 2, wy + 2, 72, 118);
          c.beginPath(); c.moveTo(wx + 38, wy); c.lineTo(wx + 38, wy + 122); c.moveTo(wx, wy + 61); c.lineTo(wx + 76, wy + 61); c.stroke();
          c.fillStyle = "#6e6a64"; c.fillRect(wx - 6, wy + 120, 88, 10);
        }
      }
    }, true);
    _texCache["iron-railing"] = makeCanvasTex(gl, 256, function (c, w, h) {
      c.fillStyle = "#1f2428"; c.fillRect(0, 0, w, h);
      c.fillStyle = "#2c3438"; c.fillRect(0, 0, w, 26); c.fillRect(0, h - 22, w, 22);
      c.fillStyle = "#111618"; for (var x = 10; x < w; x += 26) c.fillRect(x, 22, 8, h - 42);
    }, true);
    _texCache["river-water"] = makeCanvasTex(gl, 256, function (c, w, h) {
      c.fillStyle = "#1e3a52"; c.fillRect(0, 0, w, h);
      for (var i = 0; i < 60; i += 1) {
        c.fillStyle = (i % 2 === 0) ? "rgba(125,211,252,0.14)" : "rgba(12,24,38,0.22)";
        c.fillRect((i * 47) % w, (i * 29) % h, 52 + (i % 24), 5);
      }
    }, true);
    _texCache["park-grass"] = makeCanvasTex(gl, 256, function (c, w, h) {
      c.fillStyle = "#263d28"; c.fillRect(0, 0, w, h);
      for (var g = 0; g < 1800; g += 1) {
        var gx = (g * 73) % w, gy = (g * 137) % h;
        c.fillStyle = (g % 5 === 0) ? "rgba(120,164,98,0.26)" : ((g % 3 === 0) ? "rgba(18,32,19,0.28)" : "rgba(58,96,56,0.28)");
        c.fillRect(gx, gy, 2 + (g % 3), 5 + (g % 4));
      }
      for (var lf = 0; lf < 24; lf += 1) {
        c.fillStyle = (lf % 2 === 0) ? "rgba(180,104,48,0.24)" : "rgba(146,82,36,0.22)";
        c.fillRect((lf * 97) % w, (lf * 61) % h, 5, 3);
      }
    }, true);
    _texCache["park-hedge"] = makeCanvasTex(gl, 128, function (c, w, h) {
      c.fillStyle = "#192d1b"; c.fillRect(0, 0, w, h);
      for (var hi = 0; hi < 900; hi += 1) {
        c.fillStyle = (hi % 4 === 0) ? "rgba(76,128,68,0.34)" : ((hi % 2 === 0) ? "rgba(12,24,14,0.34)" : "rgba(42,78,42,0.32)");
        c.fillRect((hi * 43) % w, (hi * 89) % h, 5, 4);
      }
    }, true);
  }

  function ensureGl(w, h) {
    if (!_canvas && typeof document !== "undefined") _canvas = document.createElement("canvas");
    if (!_canvas) return null;
    if (!_gl) {
      var opts = { alpha: true, depth: true, antialias: true, premultipliedAlpha: false, preserveDrawingBuffer: false };
      _gl = _canvas.getContext("webgl2", opts) || _canvas.getContext("webgl", opts) || _canvas.getContext("experimental-webgl", opts);
      if (!_gl) return null;
      _meshProg = createProgram(_gl, MESH_VS, MESH_FS);
      _standeeProg = createProgram(_gl, STANDEE_VS, STANDEE_FS);
      _shadowProg = createProgram(_gl, SHADOW_VS, SHADOW_FS);
      _boxVerts = buildBoxVertices();
      _meshBatchVbo = _gl.createBuffer();
      _shadowBatchVbo = _gl.createBuffer();
      _quadVbo = _gl.createBuffer();
      _gl.bindBuffer(_gl.ARRAY_BUFFER, _quadVbo);
      _gl.bufferData(_gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, 0.5]), _gl.STATIC_DRAW);
      buildProceduralTextures(_gl);
    }
    var tw = Math.max(2, Math.round(w)), th = Math.max(2, Math.round(h));
    if (_canvas.width !== tw || _canvas.height !== th) { _canvas.width = tw; _canvas.height = th; }
    return _gl;
  }

  function getImageTexture(gl, key, img, dynamic) {
    if (!img) return null;
    var ck = "img:" + key, hit = _texCache[ck];
    var w = img.naturalWidth || img.width || 0, h = img.naturalHeight || img.height || 0;
    if (w < 2 || h < 2) return null;
    if (hit && hit._srcImg === img && !dynamic) return hit;
    var tex = hit || gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); }
    catch (e) { if (!hit) gl.deleteTexture(tex); return null; }
    if (!hit) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      _texCache[ck] = tex;
    }
    tex._srcImg = img;
    return tex;
  }

  function renderFrame(ctx2d, compiled, opts) {
    if (!ctx2d || !compiled || !opts) return false;
    var W = Math.max(2, opts.W || 1280), H = Math.max(2, opts.H || 720);
    var wy0 = opts.wy0 || 0, vh = Math.max(120, opts.vh || H), dpr = Math.min(2, opts.dpr || 1);
    var gl = ensureGl(W * dpr, vh * dpr);
    if (!gl || !_meshProg || !_standeeProg) return false;

    var specApi = root.B2eSceneSpec;
    var pxPerM = (specApi && specApi.PX_PER_M) || 52;
    var worldW = (specApi && specApi.WORLD_W) || 1920;
    var worldH = (specApi && specApi.WORLD_H) || 1080;
    var focusX = (Number(opts.focusWx) - worldW * 0.5) / pxPerM;
    var focusZ = (Number(opts.focusWy) - worldH * 0.5) / pxPerM;

    var aspect = W / vh, camCfg = compiled.camera || {};
    var pitchRad = (((typeof opts.pitchDeg === "number" ? opts.pitchDeg : (camCfg.pitchDeg || 36))) * Math.PI) / 180;
    var baseFov = typeof opts.vFovDeg === "number" ? opts.vFovDeg : (camCfg.vFovDeg || 36);
    var vFovRad = ((aspect < 0.85 ? Math.max(baseFov, 44) : baseFov) * Math.PI) / 180;
    var targetWidthM = aspect < 0.85
      ? (typeof opts.portraitWidthM === "number" ? opts.portraitWidthM : (camCfg.portraitWidthM || 11.0))
      : (typeof opts.landscapeWidthM === "number" ? opts.landscapeWidthM : (camCfg.landscapeWidthM || 19.5));
    var halfW = targetWidthM * 0.5, tanHalfH = Math.tan(vFovRad * 0.5);
    var dist = Math.max(6.5, Math.min(44, halfW / Math.max(0.20, tanHalfH * aspect)));
    var clampedX = halfW * 0.9 >= 17 ? 0 : Math.max(-18 + halfW * 0.65, Math.min(18 - halfW * 0.65, focusX));
    var targetY = typeof opts.targetY === "number" ? opts.targetY : 0.65;
    var targetZ = Math.max(-1.6, Math.min(2.6, focusZ * 0.55 + 0.55));
    var camX = clampedX, camY = targetY + Math.sin(pitchRad) * dist, camZ = targetZ + Math.cos(pitchRad) * dist;

    var proj = new Float32Array(16), view = new Float32Array(16);
    mat4Perspective(proj, vFovRad, aspect, 0.5, 110);
    mat4LookAt(view, camX, camY, camZ, clampedX, targetY, targetZ);
    mat4Multiply(_lastVP, proj, view);
    var effW = 2 * dist * tanHalfH * aspect;
    _lastView = { w: W, h: H, wy0: wy0, vh: vh, camX: camX, camY: camY, camZ: camZ, effWidthM: Number(effW.toFixed(2)), pxPerM: W / Math.max(1, effW) };

    var th = compiled.theme || {};
    var sky = _greybox ? [0.16, 0.20, 0.27] : (th.skyHorizon || [0.56, 0.39, 0.27]);
    gl.viewport(0, 0, _canvas.width, _canvas.height);
    if (opts.transparentSky && !_greybox) gl.clearColor(0, 0, 0, 0);
    else gl.clearColor(sky[0], sky[1], sky[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(_meshProg);
    var mu = function (n) { return gl.getUniformLocation(_meshProg, n); };
    var uVP = mu("uVP"), uCenter = mu("uCenter"), uSize = mu("uSize"), uUvScale = mu("uUvScale");
    var uTex = mu("uTex"), uUseTex = mu("uUseTex"), uColor = mu("uColor"), uAlpha = mu("uAlpha"), uWave = mu("uWave");
    gl.uniformMatrix4fv(uVP, false, _lastVP);
    gl.uniform3fv(mu("uSunDir"), th.sunDir || [-0.46, 0.7, 0.54]);
    gl.uniform3fv(mu("uSunCol"), th.sunColor || [1, 0.86, 0.66]);
    gl.uniform3fv(mu("uAmbSky"), th.ambientSky || [0.46, 0.50, 0.62]);
    gl.uniform3fv(mu("uAmbGnd"), th.ambientGround || [0.24, 0.19, 0.17]);
    gl.uniform3fv(mu("uFogCol"), th.fogColor || [0.34, 0.26, 0.24]);
    gl.uniform1f(mu("uFogNear"), th.fogNear || 20); gl.uniform1f(mu("uFogFar"), th.fogFar || 54);
    gl.uniform3f(mu("uCamPos"), camX, camY, camZ);
    gl.uniform1f(mu("uGreybox"), _greybox ? 1.0 : 0.0);
    gl.uniform1f(mu("uTime"), Number(opts.timeSec) || 0);
    var lights = compiled.lights || [], lCount = Math.min(4, lights.length);
    gl.uniform1i(mu("uLightCount"), _greybox ? 0 : lCount);
    for (var li = 0; li < lCount; li += 1) {
      var l = lights[li];
      gl.uniform3f(mu("uLightPos[" + li + "]"), l.x, l.y, l.z);
      gl.uniform3fv(mu("uLightCol[" + li + "]"), l.color);
      gl.uniform2f(mu("uLightRI[" + li + "]"), l.radius || 9, l.intensity || 1);
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, _meshBatchVbo);
    var aPos = gl.getAttribLocation(_meshProg, "aPos"), aNorm = gl.getAttribLocation(_meshProg, "aNorm"), aUv = gl.getAttribLocation(_meshProg, "aUv");
    gl.enableVertexAttribArray(aPos); gl.enableVertexAttribArray(aNorm); gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 32, 0);
    gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, 32, 12);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 32, 24);
    var meshes = compiled.meshes || [], groups = groupMeshesForBatching(meshes, _greybox), meshDraws = 0;
    gl.uniform3f(uCenter, 0, 0, 0); gl.uniform3f(uSize, 1, 1, 1); gl.uniform2f(uUvScale, 1, 1);
    for (var gi = 0; gi < groups.length; gi += 1) {
      var grp = groups[gi], gMeshes = grp.meshes, gBuf = new Float32Array(gMeshes.length * 36 * 8), off = 0;
      for (var gmi = 0; gmi < gMeshes.length; gmi += 1) {
        var gm = gMeshes[gmi], ru = gm.repeatU || 1, rv = gm.repeatV || 1;
        for (var vi = 0; vi < 288; vi += 8) {
          gBuf[off] = gm.cx + _boxVerts[vi] * gm.w; gBuf[off + 1] = gm.cy + _boxVerts[vi + 1] * gm.h; gBuf[off + 2] = gm.cz + _boxVerts[vi + 2] * gm.d;
          gBuf[off + 3] = _boxVerts[vi + 3]; gBuf[off + 4] = _boxVerts[vi + 4]; gBuf[off + 5] = _boxVerts[vi + 5];
          gBuf[off + 6] = _boxVerts[vi + 6] * ru; gBuf[off + 7] = _boxVerts[vi + 7] * rv; off += 8;
        }
      }
      gl.bufferData(gl.ARRAY_BUFFER, gBuf, gl.DYNAMIC_DRAW);
      gl.uniform3fv(uColor, grp.color); gl.uniform1f(uAlpha, grp.alpha); gl.uniform1f(uWave, grp.wave ? 1.0 : 0.0);
      var pTex = !_greybox && grp.textureKey ? _texCache[grp.textureKey] : null;
      if (pTex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pTex); gl.uniform1i(uTex, 0); gl.uniform1f(uUseTex, 1.0); }
      else gl.uniform1f(uUseTex, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, gMeshes.length * 36); meshDraws += 1;
    }

    var getImg = opts.getImage || function () { return null; };
    gl.useProgram(_standeeProg);
    var su = function (n) { return gl.getUniformLocation(_standeeProg, n); };
    var sVP = su("uVP"), sBase = su("uBase"), sSize = su("uSize"), sFlipX = su("uFlipX"), sFlat = su("uFlat");
    var sTex = su("uTex"), sTint = su("uTint"), sAlpha = su("uAlpha"), sShadow = su("uShadow"), sGreybox = su("uGreybox"), sFlash = su("uFlash");
    gl.uniformMatrix4fv(sVP, false, _lastVP);
    gl.uniform3fv(su("uSunCol"), th.sunColor || [1, 0.86, 0.66]);
    gl.uniform3fv(su("uAmbSky"), th.ambientSky || [0.46, 0.50, 0.62]);
    gl.uniform3fv(su("uAmbGnd"), th.ambientGround || [0.24, 0.19, 0.17]);
    gl.uniform1i(su("uLightCount"), _greybox ? 0 : lCount);
    for (var sli = 0; sli < lCount; sli += 1) {
      var sl = lights[sli];
      gl.uniform3f(su("uLightPos[" + sli + "]"), sl.x, sl.y, sl.z);
      gl.uniform3fv(su("uLightCol[" + sli + "]"), sl.color);
      gl.uniform2f(su("uLightRI[" + sli + "]"), sl.radius || 9, sl.intensity || 1);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, _quadVbo);
    var saQuad = gl.getAttribLocation(_standeeProg, "aQuad");
    gl.enableVertexAttribArray(saQuad); gl.vertexAttribPointer(saQuad, 2, gl.FLOAT, false, 0, 0);

    var allStandees = (compiled.standees || []).slice();
    var dyn = Array.isArray(opts.dynamicStandees) ? opts.dynamicStandees : [];
    for (var di = 0; di < dyn.length; di += 1) { if (dyn[di]) allStandees.push(dyn[di]); }
    allStandees.sort(function (a, b) { return a.z - b.z; });
    var resolvedTex = new Array(allStandees.length), resolvedImg = new Array(allStandees.length);
    for (var rti = 0; rti < allStandees.length; rti += 1) {
      var rst = allStandees[rti], rImg = rst.image || getImg(rst.key);
      var rTex = rst.textureKey ? _texCache[rst.textureKey] : getImageTexture(gl, rst.key + (rst.cacheTag || ""), rImg, Boolean(rst.dynamic));
      if (!rTex && _greybox) rTex = _texCache["granite-curb"];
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
      var sw = Math.max(0.55, sst.width_m * 0.92), sd = Math.max(0.32, sst.width_m * 0.42);
      var sx0 = sst.x - sw * 0.5, sx1 = sst.x + sw * 0.5, sz0 = sst.z - sd * 0.5, sz1 = sst.z + sd * 0.5;
      shadowVerts.push(sx0, sy0, sz0, 0, 0, sx1, sy0, sz0, 1, 0, sx1, sy0, sz1, 1, 1, sx0, sy0, sz0, 0, 0, sx1, sy0, sz1, 1, 1, sx0, sy0, sz1, 0, 1);
      shCount += 1;
    }
    var shDraws = 0;
    if (shCount > 0 && _shadowProg) {
      gl.useProgram(_shadowProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(_shadowProg, "uVP"), false, _lastVP);
      gl.uniform1f(gl.getUniformLocation(_shadowProg, "uAlpha"), 0.42);
      gl.bindBuffer(gl.ARRAY_BUFFER, _shadowBatchVbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shadowVerts), gl.DYNAMIC_DRAW);
      var aSPos = gl.getAttribLocation(_shadowProg, "aSPos"), aSUv = gl.getAttribLocation(_shadowProg, "aSUv");
      gl.enableVertexAttribArray(aSPos); gl.enableVertexAttribArray(aSUv);
      gl.vertexAttribPointer(aSPos, 3, gl.FLOAT, false, 20, 0);
      gl.vertexAttribPointer(aSUv, 2, gl.FLOAT, false, 20, 12);
      gl.drawArrays(gl.TRIANGLES, 0, shCount * 6);
      gl.disableVertexAttribArray(aSUv);
      shDraws = 1;
      gl.useProgram(_standeeProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, _quadVbo);
      gl.enableVertexAttribArray(saQuad); gl.vertexAttribPointer(saQuad, 2, gl.FLOAT, false, 0, 0);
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
      gl.uniform1f(sFlipX, st.flipX ? 1.0 : 0.0); gl.uniform1f(sFlat, 0.0);
      var tint = st.tint || (_greybox ? (st.kind === "hero" ? [0.25, 0.85, 1.0] : (st.kind === "humanoid" ? [1.0, 0.78, 0.25] : [0.85, 0.88, 0.94])) : [1, 1, 1]);
      gl.uniform3fv(sTint, tint);
      gl.uniform1f(sAlpha, st.alpha != null ? st.alpha : 1);
      gl.uniform1f(sShadow, 0); gl.uniform1f(sGreybox, _greybox ? 1.0 : 0.0); gl.uniform1f(sFlash, st.flash || 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6); stDraws += 1;
    }
    _lastStats = { meshCount: meshes.length, meshDrawCalls: meshDraws, shadowCount: shCount, shadowDrawCalls: shDraws, standeeDrawCalls: stDraws, totalDrawCalls: meshDraws + shDraws + stDraws };

    ctx2d.save();
    ctx2d.drawImage(_canvas, 0, wy0, W, vh);
    if (_greybox) drawGreyboxLabels(ctx2d, compiled, allStandees);
    ctx2d.restore();
    return true;
  }

  function projectMeters(x, y, z) {
    var m = _lastVP;
    var cx = m[0] * x + m[4] * y + m[8] * z + m[12];
    var cy = m[1] * x + m[5] * y + m[9] * z + m[13];
    var cz = m[2] * x + m[6] * y + m[10] * z + m[14];
    var cw = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (Math.abs(cw) < 0.0001) cw = 0.0001;
    return {
      sx: ((cx / cw) * 0.5 + 0.5) * _lastView.w,
      sy: _lastView.wy0 + (0.5 - (cy / cw) * 0.5) * _lastView.vh,
      pxPerMeter: _lastView.pxPerM * (16 / Math.max(4, cw)),
      ndcZ: cz / cw,
    };
  }

  function projectWorld(wx, wy, wz) {
    var specApi = root.B2eSceneSpec;
    var pxPerM = (specApi && specApi.PX_PER_M) || 52;
    var worldW = (specApi && specApi.WORLD_W) || 1920;
    var worldH = (specApi && specApi.WORLD_H) || 1080;
    return projectMeters((Number(wx) - worldW * 0.5) / pxPerM, (Number(wz) || 0) / pxPerM, (Number(wy) - worldH * 0.5) / pxPerM);
  }

  function drawGreyboxLabels(ctx, compiled, standees) {
    ctx.save();
    ctx.font = "700 11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (var i = 0; i < standees.length; i += 1) {
      var st = standees[i];
      if (!st.label) continue;
      var top = projectMeters(st.x, st.y + st.height_m + 0.28, st.z);
      if (top.sx < 24 || top.sx > _lastView.w - 24 || top.sy < _lastView.wy0 + 18 || top.sy > _lastView.wy0 + _lastView.vh - 18) continue;
      var tw = ctx.measureText(st.label).width + 10;
      ctx.fillStyle = "rgba(8,12,22,0.84)";
      ctx.strokeStyle = st.kind === "hero" ? "#38bdf8" : (st.kind === "humanoid" ? "#facc15" : "#94a3b8");
      ctx.lineWidth = 1.2;
      ctx.fillRect(top.sx - tw * 0.5, top.sy - 9, tw, 18);
      ctx.strokeRect(top.sx - tw * 0.5, top.sy - 9, tw, 18);
      ctx.fillStyle = "#f8fafc";
      ctx.fillText(st.label, top.sx, top.sy);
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
      var m = list[i], col = m.color || [0.45, 0.45, 0.48], alpha = m.alpha != null ? m.alpha : 1, wave = Boolean(m.wave);
      var tk = greybox ? "" : (m.textureKey || "");
      var key = tk + "|" + col[0].toFixed(2) + "," + col[1].toFixed(2) + "," + col[2].toFixed(2) + "|" + alpha.toFixed(2) + "|" + (wave ? 1 : 0);
      if (!map[key]) { map[key] = { key: key, textureKey: tk, color: col, alpha: alpha, wave: wave, meshes: [] }; out.push(map[key]); }
      map[key].meshes.push(m);
    }
    return out;
  }

  return {
    setGreybox: setGreybox, isGreybox: isGreybox, renderFrame: renderFrame,
    projectWorld: projectWorld, projectMeters: projectMeters,
    groupMeshesForBatching: groupMeshesForBatching,
    getLastRenderStats: function () { return Object.assign({}, _lastStats); },
    getLastView: function () { return Object.assign({}, _lastView); },
  };
});
