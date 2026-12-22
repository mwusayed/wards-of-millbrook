import { readFileSync } from 'node:fs';
import { WorldColliders, collide } from '../src/render/world';
const src = JSON.parse(readFileSync(process.argv[2],'utf8')).colliders;
const grid = new WorldColliders(); grid.push(...src);
function walk(a:any) {
 const t = performance.now(); let checksum = 0;
 for (let i=0;i<20000;i++) {
   const [x,z]=collide(a, ((i*19)%5000)/10-250, Math.sin(i/120)*14, 0.35);
   checksum+=x+z;
 }
 return [performance.now()-t,checksum];
}
walk(src);walk(grid);
const results = [];
for(let i=0;i<5;i++) {
 const [b,a]=(i%2?[walk(grid),walk(src)].reverse():[walk(src),walk(grid)]);
 if(b[1]!==a[1])throw Error('path mismatch');
 results.push({fullMs:b[0],indexedMs:a[0],checksum:a[1]});
}
console.log(JSON.stringify(results));
