// three.min.js: npm i three@0.188.0 esbuild && npx esbuild three.entry.js --bundle --minify --format=iife --global-name=THREE --outfile=three.min.js
export * from 'three';
export { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
export { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
export { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
export { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
export { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
