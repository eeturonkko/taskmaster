import {build} from 'esbuild';
await build({entryPoints:['app/main.tsx'],bundle:true,jsx:'automatic',format:'esm',minify:true,outfile:'public/app.js',define:{'process.env.NODE_ENV':'"production"'}});
await build({entryPoints:['server/workspace.ts'],platform:'node',format:'esm',outfile:'server/workspace.mjs'});
