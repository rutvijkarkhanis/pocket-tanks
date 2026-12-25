// Copies the files the game needs into www/, which Capacitor bundles into the Android app.
import { cp, mkdir, rm } from 'node:fs/promises';

const root = new URL('../', import.meta.url), out = new URL('www/', root);
await rm(out, { recursive: true, force: true });
await mkdir(out);
for (const f of ['index.html', 'css', 'js', 'icons', 'fonts', 'manifest.webmanifest']) await cp(new URL(f, root), new URL(f, out), { recursive: true });
console.log('Web files copied to www/');
