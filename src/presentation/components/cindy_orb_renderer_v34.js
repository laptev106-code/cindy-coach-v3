(function (global) {
  'use strict';

  /**
   * CINDY Orb 3D Motion Engine (V3.4)
   * Dual-tier offline renderer:
   * - Tier 1: Zero-dependency WebGL1 shader sphere (analytical 3D normals, Fresnel chromatic dispersion,
   *   domain-warped internal liquid plasma, wall caustic/shadow, uWaves[4] ring buffer, safeTextMask)
   * - Tier 2: CSS + WAAPI fallback when WebGL is unavailable, context is lost, or sport mode is active
   */

  var THEME_PALETTES = {
    flux:    { coreA: [0.988, 0.451, 0.302], coreB: [0.008, 0.592, 0.871], rim: [0.350, 0.820, 1.000] },
    copper:  { coreA: [0.988, 0.451, 0.302], coreB: [0.008, 0.592, 0.871], rim: [0.350, 0.820, 1.000] },
    blue:    { coreA: [0.647, 0.953, 0.988], coreB: [0.008, 0.518, 0.780], rim: [0.220, 0.741, 0.973] },
    forest:  { coreA: [0.655, 0.953, 0.816], coreB: [0.020, 0.588, 0.412], rim: [0.204, 0.827, 0.600] },
    plum:    { coreA: [0.953, 0.910, 1.000], coreB: [0.576, 0.200, 0.918], rim: [0.753, 0.518, 0.988] },
    glass:   { coreA: [0.878, 0.949, 0.996], coreB: [0.235, 0.510, 0.965], rim: [0.576, 0.773, 0.992] },
    lava:    { coreA: [0.996, 0.941, 0.541], coreB: [0.918, 0.345, 0.047], rim: [0.980, 0.800, 0.082] },
    spidey:  { coreA: [0.145, 0.388, 0.922], coreB: [0.784, 0.063, 0.180], rim: [0.880, 0.280, 0.380] },
    graphite:{ coreA: [0.957, 0.957, 0.961], coreB: [0.322, 0.322, 0.357], rim: [0.831, 0.831, 0.847] },
    cyber:   { coreA: [0.063, 0.725, 0.506], coreB: [0.008, 0.518, 0.780], rim: [0.220, 0.920, 0.720] },
    miami:   { coreA: [0.176, 0.831, 0.749], coreB: [0.957, 0.247, 0.369], rim: [0.990, 0.520, 0.620] },
    cobalt:  { coreA: [0.961, 0.604, 0.800], coreB: [0.035, 0.192, 0.553], rim: [0.980, 0.720, 0.880] },
    pulse:   { coreA: [0.859, 0.224, 0.588], coreB: [0.020, 0.576, 0.776], rim: [0.940, 0.450, 0.750] },
    aurora:  { coreA: [0.063, 0.725, 0.506], coreB: [0.192, 0.180, 0.506], rim: [0.380, 0.920, 0.680] }
  };

  var PAUSE_PALETTE = { coreA: [0.996, 0.843, 0.667], coreB: [0.780, 0.390, 0.060], rim: [0.961, 0.620, 0.043] };

  var VERTEX_SHADER = [
    'attribute vec2 aPos;',
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = aPos * 0.5 + 0.5;',
    '  gl_Position = vec4(aPos, 0.0, 1.0);',
    '}'
  ].join('\n');

  var FRAGMENT_SHADER = [
    'precision highp float;',
    'varying vec2 vUv;',
    'uniform float uTime;',
    'uniform vec2 uCardSize;',
    'uniform vec2 uOrbCenter;',
    'uniform float uOrbRadius;',
    'uniform vec2 uScale;',
    'uniform float uPz;',
    'uniform float uGlow;',
    'uniform float uDispersion;',
    'uniform float uVortex;',
    'uniform float uSpin;',
    'uniform float uCharge;',
    'uniform float uSonar;',
    'uniform float uWake;',
    'uniform float uPauseMix;',
    'uniform float uCooldownMix;',
    'uniform float uDark;',
    'uniform vec2 uParallax;',
    'uniform vec4 uSafeRect;',
    'uniform vec3 uCoreA;',
    'uniform vec3 uCoreB;',
    'uniform vec3 uRim;',
    'uniform vec4 uWavePos[4];',
    'uniform vec4 uWaveMeta[4];',
    '',
    'float safeTextCover(vec2 p) {',
    '  vec2 center = uSafeRect.xy + uSafeRect.zw * 0.5;',
    '  vec2 halfSize = max(uSafeRect.zw * 0.5, vec2(1.0));',
    '  vec2 d = abs(p - center) - halfSize;',
    '  float boxDist = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);',
    '  return 1.0 - smoothstep(-8.0, 28.0, boxDist);',
    '}',
    '',
    'vec2 rot2(vec2 p, float a) {',
    '  float c = cos(a), s = sin(a);',
    '  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);',
    '}',
    '',
    'void main() {',
    '  vec2 fragPx = vec2(vUv.x, 1.0 - vUv.y) * uCardSize;',
    '  vec3 outCol = vec3(0.0);',
    '  float outAlpha = 0.0;',
    '',
    '  // Plan 0: Depth wall cast shadow + caustic pool behind sphere',
    '  vec2 shadowCenter = uOrbCenter + vec2(3.5, 9.5) - uParallax * 4.5;',
    '  float shadowSigma = uOrbRadius * (1.02 + uPz * 0.24);',
    '  float sDist = length(fragPx - shadowCenter);',
    '  float wallShadow = exp(-pow(sDist / max(1.0, shadowSigma), 2.0)) * (0.44 - uPz * 0.08) * uWake;',
    '',
    '  vec2 causticCenter = uOrbCenter + vec2(-5.0, 11.0) + uParallax * 5.0;',
    '  float causticSigma = uOrbRadius * (1.85 + uGlow * 0.38);',
    '  float cDist = length(fragPx - causticCenter);',
    '  float caustic = exp(-pow(cDist / max(1.0, causticSigma), 2.0)) * (0.28 + uGlow * 0.22) * uWake;',
    '  vec3 causticCol = mix(uCoreB, uRim, 0.55);',
    '  outCol += causticCol * caustic;',
    '  outAlpha = clamp(outAlpha + caustic * 0.72 + wallShadow * 0.35, 0.0, 1.0);',
    '',
    '  // Plan 1: 4-slot wave field attenuated gently over #timer',
    '  float textAtten = mix(1.0, 0.48, safeTextCover(fragPx));',
    '  vec3 waveSumCol = vec3(0.0);',
    '  float waveSumA = 0.0;',
    '  for (int i = 0; i < 4; i++) {',
    '    vec4 wp = uWavePos[i];',
    '    vec4 wm = uWaveMeta[i];',
    '    float dur = wp.w;',
    '    float age = uTime - wp.z;',
    '    if (dur > 0.01 && age >= 0.0 && age < dur) {',
    '      float t = age / dur;',
    '      float easeT = 1.0 - pow(1.0 - t, 2.5);',
    '      float radius = uOrbRadius * 0.90 + easeT * wm.y;',
    '      float d = length(fragPx - wp.xy);',
    '      float width = mix(6.0, 18.0, easeT) + wm.x * 4.0;',
    '      float crest = exp(-pow((d - radius) / width, 2.0));',
    '      float trail = exp(-max(0.0, radius - d) / (26.0 + 18.0 * easeT)) * step(d, radius) * 0.22;',
    '      float echo = 0.0;',
    '      if (wm.z > 0.5 && wm.z < 2.5) {',
    '        float echoR = uOrbRadius * 0.85 + max(0.0, easeT - 0.08) * (wm.y * 0.86);',
    '        echo = exp(-pow((d - echoR) / (width * 0.75), 2.0)) * 0.45;',
    '      }',
    '      float fade = smoothstep(0.0, 0.08, t) * pow(1.0 - t, 1.35);',
    '      float wAmp = (crest + trail + echo) * fade * wm.x * textAtten * uWake;',
    '      vec3 wCol = mix(uRim, uCoreA, 0.24);',
    '      if (wm.z > 1.5 && wm.z < 2.5) {',
    '        wCol = mix(wCol, vec3(1.0, 0.84, 0.34), 0.72);',
    '      } else if (wm.z >= 2.5) {',
    '        wCol = vec3(0.98, 0.65, 0.14);',
    '      }',
    '      wCol = mix(wCol, vec3(1.0), crest * 0.38);',
    '      waveSumCol += wCol * wAmp;',
    '      waveSumA += wAmp * 0.72;',
    '    }',
    '  }',
    '  outCol += waveSumCol;',
    '  outAlpha = clamp(outAlpha + waveSumA, 0.0, 1.0);',
    '',
    '  // Ambient outer halo + voice sonar + long-press charge ring',
    '  vec2 safeScale = max(uScale, vec2(0.5));',
    '  vec2 dOrb = (fragPx - uOrbCenter) / (uOrbRadius * safeScale);',
    '  float dist = length(dOrb);',
    '',
    '  float aura = exp(-max(0.0, dist - 0.92) * 3.1) * (0.28 + uGlow * 0.24) * uWake;',
    '  outCol += uRim * aura * 0.68;',
    '  outAlpha = clamp(outAlpha + aura * 0.46, 0.0, 1.0);',
    '',
    '  if (uSonar > 0.01) {',
    '    float pulseR = 1.18 + 0.10 * sin(uTime * 4.2);',
    '    float sonarBand = exp(-pow((dist - pulseR) / 0.045, 2.0)) * uSonar * 0.82 * uWake;',
    '    outCol += mix(uRim, vec3(0.55, 0.95, 1.0), 0.5) * sonarBand;',
    '    outAlpha = clamp(outAlpha + sonarBand, 0.0, 1.0);',
    '  }',
    '  if (uCharge > 0.01) {',
    '    float chargeR = mix(1.42, 1.04, uCharge);',
    '    float chargeBand = exp(-pow((dist - chargeR) / 0.05, 2.0)) * (0.35 + uCharge * 0.65);',
    '    outCol += mix(uCoreA, vec3(1.0), 0.45) * chargeBand;',
    '    outAlpha = clamp(outAlpha + chargeBand, 0.0, 1.0);',
    '  }',
    '',
    '  // Plan 2: 3D Optical Glass & Liquid Core Sphere',
    '  float edgeAA = 2.1 / max(12.0, uOrbRadius);',
    '  float sphereMask = (1.0 - smoothstep(1.0 - edgeAA, 1.0 + edgeAA, dist)) * uWake;',
    '  if (sphereMask > 0.002) {',
    '    float rClamp = min(dist, 0.998);',
    '    float nz = sqrt(max(0.0001, 1.0 - rClamp * rClamp));',
    '    vec3 N = normalize(vec3(dOrb, nz));',
    '',
    '    // Optical refraction warp inside sphere curve',
    '    vec2 refrUv = rot2(dOrb * (1.0 - 0.26 * (1.0 - nz)), uSpin);',
    '    float f1 = sin(refrUv.x * 2.7 + uVortex * 1.15) * cos(refrUv.y * 2.5 - uVortex * 0.88);',
    '    float f2 = sin((refrUv.x - refrUv.y) * 3.9 + uVortex * 1.55) * 0.5;',
    '    float mixField = clamp(0.5 + 0.34 * f1 + 0.22 * f2 + (-dOrb.y * 0.22 - dOrb.x * 0.14), 0.0, 1.0);',
    '',
    '    vec3 innerCol = mix(uCoreB, uCoreA, smoothstep(0.14, 0.86, mixField));',
    '    // Subsurface luminous core bloom without washing out theme saturation',
    '    float coreGlow = pow(nz, 1.55) * (0.20 + uGlow * 0.22);',
    '    innerCol += mix(uCoreA, uRim, 0.35) * coreGlow * 0.34;',
    '',
    '    // Deep inner glass curvature shading (rich studio contrast side-to-side)',
    '    float wrapLight = clamp(dot(N, normalize(vec3(-0.35, -0.45, 0.82))) * 0.5 + 0.5, 0.0, 1.0);',
    '    float depthShade = mix(0.30, 1.04, pow(nz, 0.48) * mix(0.68, 1.08, wrapLight));',
    '    innerCol *= depthShade;',
    '',
    '    // Fresnel optical rim + subtle chromatic dispersion on impacts',
    '    float fresnel = pow(clamp(1.0 - nz, 0.0, 1.0), 2.85);',
    '    float dispAmt = uDispersion * 0.20;',
    '    float fresR = pow(clamp(1.0 - nz + dispAmt * 0.12, 0.0, 1.0), 2.85);',
    '    float fresB = pow(clamp(1.0 - nz - dispAmt * 0.10, 0.0, 1.0), 2.60);',
    '    vec3 rimCol = uRim * vec3(fresR, fresnel, fresB) * (0.98 + uGlow * 0.45);',
    '    if (uDispersion > 0.02) {',
    '      rimCol += vec3(0.32, -0.04, 0.38) * (fresR - fresB) * uDispersion * 2.5;',
    '    }',
    '    innerCol += rimCol;',
    '',
    '    // Crisp optical studio key reflection + secondary rim kick-light',
    '    vec3 L1 = normalize(vec3(-0.50 + uParallax.x * 0.16, -0.58 + uParallax.y * 0.16, 0.82));',
    '    vec3 H1 = normalize(L1 + vec3(0.0, 0.0, 1.0));',
    '    float specCrisp = pow(max(dot(N, H1), 0.0), 135.0) * 0.96;',
    '    float specSheen = pow(max(dot(N, H1), 0.0), 16.0) * 0.14;',
    '    float crescent = smoothstep(0.68, 0.94, dot(N, L1)) * fresnel * 0.55;',
    '',
    '    vec3 L2 = normalize(vec3(0.62 - uParallax.x * 0.10, 0.68 - uParallax.y * 0.10, 0.34));',
    '    vec3 H2 = normalize(L2 + vec3(0.0, 0.0, 1.0));',
    '    float specKick = pow(max(dot(N, H2), 0.0), 28.0) * 0.28;',
    '',
    '    innerCol += vec3(1.0) * (specCrisp + specSheen + crescent) + mix(uRim, vec3(1.0), 0.35) * specKick;',
    '',
    '    // Cooldown warning amber rim flash',
    '    if (uCooldownMix > 0.01) {',
    '      innerCol = mix(innerCol, vec3(0.98, 0.65, 0.12), (0.35 + fresnel * 0.65) * uCooldownMix);',
    '    }',
    '',
    '    float sphereA = sphereMask * mix(0.94, 0.99, fresnel);',
    '    outCol = mix(outCol, innerCol, sphereA);',
    '    outAlpha = max(outAlpha, sphereA);',
    '  }',
    '',
    '  gl_FragColor = vec4(clamp(outCol, 0.0, 1.0), clamp(outAlpha, 0.0, 1.0));',
    '}'
  ].join('\n');

  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function resolvePalette(themeName) {
    var key = String(themeName || 'flux').toLowerCase();
    return THEME_PALETTES[key] || THEME_PALETTES.flux;
  }

  function prefersReducedMotion() {
    try {
      return Boolean(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (_) {
      return false;
    }
  }

  function createEngine() {
    var card = null;
    var orbBtn = null;
    var canvas = null;
    var gl = null;
    var prog = null;
    var uniforms = null;
    var initialized = false;
    var webglLost = false;
    var webglReady = false, webglAttempted = false;
    var rafId = 0;
    var lastNow = 0;
    var simTime = 0;
    var vortexTime = 0;
    var idleWaveTimer = 0.9;
    var tapTimestamps = [];
    var spinBurst = 0;
    var spinPhase = 0;
    var isHolding = false;
    var holdStartTime = 0;
    var holdPointerId = null;

    // Cached layout metrics (measured only on init / ResizeObserver, never per-frame)
    var cardW = 350;
    var cardH = 270;
    var orbBaseX = 290;
    var orbBaseY = 54;
    var orbRadius = 36;
    var safeX = 16;
    var safeY = 44;
    var safeW = 190;
    var safeH = 88;
    var activeDpr = 1;

    // Wave ring buffer (4 slots fixed Float32Arrays to avoid GC)
    var wavePosArr = new Float32Array(16);
    var waveMetaArr = new Float32Array(16);
    var nextWaveIdx = 0;

    // 2nd-order damped spring state
    var spring = {
      px: 0, vx: 0, tx: 0,
      py: 0, vy: 0, ty: 0,
      pz: 0, vz: 0, tz: 0,
      sx: 1, vsx: 0, tsx: 1,
      sy: 1, vsy: 0, tsy: 1,
      glow: 0.25, vglow: 0, tglow: 0.25,
      disp: 0, vdisp: 0, tdisp: 0,
      wake: 0.05, vwake: 0, twake: 1.0,
      parallaxX: 0, parallaxY: 0, tParallaxX: 0, tParallaxY: 0,
      shakeAmp: 0, shakePhase: 0
    };

    var appState = {
      status: 'idle',        // idle | prestart | running | paused | finished
      progress: 0,           // 0..1 workout completion ratio
      nearFinish: false,
      voiceListening: false,
      charge: 0,
      pauseMix: 0,
      cooldownMix: 0,
      sonarMix: 0,
      modalOpen: false,
      workoutVisible: true,
      themeName: 'flux',
      dark: false
    };

    var curColor = {
      coreA: THEME_PALETTES.flux.coreA.slice(),
      coreB: THEME_PALETTES.flux.coreB.slice(),
      rim: THEME_PALETTES.flux.rim.slice()
    };

    function getBodyMode() {
      var b = global.document && global.document.body;
      if (!b || !b.dataset) return { off: false, sport: false, theme: 'flux', dark: false };
      return {
        off: b.dataset.orbEnabled === 'off',
        sport: b.dataset.performanceMode === 'sport',
        theme: b.dataset.colorTheme || 'flux',
        dark: Boolean(b.classList && b.classList.contains('dark'))
      };
    }

    function shouldAnimateLoop() {
      var workoutEl = global.document && global.document.getElementById ? global.document.getElementById('workout') : null;
      if (workoutEl && workoutEl.classList) {
        appState.workoutVisible = workoutEl.classList.contains('active');
      }
      var modalIds = ['resultModal', 'onboardingModal', 'lapsModal', 'actionModal', 'feedbackModal', 'activityInfoModal'];
      var anyOpen = false;
      for (var i = 0; i < modalIds.length; i++) {
        var mEl = global.document && global.document.getElementById ? global.document.getElementById(modalIds[i]) : null;
        if (mEl && mEl.classList && !mEl.classList.contains('hidden')) {
          anyOpen = true;
          break;
        }
      }
      appState.modalOpen = anyOpen;

      if (!initialized || !webglReady || webglLost) return false;
      var m = getBodyMode();
      if (m.off || m.sport || prefersReducedMotion()) return false;
      if (global.document && global.document.visibilityState === 'hidden') return false;
      if (!appState.workoutVisible || appState.modalOpen) return false;
      return true;
    }

    function syncWebglBodyClass() {
      var b = global.document && global.document.body;
      if (!b || !b.classList) return;
      var m = getBodyMode();
      var useTier1 = webglReady && !webglLost && !m.off && !m.sport;
      b.classList.toggle('cindy-orb-webgl', useTier1);
      if (canvas && canvas.style) {
        canvas.style.display = useTier1 ? 'block' : 'none';
      }
    }

    function renderStaticReducedFrame() {
      var m = getBodyMode();
      if (!webglReady || webglLost || m.off || m.sport || !appState.workoutVisible || appState.modalOpen) return;
      spring.wake = 1.0;
      spring.px = 0; spring.py = 0; spring.pz = 0;
      spring.sx = 1; spring.sy = 1;
      spring.glow = appState.status === 'running' ? 0.42 : 0.28;
      spring.disp = 0;
      spring.shakeAmp = 0;
      wavePosArr.fill(0);
      waveMetaArr.fill(0);
      appState.pauseMix = appState.status === 'paused' ? 1.0 : 0.0;
      var pal = resolvePalette(appState.themeName);
      for (var k = 0; k < 3; k++) {
        curColor.coreA[k] = lerp(pal.coreA[k], PAUSE_PALETTE.coreA[k], appState.pauseMix);
        curColor.coreB[k] = lerp(pal.coreB[k], PAUSE_PALETTE.coreB[k], appState.pauseMix);
        curColor.rim[k] = lerp(pal.rim[k], PAUSE_PALETTE.rim[k], appState.pauseMix);
      }
      measureLayout();
      drawFrame();
    }

    function pushWave(originX, originY, durationSec, intensity, maxRadius, mode) {
      var base = nextWaveIdx * 4;
      wavePosArr[base] = originX;
      wavePosArr[base + 1] = originY;
      wavePosArr[base + 2] = simTime;
      wavePosArr[base + 3] = durationSec;
      waveMetaArr[base] = intensity;
      waveMetaArr[base + 1] = maxRadius;
      waveMetaArr[base + 2] = mode;
      waveMetaArr[base + 3] = 0;
      nextWaveIdx = (nextWaveIdx + 1) % 4;
    }

    function liveOrbCenter() {
      var shakeX = spring.shakeAmp > 0.02 ? Math.sin(spring.shakePhase) * spring.shakeAmp : 0;
      return {
        x: orbBaseX + spring.px + spring.parallaxX * -1.25 + shakeX,
        y: orbBaseY + spring.py + spring.parallaxY * -1.25
      };
    }

    function pingWordmarkOrb(scalePeak, durationMs) {
      var m = getBodyMode();
      if (m.off || m.sport || prefersReducedMotion()) return;
      var doc = global.document;
      var dot = doc && doc.querySelector ? doc.querySelector('.wordmark i') : null;
      if (!dot || typeof dot.animate !== 'function') return;
      try {
        dot.animate(
          [
            { transform: 'scale(1)' },
            { transform: 'scale(' + scalePeak + ')', offset: 0.38 },
            { transform: 'scale(1)' }
          ],
          { duration: durationMs || 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      } catch (_) {}
    }

    function triggerWaapiOrbFallback(kind) {
      var m = getBodyMode();
      if (m.off || prefersReducedMotion()) return;
      if (!orbBtn || !orbBtn.querySelector) return;
      var core = orbBtn.querySelector('.cindy-orb-core');
      if (!core || typeof core.animate !== 'function') return;
      if (m.sport) {
        if (kind === 'tap') {
          try {
            core.animate(
              [{ transform: 'scale(1)' }, { transform: 'scale(0.95)' }, { transform: 'scale(1)' }],
              { duration: 130, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
            );
          } catch (_) {}
        }
        return;
      }
      if (kind === 'cooldownNudge') {
        try {
          orbBtn.animate(
            [
              { transform: 'translate3d(0,0,0)' },
              { transform: 'translate3d(-5px,0,0)', offset: 0.25 },
              { transform: 'translate3d(5px,0,0)', offset: 0.55 },
              { transform: 'translate3d(-3px,0,0)', offset: 0.8 },
              { transform: 'translate3d(0,0,0)' }
            ],
            { duration: 220, easing: 'ease-out' }
          );
        } catch (_) {}
        return;
      }
      try {
        core.animate(
          [
            { transform: 'translate3d(0,0,0) scale(1, 1)' },
            { transform: 'translate3d(0,-3px,0) scale(1.07, 0.93)', offset: 0.32 },
            { transform: 'translate3d(0,1px,0) scale(0.97, 1.04)', offset: 0.68 },
            { transform: 'translate3d(0,0,0) scale(1, 1)' }
          ],
          { duration: 360, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      } catch (_) {}
    }

    function measureLayout() {
      if (!card || typeof card.getBoundingClientRect !== 'function') return;
      var cRect = card.getBoundingClientRect();
      if (!cRect || cRect.width < 20 || cRect.height < 20) return;
      cardW = cRect.width;
      cardH = cRect.height;

      if (orbBtn && typeof orbBtn.getBoundingClientRect === 'function') {
        var oRect = orbBtn.getBoundingClientRect();
        if (oRect && oRect.width >= 20) {
          orbBaseX = (oRect.left - cRect.left) + oRect.width * 0.5;
          orbBaseY = (oRect.top - cRect.top) + oRect.height * 0.5;
          orbRadius = oRect.width * 0.5;
        }
      }

      var timerEl = global.document && global.document.getElementById ? global.document.getElementById('timer') : null;
      if (timerEl && typeof timerEl.getBoundingClientRect === 'function') {
        var tRect = timerEl.getBoundingClientRect();
        if (tRect && tRect.width > 10) {
          safeX = clamp(tRect.left - cRect.left - 8, 0, cardW);
          safeY = clamp(tRect.top - cRect.top - 6, 0, cardH);
          safeW = Math.max(40, tRect.width + 16);
          safeH = Math.max(32, tRect.height + 12);
        }
      }

      if (canvas) {
        var dpr = clamp(Number(global.devicePixelRatio) || 1, 1, 1.75);
        activeDpr = dpr;
        var targetW = Math.max(1, Math.round(cardW * dpr));
        var targetH = Math.max(1, Math.round(cardH * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
          if (gl && !webglLost) {
            gl.viewport(0, 0, targetW, targetH);
          }
        }
      }
    }

    function compileShader(type, src) {
      var shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    }

    function initWebGL() {
      if (!canvas || typeof canvas.getContext !== 'function') return false;
      var ctx = null;
      try {
        var opts = { alpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' };
        ctx = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
      } catch (_) {
        ctx = null;
      }
      if (!ctx) return false;
      gl = ctx;

      var vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
      var fs = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      if (!vs || !fs) {
        webglReady = false;
        return false;
      }

      var p = gl.createProgram();
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      gl.deleteShader(vs);
      gl.deleteShader(fs);

      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        gl.deleteProgram(p);
        webglReady = false;
        return false;
      }
      prog = p;
      gl.useProgram(prog);

      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      var aPos = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      uniforms = {
        uTime: gl.getUniformLocation(prog, 'uTime'),
        uCardSize: gl.getUniformLocation(prog, 'uCardSize'),
        uOrbCenter: gl.getUniformLocation(prog, 'uOrbCenter'),
        uOrbRadius: gl.getUniformLocation(prog, 'uOrbRadius'),
        uScale: gl.getUniformLocation(prog, 'uScale'),
        uPz: gl.getUniformLocation(prog, 'uPz'),
        uGlow: gl.getUniformLocation(prog, 'uGlow'),
        uDispersion: gl.getUniformLocation(prog, 'uDispersion'),
        uVortex: gl.getUniformLocation(prog, 'uVortex'),
        uSpin: gl.getUniformLocation(prog, 'uSpin'),
        uCharge: gl.getUniformLocation(prog, 'uCharge'),
        uSonar: gl.getUniformLocation(prog, 'uSonar'),
        uWake: gl.getUniformLocation(prog, 'uWake'),
        uPauseMix: gl.getUniformLocation(prog, 'uPauseMix'),
        uCooldownMix: gl.getUniformLocation(prog, 'uCooldownMix'),
        uDark: gl.getUniformLocation(prog, 'uDark'),
        uParallax: gl.getUniformLocation(prog, 'uParallax'),
        uSafeRect: gl.getUniformLocation(prog, 'uSafeRect'),
        uCoreA: gl.getUniformLocation(prog, 'uCoreA'),
        uCoreB: gl.getUniformLocation(prog, 'uCoreB'),
        uRim: gl.getUniformLocation(prog, 'uRim'),
        uWavePos: gl.getUniformLocation(prog, 'uWavePos'),
        uWaveMeta: gl.getUniformLocation(prog, 'uWaveMeta')
      };

      gl.viewport(0, 0, canvas.width || 1, canvas.height || 1);
      gl.clearColor(0, 0, 0, 0);
      webglReady = true;
      return true;
    }

    function stepSpring(posKey, velKey, tgtKey, k, c, dt) {
      var x = spring[posKey];
      var v = spring[velKey];
      var a = -k * (x - spring[tgtKey]) - c * v;
      v += a * dt;
      x += v * dt;
      spring[posKey] = x;
      spring[velKey] = v;
    }

    function updatePhysics(dt) {
      simTime += dt;

      // Orbit target: Lissajous +/- 6px (IDLE/RUNNING), clamped to 0 when PRESTART/PAUSED
      var orbitAmp = 1.0;
      var vortexRate = 0.35;
      var wavePeriod = 2.4;
      if (appState.status === 'prestart') {
        orbitAmp = 0.0;
        vortexRate = 0.75;
        spring.tz = 0.16;
        spring.tx = -4.0;
        spring.ty = 2.0;
      } else if (appState.status === 'paused') {
        orbitAmp = 0.0;
        vortexRate = 0.18;
        spring.tz = -0.25;
        spring.tx = 0;
        spring.ty = 0;
      } else if (appState.status === 'running') {
        var nearFinish = appState.nearFinish;
        var p = appState.progress;
        vortexRate = nearFinish ? 1.55 : lerp(0.85, 1.25, p);
        wavePeriod = nearFinish ? 1.05 : (p > 0.65 ? 1.4 : 1.8);
        spring.tz = 0.04 * Math.sin(simTime * (Math.PI * 2 / wavePeriod));
        spring.tx = Math.sin(simTime * (Math.PI * 2 / 5.7)) * 5.2;
        spring.ty = Math.cos(simTime * (Math.PI * 2 / 4.1)) * 4.5;
      } else {
        // idle / finished
        spring.tz = 0.03 * Math.sin(simTime * 1.9);
        spring.tx = Math.sin(simTime * (Math.PI * 2 / 5.7)) * 5.8;
        spring.ty = Math.cos(simTime * (Math.PI * 2 / 4.1)) * 5.2;
      }

      if (spinBurst > 0.005) {
        spinBurst = Math.max(0, spinBurst - dt * 1.55);
        vortexRate += spinBurst * 4.8;
      }
      vortexTime += dt * vortexRate;
      spinPhase = (spinPhase + dt * (0.14 + spinBurst * 5.2)) % (Math.PI * 2);

      // Periodic living waves in idle & active workouts (no waves on pause or holding)
      if (!isHolding && (appState.status === 'idle' || appState.status === 'running')) {
        idleWaveTimer -= dt;
        if (idleWaveTimer <= 0) {
          idleWaveTimer = wavePeriod;
          var oc = liveOrbCenter();
          var amp = appState.status === 'running' ? (appState.nearFinish ? 0.68 : 0.56) : 0.42;
          pushWave(oc.x, oc.y, appState.status === 'running' ? 1.35 : 1.75, amp, cardW * 1.12, 0);
        }
      }

      // Holding long-press concentration
      if (isHolding) {
        var heldFor = (simTime - holdStartTime);
        appState.charge = clamp((heldFor - 0.12) / 0.85, 0, 1);
        spring.tsx = 1.0 - appState.charge * 0.10;
        spring.tsy = 1.0 - appState.charge * 0.10;
        spring.tz = -appState.charge * 0.30;
        spring.tglow = 0.35 + appState.charge * 0.72;
        vortexTime += dt * appState.charge * 2.4;
      } else {
        appState.charge = Math.max(0, appState.charge - dt * 5.0);
        var pauseScale = appState.status === 'paused' ? 0.90 : (appState.status === 'prestart' ? 1.04 : 1.0);
        spring.tsx = pauseScale;
        spring.tsy = pauseScale;
        if (appState.status === 'paused') {
          spring.tglow = 0.22 + 0.12 * Math.sin(simTime * (Math.PI * 2 / 3.4));
        } else if (appState.status === 'running') {
          spring.tglow = appState.nearFinish ? 0.62 : 0.38;
        } else if (appState.status !== 'prestart') {
          spring.tglow = 0.25;
        }
      }

      // Smooth state interpolations
      var targetPauseMix = appState.status === 'paused' ? 1.0 : 0.0;
      appState.pauseMix += (targetPauseMix - appState.pauseMix) * Math.min(1, dt * 6.5);
      appState.cooldownMix = Math.max(0, appState.cooldownMix - dt * 3.8);
      appState.sonarMix += ((appState.voiceListening ? 1.0 : 0.0) - appState.sonarMix) * Math.min(1, dt * 8.0);

      // Cooldown shake decay
      if (spring.shakeAmp > 0.02) {
        spring.shakePhase += dt * 46.0;
        spring.shakeAmp = Math.max(0, spring.shakeAmp - dt * 24.0);
      } else {
        spring.shakeAmp = 0;
      }

      // Smooth parallax & spring solver
      spring.parallaxX += (spring.tParallaxX - spring.parallaxX) * Math.min(1, dt * 11.0);
      spring.parallaxY += (spring.tParallaxY - spring.parallaxY) * Math.min(1, dt * 11.0);

      stepSpring('px', 'vx', 'tx', 90, 14, dt);
      stepSpring('py', 'vy', 'ty', 90, 14, dt);
      stepSpring('pz', 'vz', 'tz', 110, 15, dt);
      stepSpring('sx', 'vsx', 'tsx', 240, 17, dt);
      stepSpring('sy', 'vsy', 'tsy', 240, 17, dt);
      stepSpring('glow', 'vglow', 'tglow', 80, 12, dt);
      stepSpring('disp', 'vdisp', 'tdisp', 120, 13, dt);
      stepSpring('wake', 'vwake', 'twake', 75, 13, dt);

      spring.tdisp = 0;

      // Color theme lerp (420 ms smooth transition + blend into Pause Amber)
      var targetPal = resolvePalette(appState.themeName);
      var cMix = Math.min(1, dt * 6.2);
      for (var k = 0; k < 3; k++) {
        var dstA = lerp(targetPal.coreA[k], PAUSE_PALETTE.coreA[k], appState.pauseMix);
        var dstB = lerp(targetPal.coreB[k], PAUSE_PALETTE.coreB[k], appState.pauseMix);
        var dstR = lerp(targetPal.rim[k], PAUSE_PALETTE.rim[k], appState.pauseMix);
        curColor.coreA[k] = lerp(curColor.coreA[k], dstA, cMix);
        curColor.coreB[k] = lerp(curColor.coreB[k], dstB, cMix);
        curColor.rim[k] = lerp(curColor.rim[k], dstR, cMix);
      }
    }

    function drawFrame() {
      if (!gl || !prog || webglLost) return;
      var oc = liveOrbCenter();
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uniforms.uTime, simTime);
      gl.uniform2f(uniforms.uCardSize, cardW, cardH);
      gl.uniform2f(uniforms.uOrbCenter, oc.x, oc.y);
      gl.uniform1f(uniforms.uOrbRadius, orbRadius * clamp(1 + spring.pz * 0.10, 0.86, 1.10));
      gl.uniform2f(uniforms.uScale, clamp(spring.sx, 0.85, 1.15), clamp(spring.sy, 0.85, 1.15));
      gl.uniform1f(uniforms.uPz, spring.pz);
      gl.uniform1f(uniforms.uGlow, clamp(spring.glow, 0, 1.5));
      gl.uniform1f(uniforms.uDispersion, clamp(spring.disp, 0, 1.2));
      gl.uniform1f(uniforms.uVortex, vortexTime);
      gl.uniform1f(uniforms.uSpin, spinPhase);
      gl.uniform1f(uniforms.uCharge, appState.charge);
      gl.uniform1f(uniforms.uSonar, appState.sonarMix);
      gl.uniform1f(uniforms.uWake, clamp(spring.wake, 0, 1));
      gl.uniform1f(uniforms.uPauseMix, appState.pauseMix);
      gl.uniform1f(uniforms.uCooldownMix, appState.cooldownMix);
      gl.uniform1f(uniforms.uDark, appState.dark ? 1.0 : 0.0);
      gl.uniform2f(uniforms.uParallax, spring.parallaxX, spring.parallaxY);
      gl.uniform4f(uniforms.uSafeRect, safeX, safeY, safeW, safeH);
      gl.uniform3f(uniforms.uCoreA, curColor.coreA[0], curColor.coreA[1], curColor.coreA[2]);
      gl.uniform3f(uniforms.uCoreB, curColor.coreB[0], curColor.coreB[1], curColor.coreB[2]);
      gl.uniform3f(uniforms.uRim, curColor.rim[0], curColor.rim[1], curColor.rim[2]);
      gl.uniform4fv(uniforms.uWavePos, wavePosArr);
      gl.uniform4fv(uniforms.uWaveMeta, waveMetaArr);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function frameLoop(now) {
      rafId = 0;
      if (!shouldAnimateLoop()) {
        lastNow = 0;
        return;
      }
      var rawDt = lastNow ? (now - lastNow) * 0.001 : 0.016;
      lastNow = now;
      var dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      updatePhysics(dt);
      drawFrame();
      rafId = global.requestAnimationFrame(frameLoop);
    }

    function ensureLoopState() {
      var mode = getBodyMode();
      if (initialized && !webglLost && !webglAttempted && !mode.off && !mode.sport) {
        webglAttempted = true;
        initWebGL();
      }
      syncWebglBodyClass();
      if (shouldAnimateLoop()) {
        if (!rafId && typeof global.requestAnimationFrame === 'function') {
          lastNow = 0;
          measureLayout();
          rafId = global.requestAnimationFrame(frameLoop);
        }
      } else {
        if (rafId && typeof global.cancelAnimationFrame === 'function') {
          global.cancelAnimationFrame(rafId);
          rafId = 0;
          lastNow = 0;
        }
        if (prefersReducedMotion()) {
          renderStaticReducedFrame();
        }
      }
    }

    function emit(eventName, payload) {
      var data = payload || {};
      var oc = liveOrbCenter();
      var useWebgl = webglReady && !webglLost && !getBodyMode().sport && !getBodyMode().off && !prefersReducedMotion();

      switch (eventName) {
        case 'prestartTick': {
          appState.status = 'prestart';
          var step = clamp(Number(data.step) || 1, 1, 5);
          spring.tglow = clamp(1.15 - step * 0.15, 0.55, 1.0);
          spring.vsx -= 1.25;
          spring.vsy -= 1.25;
          spring.vz += 0.85;
          spring.disp = 0.38;
          if (useWebgl) {
            pushWave(oc.x, oc.y, 0.72, 0.78, cardW * 0.92, 1);
          } else {
            triggerWaapiOrbFallback('tap');
          }
          break;
        }
        case 'prestartCancel': {
          if (appState.status === 'prestart') appState.status = 'idle';
          break;
        }
        case 'start': {
          appState.status = 'running';
          appState.progress = 0;
          appState.nearFinish = false;
          idleWaveTimer = 1.65;
          spring.vsx -= 1.5;
          spring.vsy -= 1.5;
          spring.vz += 2.6;
          spring.disp = 0.85;
          spring.glow = 1.15;
          if (useWebgl) {
            pushWave(oc.x, oc.y, 1.05, 1.0, cardW * 1.28, 1);
          } else {
            triggerWaapiOrbFallback('start');
          }
          pingWordmarkOrb(1.22, 240);
          break;
        }
        case 'lap': {
          appState.status = 'running';
          // Bottom-up kinetic bounce + squash/stretch
          spring.vy -= 125;
          spring.vsx += 1.65;
          spring.vsy -= 1.65;
          spring.vz += 1.85;
          spring.disp = 0.92;
          spring.glow = 1.20;
          if (useWebgl) {
            pushWave(oc.x, oc.y, 0.96, 1.05, cardW * 1.30, 1);
          } else {
            triggerWaapiOrbFallback('lap');
          }
          pingWordmarkOrb(1.24, 220);
          break;
        }
        case 'cooldownNudge': {
          appState.cooldownMix = 1.0;
          spring.shakeAmp = 5.0;
          spring.shakePhase = 0;
          spring.disp = 0.45;
          if (useWebgl) {
            pushWave(oc.x, oc.y, 0.55, 0.52, orbRadius * 2.2, 3);
          } else {
            triggerWaapiOrbFallback('cooldownNudge');
          }
          break;
        }
        case 'pause': {
          appState.status = 'paused';
          spring.vsx -= 0.7;
          spring.vsy -= 0.7;
          if (!useWebgl) triggerWaapiOrbFallback('pause');
          break;
        }
        case 'resume': {
          appState.status = 'running';
          idleWaveTimer = 1.4;
          spring.vz += 2.0;
          spring.vsx += 1.1;
          spring.vsy -= 0.9;
          spring.disp = 0.65;
          spring.glow = 1.0;
          if (useWebgl) {
            pushWave(oc.x, oc.y, 1.05, 0.92, cardW * 1.24, 1);
          } else {
            triggerWaapiOrbFallback('resume');
          }
          break;
        }
        case 'finish': {
          appState.status = 'idle';
          appState.progress = 0;
          appState.nearFinish = false;
          spring.glow = 0.90;
          if (useWebgl) {
            pushWave(oc.x, oc.y, 1.45, 0.85, cardW * 1.25, 0);
          }
          break;
        }
        case 'pb': {
          appState.status = 'idle';
          spring.vy -= 115;
          spring.vz += 2.5;
          spring.disp = 1.0;
          spring.glow = 1.35;
          if (useWebgl) {
            pushWave(oc.x, oc.y, 1.28, 1.12, cardW * 1.36, 2);
          } else {
            triggerWaapiOrbFallback('pb');
          }
          pingWordmarkOrb(1.28, 280);
          break;
        }
        case 'tap': {
          var tx = typeof data.relX === 'number' ? clamp(data.relX, -1, 1) : 0;
          var ty = typeof data.relY === 'number' ? clamp(data.relY, -1, 1) : 0;
          spring.vx -= tx * 110;
          spring.vy -= ty * 110;
          spring.vsx += 0.95;
          spring.vsy -= 0.95;
          spring.disp = 0.75;
          spring.glow = 1.05;
          if (useWebgl) {
            pushWave(oc.x + tx * orbRadius * 0.45, oc.y + ty * orbRadius * 0.45, 0.85, 0.90, cardW * 1.08, 1);
          } else {
            triggerWaapiOrbFallback('tap');
          }
          break;
        }
        case 'tripleTap': {
          spinBurst = 1.0;
          spring.disp = 1.0;
          spring.glow = 1.25;
          if (useWebgl) {
            pushWave(oc.x, oc.y, 0.82, 0.95, cardW * 1.18, 1);
          } else {
            triggerWaapiOrbFallback('tap');
          }
          pingWordmarkOrb(1.22, 240);
          break;
        }
        case 'releaseBurst': {
          isHolding = false;
          spring.vz += 2.9;
          spring.vsx += 1.45;
          spring.vsy += 1.45;
          spring.disp = 1.0;
          spring.glow = 1.35;
          if (useWebgl) {
            pushWave(oc.x, oc.y, 1.22, 1.15, cardW * 1.38, 1);
          } else {
            triggerWaapiOrbFallback('lap');
          }
          pingWordmarkOrb(1.26, 260);
          break;
        }
        case 'themeChange': {
          var m = getBodyMode();
          appState.themeName = data.themeName || m.theme;
          appState.dark = typeof data.dark === 'boolean' ? data.dark : m.dark;
          if (useWebgl) {
            pushWave(oc.x, oc.y, 0.90, 0.72, cardW * 1.30, 0);
          }
          break;
        }
        case 'planConfirm': {
          spring.vsx += 0.75;
          spring.vsy -= 0.75;
          spring.glow = 0.95;
          if (useWebgl) {
            pushWave(oc.x, oc.y, 0.90, 0.70, cardW * 1.05, 0);
          }
          break;
        }
        case 'voiceListening': {
          appState.voiceListening = Boolean(data.active);
          break;
        }
        case 'syncState': {
          if (data.status) appState.status = data.status;
          if (typeof data.progress === 'number') appState.progress = clamp(data.progress, 0, 1);
          if (typeof data.nearFinish === 'boolean') appState.nearFinish = data.nearFinish;
          if (typeof data.voiceListening === 'boolean') appState.voiceListening = data.voiceListening;
          if (typeof data.modalOpen === 'boolean') appState.modalOpen = data.modalOpen;
          if (typeof data.workoutVisible === 'boolean') appState.workoutVisible = data.workoutVisible;
          var bm = getBodyMode();
          appState.themeName = data.themeName || bm.theme;
          appState.dark = typeof data.dark === 'boolean' ? data.dark : bm.dark;
          ensureLoopState();
          break;
        }
      }
      if (prefersReducedMotion() && eventName !== 'syncState') {
        renderStaticReducedFrame();
      }
    }

    function setParallax(nx, ny) {
      spring.tParallaxX = clamp(nx, -8, 8);
      spring.tParallaxY = clamp(ny, -6, 6);
    }

    function bindInteractions() {
      if (!orbBtn || !orbBtn.addEventListener) return;

      orbBtn.addEventListener('pointerdown', function (e) {
        if (e.button && e.button !== 0) return;
        holdPointerId = e.pointerId;
        isHolding = true;
        holdStartTime = simTime;
      }, { passive: true });

      function finishHold(cancelled) {
        if (!isHolding) return;
        var heldSec = simTime - holdStartTime;
        isHolding = false;
        holdPointerId = null;
        if (!cancelled && heldSec >= 0.32) {
          emit('releaseBurst');
        }
      }

      orbBtn.addEventListener('pointerup', function (e) {
        if (holdPointerId !== null && e.pointerId !== holdPointerId) return;
        var heldSec = isHolding ? (simTime - holdStartTime) : 0;
        finishHold(false);
        if (heldSec < 0.32 && typeof orbBtn.getBoundingClientRect === 'function') {
          var rect = orbBtn.getBoundingClientRect();
          var relX = rect.width ? ((e.clientX - rect.left) / rect.width - 0.5) * 2 : 0;
          var relY = rect.height ? ((e.clientY - rect.top) / rect.height - 0.5) * 2 : 0;
          var now = Date.now();
          tapTimestamps = tapTimestamps.filter(function (ts) { return now - ts < 1500; });
          tapTimestamps.push(now);
          if (tapTimestamps.length >= 3) {
            tapTimestamps.length = 0;
            emit('tripleTap');
          } else {
            emit('tap', { relX: relX, relY: relY });
          }
        }
      }, { passive: true });

      orbBtn.addEventListener('pointercancel', function () { finishHold(true); }, { passive: true });
      orbBtn.addEventListener('pointerleave', function () { finishHold(true); }, { passive: true });
    }

    function init() {
      if (initialized) return;
      var doc = global.document;
      if (!doc || !doc.getElementById) return;
      card = doc.getElementById('practiceCard');
      orbBtn = doc.getElementById('cindyOrb');
      if (!card || !orbBtn) return;

      canvas = doc.getElementById('cindyOrbCanvas');
      if (!canvas && typeof doc.createElement === 'function') {
        canvas = doc.createElement('canvas');
        canvas.id = 'cindyOrbCanvas';
        canvas.className = 'cindy-orb-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        card.insertBefore(canvas, orbBtn);
      }

      initialized = true;
      var bm = getBodyMode();
      appState.themeName = bm.theme;
      appState.dark = bm.dark;
      var pal = resolvePalette(appState.themeName);
      curColor.coreA = pal.coreA.slice();
      curColor.coreB = pal.coreB.slice();
      curColor.rim = pal.rim.slice();

      measureLayout();
      if (canvas && canvas.addEventListener) {
        canvas.addEventListener('webglcontextlost', function (e) {
          if (e && typeof e.preventDefault === 'function') e.preventDefault();
          webglLost = true;
          ensureLoopState();
        });
        canvas.addEventListener('webglcontextrestored', function () {
          webglLost = false;
          webglReady = false;
          webglAttempted = false;
          measureLayout();
          ensureLoopState();
        });
      }

      if (typeof global.ResizeObserver === 'function') {
        try {
          var ro = new global.ResizeObserver(function () {
            measureLayout();
          });
          ro.observe(card);
        } catch (_) {}
      } else if (global.addEventListener) {
        global.addEventListener('resize', measureLayout, { passive: true });
      }

      if (doc.addEventListener) {
        doc.addEventListener('visibilitychange', ensureLoopState);
      }
      if (global.matchMedia) {
        try {
          var mq = global.matchMedia('(prefers-reduced-motion: reduce)');
          if (mq && mq.addEventListener) mq.addEventListener('change', ensureLoopState);
        } catch (_) {}
      }

      bindInteractions();
      ensureLoopState();
    }

    return {
      init: init,
      emit: emit,
      setParallax: setParallax,
      measureLayout: measureLayout,
      refresh: ensureLoopState,
      isWebGLActive: function () {
        var m = getBodyMode();
        return webglReady && !webglLost && !m.off && !m.sport;
      },
      debugState: function () {
        return {
          initialized: initialized,
          webglReady: webglReady,
          webglLost: webglLost,
          rafRunning: Boolean(rafId),
          status: appState.status,
          themeName: appState.themeName,
          wake: spring.wake
        };
      }
    };
  }

  var engine = createEngine();
  global.CINDYOrbEngine = engine;

  if (global.document && global.document.readyState !== 'loading') {
    engine.init();
  } else if (global.document && global.document.addEventListener) {
    global.document.addEventListener('DOMContentLoaded', function () {
      engine.init();
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
