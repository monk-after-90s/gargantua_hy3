// ============================================================================
//  GARGANTUA — Schwarzschild Black Hole Raytracer
//  js/shaders.js
//  All GLSL source as ES-module string exports (GLSL ES 1.00, WebGL2).
//  No textures, no black sphere, no splines: the image is integrated live.
// ============================================================================

// ---- Fullscreen pass vertex shader (shared by raytracer + post) ------------
export const fullscreenVert = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// ---- Small hash / value-noise / fbm library --------------------------------
const noiseLib = /* glsl */`
float hash11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash13(vec3 p3){
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
vec3 hash33(vec3 p3){
  p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yxx) * p3.zyx);
}
float vnoise(vec3 x){
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash13(i + vec3(0.0,0.0,0.0));
  float n100 = hash13(i + vec3(1.0,0.0,0.0));
  float n010 = hash13(i + vec3(0.0,1.0,0.0));
  float n110 = hash13(i + vec3(1.0,1.0,0.0));
  float n001 = hash13(i + vec3(0.0,0.0,1.0));
  float n101 = hash13(i + vec3(1.0,0.0,1.0));
  float n011 = hash13(i + vec3(0.0,1.0,1.0));
  float n111 = hash13(i + vec3(1.0,1.0,1.0));
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  float nxy0 = mix(nx00, nx10, f.y);
  float nxy1 = mix(nx01, nx11, f.y);
  return mix(nxy0, nxy1, f.z);
}
float fbm(vec3 p){
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++){
    v += a * vnoise(p);
    p *= 2.02;
    a *= 0.5;
  }
  return v;
}
`;

// ---- Procedural starfield + galaxy -----------------------------------------
const skyLib = /* glsl */`
vec3 starField(vec3 d, float brightness, float t){
  vec3 col = vec3(0.0);
  for (int k = 0; k < 3; k++){
    float scale = 70.0 * pow(2.0, float(k));
    vec3 p = d * scale;
    vec3 id = floor(p);
    vec3 f = fract(p) - 0.5;
    float h = hash13(id + float(k) * 19.7);
    if (h > 0.955){
      vec3 off = hash33(id + float(k) * 3.1) - 0.5;
      float dist = length(f - off * 0.6);
      float core = smoothstep(0.10, 0.0, dist);
      float tw = 0.65 + 0.35 * sin(t * 1.7 + h * 90.0);
      float b = core * tw * (h - 0.955) / 0.045;
      vec3 sc = mix(vec3(0.7,0.8,1.0), vec3(1.0,0.85,0.6), hash11(h * 57.0));
      col += sc * b;
    }
  }
  return col * brightness;
}

vec3 galaxy(vec3 d, float intensity, float t){
  vec3 n = normalize(vec3(0.25, 1.0, 0.35));
  float ang = dot(d, n);
  float band = exp(-ang * ang * 7.0);
  float dust = fbm(d * 5.0 + 11.0);
  float lanes = smoothstep(0.35, 0.62, fbm(d * 9.0 - 4.0));
  float neb = fbm(d * 2.3 + vec3(t * 0.01));
  vec3 base = mix(vec3(0.04,0.05,0.10), vec3(0.20,0.16,0.26), neb);
  base *= mix(0.35, 1.0, lanes);
  base *= 0.6 + 0.8 * dust;
  return band * base * intensity;
}
`;

// ============================================================================
//  RAYTRACER FRAGMENT — Schwarzschild null-geodesic integrator
// ============================================================================
export const raytracerFrag = /* glsl */`
precision highp float;
varying vec2 vUv;

uniform vec2  uResolution;
uniform float uTime;
uniform vec3  uCamPos;
uniform vec3  uCamRight;
uniform vec3  uCamUp;
uniform vec3  uCamForward;
uniform float uTanHalfFov;
uniform float uAspect;

uniform float uDiskInner;
uniform float uDiskOuter;
uniform float uDiskThickness;
uniform float uDiskBrightness;
uniform float uTempInner;
uniform float uTempOuter;
uniform float uDoppler;
uniform float uRedshift;
uniform float uDiskRotSpeed;
uniform float uStarBrightness;
uniform float uGalaxyIntensity;

uniform int   uSteps;
uniform float uStepSize;
uniform float uLensing;
uniform int   uDebug;
uniform float uRingStrength;

${noiseLib}
${skyLib}

const float RS      = 1.0;          // Schwarzschild radius (horizon)
const float HORIZON = 1.0;          // event horizon at r = RS
const float BCRIT   = 2.598076211;  // 3*sqrt(3)/2 : critical impact parameter

// --- temperature -> colour ramp (hot inner -> cool outer) -------------------
vec3 diskColorRamp(float tn){
  vec3 hot  = vec3(0.85, 0.92, 1.30);  // bluish white (hottest)
  vec3 mid  = vec3(1.30, 0.98, 0.55);  // white-gold
  vec3 cool = vec3(1.10, 0.38, 0.12);  // orange-red
  if (tn > 0.5) return mix(mid, hot, (tn - 0.5) * 2.0);
  return mix(cool, mid, tn * 2.0);
}

// --- accretion-disk turbulent density at a hit point -----------------------
float diskTurbulence(vec3 hit, float r, float t){
  float om = uDiskRotSpeed * pow(r, -1.5) * 2.2;     // Keplerian shear
  float ca = cos(t * om), sa = sin(t * om);
  vec2 rp = vec2(hit.x * ca - hit.z * sa, hit.x * sa + hit.z * ca);
  vec3 sp = vec3(rp * 0.55, r * 0.25);
  float base = fbm(sp * 1.4 + vec3(0.0, 0.0, t * 0.05));
  float fine = fbm(sp * 6.0 - vec3(t * 0.12));
  float streams = 0.5 + 0.5 * sin(r * 3.0 + base * 6.0);
  float d = 0.55 + 0.55 * base + 0.25 * fine;
  d *= mix(0.7, 1.0, streams);
  return clamp(d, 0.0, 1.6);
}

// --- sample disk emission at a plane crossing ------------------------------
vec4 sampleDisk(vec3 hit, vec3 dir, float r, float t, out float outDoppler, out float outRedshift, out vec3 outVel){
  float tn = clamp((log(r) - log(uDiskInner)) / (log(uDiskOuter) - log(uDiskInner)), 0.0, 1.0);
  float temp = mix(uTempOuter, uTempInner, tn);
  vec3 col = diskColorRamp(tn) * temp;

  float v = sqrt(0.5 / r);                            // Keplerian speed (c=1)
  vec3 radial = normalize(vec3(hit.x, 0.0, hit.z));
  vec3 tang = normalize(cross(vec3(0.0, 1.0, 0.0), radial)); // prograde
  vec3 vel = v * tang;
  outVel = vel;

  vec3 k = normalize(uCamPos - hit);                  // emitter -> observer
  float beta = dot(vel, k);
  float gamma = 1.0 / sqrt(max(1.0 - v * v, 1e-4));
  float D = 1.0 / max(gamma * (1.0 - beta), 1e-3);    // relativistic Doppler
  outDoppler = D;

  float g = sqrt(max(1.0 - RS / r, 1e-4));            // gravitational redshift
  outRedshift = g;

  vec3 shift = mix(vec3(1.0), vec3(0.70, 0.85, 1.35), clamp((D - 1.0) * 1.4, 0.0, 1.0));
  shift *= mix(vec3(1.0), vec3(1.35, 0.65, 0.42), clamp((1.0 - D) * 1.4, 0.0, 1.0));

  float turb = diskTurbulence(hit, r, t);

  float iw = 0.4 + uDiskThickness;
  float ow = 1.5 + uDiskThickness * 3.0;
  float radialFall =
      smoothstep(uDiskInner, uDiskInner + iw, r) *
      (1.0 - smoothstep(uDiskOuter - ow, uDiskOuter, r));
  float alpha = clamp(radialFall * turb, 0.0, 1.0);

  float beaming = mix(1.0, pow(D, 3.0), uDoppler);
  float dimming = mix(1.0, g, uRedshift);

  float intensity = uDiskBrightness * (0.35 + 1.5 * tn) * turb * beaming * dimming;
  vec3 rgb = col * shift * intensity;

  return vec4(rgb, alpha);
}

void main(){
  // --- build camera ray ---
  vec2 ndc = vUv * 2.0 - 1.0;
  ndc.x *= uAspect;
  vec3 dir = normalize(uCamForward
                       + ndc.x * uTanHalfFov * uCamRight
                       + ndc.y * uTanHalfFov * uCamUp);
  vec3 pos = uCamPos;
  vec3 dir0 = dir;

  vec3 h = cross(pos, dir);
  float h2 = dot(h, h);
  float b = sqrt(h2);

  vec3 diskEmission = vec3(0.0);
  float transmittance = 1.0;
  int crossings = 0;
  bool captured = false;

  float lastDoppler = 1.0;
  float lastRedshift = 1.0;
  vec3  lastVel = vec3(0.0);

  const int MAX_STEPS = 400;
  for (int i = 0; i < MAX_STEPS; i++){
    if (i >= uSteps) break;

    float r = length(pos);
    if (r < HORIZON){ captured = true; break; }

    vec3 prevPos = pos;

    float r2 = dot(pos, pos);
    float invR5 = 1.0 / (r2 * r2 * r); // 1 / r^5  (proper geodesic prefactor)
    vec3 accel = -1.5 * h2 * pos * invR5 * uLensing;

    float dt = uStepSize * clamp(r * 0.12, 0.015, 0.6);

    dir += accel * dt;
    pos += dir * dt;

    if (prevPos.y * pos.y < 0.0){
      float f = prevPos.y / (prevPos.y - pos.y);
      vec3 hit = mix(prevPos, pos, f);
      float rr = length(hit.xz);
      if (rr > uDiskInner && rr < uDiskOuter){
        crossings++;
        float dpl, rsh; vec3 vel;
        vec4 dc = sampleDisk(hit, dir, rr, uTime, dpl, rsh, vel);
        lastDoppler = dpl; lastRedshift = rsh; lastVel = vel;
        diskEmission += transmittance * dc.rgb * dc.a;
        transmittance *= (1.0 - dc.a);
      }
    }

    // far-field early-out: once well outside and moving away, no more
    // bending or disk crossings are possible — stop integrating.
    if (dot(pos, pos) > 3600.0 && dot(pos, dir) > 0.0) break;

    if (r > 4000.0) break;
  }

  vec3 bg = vec3(0.0);
  if (!captured){
    bg = starField(normalize(dir), uStarBrightness, uTime);
    bg += galaxy(normalize(dir), uGalaxyIntensity, uTime);
  }

  vec3 litColor = diskEmission + transmittance * bg;

  float ring = exp(-pow((b - BCRIT) / 0.05, 2.0));
  vec3 ringCol = vec3(1.0, 0.92, 0.82) * ring * uRingStrength;
  if (captured) ringCol = vec3(0.0);   // nothing escapes from inside the horizon

  float bend = acos(clamp(dot(dir0, normalize(dir)), -1.0, 1.0));

  vec3 outc;
  if (uDebug == 0){
    outc = litColor + ringCol;
  } else if (uDebug == 1){
    outc = vec3(captured ? 1.0 : 0.0);
  } else if (uDebug == 2){
    outc = ringCol;
  } else if (uDebug == 3){
    outc = diskEmission + ringCol;
  } else if (uDebug == 4){
    outc = captured ? vec3(0.0) : bg;
  } else if (uDebug == 5){
    outc = vec3(clamp(bend / 3.14159, 0.0, 1.0));
  } else if (uDebug == 6){
    outc = vec3(clamp(lastDoppler, 0.0, 2.0) * 0.5);
  } else if (uDebug == 7){
    outc = vec3(lastRedshift);
  } else if (uDebug == 8){
    outc = vec3(float(crossings) / 5.0);
  } else {
    outc = lastVel * 1.5 + 0.5;
  }

  gl_FragColor = vec4(outc, 1.0);
}
`;

// ============================================================================
//  POST-PROCESSING FRAGMENTS
// ============================================================================

export const brightFrag = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform float uThreshold;
uniform float uKnee;
void main(){
  vec3 c = texture2D(uTex, vUv).rgb;
  float l = max(c.r, max(c.g, c.b));
  float soft = clamp((l - uThreshold + uKnee) / (2.0 * uKnee + 1e-4), 0.0, 1.0);
  float w = soft * soft * (3.0 - 2.0 * soft);
  float contrib = max(l - uThreshold, 0.0) * w;
  vec3 outc = c * (contrib / max(l, 1e-4));
  gl_FragColor = vec4(outc, 1.0);
}
`;

export const blurFrag = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDir;
void main(){
  vec3 sum = texture2D(uTex, vUv).rgb * 0.227027;
  vec2 o1 = uDir * 1.0;
  vec2 o2 = uDir * 2.0;
  vec2 o3 = uDir * 3.0;
  vec2 o4 = uDir * 4.0;
  sum += texture2D(uTex, vUv + o1).rgb * 0.194594;
  sum += texture2D(uTex, vUv - o1).rgb * 0.194594;
  sum += texture2D(uTex, vUv + o2).rgb * 0.121621;
  sum += texture2D(uTex, vUv - o2).rgb * 0.121621;
  sum += texture2D(uTex, vUv + o3).rgb * 0.054054;
  sum += texture2D(uTex, vUv - o3).rgb * 0.054054;
  sum += texture2D(uTex, vUv + o4).rgb * 0.016216;
  sum += texture2D(uTex, vUv - o4).rgb * 0.016216;
  gl_FragColor = vec4(sum, 1.0);
}
`;

export const finalFrag = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform sampler2D uBloom;
uniform float uExposure;
uniform float uBloomStrength;
uniform float uChromatic;
uniform float uVignette;
uniform float uGrain;
uniform float uTime;
uniform vec2  uResolution;
uniform int   uDebug;

vec3 ACESFilm(vec3 x){
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}
float hash12(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main(){
  vec2 dir = vUv - 0.5;

  if (uDebug != 0){
    vec3 c = texture2D(uTex, vUv).rgb;
    c = ACESFilm(c * uExposure);
    c = pow(c, vec3(1.0 / 2.2));
    gl_FragColor = vec4(c, 1.0);
    return;
  }

  float ca = uChromatic * 0.012;
  vec3 col;
  col.r = texture2D(uTex, vUv + dir * ca).r;
  col.g = texture2D(uTex, vUv).g;
  col.b = texture2D(uTex, vUv - dir * ca).b;

  vec3 bloom;
  bloom.r = texture2D(uBloom, vUv + dir * ca * 1.2).r;
  bloom.g = texture2D(uBloom, vUv).g;
  bloom.b = texture2D(uBloom, vUv - dir * ca * 1.2).b;

  vec3 hdr = col + bloom * uBloomStrength;
  hdr *= uExposure;

  vec3 mapped = ACESFilm(hdr);
  mapped = pow(mapped, vec3(1.0 / 2.2));

  float vig = mix(1.0, smoothstep(0.95, 0.25, length(dir)), uVignette);
  mapped *= vig;

  float g = (hash12(vUv * uResolution + fract(uTime) * 100.0) - 0.5) * uGrain;
  mapped += g;

  gl_FragColor = vec4(mapped, 1.0);
}
`;
