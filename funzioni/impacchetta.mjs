// Crea pronte/claude.zip e pronte/claude.json per strumenti/pubblica.py
import { zipFunction } from '@netlify/zip-it-and-ship-it';
import { mkdir, writeFile, rm } from 'node:fs/promises';
await rm('pronte', { recursive: true, force: true }); await mkdir('pronte');
const r = await zipFunction('claude.mjs', 'pronte', { config: { '*': { nodeBundler: 'esbuild', nodeVersion: '24' } } });
const { path, mainFile, inputs, ...info } = r; await writeFile('pronte/claude.json', JSON.stringify(info, null, 1)); console.log(path, info);
