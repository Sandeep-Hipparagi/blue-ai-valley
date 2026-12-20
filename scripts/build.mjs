import * as esbuild from 'esbuild';

const isWatch = process.argv.includes('--watch');

const jsBuildOptions = {
  entryPoints: ['src/main.ts'],
  bundle: true,
  minify: true,
  sourcemap: true,
  format: 'iife',
  target: ['es2020'],
  outfile: 'dist/valley-engine.js',
  loader: {
    '.glsl': 'text',
    '.vert': 'text',
    '.frag': 'text',
  },
  logLevel: 'info',
};

const cssBuildOptions = {
  entryPoints: ['src/styles/editorial.css'],
  bundle: true,
  minify: true,
  outfile: 'dist/editorial.css',
  logLevel: 'info',
};

if (isWatch) {
  const [jsCtx, cssCtx] = await Promise.all([
    esbuild.context(jsBuildOptions),
    esbuild.context(cssBuildOptions),
  ]);
  await Promise.all([jsCtx.watch(), cssCtx.watch()]);
  console.log('Watching src/ for changes...');
} else {
  await Promise.all([esbuild.build(jsBuildOptions), esbuild.build(cssBuildOptions)]);
}
