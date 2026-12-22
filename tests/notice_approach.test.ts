// The old notice uses the east post. Mirror the successful manual route from drive.cjs.
import assert from 'node:assert/strict';
(globalThis as any).window = globalThis;
const { useTask } = await import('../playcanvas/bridge/autoplay/actions');
const post = {id:'mbx_notice',pos:{x:7.6,z:-4},radius:1.3,facing:Math.PI/2};
const g = {world:{interactables:[post]}};
const task = useTask(g, 'Pin the shift', post.id)!;
assert.ok(task.x > post.pos.x && task.near <= 0.35, 'approach the east side closely');
assert.equal(task.faceX,post.pos.x);
assert.equal(task.faceZ,post.pos.z);
assert.ok(Math.hypot(task.x-post.pos.x, task.z-post.pos.z)+task.near < post.radius);
const normal = useTask({world:{interactables:[{...post,id:'board'}]}}, 'Board', 'board')!;
assert.equal(normal.x,post.pos.x);
assert.equal(normal.near,post.radius*0.7);
console.log('notice approach checks passed');
