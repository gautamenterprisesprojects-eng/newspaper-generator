const {build}=require('esbuild'),path=require('node:path');
const target=process.argv[2]||'.next/static/sandbox-worker/compose.js';
build({entryPoints:['src/lib/sandbox/compose.worker.ts'],outfile:path.resolve(target),bundle:true,platform:'browser',format:'iife',target:'es2022',minify:true,define:{'process.env.NODE_ENV':'"production"','process.env.NEXT_PUBLIC_PAGEMINT_SANDBOX_ASSET_PREFIX':JSON.stringify(process.env.PAGEMINT_SANDBOX_ASSET_PREFIX||'')},logLevel:'warning'}).catch(e=>{console.error(e);process.exitCode=1;});
