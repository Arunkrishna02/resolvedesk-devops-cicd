'use strict';
const $ = id => document.getElementById(id);
const statuses = ['Open','In Progress','Resolved'];
const priorities = ['Low','Medium','High','Critical'];
const categories = ['Hardware','Software','Network','Linux','Cloud','Security','Other'];
const day = 86400000;
const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle:'medium', timeStyle:'short' });
let tickets = [], stats, view, version = 0, period = 7, toastTimer;
function el(tag, value, cls) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (cls) node.className = cls;
  return node;
}
function svg(tag, attrs) {
  const node = document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
  return node;
}
function icon(name) {
  const root = svg('svg',{'aria-hidden':'true'});
  root.append(svg('use',{href:'#'+name})); return root;
}
function button(label, action, cls) {
  const node = el('button',label,cls); node.type = 'button'; node.onclick = action; return node;
}
function select(items, first) {
  const node = el('select');
  if (first) node.add(new Option(first,''));
  for (const item of items) node.add(new Option(item,item));
  return node;
}
function toast(message) {
  clearTimeout(toastTimer); $('toast').textContent = message; $('toast').hidden = false;
  toastTimer = setTimeout(() => { $('toast').hidden = true; },3000);
}
async function api(path, method = 'GET', data) {
  const opts = {method, headers:{Accept:'application/json'}};
  if (data) { opts.headers['Content-Type']='application/json'; opts.body=JSON.stringify(data); }
  const res = await fetch('/api/'+path,opts);
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.error || 'Request failed ('+res.status+').');
  }
  if(res.status !== 204) return res.json();
}
function goTickets(filters = {}) {
  for (const key of ['search','status','category','priority']) $(key).value = filters[key] || '';
  if (view === 'tickets') renderQueue(); else location.hash = 'tickets';
}
function metric(label, count, glyph, status) {
  const b = button('',() => goTickets(status ? {status} : {}),'metric');
  const line = el('span',label,'metricLabel'); line.append(icon(glyph));
  b.append(line,el('strong',count)); return b;
}
function card(title) {
  const node = el('article',undefined,'card'), head = el('div',undefined,'cardhead');
  head.append(el('h2',title)); node.append(head); return {node,head};
}
function bars(title, counts, filter) {
  const {node} = card(title);
  for(const [label,value] of Object.entries(counts)) {
    const row = button('',() => goTickets({[filter]:label}),'filterBar');
    const bar = el('progress'); bar.max=Math.max(1,stats.total); bar.value=value; bar.setAttribute('aria-hidden','true');
    row.append(el('span',label),bar,el('b',value)); node.append(row);
  }
  return node;
}
function activity() {
  const {node,head} = card('Ticket intake');
  const range = select(['7 days','14 days']); range.value=period+' days'; range.setAttribute('aria-label','Intake chart period');
  range.onchange=() => { period=parseInt(range.value,10); renderCharts(); $('charts').querySelector('select').focus(); };
  const wrap = el('div'); wrap.append(range); head.append(wrap);
  const today = new Date(); today.setUTCHours(0,0,0,0);
  const counts = Array.from({length:period},(_,i) => {
    const start = today.getTime() - (period-1-i)*day;
    return {start, value:tickets.filter(t => { const time=Date.parse(t.createdAt); return time>=start && time<start+day; }).length};
  });
  const max=Math.max(1,...counts.map(v=>v.value));
  const plot=svg('svg',{viewBox:'0 0 450 144',class:'volume',role:'img','aria-label':counts.map(x=>new Date(x.start).toISOString().slice(0,10)+': '+x.value).join(', ')});
  for(const y of [14,61,108]) plot.append(svg('line',{x1:22,x2:446,y1:y,y2:y}));
  for(const [y,val] of [[18,max],[112,0]]) { const text=svg('text',{x:0,y});text.textContent=val;plot.append(text); }
  counts.forEach(({start,value},i) => {
    const slot=420/period, x=23+i*slot, height=94*value/max;
    const rect=svg('rect',{x:x+slot*.18,y:108-height,width:slot*.64,height,rx:3});
    const label=new Date(start).toLocaleDateString(undefined,{month:'short',day:'numeric',timeZone:'UTC'});
    const title=svg('title',{}); title.textContent=label+' · '+value+' tickets'; rect.append(title);plot.append(rect);
    if(i===0 || i===period-1 || i===Math.floor(period/2)) {
      const text=svg('text',{x:x+slot/2,y:134,'text-anchor':'middle'}); text.textContent=label;plot.append(text);
    }
  });
  const legend=el('div',undefined,'legend');legend.append(el('span',undefined,'dot'),el('span','Tickets created · UTC'));
  node.append(plot,legend);return node;
}
function renderCharts() {
  const children=[activity(),bars('Priority distribution',stats.byPriority,'priority')];
  if(view==='reports') {
    const {node}=card('Resolution rate');
    node.append(el('strong',stats.resolutionRate+'%','rate'),el('p',stats.byStatus.Resolved+' of '+stats.total+' current tickets resolved.','note'));
    children.push(node,bars('Tickets by category',stats.byCategory,'category'));
  }
  $('charts').replaceChildren(...children);
}
function badge(value) { return el('span',value,'badge '+value.toLowerCase().replaceAll(' ','-')); }
function renderQueue() {
  const all=view==='tickets', query=$('search').value.trim().toLowerCase(), sort=$('sort').value;
  let list=tickets.slice();
  if(all) {
    list=list.filter(t => ['status','priority','category'].every(k => !$(k).value || t[k]===$(k).value) &&
      [t.id,t.title,t.requester,t.description,t.assignee].some(v=>v.toLowerCase().includes(query)));
    list.sort((a,b)=> sort==='priority' ? priorities.indexOf(b.priority)-priorities.indexOf(a.priority) :
      sort==='title' ? a.title.localeCompare(b.title) : b[sort].localeCompare(a[sort]));
  } else list=list.slice(0,5);
  $('queueTitle').textContent=all?'Ticket queue ('+list.length+')':'Recent tickets';
  $('seeAll').hidden=all; $('filters').hidden=!all;
  if(!list.length) {
    $('rows').replaceChildren(el('p',tickets.length?'No tickets match these filters.':'Your queue is empty. Create a ticket to get started.','empty'));return;
  }
  const table=el('table'), header=table.createTHead().insertRow(), body=table.createTBody();
  for(const txt of ['Ticket','Priority','Status','Assignee']) { const th=el('th',txt); th.scope='col';header.append(th); }
  for(const t of list) {
    const row=body.insertRow();
    row.insertCell().append(button(t.title,()=>detail(t),'link'),el('small',t.id+' · '+t.requester,'sub'));
    row.insertCell().append(badge(t.priority));row.insertCell().append(badge(t.status));row.insertCell().textContent=t.assignee || 'Unassigned';
  }
  const box=el('div',undefined,'tablebox');box.append(table);$('rows').replaceChildren(box);
}
async function refresh() {
  const run=++version;
  view=['tickets','reports'].includes(location.hash.slice(1))?location.hash.slice(1):'dashboard';
  const label={dashboard:'Dashboard',tickets:'Tickets',reports:'Reports'}[view];
  $('crumb').textContent=label;$('heading').textContent={dashboard:'Service overview',tickets:'All tickets',reports:'Service reports'}[view];
  document.title=label+' | ResolveDesk';
  for(const link of document.querySelectorAll('nav a')) {
    if(link.hash==='#'+view) link.setAttribute('aria-current','page'); else link.removeAttribute('aria-current');
  }
  document.body.classList.remove('mobileMenu'); syncNav();
  for(const key of ['metrics','charts','queue']) $(key).hidden=true;
  $('state').hidden=false;$('state').textContent='Loading workspace…';
  try {
    const [data,summary]=await Promise.all([api('tickets'),api('stats')]);
    if(run!==version)return;
    tickets=data;stats=summary;
    if(view!=='tickets'){
      $('metrics').replaceChildren(metric('Total tickets',stats.total,'ticket'),...statuses.map((s,i)=>metric(s,stats.byStatus[s],['open','time','check'][i],s)));
      $('metrics').hidden=false;renderCharts();$('charts').hidden=false;
    }
    if(view!=='reports'){renderQueue();$('queue').hidden=false;}
    $('state').hidden=true;
  } catch(error) {
    if(run!==version)return;
    $('state').replaceChildren(el('span',error.message),button('Retry',refresh));
  }
}
function dialog(title, body) {
  $('dialogTitle').textContent=title;$('dialogBody').replaceChildren(body);$('dialogError').textContent='';
  if(!$('dialog').open) $('dialog').showModal();
  $('close').focus();
}
function detail(t) {
  const section=el('div'), facts=el('div',undefined,'facts');
  for(const [label,value] of Object.entries({'ID':t.id,'Requester':t.requester,'Assignee':t.assignee || 'Unassigned','Category':t.category,
    'Priority':t.priority,'Status':t.status,'Created':dateFmt.format(new Date(t.createdAt)),'Updated':dateFmt.format(new Date(t.updatedAt))})) {
    const group=el('div');group.append(el('b',label),el('span',value,'wrap'));facts.append(group);
  }
  const history=el('ol');for(const h of [...t.history].reverse()) {
    const item=el('li',h.message,'wrap');item.append(el('small',dateFmt.format(new Date(h.at)),'sub'));history.append(item);
  }
  const actions=el('div',undefined,'actions');actions.append(button('Delete',()=>confirmDelete(t),'danger'),button('Edit ticket',()=>editor(t),'primary'));
  section.append(facts,el('h3','Description'),el('p',t.description,'wrap'),el('h3','Activity history'),history,actions);dialog(t.title,section);
}
async function mutate(control,work,success) {
  control.disabled=true;$('close').disabled=true;$('dialog').oncancel=e=>e.preventDefault();
  try { await work();$('dialog').close();toast(success);await refresh(); }
  catch(error){$('dialogError').textContent=error.message;}
  finally {control.disabled=false;$('close').disabled=false;$('dialog').oncancel=null;}
}
function confirmDelete(t) {
  const box=el('div'), actions=el('div',undefined,'actions');
  const del=button('Delete ticket',()=>mutate(del,()=>api('tickets/'+t.id,'DELETE'),'Ticket deleted.'),'danger');
  const cancel=button('Keep ticket',()=>detail(t));
  cancel.onclick=()=>{ if(!del.disabled) detail(t); };
  actions.append(cancel,del);box.append(el('p','Permanently delete '+t.id+' and its activity history?'),actions);dialog('Delete ticket?',box);
}
function editor(t) {
  const form=el('form'), grid=el('div',undefined,'formgrid');
  const labels={title:'Ticket title',requester:'Requester name',assignee:'Assigned engineer',description:'Description',category:'Category',priority:'Priority',status:'Status'};
  const choices={priority:priorities,status:statuses,category:categories}, defaults={priority:'Medium',status:'Open',category:'Other'};
  for(const [key,title] of Object.entries(labels)) {
    const label=el('label',title,['description','title'].includes(key)?'span':'');
    const field=choices[key]?select(choices[key]):el(key==='description'?'textarea':'input');
    field.name=key; field.value=t?t[key]:defaults[key] || '';field.required=key!=='assignee';
    if(!choices[key]) field.maxLength={title:160,description:4000,requester:100,assignee:100}[key];
    if(key==='assignee')field.placeholder='Unassigned';label.append(field);grid.append(label);
  }
  const actions=el('div',undefined,'actions'), save=el('button',t?'Save changes':'Create ticket','primary');save.type='submit';
  actions.append(save);form.append(grid,actions);
  form.onsubmit=e=>{e.preventDefault();const values=Object.fromEntries(new FormData(form));
    mutate(save,()=>api(t?'tickets/'+t.id:'tickets',t?'PATCH':'POST',values),t?'Changes saved.':'Ticket created.');};
  dialog(t?'Edit '+t.id:'New support ticket',form);form.elements.title.focus();
}
function syncNav() {
  const mobile=matchMedia('(max-width:820px)').matches;
  $('collapse').setAttribute('aria-expanded',String(mobile?document.body.classList.contains('mobileMenu'):!document.body.classList.contains('narrow')));
}
function setTheme(dark) {
  document.documentElement.classList.toggle('dark',dark);$('theme').setAttribute('aria-pressed',String(dark));
}
function preference(key){try{return localStorage.getItem(key);}catch{return null;}}
function remember(key,value){try{localStorage.setItem(key,value);}catch{/* Private browsing can disable storage. */}}
setTheme((preference('rd-theme') || (matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'))==='dark');
$('theme').onclick=()=>{const dark=!document.documentElement.classList.contains('dark');setTheme(dark);remember('rd-theme',dark?'dark':'light');};
document.body.classList.toggle('narrow',preference('rd-nav')==='narrow');
$('collapse').onclick=()=>{if(matchMedia('(max-width:820px)').matches)document.body.classList.toggle('mobileMenu');
  else remember('rd-nav',document.body.classList.toggle('narrow')?'narrow':'wide');syncNav();};
matchMedia('(max-width:820px)').addEventListener('change',syncNav);
for(const link of document.querySelectorAll('nav a')) link.addEventListener('click',()=>{document.body.classList.remove('mobileMenu');syncNav();});
$('date').textContent=new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'});
for(const [key,values] of Object.entries({status:statuses,priority:priorities,category:categories})) {
  const node=select(values,'All '+({status:'statuses',priority:'priorities',category:'categories'}[key]));node.id=key;$(key).replaceWith(node);
}
$('filters').oninput=renderQueue;$('new').onclick=()=>editor();$('close').onclick=()=>$('dialog').close();
window.addEventListener('hashchange',refresh);refresh();
