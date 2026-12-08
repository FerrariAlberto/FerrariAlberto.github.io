// Exhibit shaders. Each exhibit is ONE editable function:
//   vec4 mainImage(vec2 uv, float t)   uv in 0..1, t in seconds
// The wrapper (varying/uniform/main) is added by main.js, so visitors can
// edit just this function live in the museum. All shaders are original demos.

export const EXHIBITS = [
  {
    id: 'fluid',
    no: '01',
    title: 'Mnesia Fluid',
    blurb: 'Domain-warped flow field, four iterations, no textures, no loops over pixels. Original GLSL demo, not game footage.',
    src: `vec4 mainImage(vec2 uv, float t) {
  vec2 p = (uv - 0.5) * 2.0;
  vec2 q = p;
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    q += 0.45 * vec2(sin(q.y * 2.3 + t * 0.4 + k),
                     cos(q.x * 2.1 - t * 0.35 + k * 1.7));
  }
  float f = 0.5 + 0.5 * sin(length(q) * 3.0 - t * 0.6 + q.x * 1.5);
  vec3 col = mix(vec3(0.02, 0.03, 0.12), vec3(0.95, 0.35, 0.10),
                 smoothstep(0.2, 0.9, f));
  col += 0.25 * vec3(0.1, 0.6, 0.8) * pow(1.0 - f, 3.0);
  col *= 1.0 - 0.3 * dot(p, p);
  return vec4(col, 1.0);
}`,
  },
  {
    id: 'sdf',
    no: '02',
    title: 'SDF Rings',
    blurb: 'A signed-distance-field meter: concentric rings, a sweeping needle, glow from 1/distance. The same idea as shader-driven procedural UI, drawn with maths instead of textures. Original GLSL demo.',
    src: `float sdRing(vec2 p, float r, float w) {
  return abs(length(p) - r) - w;
}

vec4 mainImage(vec2 uv, float t) {
  vec2 p = (uv - 0.5) * 2.0;
  vec3 col = vec3(0.02, 0.04, 0.05);
  float a = atan(p.y, p.x);
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    float d = sdRing(p, 0.25 + 0.18 * k, 0.012);
    float sweep = 0.5 + 0.5 * sin(t * (0.6 + 0.25 * k) + a * (k + 1.0));
    vec3 tint = mix(vec3(0.1, 0.9, 0.7), vec3(0.9, 0.2, 0.5), k / 3.0);
    col += smoothstep(0.02, 0.0, d) * tint * (0.3 + 0.7 * sweep);
    col += 0.004 / (abs(d) + 0.02) * vec3(0.1, 0.5, 0.5);
  }
  float na = t * 0.8;
  vec2 dir = vec2(cos(na), sin(na));
  float h = clamp(dot(p, dir), 0.0, 0.85);
  float nd = length(p - dir * h) - 0.006;
  col += smoothstep(0.012, 0.0, nd) * vec3(1.0, 0.9, 0.6);
  return vec4(col, 1.0);
}`,
  },
  {
    id: 'portal',
    no: '03',
    title: 'Lab Portal',
    blurb: 'Polar-coordinate tunnel with a checker, the cheapest way to fake depth. A study in the Shaders Lab, not game footage.',
    src: `vec4 mainImage(vec2 uv, float t) {
  vec2 p = (uv - 0.5) * vec2(1.0, 1.55);
  float r = length(p) + 0.001;
  float a = atan(p.y, p.x);
  float z = 0.22 / r + t * 0.7;
  float c = mod(floor(a * 2.5465) + floor(z * 2.0), 2.0);
  vec3 col = mix(vec3(0.05, 0.02, 0.08), vec3(0.95, 0.45, 0.2), c);
  col *= smoothstep(0.0, 0.35, r);
  col += vec3(0.6, 0.1, 0.4) * 0.03 / r;
  return vec4(col, 1.0);
}`,
  },
];

// Real profile text, verbatim from the CV (content/cv-facts.md).
export const PROFILE_FULL =
  'Lead Technical Artist with 8+ years in games, currently owning technical art direction on Woodoku, Woodoku Blast and new games at Tripledot Studios, after shipping Unreal Engine VR titles at nDreams: Ghostbusters: Rise of the Ghost Lord (Meta Quest 2, PS VR2) and the Fracked port to Meta Quest 2/3 and PS5. I lead and mentor TAs, own art pipelines, build tools in Python and C#, write shaders in HLSL and Shader Graph, and optimise for mobile, VR and console, working closely with Art, Graphics, Engineering and Product. I use and experiment with AI in production where it holds up: agent skills for Unity, Jira and planning automations, a Figma-to-Unity UI pipeline, an automated tooling pipeline factory and new game prototyping, all with human review.';

export const PROFILE_SHORT =
  'Lead Technical Artist with 8+ years in games, currently owning technical art direction on Woodoku, Woodoku Blast and new games at Tripledot Studios, after shipping Unreal Engine VR titles at nDreams.';
