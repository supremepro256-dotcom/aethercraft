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
  if (a < 0.5) discard;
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
uniform float uShadowHigh;
uniform vec3 uHandLightPos;
uniform float uHandLightPower;
uniform int uIsWaterPass;
uniform float uUnderwater;
uniform float uRespiration;
uniform float uNightVision;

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

// Interleaved gradient noise for banding-free rotated Vogel-disk soft shadow PCF
float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

// Ultra 9-tap rotated Vogel-disk PCF on hardware GPUs; fast 5-tap cross PCF on software rasterizers
float calcShadow(vec4 shadowCoord, float ndl) {
  if (uShadowsEnabled < 0.5) return 1.0;
  vec3 proj = shadowCoord.xyz / shadowCoord.w;
  proj = proj * 0.5 + 0.5;
  if (proj.x < 0.01 || proj.x > 0.99 || proj.y < 0.01 || proj.y > 0.99 || proj.z > 1.0) {
    return 1.0;
  }
  float bias = max(0.00075, 0.0022 * (1.0 - ndl));
  float shadow = 1.0;
  if (uShadowHigh > 0.5) {
    float ang = ign(gl_FragCoord.xy) * 6.2831853;
    float ca = cos(ang), sa = sin(ang);
    mat2 rot = mat2(ca, -sa, sa, ca);
    float radius = uShadowTexelSize * 2.05;
    const vec2 disk[9] = vec2[](
      vec2( 0.000,  0.000),
      vec2( 0.350,  0.110),
      vec2(-0.240,  0.420),
      vec2(-0.560, -0.180),
      vec2( 0.160, -0.660),
      vec2( 0.740,  0.220),
      vec2( 0.180,  0.840),
      vec2(-0.780,  0.480),
      vec2(-0.460, -0.840)
    );
    float sum = 0.0;
    for (int i = 0; i < 9; i++) {
      vec2 off = (rot * disk[i]) * radius;
      sum += (proj.z - bias > texture(uShadowMap, proj.xy + off).r) ? 0.0 : 1.0;
    }
    shadow = sum / 9.0;
  } else {
    float t = uShadowTexelSize * 1.15;
    float sum = (proj.z - bias > texture(uShadowMap, proj.xy).r) ? 0.0 : 1.0;
    sum += (proj.z - bias > texture(uShadowMap, proj.xy + vec2( t,  t)).r) ? 0.0 : 1.0;
    sum += (proj.z - bias > texture(uShadowMap, proj.xy + vec2(-t,  t)).r) ? 0.0 : 1.0;
    sum += (proj.z - bias > texture(uShadowMap, proj.xy + vec2( t, -t)).r) ? 0.0 : 1.0;
    sum += (proj.z - bias > texture(uShadowMap, proj.xy + vec2(-t, -t)).r) ? 0.0 : 1.0;
    shadow = sum * 0.2;
  }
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
  vec3 fog = mix(uSkyHorizon, uSkyZenith, pow(clamp(viewDir.y + 0.10, 0.0, 1.0), 0.54));
  float sunAmt = max(dot(viewDir, uSunDir), 0.0);
  // Warm golden Mie horizon scatter toward the sun
  fog += uSunColor * (pow(sunAmt, 4.5) * 0.28 + pow(sunAmt, 20.0) * 0.16) * max(0.18, uDayFactor);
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
      // Multi-octave animated ocean/river ripple normal with fine micro-glint crests
      vec2 wuv = vWorldPos.xz * 0.28;
      vec2 uv1 = wuv + vec2(uTime * 0.065, uTime * 0.046);
      vec2 uv2 = wuv * 1.68 - vec2(uTime * 0.052, -uTime * 0.072);
      vec2 uv3 = wuv * 3.15 + vec2(-uTime * 0.095, uTime * 0.075);
      float w1 = sin(uv1.x * 6.283 + cos(uv1.y * 5.2)) * 0.5 + cos(uv1.y * 7.4) * 0.5;
      float w2 = cos(uv2.x * 8.1 - sin(uv2.y * 6.4)) * 0.5 + sin(uv2.y * 9.0) * 0.5;
      float w3 = sin(uv3.x * 7.4 + uv3.y * 5.8) * 0.38;
      float rippleFade = 1.0 - smoothstep(45.0, 130.0, dist);
      vec3 rippleN = normalize(vec3(((w1 - w2) * 0.115 + w3 * 0.058) * rippleFade, 1.0, ((w1 + w2) * 0.115 - w3 * 0.058) * rippleFade));
      vec3 N = (Ngeom.y > 0.5) ? rippleN : Ngeom;
      float skyLight = vLightFlags.y;
      float edgeAO = vLightFlags.x;

      // ---- SNELL'S WINDOW: Viewing the rippling water surface from UNDERWATER! ----
      if (uUnderwater > 0.5 && uCamPos.y < vWorldPos.y + 0.08) {
        vec3 underN = normalize(vec3(-rippleN.x * 1.35, -1.0, -rippleN.z * 1.35));
        float cosTheta = max(dot(underN, viewDir), 0.0);
        float snellWindow = smoothstep(0.54, 0.74, cosTheta);

        vec3 upDir = normalize(vec3(-viewDir.x * 0.85 + rippleN.x * 0.45, max(0.12, -viewDir.y), -viewDir.z * 0.85 + rippleN.z * 0.45));
        vec3 skyThrough = mix(uSkyHorizon, uSkyZenith, pow(clamp(upDir.y, 0.0, 1.0), 0.5));
        float sunThrough = pow(max(dot(upDir, uSunDir), 0.0), 42.0) * 2.6 + pow(max(dot(upDir, uSunDir), 0.0), 6.0) * 0.48;
        vec3 windowCol = skyThrough * (0.78 + 0.35 * uDayFactor) + uSunColor * sunThrough * uSunIntensity;

        float tirCaustic = causticPattern(vWorldPos.xz * 0.65, uTime);
        vec3 tirCol = mix(vec3(0.03, 0.22, 0.32), vec3(0.14, 0.56, 0.66), 0.35 + tirCaustic * 0.42) * (0.35 + 0.75 * uDayFactor);
        float snellRim = smoothstep(0.48, 0.64, cosTheta) * (1.0 - smoothstep(0.64, 0.78, cosTheta));
        vec3 col = mix(tirCol, windowCol, snellWindow) + vec3(0.32, 0.86, 0.96) * snellRim * 0.55 * uDayFactor;

        float uwFog = 1.0 - exp(-dist * 0.055);
        vec3 deepScatter = vec3(0.03, 0.22, 0.34) * (0.28 + 0.72 * uDayFactor);
        col = mix(col, deepScatter, uwFog);
        float alpha = mix(0.88, 0.42, snellWindow);
        fragColor = vec4(col, alpha);
        return;
      }

      // ---- ABOVE WATER: Ultra-Shaders crystal turquoise depth + Fresnel sky mirror + shoreline foam ----
      float ndv = max(dot(N, viewDir), 0.02);
      float fresnel = 0.035 + 0.965 * pow(1.0 - ndv, 4.2);

      vec3 R = reflect(-viewDir, N);
      vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, pow(clamp(R.y, 0.0, 1.0), 0.46));
      // Warm sun reflection path across the water surface
      float sunReflAmt = max(dot(R, uSunDir), 0.0);
      skyRefl += uSunColor * pow(sunReflAmt, 10.0) * 0.45 * max(0.2, uDayFactor);

      vec3 H = normalize(uSunDir + viewDir);
      float ndh = max(dot(N, H), 0.0);
      float spec = pow(ndh, 420.0) * 6.2 + pow(ndh, 48.0) * 0.52;
      float shadow = calcShadow(vShadowPos, max(dot(N, uSunDir), 0.0));

      float cWave = causticPattern(vWorldPos.xz * 0.48, uTime);
      vec3 shallowTint = mix(vTint, vec3(0.14, 0.76, 0.84), 0.34);
      vec3 waterTint = shallowTint * (0.48 + 0.56 * uDayFactor) + vec3(0.05, 0.20, 0.22) * cWave * 0.38 * uDayFactor;
      vec3 col = mix(waterTint * (0.45 + 0.55 * skyLight), skyRefl, clamp(fresnel * 0.86 + 0.07, 0.0, 0.95));
      col += uSunColor * spec * uSunIntensity * shadow * skyLight;

      // Crisp shoreline foam shimmer near land edges & gentle wave crests
      float shoreMask = smoothstep(0.95, 0.72, edgeAO);
      float foamWave = smoothstep(0.32, 0.82, sin(vWorldPos.x * 3.1 + vWorldPos.z * 2.7 - uTime * 2.4) * 0.5 + 0.5 + w3 * 0.4);
      float foam = clamp(shoreMask * (0.35 + 0.65 * foamWave) + smoothstep(0.92, 1.15, w1 + w2) * 0.12, 0.0, 0.75);
      vec3 foamCol = mix(uSkyHorizon, vec3(1.0, 1.0, 1.0), 0.68) * (0.35 + 0.70 * uDayFactor) * mix(0.65, 1.0, shadow);
      col = mix(col, foamCol, foam * 0.55);

      float blk = vLightFlags.z;
      col += vec3(1.0, 0.58, 0.24) * blk * blk * 0.72;

      float fogF = smoothstep(uFogStart, uFogEnd, dist);
      vec3 fogCol = getSkyFogColor(-viewDir);
      col = mix(col, fogCol, fogF);

      float alpha = mix(0.44, 0.95, clamp(fresnel * 1.12 + foam * 0.28, 0.0, 1.0));
      fragColor = vec4(col, alpha);
      return;
    } else {
      // Crystal Glass / Glacial Ice with sharp Fresnel sky reflection
      vec4 texCol = texture(uAlbedoTex, vec3(vUv, vLayer));
      vec4 pbr = texture(uPbrTex, vec3(vUv, vLayer));
      float ndv = max(dot(Ngeom, viewDir), 0.05);
      float fresnel = 0.08 + 0.92 * pow(1.0 - ndv, 3.2);
      vec3 R = reflect(-viewDir, Ngeom);
      vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, pow(clamp(R.y, 0.0, 1.0), 0.5));
      vec3 H = normalize(uSunDir + viewDir);
      float spec = pow(max(dot(Ngeom, H), 0.0), 128.0) * max(0.35, pbr.g) * 1.9;
      vec3 col = texCol.rgb * (0.42 + 0.62 * uDayFactor) + skyRefl * fresnel * 0.55 + uSunColor * spec * uSunIntensity;
      float fogF = smoothstep(uFogStart, uFogEnd, dist);
      col = mix(col, getSkyFogColor(-viewDir), fogF);
      fragColor = vec4(col, clamp(texCol.a + fresnel * 0.28, 0.20, 0.96));
      return;
    }
  }

  // ==================== OPAQUE & CUTOUT ULTRA-SHADERS MINECRAFT VOXEL PASS ====================
  vec4 albedoSample = texture(uAlbedoTex, vec3(vUv, vLayer));
  if (albedoSample.a < 0.5) discard;
  // Flip normal on back-facing double-sided cutout foliage (leaves, grass, flowers) so interiors stay lit!
  if (!gl_FrontFacing) Ngeom = -Ngeom;

  vec3 albedo = albedoSample.rgb * vTint;
  vec4 pbr = texture(uPbrTex, vec3(vUv, vLayer));
  float roughness = clamp(pbr.r, 0.06, 0.98);
  float specularStr = pbr.g;
  float emissive = pbr.b;
  float microAO = pbr.a;

  // Keep pure flat-voxel normals on matte terrain (sand, dirt, grass, stone, planks) -> 100% razor-sharp 16x16 pixels!
  // Apply crisp micro-normal & PBR gleams on metallic/gem/ore/marble/ice surfaces!
  vec3 N = Ngeom;
  if (specularStr > 0.14 && dist < 36.0) {
    vec3 mapN = texture(uNormalTex, vec3(vUv, vLayer)).xyz * 2.0 - 1.0;
    float bumpFade = 1.0 - smoothstep(14.0, 36.0, dist);
    mapN.xy *= 0.42 * bumpFade;
    mat3 TBN = computeTBN(Ngeom);
    N = normalize(TBN * normalize(mapN));
  }

  // Classic Minecraft directional cube-face shading (Top=1.0, N/S=0.89, E/W=0.79, Bottom=0.56)
  float mcFace = Ngeom.y > 0.5 ? 1.0 : (Ngeom.y < -0.5 ? 0.56 : (abs(Ngeom.z) > 0.5 ? 0.89 : 0.79));

  // Tactile crevice Ambient Occlusion (prevents pitch-black crushing on daylight dirt crevices)
  float ao = mix(0.38, 1.0, pow(clamp(vLightFlags.x, 0.15, 1.0), 1.08)) * mix(0.86, 1.0, microAO);
  float skyLight = vLightFlags.y;
  float blkLight = vLightFlags.z;

  // Direct warm sunlight / cool moonlight with smooth 9-tap Vogel-disk PCF soft shadows
  float ndl = max(dot(N, uSunDir), 0.0);
  float geomNdl = max(dot(Ngeom, uSunDir), 0.0);
  float shadow = (geomNdl > 0.001) ? calcShadow(vShadowPos, geomNdl) : 0.0;
  float sunReach = smoothstep(0.08, 0.45, skyLight);
  vec3 directDiff = uSunColor * uSunIntensity * ndl * shadow * sunReach * mix(0.84, 1.0, mcFace);

  // Luminous golden-emerald foliage subsurface scattering when sun shines through leaves!
  vec3 sss = vec3(0.0);
  if (abs(flag - 1.0) < 0.1) {
    float backLight = pow(max(dot(-viewDir, uSunDir), 0.0), 2.8);
    sss = albedo * uSunColor * uSunIntensity * (0.20 + 0.55 * backLight) * sunReach * mix(0.35, 1.0, shadow);
  }

  // LabPBR Fresnel Environment Reflection + Sharp Sun Specular on Metals, Gems, Ores & Polished Stone!
  vec3 directSpec = vec3(0.0);
  vec3 envRefl = vec3(0.0);
  if (specularStr > 0.14) {
    float ndv = max(dot(N, viewDir), 0.02);
    float f0 = mix(0.04, 0.65, specularStr);
    float fresnel = f0 + (1.0 - f0) * pow(1.0 - ndv, 4.0);
    vec3 R = reflect(-viewDir, N);
    vec3 skyEnv = mix(uGroundColor, mix(uSkyHorizon, uSkyZenith, pow(clamp(R.y, 0.0, 1.0), 0.5)), smoothstep(-0.2, 0.4, R.y));
    envRefl = skyEnv * fresnel * specularStr * 0.45 * (0.25 + 0.75 * skyLight) * ao;
    if (shadow > 0.05 && ndl > 0.01) {
      vec3 H = normalize(uSunDir + viewDir);
      float ndh = max(dot(N, H), 0.0);
      float shininess = mix(180.0, 18.0, roughness * roughness);
      float specNorm = (shininess + 8.0) / 25.13;
      vec3 specTint = mix(vec3(1.0), albedo * 1.25, clamp(specularStr * 0.65, 0.0, 0.7));
      directSpec = uSunColor * specTint * uSunIntensity * pow(ndh, shininess) * specNorm * specularStr * 0.68 * shadow * sunReach * ndl;
    }
  }

  // Ultra-Shaders Warm-Sun / Cool-Azure-Shadow Hemisphere Ambient + Subtle Indirect Sky Bounce!
  float hemi = N.y * 0.5 + 0.5;
  vec3 coolSkyAmb = mix(uSkyHorizon, uSkyZenith, 0.56);
  vec3 warmGroundBounce = uGroundColor * mix(1.0, 1.28, uDayFactor);
  vec3 skyBounce = mix(warmGroundBounce, coolSkyAmb, hemi);
  // Subtle azure skylight lift inside shadowed outdoor crevices for luminous BSL/Complementary depth
  vec3 shadowSkyFill = coolSkyAmb * (1.0 - shadow * ndl) * 0.14 * uDayFactor * skyLight;
  float ambScale = mix(0.20, 0.66, uDayFactor);
  vec3 ambient = (skyBounce * ambScale + shadowSkyFill) * (0.16 + 0.84 * skyLight * skyLight) * ao * mcFace;

  // Night Vision Potion: crystal-clear sapphire-lit cave & midnight visibility!
  if (uNightVision > 0.01) {
    vec3 nvFloor = vec3(0.62, 0.72, 0.88) * ao * mcFace * uNightVision;
    ambient = max(ambient, nvFloor);
  }

  // Warm flickering voxel torch / lantern / lava block light
  float flicker = 0.95 + 0.05 * sin(uTime * 7.5 + vWorldPos.x * 1.7 + vWorldPos.z * 2.3);
  float blkCurve = pow(blkLight, 1.55) * flicker;
  vec3 blockGlow = vec3(1.26, 0.72, 0.30) * blkCurve * 1.38 * (0.45 + 0.55 * ao);

  // Real-time handheld torch / lantern dynamic point light (works identically in R-HAND or L-HAND!)
  vec3 handGlow = vec3(0.0);
  if (uHandLightPower > 0.01) {
    vec3 toHand = uHandLightPos - vWorldPos;
    float hd = length(toHand);
    if (hd < 15.0) {
      float att = 1.0 - hd / 15.0;
      att = att * att;
      float hNdl = max(dot(N, toHand / max(hd, 0.001)), 0.26);
      float warmFlicker = 0.94 + 0.06 * sin(uTime * 9.0) + 0.025 * sin(uTime * 17.3);
      handGlow = vec3(1.36, 0.78, 0.32) * att * hNdl * uHandLightPower * warmFlicker;
    }
  }

  // Combine authentic Minecraft lighting + LabPBR gleams + emissives
  vec3 color = albedo * (directDiff + ambient + blockGlow + handGlow) + directSpec + envRefl + sss;

  // ---- REALISTIC SUBMERGED CAUSTICS & WATER DEPTH ABSORPTION ----
  float subDepth = 31.92 - vWorldPos.y;
  if (subDepth > 0.0 && skyLight > 0.15) {
    float depthAtten = exp(-subDepth * 0.14);
    float upFacing = clamp(N.y * 0.75 + 0.35, 0.0, 1.0);
    vec3 caustics = calcChromaticCaustics(vWorldPos, uTime);
    float causticMask = depthAtten * upFacing * sunReach * mix(0.35, 1.0, shadow) * (0.25 + 0.85 * uDayFactor);
    color += albedo * caustics * uSunColor * 0.84 * causticMask;
    vec3 depthTint = exp(-subDepth * vec3(0.12, 0.038, 0.018));
    color *= mix(vec3(1.0), depthTint, clamp(subDepth * 0.45, 0.0, 0.92));
  }

  if (emissive > 0.02) {
    float pulse = (abs(flag - 2.0) < 0.1) ? (0.92 + 0.12 * sin(uTime * 5.2 + vWorldPos.x)) : 1.0;
    color += albedo * emissive * 2.25 * pulse;
  }

  // Volumetric Underwater Beer-Lambert Extinction + Directional Sun-Inscatter (clarified by Respiration I–III!)
  if (uUnderwater > 0.5) {
    float respClear = mix(1.0, 0.42, clamp(uRespiration / 3.0, 0.0, 1.0));
    vec3 transmittance = exp(-dist * vec3(0.16, 0.062, 0.038) * respClear);
    float sunScatter = pow(max(dot(-viewDir, uSunDir), 0.0), 3.0);
    float camDepth = max(0.0, 32.0 - uCamPos.y);
    float depthDim = exp(-camDepth * 0.045 * respClear);
    vec3 waterInscatter = mix(vec3(0.022, 0.16, 0.27), vec3(0.09, 0.46, 0.56), sunScatter * 0.65 + clamp(-viewDir.y * 0.5 + 0.5, 0.0, 1.0) * 0.35);
    waterInscatter *= (0.24 + 0.82 * uDayFactor) * depthDim;
    color = color * transmittance + waterInscatter * (vec3(1.0) - transmittance);
  } else {
    float fogF = smoothstep(uFogStart, uFogEnd, dist);
    fogF *= mix(1.0, 0.70, clamp((vWorldPos.y - 42.0) / 50.0, 0.0, 1.0));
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
uniform float uStorm;
uniform float uLightningFlash;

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
  vec3 midSky = mix(uSkyHorizon, uSkyZenith, 0.55);
  vec3 sky = mix(uSkyHorizon, midSky, smoothstep(0.0, 0.26, y));
  sky = mix(sky, uSkyZenith, smoothstep(0.16, 0.88, y));

  float sunsetBand = clamp(1.0 - abs(uDayFactor - 0.32) * 2.4, 0.0, 1.0);
  float horizonBand = pow(1.0 - y, 4.8);
  sky += vec3(1.02, 0.40, 0.16) * sunsetBand * horizonBand * 0.62 * (1.0 - uStorm * 0.75);

  vec3 sunRef = abs(uSunDir.y) > 0.95 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
  vec3 sunRight = normalize(cross(sunRef, uSunDir));
  vec3 sunUp = cross(uSunDir, sunRight);
  vec2 bodyUv = vec2(dot(dir, sunRight), dot(dir, sunUp));
  float bodySq = max(abs(bodyUv.x), abs(bodyUv.y));

  float sunCos = max(dot(dir, uSunDir), 0.0);
  float sunGlow = pow(sunCos, 6.0) * 0.32 + pow(sunCos, 36.0) * 0.65 + pow(sunCos, 160.0) * 0.85;
  float sunCore = (dot(dir, uSunDir) > 0.0) ? (1.0 - smoothstep(0.044, 0.048, bodySq)) : 0.0;
  float sunRim = (dot(dir, uSunDir) > 0.0) ? (1.0 - smoothstep(0.060, 0.065, bodySq)) : 0.0;
  float sunVis = smoothstep(-0.08, 0.12, uSunDir.y) * (1.0 - uStorm * 0.82);
  sky += uSunColor * sunGlow * sunVis;
  sky += vec3(2.4, 1.95, 1.15) * (sunRim - sunCore) * sunVis;
  sky += vec3(3.6, 3.35, 2.75) * sunCore * sunVis;

  vec3 moonDir = -uSunDir;
  float moonCos = max(dot(dir, moonDir), 0.0);
  float moonVis = smoothstep(-0.06, 0.14, moonDir.y) * (1.0 - uStorm * 0.82);
  float moonHalo = pow(moonCos, 28.0) * 0.28 + pow(moonCos, 120.0) * 0.25;
  float moonDisc = (dot(dir, moonDir) > 0.0) ? (1.0 - smoothstep(0.048, 0.052, bodySq)) : 0.0;
  vec2 mPix = floor((bodyUv / 0.050 + 1.0) * 4.0);
  float crater = mix(0.76, 1.05, hash31(vec3(mPix, 7.0)));
  sky += vec3(0.45, 0.64, 0.92) * moonHalo * moonVis;
  sky += vec3(1.58, 1.72, 2.02) * crater * moonDisc * moonVis;

  float nightAmt = clamp(1.0 - uDayFactor * 1.9, 0.0, 1.0) * smoothstep(0.02, 0.24, dir.y) * (1.0 - uStorm * 0.9);
  if (nightAmt > 0.01) {
    vec3 starGrid = floor(dir * 270.0);
    float s = hash31(starGrid);
    if (s > 0.9952) {
      float twinkle = 0.62 + 0.38 * sin(uTime * (2.5 + fract(s * 73.0) * 4.0) + s * 100.0);
      vec3 starCol = mix(vec3(0.74, 0.86, 1.0), vec3(1.0, 0.90, 0.74), fract(s * 19.0));
      sky += starCol * twinkle * nightAmt * 1.65;
    }
    float band = exp(-pow(abs(dir.x * 0.55 + dir.z * 0.45 - dir.y * 0.35) * 4.2, 2.0));
    sky += vec3(0.055, 0.075, 0.14) * band * nightAmt;
    float aurWave = sin(dir.x * 5.2 + uTime * 0.22 + sin(dir.z * 4.0 - uTime * 0.16) * 1.4);
    float aurRibbon = smoothstep(0.55, 0.98, aurWave) * smoothstep(0.18, 0.48, dir.y) * (1.0 - smoothstep(0.58, 0.88, dir.y));
    vec3 aurCol = mix(vec3(0.06, 0.42, 0.36), vec3(0.24, 0.20, 0.56), smoothstep(0.24, 0.64, dir.y));
    sky += aurCol * aurRibbon * nightAmt * 0.38;
  }

  // Storm overcast + crackling thunderstorm lightning sky flash
  if (uStorm > 0.01) {
    vec3 stormCloud = mix(vec3(0.09, 0.11, 0.16), vec3(0.26, 0.30, 0.38), uDayFactor);
    sky = mix(sky, stormCloud, clamp(uStorm * 0.78, 0.0, 0.84));
  }
  if (uLightningFlash > 0.01) {
    sky += vec3(0.85, 0.92, 1.15) * uLightningFlash * 1.45;
  }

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
  vec3 toCloud = vWorldPos - uCamPos;
  float dist = length(toCloud.xz);
  float fade = 1.0 - smoothstep(130.0, 260.0, dist);
  if (fade < 0.01) discard;

  vec3 N = normalize(vNormal);
  vec3 Vdir = normalize(toCloud);
  float topLit = N.y * 0.5 + 0.5;
  float sunRim = max(dot(N, uSunDir), 0.0);
  // Warm volumetric silver-lining scatter when clouds pass near the sun!
  float silverLining = pow(max(dot(Vdir, uSunDir), 0.0), 5.0) * 0.55;

  vec3 baseTop = mix(vec3(0.18, 0.22, 0.34), vec3(1.10, 1.08, 1.04), uDayFactor);
  vec3 baseUnder = mix(vec3(0.08, 0.11, 0.19), mix(uSkyHorizon, vec3(0.64, 0.74, 0.88), 0.55), uDayFactor);
  vec3 col = mix(baseUnder, baseTop, topLit);
  col += uSunColor * (sunRim * 0.45 + silverLining) * max(0.16, uDayFactor);

  // Seamless atmospheric horizon blend
  col = mix(uSkyHorizon, col, fade);
  fragColor = vec4(col, 0.88 * fade);
}
`;

// Console-grade lit 3D voxel shader for detailed mobs, particles, selection outline & sculpted 3D viewmodels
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
out vec3 vLocalPos;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vLocalPos = aPos;
  vNormal = transpose(inverse(mat3(uModel))) * aNormal;
  vColor = aColor;
  gl_Position = uViewProj * wp;
}
`;

export const SOLID_FRAG = `#version 300 es
precision highp float;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uAmbient;
uniform vec3 uSkyHorizon;
uniform vec3 uCamPos;
uniform float uFogStart;
uniform float uFogEnd;
uniform float uRimPower;
uniform float uEmissive;
uniform float uAlpha;
uniform float uNightVision;
uniform vec3 uGlintColor;
uniform float uGlintStrength;
uniform float uTime;
uniform vec3 uBaseColor;
uniform vec4 uMatParams; // x=metallic, y=roughness, z=grainType(0..5), w=bevelStrength

in vec3 vNormal;
in vec3 vColor;
in vec3 vWorldPos;
in vec3 vLocalPos;
out vec4 fragColor;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 L = normalize(uSunDir);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 baseCol = vColor * uBaseColor;

  float metallic = uMatParams.x;
  float roughness = clamp(uMatParams.y, 0.08, 0.98);
  float grainType = uMatParams.z;
  float bevelStr = uMatParams.w;

  // Procedural crisp voxel surface grain & beveled edge shading for sculpted 3D held items
  float edgeHighlight = 0.0;
  if (bevelStr > 0.01) {
    vec3 ap = abs(vLocalPos);
    vec2 fuv = (ap.x > ap.y && ap.x > ap.z) ? vLocalPos.zy :
               (ap.y > ap.z ? vLocalPos.xz : vLocalPos.xy);
    float edge = max(abs(fuv.x), abs(fuv.y)) * 2.0;

    if (grainType > 0.5 && grainType < 1.5) {
      // 1 = Grained wood (handles, shields, wooden swords, torch shafts, beds)
      float g1 = sin(fuv.y * 34.0 + sin(fuv.x * 14.0) * 1.35) * 0.5 + 0.5;
      float g2 = hash21(floor(fuv * vec2(10.0, 20.0)));
      baseCol *= mix(0.86, 1.13, g1 * 0.65 + g2 * 0.35);
      baseCol *= mix(1.0, 0.84, smoothstep(0.82, 0.99, edge) * bevelStr);
    } else if (grainType >= 1.5 && grainType < 2.5) {
      // 2 = Chiseled stone / slate facets
      float c1 = hash21(floor(fuv * 10.0));
      float c2 = hash21(floor(fuv * 5.0 + 3.7));
      baseCol *= mix(0.80, 1.16, c1 * 0.55 + c2 * 0.45);
      baseCol *= mix(1.0, 0.86, smoothstep(0.80, 0.99, edge) * bevelStr);
    } else if (grainType >= 2.5 && grainType < 3.5) {
      // 3 = Forged brushed metal (Iron, Gold, Steel, Lantern Iron)
      float brush = sin((fuv.y * 42.0 + fuv.x * 8.0)) * 0.5 + 0.5;
      float micro = hash21(floor(fuv * vec2(16.0, 8.0)));
      baseCol *= mix(0.90, 1.12, brush * 0.72 + micro * 0.28);
      edgeHighlight = smoothstep(0.74, 0.98, edge) * 0.28 * bevelStr;
    } else if (grainType >= 3.5 && grainType < 4.5) {
      // 4 = Crystalline facets (Diamond, Emerald, Gems)
      float facet = abs(sin((fuv.x * 11.0 + fuv.y * 15.0)) * cos((fuv.x * 9.0 - fuv.y * 12.0)));
      float glint = pow(max(0.0, sin((fuv.x * 16.0 - fuv.y * 18.0) + uTime * 1.4) * 0.5 + 0.5), 6.0);
      baseCol *= mix(0.84, 1.20, facet);
      edgeHighlight = (smoothstep(0.70, 0.98, edge) * 0.36 + glint * 0.22) * bevelStr;
    } else if (grainType >= 4.5) {
      // 5 = Woven fabric / leather wrap / bed quilt
      vec2 grid = floor(fuv * 16.0);
      float weave = mod(grid.x + grid.y, 2.0);
      baseCol *= mix(0.91, 1.07, weave);
      baseCol *= mix(1.0, 0.87, smoothstep(0.80, 0.99, edge) * bevelStr);
    } else {
      baseCol *= mix(1.0, 0.90, smoothstep(0.84, 0.99, edge) * bevelStr);
    }
  }

  float ndl = max(dot(N, L), 0.0);
  // Soft cool opposite fill keeps shadowed bevels crisp & readable in both L-HAND and R-HAND
  float backFill = max(dot(N, normalize(vec3(-L.x, 0.35, 0.72))), 0.0) * 0.24;
  float hemi = N.y * 0.5 + 0.5;
  vec3 ambLit = uAmbient * mix(0.78, 1.14, hemi);
  if (uNightVision > 0.01) {
    ambLit = max(ambLit, vec3(0.60, 0.70, 0.85) * uNightVision);
  }
  vec3 col = baseCol * (ambLit + uSunColor * (ndl * 0.90 + backFill)) + baseCol * uEmissive;

  // Directional Blinn-Phong specular highlight + honed bevel gleam for metals & crystals
  if (bevelStr > 0.01 && (metallic > 0.02 || edgeHighlight > 0.01)) {
    vec3 H = normalize(L + V);
    float ndh = max(dot(N, H), 0.0);
    float shininess = mix(110.0, 14.0, roughness * roughness);
    vec3 specTint = mix(vec3(1.0), baseCol * 1.35 + vec3(0.15), clamp(metallic * 0.75, 0.0, 0.85));
    float spec = pow(ndh, shininess) * (0.25 + metallic * 0.85) * (0.35 + 0.65 * ndl);
    col += (uSunColor + vec3(0.32)) * specTint * spec * 0.78;
    col += specTint * edgeHighlight * (0.45 + 0.55 * max(ndl, 0.25));
  }

  // Flowing complementary iridescent enchantment glint for enchanted 3D tools, shields & armor!
  if (uGlintStrength > 0.01) {
    float wave1 = sin((vWorldPos.x * 13.0 + vWorldPos.y * 17.0 - vWorldPos.z * 11.0) - uTime * 3.8);
    float wave2 = sin((vWorldPos.x * 9.0 - vWorldPos.y * 14.0 + vWorldPos.z * 15.0) + uTime * 2.6);
    float ribbon = smoothstep(0.18, 0.96, 0.5 + 0.5 * wave1) * 0.75 + smoothstep(0.35, 0.98, 0.5 + 0.5 * wave2) * 0.45;
    float sparkle = pow(max(0.0, 0.5 + 0.5 * sin((vWorldPos.x + vWorldPos.y + vWorldPos.z) * 28.0 - uTime * 5.4)), 4.0);
    col += uGlintColor * (0.14 + ribbon * 0.62 + sparkle * 0.45) * uGlintStrength;
  }

  // Crisp subtle Fresnel sky/sun rim-light on living mobs & held tools
  if (uRimPower > 0.01) {
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.2) * (0.35 + 0.65 * hemi);
    col += mix(uSkyHorizon, uSunColor, 0.40) * rim * uRimPower * (0.35 + 0.65 * dot(baseCol, vec3(0.33)));
  }

  // World atmospheric distance fog (disabled automatically for viewmodel via large uFogEnd)
  if (uFogEnd < 2000.0) {
    float dist = length(uCamPos - vWorldPos);
    float fogF = smoothstep(uFogStart, uFogEnd, dist);
    col = mix(col, uSkyHorizon, clamp(fogF, 0.0, 1.0));
  }

  fragColor = vec4(col, uAlpha);
}
`;

// Soft additive radial glow halo billboard shader for held Torches, Lanterns & crit effects!
export const GLOW_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;

uniform mat4 uProj;
uniform vec3 uCenterView;
uniform float uSize;

out vec2 vLocal;

void main() {
  vLocal = aPos;
  vec3 viewPos = vec3(uCenterView.xy + aPos * uSize, uCenterView.z);
  gl_Position = uProj * vec4(viewPos, 1.0);
}
`;

export const GLOW_FRAG = `#version 300 es
precision highp float;
uniform vec3 uColorCore;
uniform vec3 uColorOuter;
uniform float uIntensity;
uniform float uTime;

in vec2 vLocal;
out vec4 fragColor;

void main() {
  float r = length(vLocal);
  if (r >= 1.0) discard;
  float flicker = 0.93 + 0.07 * sin(uTime * 8.6) + 0.03 * sin(uTime * 19.2);
  float core = exp(-r * r * 9.5);
  float mid = pow(max(0.0, 1.0 - r), 2.35);
  float outer = pow(max(0.0, 1.0 - r), 4.2) * 0.45;
  vec3 col = mix(uColorOuter, uColorCore, clamp(core * 1.15, 0.0, 1.0));
  float alpha = clamp((core * 0.72 + mid * 0.46 + outer) * uIntensity * flicker, 0.0, 1.0);
  fragColor = vec4(col * alpha, alpha);
}
`;

// Textured 3D Viewmodel Block shader (first-person held block with symmetric lighting & PBR sheen!)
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
out vec3 vViewPos;

void main() {
  vec4 vp = uModel * vec4(aPos, 1.0);
  vViewPos = vp.xyz;
  vNormal = transpose(inverse(mat3(uModel))) * aNormal;
  vUv = aUvLayer.xy;
  vLayer = aUvLayer.z;
  gl_Position = uProj * vp;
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
uniform vec3 uLightDir;

in vec3 vNormal;
in vec2 vUv;
in float vLayer;
in vec3 vViewPos;
out vec4 fragColor;

void main() {
  vec4 tex = texture(uAlbedoTex, vec3(vUv, vLayer));
  if (tex.a < 0.35) discard;
  vec4 pbr = texture(uPbrTex, vec3(vUv, vLayer));
  vec3 N = normalize(vNormal);
  vec3 L = normalize(uLightDir);
  vec3 V = normalize(-vViewPos);
  float ndl = max(dot(N, L), 0.0);
  float mcShade = N.y > 0.5 ? 1.0 : (N.y < -0.5 ? 0.62 : (abs(N.z) > 0.5 ? 0.90 : 0.80));
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), mix(96.0, 18.0, pbr.r * pbr.r)) * pbr.g * 0.72;
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.12;
  vec3 col = tex.rgb * uTint * (uAmbient * 0.82 + uSunColor * ndl * 0.76) * mcShade
           + uSunColor * (spec + rim)
           + tex.rgb * pbr.b * 1.65;
  fragColor = vec4(col, 1.0);
}
`;

// Progressive 10-Stage Block Mining Crack Overlay Shader
export const CRACK_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUv;

uniform mat4 uViewProj;
uniform mat4 uModel;

out vec2 vUv;

void main() {
  vUv = aUv;
  gl_Position = uViewProj * (uModel * vec4(aPos, 1.0));
}
`;

export const CRACK_FRAG = `#version 300 es
precision highp float;
precision highp sampler2DArray;

uniform sampler2DArray uAlbedoTex;
uniform float uLayer;

in vec2 vUv;
out vec4 fragColor;

void main() {
  vec4 tex = texture(uAlbedoTex, vec3(vUv, uLayer));
  if (tex.a < 0.08) discard;
  fragColor = vec4(tex.rgb * 0.16, clamp(tex.a * 0.94, 0.0, 0.96));
}
`;

// Post-Processing: Bright-Pass Extraction + 16-Tap Volumetric Sun Shafts (God Rays)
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
  // Soft threshold bloom extraction (emissives, sun & water glints bloom cleanly — zero daylight haze on sand/snow!)
  float knee = 0.22;
  float thresh = 1.14;
  float soft = clamp((lum - thresh + knee) / (2.0 * knee), 0.0, 1.0);
  float contrib = max(lum - thresh, soft * soft * knee) / max(lum, 0.0001);
  vec3 bloom = col * contrib;

  // Screen-space radial volumetric sun shafts (16-tap interleaved God Rays)!
  if (uGodRays > 0.5 && uSunOnScreen > 0.01) {
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    vec2 delta = (vUv - uSunScreenPos) * 0.036;
    vec2 sampleUv = vUv - delta * jitter;
    vec3 shafts = vec3(0.0);
    float decay = 1.0;
    for (int i = 0; i < 16; i++) {
      sampleUv -= delta;
      vec3 sc = texture(uSceneTex, clamp(sampleUv, 0.001, 0.999)).rgb;
      float sl = dot(sc, vec3(0.3, 0.6, 0.1));
      shafts += sc * smoothstep(0.92, 2.25, sl) * decay;
      decay *= 0.885;
    }
    float distSun = length(vUv - uSunScreenPos);
    float radialMask = exp(-distSun * 2.05);
    bloom += shafts * 0.052 * radialMask * uSunOnScreen * uSunColor;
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
  float peak = -1.0 / mix(8.0, 4.6, clamp(uSharpness, 0.0, 1.0));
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

  // ACES Filmic Tonemapping + crisp console micro-contrast & natural vibrance
  col = acesFilm(col * uExposure);
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(luma), col, 1.14);

  // Clean open frame above water, deep ocean-lens frame underwater
  vec2 vig = vUv * 2.0 - 1.0;
  float v = 1.0 - dot(vig, vig) * (uUnderwater > 0.5 ? 0.22 : 0.06);
  col *= clamp(v, 0.78, 1.0);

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
