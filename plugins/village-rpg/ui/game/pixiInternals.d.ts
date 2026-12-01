declare module 'pixi-unsafe-uniforms' {
  export const uniformParserFunctions: (((name: string, cu: unknown, cv: ArrayLike<number> & { [i: number]: number }, v: any, ud: any, uv: any, gl: WebGL2RenderingContext) => void) | undefined)[];
}
declare module 'pixi-unsafe-ubo' {
  export const uboParserFunctions: (((name: string, data: Float32Array, offset: number, uv: any, v: any) => void) | undefined)[];
}
