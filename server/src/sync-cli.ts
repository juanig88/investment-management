import { runSync } from './sync.js';

const r = await runSync();
console.log(JSON.stringify(r, null, 2));
