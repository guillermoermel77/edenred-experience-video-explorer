const cases = window.EXPERIENCES;
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clock = n => `${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`;
const fields = ['group','country','platform','role','scope','business'];
const defaults = () => ({status:'reviewed',case:'FR-UBER-EATS',q:'',group:'',country:'',platform:'',role:'',scope:'',business:'',view:'explore',t:null});
let state = defaults();
let visible = [];
let current = null;
let toastTimer;
let noteTimer;
let notes = {};
try { notes = JSON.parse(localStorage.getItem('edenred-video-notes-v1') || '{}'); if (!notes || typeof notes !== 'object' || Array.isArray(notes)) notes={}; } catch {}

function toast(msg) { $('#toast').textContent=msg; $('#toast').classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3200); }
function saveHash() {
  const p = new URLSearchParams();
  if(state.view==='coverage')p.set('view','coverage');
  else {
    p.set('case',state.case);
    if(state.status!=='reviewed')p.set('status',state.status);
    for(const k of ['q',...fields])if(state[k])p.set(k,state[k]);
    if(state.t!==null)p.set('t',state.t);
  }
  history.replaceState(null,'','#'+p.toString());
}
function readHash() {
  const p = new URLSearchParams(location.hash.slice(1)); state=defaults();
  const found=cases.find(c=>c.id===p.get('case'));
  if(found) {state.case=found.id; state.status=found.status;}
  if(['reviewed','candidate'].includes(p.get('status')))state.status=p.get('status');
  state.view=p.get('view')==='coverage'?'coverage':'explore';
  state.q=p.get('q')||'';
  for(const k of fields) {const val=p.get(k)||''; if(!val || [...document.querySelector(`#${k}`).options].some(o=>o.value===val))state[k]=val;}
  const t=Number(p.get('t')); if(p.has('t') && Number.isFinite(t) && t>=0 && t<=3600)state.t=t;
}
function initSelects() {
  for(const field of fields.filter(f=>f!=='group')) {
    const vals=[...new Set(cases.map(c=>c[field]))].sort();
    $(`#${field}`).innerHTML=`<option value="">All ${field==='country'?'countries':field==='business'?'businesses':field==='scope'?'contexts':field+'s'}</option>`+vals.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('');
  }
}
function filtered() {
  const words=state.q.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  return cases.filter(c=>c.status===state.status && fields.every(k=>!state[k]||c[k]===state[k]) && words.every(w=>[c.id,c.title,c.quote,c.summary,c.country,c.platform,c.partner,c.role,c.sourceTitle,c.group].join(' ').toLocaleLowerCase().includes(w)));
}
function render() {
  $('#explorer').hidden=state.view!=='explore'; $('#coverage').hidden=state.view!=='coverage';
  for(const name of ['explore','coverage']) {const btn=$(`#${name}-nav`); btn.classList.toggle('active',state.view===name); if(state.view===name)btn.setAttribute('aria-current','page');else btn.removeAttribute('aria-current');}
  if(state.view==='coverage') {renderCoverage();saveHash();return;}
  $('#search').value=state.q;
  for(const k of fields)$(`#${k}`).value=state[k];
  for(const status of ['reviewed','candidate']) {const b=$(`#${status}-filter`);b.classList.toggle('selected',state.status===status);b.setAttribute('aria-pressed',String(state.status===status));}
  const active=['q',...fields].filter(k=>state[k]);
  $('#reset').hidden=!active.length;
  $('#active-filters').innerHTML=active.map(k=>`<button data-remove="${k}" title="Remove ${esc(state[k])} filter">${esc(state[k])}<span aria-hidden="true">×</span></button>`).join('');
  visible=filtered();
  if(!visible.some(c=>c.id===state.case)) {state.case=visible[0]?.id||'';state.t=null;}
  current=visible.find(c=>c.id===state.case)||null;
  $('#result-count').textContent=`${visible.length} ${visible.length===1?'experience':'experiences'}`;
  renderList(); renderDetail(); saveHash();
}
function renderList() {
  $('#case-list').innerHTML=visible.length?visible.map(c=>`<button class="case-item ${c.id===state.case?'chosen':''}" data-case="${c.id}" ${c.id===state.case?'aria-current="true"':''}>
    <span class="case-thumb"><img src="https://i.ytimg.com/vi/${c.video}/mqdefault.jpg" alt="" loading="lazy" onerror="this.hidden=true"><span class="tiny-play" aria-hidden="true">▶</span></span>
    <span class="case-text"><strong>${esc(c.title)}</strong><span>${c.flag} ${esc(c.country==='Country not established'?'UTA · market unconfirmed':c.country)} · ${esc(c.platform)}</span><span class="case-scope">${esc(c.scope)}${c.historical?' · Historical reference':''}</span></span>
  </button>`).join(''):`<div class="list-empty">No matching experiences.<br><button class="text-button" data-action="reset">Clear filters</button></div>`;
}
function renderDetail() {
  if(!current) {$('#detail').innerHTML=`<section class="empty-state"><div class="empty-symbol">⌕</div><p class="eyebrow">RESEARCH PENDING</p><h2>No evidence in this selection yet.</h2><p>This prototype contains a curated subset. No matching record does not mean that the experience does not exist.</p><button class="button" data-action="reset">Reset filters</button></section>`;return;}
  const c=current; const i=visible.indexOf(c); const candidate=c.status==='candidate';
  const first=c.moments[0]?.t||0; const selected=state.t??first;
  const note=typeof notes[c.id]==='string'?notes[c.id]:'';
  $('#detail').innerHTML=`
    <div class="detail-navigation"><span>${esc(c.group)} <span class="slash">/</span> ${esc(c.stage)}</span><div class="case-pagination"><span>${i+1} of ${visible.length}</span><button data-step="-1" ${i===0?'disabled':''}>Previous</button><button data-step="1" ${i===visible.length-1?'disabled':''}>Next</button></div></div>
    <div class="experience-heading"><div class="metadata"><span>${c.flag} ${esc(c.country)}</span><span>${esc(c.platform)}</span><span>${esc(c.role)}</span>${c.historical?'<span class="historical">Historical reference</span>':''}</div><div class="title-row"><h2>${esc(c.title)}</h2><button class="icon-button" data-action="copy" aria-label="Copy link to this experience" title="Copy experience link"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 13 4-4m-5 7-2 2a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m2 0 2-2a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0" transform="translate(1 -1) scale(.9)"></path></svg></button></div><p class="user-quote">${esc(c.quote)}</p><p class="summary">${esc(c.summary)}</p></div>
    <div class="evidence-strip ${candidate?'candidate':''}"><span class="evidence-label">${candidate?'Candidate · review pending':'Video fragments reviewed'}</span><span>${candidate?'Identified by title. Steps not verified.':'Selected moments inspected · complete journey not verified'}</span></div>
    <section class="watch-section" aria-label="Video evidence"><div class="watch-grid"><div class="video-column"><div id="video-stage" class="video-stage"></div><div class="video-caption"><div><strong>${esc(c.publisher)}</strong><span>${c.duration?c.duration+' · ':''}YouTube video</span></div><a id="youtube-link" class="source-link" href="https://www.youtube.com/watch?v=${c.video}&t=${selected}s" target="_blank" rel="noopener noreferrer">Open on YouTube <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3h7v7M21 3l-9 9M10 4H4v16h16v-6"></path></svg></a></div><p class="embed-help">If playback is unavailable here, open the same moment on YouTube.</p></div>
    <div class="chapters"><div class="chapters-heading"><h3>Key moments</h3><span>${candidate?'Not reviewed':c.moments.length+' selected'}</span></div>${candidate?'<div class="chapter-empty"><span class="chapter-empty-icon">◷</span><p>The video is ready to review.</p><span>Chapters will appear after its screens and actions have been inspected.</span></div>':`<div class="chapter-list">${c.moments.map(m=>`<button data-time="${m.t}" class="chapter ${m.t===selected?'active':''}" aria-pressed="${m.t===selected}"><span class="timestamp">${clock(m.t)}</span><span><strong>${esc(m.label)}</strong><span>${esc(m.detail)}</span></span><span class="chapter-play" aria-hidden="true">▶</span></button>`).join('')}</div><p class="chapter-foot">Approximate inspection points.<br>Select a moment to play from there.</p>`}</div></div></section>
    <section class="insight-grid" aria-label="Evidence summary"><div class="insight"><h3>${candidate?'What we have':'What this adds'}</h3>${candidate?'<p>A video reference from the channel inventory. The task and classification are provisional.</p>':`<ul>${c.learned.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`}</div><div class="insight limits"><h3>Still to establish</h3><ul>${c.limits.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div></section>
    <details class="research-details"><summary><span>Research details</span><span>Questions, source & context <span class="chevron" aria-hidden="true">⌄</span></span></summary><div class="research-body"><div><h3>Questions to follow</h3><ul>${c.questions.map(q=>`<li>${esc(q)}</li>`).join('')}</ul><h3>Source</h3><p><a href="https://www.youtube.com/watch?v=${c.video}" target="_blank" rel="noopener noreferrer">${esc(c.sourceTitle)}</a><br>${esc(c.publisher)}</p></div><div><h3>Context</h3><dl><dt>Case</dt><dd>${esc(c.id)}</dd><dt>Business</dt><dd>${esc(c.business)}</dd><dt>Context</dt><dd>${esc(c.scope)}</dd>${c.partner?`<dt>Partner shown</dt><dd>${esc(c.partner)}</dd>`:''}<dt>Reviewed</dt><dd>${candidate?'Pending':'27 November 2026 (fragments)'}</dd></dl><p class="method-note">${candidate?'No visual findings are claimed for this candidate.':'The research sampled screens in the official tutorial. These are demonstrations, not verified live transactions. The task statement is an editorial summary, not a user quote.'}</p>${candidate?'<p class="method-note">The task statement is an editorial summary, not a user quote.</p>':''}</div></div></details>
    <details class="note-details" ${note?'open':''}><summary><span>My notes ${note?'<span class="note-count">Saved</span>':''}</span><span>Stored in this browser <span class="chevron" aria-hidden="true">⌄</span></span></summary><div class="note-body"><label for="case-note">Observations and questions for this experience</label><textarea id="case-note" rows="3" placeholder="What should we look into next?">${esc(note)}</textarea><div class="note-footer"><span id="note-status" role="status">${note?'Saved in this browser.':'Notes stay in this browser; they are not shared.'}</span><button class="text-button" data-action="export-notes">Export all notes</button></div></div></details>
    ${c.related.length?`<section class="related"><h3>Continue exploring</h3><div>${c.related.map(id=>cases.find(x=>x.id===id)).filter(Boolean).map(r=>`<button data-related="${r.id}"><span>${r.flag} ${esc(r.title)}</span><small>${esc(r.platform)} · ${r.status==='candidate'?'Review pending':esc(r.stage)}</small></button>`).join('')}</div></section>`:''}
  `;
  showPoster(c,selected);
}
function showPoster(c,t) {
  $('#video-stage').innerHTML=`<img class="video-poster" src="https://i.ytimg.com/vi/${c.video}/hqdefault.jpg" alt="Official video thumbnail from ${esc(c.publisher)}" onerror="this.hidden=true"><div class="poster-shade"></div><span class="poster-badge">${c.status==='candidate'?'REVIEW CANDIDATE':'OFFICIAL VIDEO'}</span><button class="play-button" data-play="${t}"><span class="play-circle" aria-hidden="true">▶</span><span>Play ${t?'from '+clock(t):'video'}</span></button><span class="poster-label">${esc(c.publisher)}${c.duration?' · '+c.duration:''}</span>`;
}
function play(t) {
  if(!current)return;
  state.t=t; saveHash();
  if(location.protocol==='file:') {
    window.open(`https://www.youtube.com/watch?v=${current.video}&t=${t}s`,'_blank','noopener,noreferrer');
    toast('Opened this moment on YouTube.');
    return;
  }
  $('#video-stage').innerHTML=`<iframe title="${esc(current.title)} at ${clock(t)}" src="https://www.youtube-nocookie.com/embed/${current.video}?start=${t}&autoplay=1&rel=0&playsinline=1" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
  $('#youtube-link').href=`https://www.youtube.com/watch?v=${current.video}&t=${t}s`;
  document.querySelectorAll('[data-time]').forEach(b=>{const active=Number(b.dataset.time)===t;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
}
function openCase(id,clear=false) {
  const c=cases.find(x=>x.id===id);if(!c)return;
  if(clear){state={...defaults(),status:c.status};toast('Opened related experience. Filters cleared.');}
  state.case=id;state.t=null;state.view='explore';render();
  if(matchMedia('(max-width: 760px)').matches)$('#detail').scrollIntoView({behavior:'smooth',block:'start'});
}
function reset() {for(const k of ['q',...fields])state[k]='';state.t=null;render();}
function renderCoverage() {
  $('#coverage').innerHTML=`<section class="coverage-intro"><p class="eyebrow">THE RESEARCH BEHIND THE EXPLORER</p><h1>A starting point, with room to grow.</h1><p>Coverage as documented on 27 November 2026. Inventoried publications are not the same as videos watched.</p></section><div class="coverage-stats"><div><strong>8</strong><span>Fragment-reviewed experiences<br>included in this prototype</span></div><div><strong>6</strong><span>Title-based candidates<br>included in this prototype</span></div><div><strong>5 / 36</strong><span>Sources with a public inventory<br>documented in the research</span></div><div><strong>503</strong><span>Public publications enumerated<br>across those five sources</span></div></div><div class="coverage-note"><strong>Research is still open.</strong><p>44 markets were mapped to 36 unique source URLs. There are 31 sources without a complete public inventory documented. Playlists and visual review still need work. The eight reviewed entries are partial video inspections, not verified end-to-end journeys.</p></div><section class="channel-section"><div class="section-title"><h2>Source inventory</h2><span>Official provenance inherited from the record, except where flagged</span></div><div class="table-wrap"><table><thead><tr><th>Source</th><th>Public inventory</th><th>Content review</th></tr></thead><tbody>${window.CHANNELS.map(([name,url,count,pending])=>`<tr><td><a href="${url}" target="_blank" rel="noopener noreferrer">${esc(name)}</a>${pending?'<small>Official provenance still to verify</small>':''}</td><td>${count?`<span class="inventory-badge">${count} public publications</span>`:'Research pending'}</td><td>${count?'Partial; not complete':'Pending'}</td></tr>`).join('')}</tbody></table></div><p class="method-note">Argentina: 48 public publications plus 32 additional IDs found in playlists (80 known IDs). These counts are an inventory, not 80 reviewed videos. A channel’s absence or an empty filter never proves that an experience does not exist.</p></section>`;
}
initSelects(); readHash(); render();
$('#search').addEventListener('input',e=>{state.q=e.target.value;state.t=null;render();});
for(const f of fields)$(`#${f}`).addEventListener('change',e=>{state[f]=e.target.value;state.t=null;render();});
for(const status of ['reviewed','candidate'])$(`#${status}-filter`).addEventListener('click',()=>{state.status=status;state.t=null;render();});
$('#reset').addEventListener('click',reset);
$('#explore-nav').addEventListener('click',()=>{state.view='explore';render();});
$('#coverage-nav').addEventListener('click',()=>{state.view='coverage';render();window.scrollTo({top:0,behavior:'smooth'});});
window.addEventListener('hashchange',()=>{readHash();render();});
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.case)openCase(b.dataset.case);
 if(b.dataset.related)openCase(b.dataset.related,true);
 if(b.dataset.remove){state[b.dataset.remove]='';render();}
 if(b.dataset.step){const c=visible[visible.indexOf(current)+Number(b.dataset.step)];if(c)openCase(c.id);}
 if(b.dataset.time!==undefined)play(Number(b.dataset.time));
 if(b.dataset.play!==undefined)play(Number(b.dataset.play));
 if(b.dataset.action==='reset')reset();
 if(b.dataset.action==='copy') {const local=location.protocol==='file:';const link=local?`https://www.youtube.com/watch?v=${current.video}&t=${state.t??current.moments[0]?.t??0}s`:location.href;try{await navigator.clipboard.writeText(link);toast(local?'Video source link copied.':'Experience link copied.');}catch{toast(local?'Use Open on YouTube to open the source link.':'Copy the address in your browser to share this experience.');}}
 if(b.dataset.action==='export-notes'){
   const entries=Object.entries(notes).filter(([,v])=>typeof v==='string'&&v.trim());
   if(!entries.length){toast('Add a note before exporting.');return;}
   const body='# Edenred Experience Catalog · My notes\n\n'+entries.map(([id,v])=>{const c=cases.find(x=>x.id===id);return `## ${c?.title||id}\nCase: ${id}\n${c?'https://www.youtube.com/watch?v='+c.video+'\n':''}\n${v}\n`;}).join('\n');
   const url=URL.createObjectURL(new Blob([body],{type:'text/markdown;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='Edenred_Experience_Notes.md';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Notes exported.');
 }
});
document.addEventListener('input',e=>{
 if(e.target.id!=='case-note'||!current)return;
 notes[current.id]=e.target.value;clearTimeout(noteTimer);
 try{localStorage.setItem('edenred-video-notes-v1',JSON.stringify(notes));$('#note-status').textContent='Saved in this browser.';}catch{$('#note-status').textContent='Browser storage is unavailable. Export your notes to keep them.';}
});
document.addEventListener('keydown',e=>{
 if(e.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)&&state.view==='explore'){e.preventDefault();$('#search').focus();}
});
