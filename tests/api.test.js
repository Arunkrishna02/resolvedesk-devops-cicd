const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const request = require('supertest');
const createApp = require('../app');

const input = { title:'Monitor flickers', requester:'Alex', description:'External screen flickers after resume.' };
let dir, app;
beforeEach(async () => {
  // Each case owns its directory, including requests made by a reconstructed app.
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'resolvedesk-test-'));
  app = createApp({dataDir:dir, seedDemo:false});
});
afterEach(async () => { if (dir) await fs.rm(dir, {recursive:true, force:true}); });
async function add(overrides = {}) {
  return (await request(app).post('/api/tickets').send({...input,...overrides}).expect(201)).body;
}

test('healthy store and static dashboard', async () => {
  await request(app).get('/health').expect(200,{status:'ok'});
  await request(app).get('/').expect('Content-Security-Policy',/script-src 'self'/).expect(200,/ResolveDesk/);
});
test('creates a ticket with defaults, generates IDs and records creation',async () => {
  const res=await request(app).post('/api/tickets').send(input).expect(201);
  expect(res.headers.location).toBe('/api/tickets/'+res.body.id);
  expect(res.body).toMatchObject({...input,status:'Open',priority:'Medium',category:'Other',assignee:''});
  expect(res.body.history).toHaveLength(1);
  expect(Date.parse(res.body.updatedAt)).toBe(Date.parse(res.body.createdAt));
});
test('reads a single ticket and lists tickets',async () => {
  const t=await add();
  await request(app).get('/api/tickets/'+t.id).expect(200,t);
  await request(app).get('/api/tickets').expect(200,[t]);
});
test('updates engineer and status and preserves activity on a no-op',async () => {
  const t=await add();
  const res=await request(app).patch('/api/tickets/'+t.id).send({status:'In Progress',assignee:'Sam'}).expect(200);
  expect(res.body).toMatchObject({status:'In Progress',assignee:'Sam',createdAt:t.createdAt});
  expect(res.body.history).toHaveLength(3);
  expect(Date.parse(res.body.updatedAt)).toBeGreaterThanOrEqual(Date.parse(t.updatedAt));
  await request(app).patch('/api/tickets/'+t.id).send({assignee:'Sam'}).expect(200,res.body);
});
test('deletes and never reuses the ID',async () => {
  const t=await add();
  await request(app).delete('/api/tickets/'+t.id).expect(204);
  await request(app).get('/api/tickets/'+t.id).expect(404);
  expect((await add()).id).not.toBe(t.id);
});
test('computes counts and resolution rate from current tickets',async () => {
  expect((await request(app).get('/api/stats')).body.resolutionRate).toBe(0);
  await add(); await add({status:'Resolved',category:'Linux'}); await add({status:'In Progress',priority:'Critical'});
  const stats=(await request(app).get('/api/stats').expect(200)).body;
  expect(stats).toMatchObject({total:3,resolutionRate:33.3,byStatus:{Open:1,'In Progress':1,Resolved:1},byCategory:{Linux:1},byPriority:{Critical:1}});
});
test.each([{title:' '},{description:7},{requester:''},{title:'x'.repeat(161)},{priority:'Urgent'},
  {status:'Closed'},{category:'Alien'},{id:'RD-12345'},{history:[]}])('rejects invalid fields %j',async fields => {
  await request(app).post('/api/tickets').send({...input,...fields}).expect(400);
  await request(app).get('/api/tickets').expect(200,[]);
});
test('rejects invalid JSON, empty patches and unsupported media types',async () => {
  const t=await add();
  await request(app).post('/api/tickets').set('Content-Type','application/json').send('{').expect(400);
  await request(app).post('/api/tickets').type('text').send('hello').expect(415);
  await request(app).patch('/api/tickets/'+t.id).send({}).expect(400);
});
test('missing IDs return 404 for read, update and delete',async () => {
  const url='/api/tickets/RD-99999';
  await request(app).get(url).expect(404);await request(app).patch(url).send({priority:'High'}).expect(404);
  await request(app).delete(url).expect(404);
});
test('new application instance reads saved tickets and continues allocating IDs',async () => {
  const t=await add();
  app=createApp({dataDir:dir,seedDemo:true});
  await request(app).get('/api/tickets').expect(200,[t]);
  expect((await add()).id).not.toBe(t.id);
});
test('concurrent creates retain every ticket and unique ID',async () => {
  const results=await Promise.all(Array.from({length:12},()=>add()));
  expect(new Set(results.map(t=>t.id)).size).toBe(12);
  expect((await request(app).get('/api/tickets')).body).toHaveLength(12);
});
test('searches, combines filters and sorts by priority',async () => {
  const a=await add({priority:'Critical',category:'Hardware'}), b=await add({priority:'Low',category:'Hardware'});
  await add({title:'VPN disconnects',category:'Network'});
  await request(app).get('/api/tickets').query({q:'MONITOR',category:'Hardware',status:'Open',sort:'priority',order:'asc'}).expect(200,[b,a]);
  await request(app).get('/api/tickets?sort=password').expect(400);
});
test('damaged storage fails safely and is preserved',async () => {
  const file=path.join(dir,'tickets.json');
  await fs.writeFile(file,'broken');
  await request(app).get('/health').expect(503);
  await request(app).post('/api/tickets').send(input).expect(500,{error:'Unable to read or save tickets.'});
  expect(await fs.readFile(file,'utf8')).toBe('broken');
});
test('sample data is opt-in and seeded once',async () => {
  app=createApp({dataDir:dir,seedDemo:true});
  const sample=(await request(app).get('/api/tickets')).body;
  expect(sample.length).toBeGreaterThan(0);
  await request(app).delete('/api/tickets/'+sample[0].id).expect(204);
  app=createApp({dataDir:dir,seedDemo:true});
  expect((await request(app).get('/api/tickets')).body).toHaveLength(sample.length-1);
});
