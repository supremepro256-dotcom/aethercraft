// ============================================================================
// AETHERCRAFT — WebGL2 GLSL ES 3.00 Shaders
// PBR Voxel World, Soft Shadows, Animated Reflective Water, Atmospheric Sky,
// 3D Clouds, Viewmodel/Entities/Particles, Bloom, God Rays & ACES Tonemapping
// ============================================================================

export const SHADOW_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 2) in vec3 aUvLayer;
layout(location = 3) in vec4 aLightFlags;

uniform mat4 uLightVP;
uniform float uTime;

out vec2 vUv;
out float vLayer;

void main() {
  vec3 pos = aPos;
  if (abs(aLightFlags.w - 1.0) < 0.1) {
    float w = sin(uTime * 2.1 + pos.x * 0.7 + pos.z * 0.5) * 0.055;
    pos.x += w;
    pos.z += cos(uTime * 1.7 + pos.z * 0.7) * 0.04;
  }
  vUv = aUvLayer.xy;
  vLayer = aUvLayer.z;
  gl_Position = uLightVP * vec4(pos, 1.0);
}
`;

export const SHADOW_FRAG = `#version 300 es
precision highp float;
precision highp sampler2DArray;

uniform sampler2DArray uAlbedoTex;
in vec2 vUv;
in float vLayer;

void main() {
  float a = texture(uAlbedoTex, vec3(vUv, vLayer)).a;
  if (a < 0.45) discard;
}
`;

export const WORLD_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aUvLayer;
layout(location = 3) in vec4 aLightFlags;
layout(location = 4) in vec3 aTint;

uniform mat4 uViewProj;
uniform mat4 uLightVP;
uniform float uTime;

out vec3 vWorldPos;
out vec3 vNormal;
out vec2 vUv;
out float vLayer;
out vec4 vLightFlags;
out vec3 vTint;
out vec4 vShadowPos;

void main() {
  vec3 pos = aPos;
  float flag = aLightFlags.w;
  // Wind sway for leaves, tall grass & flowers
  if (abs(flag - 1.0) < 0.1) {
    float phase = uTime * 2.2 + pos.x * 0.65 + pos.z * 0.55 + pos.y * 0.3;
    pos.x += sin(phase) * 0.055;
    pos.z += cos(phase * 0.85 + 1.2) * 0.045;
  }
  // Subtle water wave height ripple
  if (abs(flag - 3.0) < 0.1 && aNormal.y > 0.5) {
    pos.y += sin(uTime * 2.1 + pos.x * 1.1 + pos.z * 0.8) * 0.032
           + cos(uTime * 1.6 - pos.x * 0.7 + pos.z * 1.3) * 0.024;
  }

  vWorldPos = pos;
  vNormal = aNormal;
  vUv = aUvLayer.xy;
  vLayer = aUvLayer.z;
  vLightFlags = aLightFlags;
  vTint = aTint;
  // Normal offset reduces shadow acne cleanly
  vShadowPos = uLightVP * vec4(pos + aNormal * 0.06, 1.0);
  gl_Position = uViewProj * vec4(pos, 1.0);
}
`;

export const WORLD_FRAG = `#version 300 es
precision highp float;
precision highp sampler2DArray;

uniform sampler2DArray uAlbedoTex;
uniform sampler2DArray uNormalTex;
uniform sampler2DArray uPbrTex;
uniform sampler2D uShadowMap;

uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uGroundColor;
uniform float uSunIntensity;
uniform float uDayFactor;
uniform float uFogStart;
uniform float uFogEnd;
uniform float uTime;
uniform float uShadowsEnabled;
uniform float uShadowTexelSize;
uniform vec3 uHandLightPos;
uniform float uHandLightPower;
uniform int uIsWaterPass;
uniform float uUnderwater;

in vec3 vWorldPos;
in vec3 vNormal;
in vec2 vUv;
in float vLayer;
in vec4 vLightFlags;
in vec3 vTint;
in vec4 vShadowPos;

out vec4 fragColor;

// Compute tangent-space basis for axis-aligned or cross voxel faces
mat3 computeTBN(vec3 n) {
  vec3 up = abs(n.y) > 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 t = normalize(cross(up, n));
  vec3 b = cross(n, t);
  return mat3(t, b, n);
}

// 9-tap PCF soft shadows with smooth edge fade
float calcShadow(vec4 shadowCoord, float ndl) {
  if (uShadowsEnabled < 0.5) return 1.0;
  vec3 proj = shadowCoord.xyz / shadowCoord.w;
  proj = proj * 0.5 + 0.5;
  if (proj.x < 0.01 || proj.x > 0.99 || proj.y < 0.01 || proj.y > 0.99 || proj.z > 1.0) {
    return 1.0;
  }
  float bias = max(0.0009, 0.0028 * (1.0 - ndl));
  float sum = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      float d = texture(uShadowMap, proj.xy + vec2(x, y) * uShadowTexelSize * 1.35).r;
      sum += (proj.z - bias > d) ? 0.0 : 1.0;
    }
  }
  float shadow = sum / 9.0;
  // Smooth fade near shadow frustum boundary
  float edge = max(abs(proj.x - 0.5), abs(proj.y - 0.5));
  float fade = smoothstep(0.42, 0.49, edge);
  return mix(shadow, 1.0, fade);
}

// Fast crisp dual-lattice animated water caustics
float causticPattern(vec2 p, float t) {
  vec2 p1 = p * 1.15 + vec2(t * 0.42, -t * 0.31);
  vec2 p2 = vec2(p.x * 0.85 - p.y * 0.95, p.x * 0.95 + p.y * 0.85) * 1.35 + vec2(-t * 0.36, t * 0.48);
  float a = abs(sin(p1.x + sin(p1.y * 1.3 + t * 0.9)) + cos(p1.y + cos(p1.x * 1.2 - t * 0.8)));
  float b = abs(sin(p2.x + cos(p2.y * 1.4 - t * 1.1)) + cos(p2.y + sin(p2.x * 1.3 + t * 0.7)));
  float ridge1 = pow(clamp(1.0 - a * 0.55, 0.0, 1.0), 4.5);
  float ridge2 = pow(clamp(1.0 - b * 0.55, 0.0, 1.0), 4.5);
  return clamp((ridge1 + ridge2) * 0.85 + ridge1 * ridge2 * 1.6, 0.0, 1.8);
}

// Chromatic RGB-dispersed sunlight caustics projected onto submerged terrain
vec3 calcChromaticCaustics(vec3 wp, float t) {
  vec2 proj = wp.xz + wp.y * (uSunDir.xz / max(0.35, abs(uSunDir.y) + 0.25)) * 0.38;
  float r = causticPattern(proj + vec2(0.05, 0.02), t);
  float g = causticPattern(proj, t);
  float b = causticPattern(proj - vec2(0.05, 0.03), t);
  return vec3(r * 0.85, g * 1.05, b * 1.18);
}

// Compute matching atmospheric fog color along view ray
vec3 getSkyFogColor(vec3 viewDir) {
  vec3 fog = mix(uSkyHorizon, uSkyZenith, pow(clamp(viewDir.y + 0.12, 0.0, 1.0), 0.55));
  float sunAmt = max(dot(viewDir, uSunDir), 0.0);
  // Warm golden Mie horizon scatter toward the sun
  fog += uSunColor * pow(sunAmt, 5.0) * 0.32 * max(0.18, uDayFactor);
  return fog;
}

void main() {
  vec3 V = uCamPos - vWorldPos;
  float dist = length(V);
  vec3 viewDir = V / max(dist, 0.0001);
  vec3 Ngeom = normalize(vNormal);
  float flag = vLightFlags.w;

  // ==================== WATER & GLASS TRANSPARENT PASS ====================
  if (uIsWaterPass == 1) {
    if (abs(flag - 3.0) < 0.1) {
      // Multi-octave animated ocean/river ripple normal
      vec2 wuv = vWorldPos.xz * 0.26;
      vec2 uv1 = wuv + vec2(uTime * 0.062, uTime * 0.044);
      vec2 uv2 = wuv * 1.62 - vec2(uTime * 0.048, -uTime * 0.068);
      vec2 uv3 = wuv * 2.85 + vec2(-uTime * 0.09, uTime * 0.07);
      float w1 = sin(uv1.x * 6.283 + cos(uv1.y * 5.2)) * 0.5 + cos(uv1.y * 7.4) * 0.5;
      float w2 = cos(uv2.x * 8.1 - sin(uv2.y * 6.4)) * 0.5 + sin(uv2.y * 9.0) * 0.5;
      float w3 = sin(uv3.x * 7.0 + uv3.y * 5.5) * 0.35;
      vec3 rippleN = normalize(vec3((w1 - w2) * 0.11 + w3 * 0.05, 1.0, (w1 + w2) * 0.11 - w3 * 0.05));
      vec3 N = (Ngeom.y > 0.5) ? rippleN : Ngeom;
      float skyLight = vLightFlags.y;

      // ---- SNELL'S WINDOW: Viewing the rippling water surface from UNDERWATER! ----
      if (uUnderwater > 0.5 && uCamPos.y < vWorldPos.y + 0.08) {
        vec3 underN = normalize(vec3(-rippleN.x * 1.35, -1.0, -rippleN.z * 1.35));
        float cosTheta = max(dot(underN, viewDir), 0.0);
        // Critical angle for water->air is ~48.6 deg (cos ~ 0.66)
        float snellWindow = smoothstep(0.54, 0.74, cosTheta);

        // Refracted overhead sky + blazing shimmering sun through Snell's Window
        vec3 upDir = normalize(vec3(-viewDir.x * 0.85 + rippleN.x * 0.45, max(0.12, -viewDir.y), -viewDir.z * 0.85 + rippleN.z * 0.45));
        vec3 skyThrough = mix(uSkyHorizon, uSkyZenith, pow(clamp(upDir.y, 0.0, 1.0), 0.5));
        float sunThrough = pow(max(dot(upDir, uSunDir), 0.0), 42.0) * 2.4 + pow(max(dot(upDir, uSunDir), 0.0), 6.0) * 0.45;
        vec3 windowCol = skyThrough * (0.75 + 0.35 * uDayFactor) + uSunColor * sunThrough * uSunIntensity;

        // Total Internal Reflection outside Snell's Window (silvery deep-aqua mirror of seabed caustics!)
        float tirCaustic = causticPattern(vWorldPos.xz * 0.65, uTime);
        vec3 tirCol = mix(vec3(0.03, 0.22, 0.32), vec3(0.14, 0.56, 0.66), 0.35 + tirCaustic * 0.42) * (0.35 + 0.75 * uDayFactor);
        // Crisp luminous turquoise-white Snell rim ring
        float snellRim = smoothstep(0.48, 0.64, cosTheta) * (1.0 - smoothstep(0.64, 0.78, cosTheta));
        vec3 col = mix(tirCol, windowCol, snellWindow) + vec3(0.32, 0.86, 0.96) * snellRim * 0.55 * uDayFactor;

        float uwFog = 1.0 - exp(-dist * 0.055);
        vec3 deepScatter = vec3(0.03, 0.22, 0.34) * (0.28 + 0.72 * uDayFactor);
        col = mix(col, deepScatter, uwFog);
        float alpha = mix(0.88, 0.42, snellWindow);
        fragColor = vec4(col, alpha);
        return;
      }

      // ---- ABOVE WATER: Crystal-clear depth visibility + Fresnel sky/sun mirror ----
      float ndv = max(dot(N, viewDir), 0.02);
      float fresnel = 0.03 + 0.97 * pow(1.0 - ndv, 4.4);

      vec3 R = reflect(-viewDir, N);
      vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, pow(clamp(R.y, 0.0, 1.0), 0.45));

      // Crisp glittering sun reflection path across ripples
      vec3 H = normalize(uSunDir + viewDir);
      float ndh = max(dot(N, H), 0.0);
      float spec = pow(ndh, 280.0) * 4.0 + pow(ndh, 42.0) * 0.40;
      float shadow = calcShadow(vShadowPos, max(dot(N, uSunDir), 0.0));

      // Delicate surface shimmer + crystal biome tint
      float cWave = causticPattern(vWorldPos.xz * 0.45, uTime);
      vec3 waterTint = vTint * (0.50 + 0.50 * uDayFactor) + vec3(0.04, 0.16, 0.18) * cWave * 0.35 * uDayFactor;
      vec3 col = mix(waterTint * (0.45 + 0.55 * skyLight), skyRefl, clamp(fresnel * 0.88 + 0.08, 0.0, 0.96));
      col += uSunColor * spec * uSunIntensity * shadow * skyLight;

      // Warm torch/lantern reflection shimmer on water at night
      float blk = vLightFlags.z;
      col += vec3(1.0, 0.58, 0.24) * blk * blk * 0.65;

      // Atmospheric aerial perspective fog
      float fogF = smoothstep(uFogStart, uFogEnd, dist);
      vec3 fogCol = getSkyFogColor(-viewDir);
      col = mix(col, fogCol, fogF);

      // Clearer looking straight down (see fish, coral & caustics!), reflective at horizon
      float alpha = mix(0.46, 0.94, clamp(fresnel * 1.15, 0.0, 1.0));
      fragColor = vec4(col, alpha);
      return;
    } else {
      // Crystal Glass / Glacial Ice
      vec4 texCol = texture(uAlbedoTex, vec3(vUv, vLayer));
      vec4 pbr = texture(uPbrTex, vec3(vUv, vLayer));
      float ndv = max(dot(Ngeom, viewDir), 0.05);
      float fresnel = 0.08 + 0.92 * pow(1.0 - ndv, 3.5);
      vec3 H = normalize(uSunDir + viewDir);
      float spec = pow(max(dot(Ngeom, H), 0.0), 96.0) * pbr.g * 1.4;
      vec3 col = texCol.rgb * (0.4 + 0.6 * uDayFactor) + uSkyHorizon * fresnel * 0.45 + uSunColor * spec * uSunIntensity;
      float fogF = smoothstep(uFogStart, uFogEnd, dist);
      col = mix(col, getSkyFogColor(-viewDir), fogF);
      fragColor = vec4(col, clamp(texCol.a + fresnel * 0.25, 0.18, 0.95));
      return;
    }
  }

  // ==================== OPAQUE & CUTOUT PBR VOXEL PASS ====================
  vec4 albedoSample = texture(uAlbedoTex, vec3(vUv, vLayer), -0.45);
  if (albedoSample.a < 0.45) discard;

  vec3 albedo = albedoSample.rgb * vTint;
  vec4 pbr = texture(uPbrTex, vec3(vUv, vLayer), -0.35);
  float roughness = clamp(pbr.r, 0.08, 0.98);
  float specularStr = pbr.g;
  float emissive = pbr.b;
  float microAO = pbr.a;

  // Normal map with smooth distance attenuation (crisp micro-relief close up, clean afar)
  vec3 mapN = texture(uNormalTex, vec3(vUv, vLayer), -0.35).xyz * 2.0 - 1.0;
  float bumpFade = 1.0 - smoothstep(22.0, 64.0, dist);
  mapN.xy *= 0.92 * bumpFade;
  mat3 TBN = computeTBN(Ngeom);
  vec3 N = normalize(TBN * normalize(mapN));

  float ao = vLightFlags.x * mix(0.65, 1.0, microAO);
  float skyLight = vLightFlags.y;
  float blkLight = vLightFlags.z;

  // Direct sunlight / moonlight with soft PCF shadow
  float ndl = max(dot(N, uSunDir), 0.0);
  float geomNdl = max(dot(Ngeom, uSunDir), 0.0);
  float shadow = (geomNdl > 0.001) ? calcShadow(vShadowPos, geomNdl) : 0.0;
  // Modulate direct sun in deep caves using skyLight so sunlight doesn't leak underground outside shadow range
  float sunReach = smoothstep(0.08, 0.45, skyLight);
  vec3 directDiff = uSunColor * uSunIntensity * ndl * shadow * sunReach;

  // Subsurface scattering translucency for leaves & foliage!
  vec3 sss = vec3(0.0);
  if (abs(flag - 1.0) < 0.1) {
    float backLight = pow(max(dot(-viewDir, uSunDir), 0.0), 3.0);
    sss = albedo * uSunColor * uSunIntensity * (0.22 + 0.55 * backLight) * sunReach * mix(0.4, 1.0, shadow);
  }

  // PBR GGX-inspired Specular highlight on wet/metallic/crystalline surfaces
  vec3 H = normalize(uSunDir + viewDir);
  float ndh = max(dot(N, H), 0.0);
  float shininess = mix(140.0, 12.0, roughness * roughness);
  float specNorm = (shininess + 8.0) / 25.13;
  float specF = 0.04 + 0.96 * pow(1.0 - max(dot(N, viewDir), 0.0), 5.0);
  vec3 directSpec = uSunColor * uSunIntensity * pow(ndh, shininess) * specNorm * specularStr * (0.28 + 0.72 * specF) * shadow * sunReach * ndl;

  // Hemisphere Sky + Ground bounce ambient (gives crisp console-grade shadows without muddy black faces)
  float hemi = N.y * 0.5 + 0.5;
  vec3 skyBounce = mix(uGroundColor, mix(uSkyHorizon, uSkyZenith, 0.45), hemi);
  float ambScale = mix(0.20, 0.54, uDayFactor);
  // Subtle directional shading by face normal so shadowed faces retain crisp 3D block definition
  float faceShade = 0.82 + 0.18 * (Ngeom.y * 0.5 + 0.5) + 0.05 * abs(Ngeom.x);
  vec3 ambient = skyBounce * ambScale * (0.09 + 0.91 * skyLight * skyLight) * ao * faceShade;

  // Warm flickering voxel torch / lantern / lava block light
  float flicker = 0.95 + 0.05 * sin(uTime * 7.5 + vWorldPos.x * 1.7 + vWorldPos.z * 2.3);
  float blkCurve = pow(blkLight, 1.65) * flicker;
  vec3 blockGlow = vec3(1.18, 0.68, 0.30) * blkCurve * 1.25 * (0.45 + 0.55 * ao);

  // Real-time handheld torch / lantern dynamic point light!
  vec3 handGlow = vec3(0.0);
  if (uHandLightPower > 0.01) {
    vec3 toHand = uHandLightPos - vWorldPos;
    float hd = length(toHand);
    float att = clamp(1.0 - hd / 11.5, 0.0, 1.0);
    att = att * att;
    float hNdl = max(dot(N, toHand / max(hd, 0.001)), 0.15);
    handGlow = vec3(1.25, 0.74, 0.34) * att * hNdl * uHandLightPower * (0.94 + 0.06 * sin(uTime * 9.0));
  }

  // Combine PBR shading + HDR Emissive (triggers bloom!)
  vec3 color = albedo * (directDiff + ambient + blockGlow + handGlow) + directSpec + sss;

  // ---- REALISTIC SUBMERGED CAUSTICS & WATER DEPTH ABSORPTION ----
  // Applies to any sunlit underwater seabed/ruin (below sea level y=32) viewed from above OR underwater!
  float subDepth = 31.92 - vWorldPos.y;
  if (subDepth > 0.0 && skyLight > 0.15) {
    float depthAtten = exp(-subDepth * 0.14);
    float upFacing = clamp(N.y * 0.75 + 0.35, 0.0, 1.0);
    vec3 caustics = calcChromaticCaustics(vWorldPos, uTime);
    float causticMask = depthAtten * upFacing * sunReach * mix(0.35, 1.0, shadow) * (0.25 + 0.85 * uDayFactor);
    color += albedo * caustics * uSunColor * 0.78 * causticMask;
    // Physical Beer-Lambert wavelength absorption with depth below surface (red fades first -> emerald/sapphire)
    vec3 depthTint = exp(-subDepth * vec3(0.12, 0.038, 0.018));
    color *= mix(vec3(1.0), depthTint, clamp(subDepth * 0.45, 0.0, 0.92));
  }

  if (emissive > 0.02) {
    float pulse = (abs(flag - 2.0) < 0.1) ? (0.92 + 0.12 * sin(uTime * 5.2 + vWorldPos.x)) : 1.0;
    color += albedo * emissive * 2.15 * pulse;
  }

  // Volumetric Underwater Beer-Lambert Extinction + Directional Sun-Inscatter
  if (uUnderwater > 0.5) {
    // Physical RGB absorption along view ray through water
    vec3 transmittance = exp(-dist * vec3(0.16, 0.062, 0.038));
    // Directional sunlight forward scattering underwater (bright turquoise toward sun, deep abyssal blue away)
    float sunScatter = pow(max(dot(-viewDir, uSunDir), 0.0), 3.0);
    float camDepth = max(0.0, 32.0 - uCamPos.y);
    float depthDim = exp(-camDepth * 0.045);
    vec3 waterInscatter = mix(vec3(0.022, 0.16, 0.27), vec3(0.09, 0.46, 0.56), sunScatter * 0.65 + clamp(-viewDir.y * 0.5 + 0.5, 0.0, 1.0) * 0.35);
    waterInscatter *= (0.24 + 0.82 * uDayFactor) * depthDim;
    color = color * transmittance + waterInscatter * (vec3(1.0) - transmittance);
  } else {
    // Height-aware aerial perspective fog matching the exact Rayleigh/Mie horizon!
    float fogF = smoothstep(uFogStart, uFogEnd, dist);
    fogF *= mix(1.0, 0.72, clamp((vWorldPos.y - 42.0) / 50.0, 0.0, 1.0));
    vec3 fogCol = getSkyFogColor(-viewDir);
    color = mix(color, fogCol, clamp(fogF, 0.0, 1.0));
  }

  fragColor = vec4(color, 1.0);
}
`;

export const SKY_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.9999, 1.0);
}
`;

export const SKY_FRAG = `#version 300 es
precision highp float;

uniform mat4 uInvViewProj;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform float uDayFactor;
uniform float uTime;
uniform float uUnderwater;

in vec2 vUv;
out vec4 fragColor;

float hash31(vec3 p) {
  p = fract(p * vec3(443.897, 441.423, 437.195));
  p += dot(p, p.yzx + 19.19);
  return fract((p.x + p.y) * p.z);
}

void main() {
  vec4 clip = vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec4 world = uInvViewProj * clip;
  vec3 dir = normalize(world.xyz / world.w);

  // Seamless deep-ocean underwater backdrop when camera is submerged!
  if (uUnderwater > 0.5) {
    float up = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    float sunGlow = pow(max(dot(dir, uSunDir), 0.0), 4.0);
    vec3 abyss = vec3(0.012, 0.085, 0.16);
    vec3 midWater = vec3(0.028, 0.21, 0.34);
    vec3 topGlow = vec3(0.11, 0.52, 0.64);
    vec3 uw = mix(abyss, midWater, smoothstep(0.05, 0.55, up));
    uw = mix(uw, topGlow, smoothstep(0.55, 0.98, up) * 0.72);
    uw += vec3(0.14, 0.48, 0.54) * sunGlow * 0.55;
    uw *= (0.24 + 0.82 * uDayFactor);
    fragColor = vec4(uw, 1.0);
    return;
  }

  float y = max(dir.y, 0.0);
  vec3 sky = mix(uSkyHorizon, uSkyZenith, pow(y, 0.52));

  // Warm sunset / sunrise horizon band
  float sunsetBand = (1.0 - abs(uDayFactor - 0.32) * 2.4);
  sunsetBand = clamp(sunsetBand, 0.0, 1.0);
  float horizonBand = pow(1.0 - y, 5.0);
  sky += vec3(0.95, 0.36, 0.14) * sunsetBand * horizonBand * 0.55;

  // Mie scattering halo + radiant solar disc
  float sunCos = max(dot(dir, uSunDir), 0.0);
  float sunGlow = pow(sunCos, 8.0) * 0.35 + pow(sunCos, 64.0) * 0.75;
  float sunDisc = smoothstep(0.9982, 0.9994, sunCos);
  float sunVis = smoothstep(-0.08, 0.12, uSunDir.y);
  sky += uSunColor * sunGlow * sunVis;
  sky += vec3(3.4, 3.0, 2.3) * sunDisc * sunVis;

  // Moon disc & nocturnal silver aura (opposite sun)
  vec3 moonDir = -uSunDir;
  float moonCos = max(dot(dir, moonDir), 0.0);
  float moonVis = smoothstep(-0.06, 0.14, moonDir.y);
  float moonHalo = pow(moonCos, 36.0) * 0.25;
  float moonDisc = smoothstep(0.9985, 0.9993, moonCos);
  sky += vec3(0.45, 0.62, 0.88) * moonHalo * moonVis;
  sky += vec3(1.5, 1.65, 1.95) * moonDisc * moonVis;

  // Procedural twinkling starfield at night!
  float nightAmt = clamp(1.0 - uDayFactor * 1.9, 0.0, 1.0) * smoothstep(0.02, 0.25, dir.y);
  if (nightAmt > 0.01) {
    vec3 starGrid = floor(dir * 260.0);
    float s = hash31(starGrid);
    if (s > 0.9955) {
      float twinkle = 0.65 + 0.35 * sin(uTime * (2.5 + fract(s * 73.0) * 4.0) + s * 100.0);
      vec3 starCol = mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.92, 0.78), fract(s * 19.0));
      sky += starCol * twinkle * nightAmt * 1.45;
    }
    // Soft subtle Milky Way band
    float band = exp(-pow(abs(dir.x * 0.55 + dir.z * 0.45 - dir.y * 0.35) * 4.5, 2.0));
    sky += vec3(0.05, 0.07, 0.12) * band * nightAmt;
  }

  // Below horizon smooth dark blend
  if (dir.y < 0.0) {
    sky = mix(uSkyHorizon, uSkyHorizon * 0.38, clamp(-dir.y * 4.0, 0.0, 1.0));
  }

  fragColor = vec4(sky, 1.0);
}
`;

export const CLOUD_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;

uniform mat4 uViewProj;
uniform vec3 uOffset;

out vec3 vWorldPos;
out vec3 vNormal;

void main() {
  vec3 wp = aPos + uOffset;
  vWorldPos = wp;
  vNormal = aNormal;
  gl_Position = uViewProj * vec4(wp, 1.0);
}
`;

export const CLOUD_FRAG = `#version 300 es
precision highp float;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform float uDayFactor;

in vec3 vWorldPos;
in vec3 vNormal;
out vec4 fragColor;

void main() {
  float dist = length(vWorldPos.xz - uCamPos.xz);
  float fade = 1.0 - smoothstep(130.0, 260.0, dist);
  if (fade < 0.01) discard;

  vec3 N = normalize(vNormal);
  float topLit = N.y * 0.5 + 0.5;
  float sunRim = max(dot(N, uSunDir), 0.0);

  vec3 baseTop = mix(vec3(0.16, 0.20, 0.30), vec3(1.06, 1.04, 1.02), uDayFactor);
  vec3 baseUnder = mix(vec3(0.08, 0.11, 0.18), mix(uSkyHorizon, vec3(0.68, 0.74, 0.84), 0.5), uDayFactor);
  vec3 col = mix(baseUnder, baseTop, topLit);
  col += uSunColor * sunRim * 0.42 * max(0.15, uDayFactor);

  // Subtle horizon blend
  col = mix(uSkyHorizon, col, fade);
  fragColor = vec4(col, 0.86 * fade);
}
`;

// Simple lit 3D colored cube shader for particles, wildlife entities, selection wireframe & viewmodel tools
export const SOLID_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;

uniform mat4 uViewProj;
uniform mat4 uModel;

out vec3 vNormal;
out vec3 vColor;
out vec3 vWorldPos;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vNormal = mat3(uModel) * aNormal;
  vColor = aColor;
  gl_Position = uViewProj * wp;
}
`;

export const SOLID_FRAG = `#version 300 es
precision highp float;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uAmbient;
uniform float uEmissive;
uniform float uAlpha;

in vec3 vNormal;
in vec3 vColor;
in vec3 vWorldPos;
out vec4 fragColor;

void main() {
  vec3 N = normalize(vNormal);
  float ndl = max(dot(N, uSunDir), 0.0);
  vec3 col = vColor * (uAmbient + uSunColor * ndl * 0.85) + vColor * uEmissive;
  fragColor = vec4(col, uAlpha);
}
`;

// Textured 3D Viewmodel Block shader (first-person held block!)
export const VIEWMODEL_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aUvLayer;

uniform mat4 uProj;
uniform mat4 uModel;

out vec3 vNormal;
out vec2 vUv;
out float vLayer;

void main() {
  vNormal = mat3(uModel) * aNormal;
  vUv = aUvLayer.xy;
  vLayer = aUvLayer.z;
  gl_Position = uProj * uModel * vec4(aPos, 1.0);
}
`;

export const VIEWMODEL_FRAG = `#version 300 es
precision highp float;
precision highp sampler2DArray;

uniform sampler2DArray uAlbedoTex;
uniform sampler2DArray uPbrTex;
uniform vec3 uSunColor;
uniform vec3 uAmbient;
uniform vec3 uTint;

in vec3 vNormal;
in vec2 vUv;
in float vLayer;
out vec4 fragColor;

void main() {
  vec4 tex = texture(uAlbedoTex, vec3(vUv, vLayer));
  if (tex.a < 0.35) discard;
  vec4 pbr = texture(uPbrTex, vec3(vUv, vLayer));
  vec3 N = normalize(vNormal);
  float ndl = max(dot(N, normalize(vec3(0.45, 0.75, 0.5))), 0.0);
  vec3 col = tex.rgb * uTint * (uAmbient * 0.85 + uSunColor * ndl * 0.75) + tex.rgb * pbr.b * 1.4;
  fragColor = vec4(col, 1.0);
}
`;

// Post-Processing: Bright-Pass Extraction + Sun Shafts
export const BRIGHT_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uSceneTex;
uniform vec2 uSunScreenPos;
uniform float uSunOnScreen;
uniform vec3 uSunColor;
uniform float uGodRays;

in vec2 vUv;
out vec4 fragColor;

void main() {
  vec3 col = texture(uSceneTex, vUv).rgb;
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  // Soft threshold bloom extraction (only true emissives & sun glint bloom — zero daylight haze!)
  float knee = 0.22;
  float thresh = 1.04;
  float soft = clamp((lum - thresh + knee) / (2.0 * knee), 0.0, 1.0);
  float contrib = max(lum - thresh, soft * soft * knee) / max(lum, 0.0001);
  vec3 bloom = col * contrib;

  // Screen-space radial volumetric sun shafts (God Rays)!
  if (uGodRays > 0.5 && uSunOnScreen > 0.01) {
    vec2 delta = (vUv - uSunScreenPos) * 0.045;
    vec2 sampleUv = vUv;
    vec3 shafts = vec3(0.0);
    float decay = 1.0;
    for (int i = 0; i < 12; i++) {
      sampleUv -= delta;
      vec3 sc = texture(uSceneTex, clamp(sampleUv, 0.001, 0.999)).rgb;
      float sl = dot(sc, vec3(0.3, 0.6, 0.1));
      shafts += sc * smoothstep(0.95, 2.2, sl) * decay;
      decay *= 0.87;
    }
    float distSun = length(vUv - uSunScreenPos);
    float radialMask = exp(-distSun * 2.2);
    bloom += shafts * 0.055 * radialMask * uSunOnScreen * uSunColor;
  }

  fragColor = vec4(bloom, 1.0);
}
`;

// Post-Processing: Separable 9-tap Gaussian Bloom Blur
export const BLUR_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uTexelStep;

in vec2 vUv;
out vec4 fragColor;

void main() {
  const float w[5] = float[](0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216);
  vec3 res = texture(uTex, vUv).rgb * w[0];
  for (int i = 1; i < 5; i++) {
    vec2 off = uTexelStep * float(i) * 1.45;
    res += texture(uTex, clamp(vUv + off, 0.001, 0.999)).rgb * w[i];
    res += texture(uTex, clamp(vUv - off, 0.001, 0.999)).rgb * w[i];
  }
  fragColor = vec4(res, 1.0);
}
`;

// Post-Processing: 5-Tap CAS Sharpening + ACES Filmic Tone Mapping + Underwater Refraction
export const COMPOSITE_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uSceneTex;
uniform sampler2D uBloomTex;
uniform float uBloomStrength;
uniform float uExposure;
uniform float uUnderwater;
uniform float uDamageFlash;
uniform float uTime;
uniform vec2 uTexelSize;
uniform float uSharpness;

in vec2 vUv;
out vec4 fragColor;

vec3 acesFilm(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

// Contrast Adaptive Sharpening (CAS) — razor-crisp voxel edges & texture detail without dark halos
vec3 sampleCAS(vec2 uv) {
  vec3 c = texture(uSceneTex, uv).rgb;
  if (uSharpness <= 0.01) return c;
  vec3 n = texture(uSceneTex, clamp(uv + vec2(0.0, -uTexelSize.y), 0.001, 0.999)).rgb;
  vec3 s = texture(uSceneTex, clamp(uv + vec2(0.0,  uTexelSize.y), 0.001, 0.999)).rgb;
  vec3 w = texture(uSceneTex, clamp(uv + vec2(-uTexelSize.x, 0.0), 0.001, 0.999)).rgb;
  vec3 e = texture(uSceneTex, clamp(uv + vec2( uTexelSize.x, 0.0), 0.001, 0.999)).rgb;
  vec3 mn = min(c, min(min(n, s), min(w, e)));
  vec3 mx = max(c, max(max(n, s), max(w, e)));
  vec3 amp = clamp(min(mn, 2.0 - mx) / max(mx, vec3(0.001)), 0.0, 1.0);
  amp = sqrt(amp);
  float peak = -1.0 / mix(8.0, 4.8, clamp(uSharpness, 0.0, 1.0));
  vec3 wgt = amp * peak;
  return max((c + (n + s + w + e) * wgt) / (1.0 + 4.0 * wgt), vec3(0.0));
}

void main() {
  vec2 uv = vUv;
  vec3 hdr;
  if (uUnderwater > 0.5) {
    // Gentle organic water-lens ripple + subtle chromatic dispersion near edges
    float waveX = sin(uv.y * 18.0 + uTime * 2.6) * 0.0032 + cos(uv.y * 34.0 - uTime * 1.9) * 0.0012;
    float waveY = cos(uv.x * 16.0 + uTime * 2.2) * 0.0026;
    uv += vec2(waveX, waveY);
    vec2 radial = (vUv - 0.5) * 0.0042;
    hdr.r = texture(uSceneTex, clamp(uv + radial, 0.001, 0.999)).r;
    hdr.g = texture(uSceneTex, clamp(uv, 0.001, 0.999)).g;
    hdr.b = texture(uSceneTex, clamp(uv - radial, 0.001, 0.999)).b;
  } else {
    hdr = sampleCAS(clamp(uv, 0.001, 0.999));
  }

  vec3 bloom = texture(uBloomTex, clamp(uv, 0.001, 0.999)).rgb;
  vec3 col = hdr + bloom * uBloomStrength;

  // Underwater volumetric crepuscular light shafts shimmering down from the surface!
  if (uUnderwater > 0.5) {
    float slant = vUv.x * 6.5 - vUv.y * 2.4;
    float ray1 = pow(max(0.0, sin(slant * 2.2 + uTime * 0.85) * 0.5 + 0.5), 4.0);
    float ray2 = pow(max(0.0, sin(slant * 3.8 - uTime * 1.15 + 1.7) * 0.5 + 0.5), 5.0);
    float topFade = smoothstep(0.08, 0.95, vUv.y);
    col += vec3(0.08, 0.34, 0.42) * (ray1 * 0.55 + ray2 * 0.45) * topFade * 0.42;
    col *= vec3(0.84, 0.99, 1.06);
  }

  // ACES Filmic Tonemapping
  col = acesFilm(col * uExposure);

  // Crisp console saturation & micro-contrast pop
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(luma), col, 1.09);

  // Subtle vignette (cleaner open edges above water, deep ocean-lens frame underwater)
  vec2 vig = vUv * 2.0 - 1.0;
  float v = 1.0 - dot(vig, vig) * (uUnderwater > 0.5 ? 0.22 : 0.11);
  col *= clamp(v, 0.72, 1.0);

  // Subtle red damage vignette flash
  if (uDamageFlash > 0.01) {
    float edge = smoothstep(0.35, 1.15, length(vig));
    col = mix(col, vec3(0.85, 0.12, 0.10), edge * uDamageFlash * 0.65);
  }

  // Linear -> sRGB gamma
  col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));
  fragColor = vec4(col, 1.0);
}
`;
