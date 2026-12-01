/**
 * The host app forbids `unsafe-eval`, which pixi uses to compile its uniform setters. Pixi ships an
 * eval-free build (`pixi.js/unsafe-eval`) that has a table of setters for its own uniform types. The
 * 3D library adds uniform types of its own (4×4 and 3×3 matrices, vectors as objects) that the table
 * does not know, so those are filled in here, in the same slots, without eval.
 */
import 'pixi.js/unsafe-eval';
import { uniformParsers } from 'pixi.js';
import { uboParserFunctions } from 'pixi-unsafe-ubo';
import { uniformParserFunctions } from 'pixi-unsafe-uniforms';

type Kind = 'mat4' | 'mat3' | 'vec3xyz' | 'vec3rgb';

const kindOf = (code: string): Kind | null => {
  if (code.includes('uniformMatrix4fv') || code.includes('i<16')) return 'mat4';
  if (code.includes('uniformMatrix3fv') || code.includes('offset + 10')) return 'mat3';
  if (code.includes('v.x')) return 'vec3xyz';
  if (code.includes('v.r')) return 'vec3rgb';
  return null;
};

const uniformFns: Record<Kind, NonNullable<(typeof uniformParserFunctions)[number]>> = {
  mat4: (name, _cu, _cv, v, ud, _uv, gl) => gl.uniformMatrix4fv(ud[name].location, false, v.elements),
  mat3: (name, _cu, _cv, v, ud, _uv, gl) => gl.uniformMatrix3fv(ud[name].location, false, v.elements),
  vec3xyz: (name, _cu, cv, v, ud, _uv, gl) => {
    if (cv[0] !== v.x || cv[1] !== v.y || cv[2] !== v.z) {
      cv[0] = v.x;
      cv[1] = v.y;
      cv[2] = v.z;
      gl.uniform3f(ud[name].location, v.x, v.y, v.z);
    }
  },
  vec3rgb: (name, _cu, cv, v, ud, _uv, gl) => {
    if (cv[0] !== v.r || cv[1] !== v.g || cv[2] !== v.b) {
      cv[0] = v.r;
      cv[1] = v.g;
      cv[2] = v.b;
      gl.uniform3f(ud[name].location, v.r, v.g, v.b);
    }
  },
};
const uboFns: Record<Kind, NonNullable<(typeof uboParserFunctions)[number]>> = {
  mat4: (name, data, offset, uv) => {
    const e = uv[name].elements;
    for (let i = 0; i < 16; i++) data[offset + i] = e[i];
  },
  mat3: (name, data, offset, uv) => {
    const e = uv[name].elements;
    data[offset] = e[0];
    data[offset + 1] = e[1];
    data[offset + 2] = e[2];
    data[offset + 4] = e[3];
    data[offset + 5] = e[4];
    data[offset + 6] = e[5];
    data[offset + 8] = e[6];
    data[offset + 9] = e[7];
    data[offset + 10] = e[8];
  },
  vec3xyz: (name, data, offset, uv) => {
    const v = uv[name];
    data[offset] = v.x;
    data[offset + 1] = v.y;
    data[offset + 2] = v.z;
  },
  vec3rgb: (name, data, offset, uv) => {
    const v = uv[name];
    data[offset] = v.r;
    data[offset + 1] = v.g;
    data[offset + 2] = v.b;
  },
};

/** Fills the eval-free tables for every uniform parser added after pixi's own. Safe to call again. */
export function patchPixiForCsp(): void {
  const parsers = uniformParsers as unknown as { uniform?: string; ubo?: string }[];
  for (let j = 0; j < parsers.length; j++) {
    const p = parsers[j];
    const ku = kindOf(p.uniform ?? '');
    if (ku && !uniformParserFunctions[j]) uniformParserFunctions[j] = uniformFns[ku];
    const kb = kindOf(p.ubo ?? '');
    if (kb && !uboParserFunctions[j]) uboParserFunctions[j] = uboFns[kb];
  }
}
