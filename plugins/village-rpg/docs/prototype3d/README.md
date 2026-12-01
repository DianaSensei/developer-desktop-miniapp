# PixiJS 3D prototype (not part of the game build)

A village diorama in `pixi.js` 8.23 + `@pixi/3d` 0.1 (open beta): procedural
textures, tiled ground, four houses with hip roofs, trees, lamps with bloom,
shadows, fog, capsule figures. `scene.png` is the headless render.

Build it elsewhere (nothing here is wired into the plugin build):

    npm i pixi.js @pixi/3d esbuild
    npx esbuild main.ts --bundle --format=iife --outfile=out.js --minify

Bundle: about 1.1 MB minified (pixi.js + @pixi/3d + this scene).
