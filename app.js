'use strict';
const $=s=>document.querySelector(s), stages=window.STAGES,guides=window.ACTION_GUIDES,worksheets=window.WORKSHEETS;
const KEY='jme.mission-control.v1',icons=['🧭','📚','📊','💻','🪪','🔭','📋','🎙️','📈','🏆'],taskIcons=['🔎','🏢','📝','✉️','🚀'],statuses=['Saved','Researching','Applied','Interviewing','Offer','Rejected','Withdrawn','Accepted'];
const num=n=>String(n).padStart(2,'0');
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const clean=(s,max=10000)=>typeof s==='string'?s.slice(0,max):'';
const empty=()=>({v:1,name:'',checks:stages.map(s=>s.tasks.map(()=>false)),notes:stages.map(()=>''),taskNotes:stages.map(s=>s.tasks.map(()=>'')),jobs:[],last:0});
let persistent=true, state=empty();
function safeDate(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)?s:''}
function sanitize(o){
 if(!o||o.v!==1||!Array.isArray(o.checks)||!Array.isArray(o.jobs))throw Error('Unsupported backup format.');
 const n=empty();n.name=clean(o.name,60);n.last=Number.isInteger(o.last)&&o.last>=0&&o.last<10?o.last:0;
 n.checks=stages.map((s,i)=>s.tasks.map((_,j)=>o.checks?.[i]?.[j]===true));n.notes=stages.map((s,i)=>clean(o.notes?.[i]));n.taskNotes=stages.map((s,i)=>s.tasks.map((_,j)=>clean(o.taskNotes?.[i]?.[j])));
 n.jobs=o.jobs.slice(0,2000).filter(x=>x&&typeof x==='object'&&clean(x.role,120)&&clean(x.company,120)).map((x,i)=>({id:clean(x.id,100)||'import-'+i,role:clean(x.role,120),company:clean(x.company,120),status:statuses.includes(x.status)?x.status:'Saved',contact:clean(x.contact,180),applied:safeDate(x.applied),due:safeDate(x.due),link:clean(x.link,1500),next:clean(x.next,240),notes:clean(x.notes)}));
 const seen=new Set();n.jobs.forEach((x,i)=>{if(seen.has(x.id))x.id='import-'+i+'-'+Math.random().toString(36).slice(2);seen.add(x.id)});return n
}
try{const old=localStorage.getItem(KEY);if(old)state=sanitize(JSON.parse(old));}catch(e){persistent=false}
let active='overview',selectedTask=null,jobPage=0,filterStatus='All statuses',searchText='',sortBy='Due date',pendingConfirm=null,timer=null;
const total=stages.reduce((sum,s)=>sum+s.tasks.length,0);
const count=i=>state.checks[i].filter(Boolean).length;
const allDone=()=>state.checks.flat().filter(Boolean).length;
const pct=()=>Math.round(allDone()/total*100);
const nextStage=()=>state.checks.findIndex((x,i)=>count(i)<stages[i].tasks.length);
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));persistent=true}catch(e){persistent=false}updateStatus()}
function updateStatus(){if($('#storageText')){$('#storageText').textContent=persistent?'Progress saved on this device':'Local saving unavailable — export a backup';$('.storage-dot').style.background=persistent?'#488455':'#a95837'}}
function toast(s){$('#toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3500)}
function route(dest,{scroll=true}={}){
 active=typeof dest==='number'?dest:dest==='overview'||dest==='tracker'||dest==='settings'?dest:'overview';selectedTask=null;jobPage=0;
 if(typeof active==='number'){state.last=active;save()}
 render();setMenu(false);if(scroll){window.scrollTo({top:0,behavior:'instant'});$('#workspace').focus({preventScroll:true})}
}
function setMenu(open){$('#sidebar').classList.toggle('open',open);$('#menuBtn').setAttribute('aria-expanded',String(open));$('#menuBtn').setAttribute('aria-label',open?'Close mission navigation':'Open mission navigation')}
function nav(){const navItem=(id,name,icon)=>'<button class="navitem '+(active===id?'active':'')+'" data-nav="'+id+'" '+(active===id?'aria-current="page"':'')+'><span class="nav-icon" aria-hidden="true">'+icon+'</span><span class="navtitle">'+name+'</span></button>';
 $('#navigation').innerHTML=navItem('overview','Overview','⌂')+navItem('tracker','Application tracker','▤')+'<span class="nav-section">THE 10-STAGE LAUNCH PLAN</span>'+stages.map((s,i)=>'<button class="navitem '+(active===i?'active ':'')+(count(i)===s.tasks.length?'complete':'')+'" data-stage="'+i+'" '+(active===i?'aria-current="page"':'')+'><span class="navnum">'+(count(i)===s.tasks.length?'✓':num(i+1))+'</span><span class="nav-icon" aria-hidden="true">'+icons[i]+'</span><span class="navtitle">'+esc(s.title)+'</span><span class="navcount">'+count(i)+'/'+s.tasks.length+'</span></button>').join('');
 $('#topProgress').textContent=pct()+'% launched';$('#topProgressBar').style.width=pct()+'%';updateStatus()
}
function header(flag,title,sub,icon,extra=''){return '<div class="page-top"><span class="stage-flag">'+esc(flag)+'</span>'+extra+'</div><div class="title-row"><div class="title-icon" aria-hidden="true">'+icon+'</div><div><h1>'+esc(title)+'</h1><p class="subtitle">'+esc(sub)+'</p></div></div>'}
function metrics(m){return '<div class="metrics">'+m.map(v=>'<section class="metric"><span>'+esc(v[0])+'</span><strong>'+esc(v[1])+'</strong></section>').join('')+'</div>'}
function segments(i){return '<div class="progress-ribbon"><span>PROGRESS</span><div class="progress-segments" aria-hidden="true">'+stages[i].tasks.map((_,j)=>'<i class="'+(state.checks[i][j]?'done':'')+'"></i>').join('')+'</div><span>'+count(i)+' OF '+stages[i].tasks.length+'</span></div>'}
function stagePage(i){
 const s=stages[i],done=count(i)===s.tasks.length, encouragement=window.MISSION_ENCOURAGEMENT[i];
 const tasks=s.tasks.map((t,j)=>{const checked=state.checks[i][j],g=window.EXPANDED_GUIDES[i][j];return '<article class="action-card '+(checked?'completed':'')+(selectedTask===j?' selected':'')+'"><header class="action-card-heading"><span class="tile-icon" aria-hidden="true">'+esc(g[0])+'</span><h2>'+esc(t[0])+'</h2><input type="checkbox" class="taskcheck" data-check="'+j+'" aria-label="Mark '+esc(t[0])+' complete" '+(checked?'checked':'')+'></header><p class="action-why"><strong>WHY:</strong> '+esc(g[1])+'</p><p class="action-instruction"><strong>DO THIS:</strong> '+esc(g[2])+'</p><div class="action-example"><strong>EXAMPLE</strong><p>'+esc(g[3])+'</p></div><footer class="action-card-footer"><span class="task-status">'+(checked?'✓ Completed':'To do')+'</span><button class="evidence-btn" data-tasknote="'+j+'" aria-label="Evidence and notes for '+esc(t[0])+'">'+(state.taskNotes[i][j]?'✎ Edit notes ✓':'✎ Evidence & notes')+'</button></footer></article>'}).join('');
 return '<div class="mission-heading"><div class="mission-title"><span class="stage-flag">STAGE '+num(i+1)+' / '+stages.length+'</span><h1>'+esc(s.title)+'</h1><p class="subtitle">'+esc(s.sub)+'</p></div><div class="mission-progress">'+segments(i)+'</div></div><div class="action-grid">'+tasks+'<article class="encouragement-card"><div class="encouragement-art" aria-hidden="true"></div><div class="encouragement-content"><span class="tile-icon coach-icon" aria-hidden="true">🧑‍🚀</span><div class="eyebrow">JELLYMAN’S COACHING TIP</div><h2>'+esc(encouragement[0])+'</h2><p>'+esc(encouragement[1])+'</p><button class="coach-worksheet" data-worksheet="'+i+'">Download worksheet ↓</button></div></article></div><div class="stage-bar"><div class="deliverable-compact"><span aria-hidden="true">'+(done?'🏆':'🎯')+'</span><div><strong>'+(done?'MISSION COMPLETE':'STAGE DELIVERABLE')+'</strong><span>'+esc(s.output)+'</span></div></div><div class="stage-actions"><button class="btn secondary small-btn" data-stagenote>✎ Mission notes'+(state.notes[i]?' ✓':'')+'</button><button class="btn secondary small-btn" data-'+(i===0?'nav="overview"':'stage="'+(i-1)+'"')+'>'+(i===0?'Overview':'Previous')+'</button><button class="btn primary small-btn" '+(i===9?'data-nav="overview"':'data-stage="'+(i+1)+'"')+'>'+(i===9?'Finish':'Next stage')+'</button></div></div>';
}
function overview(){
 const nxt=nextStage(),i=nxt<0?9:nxt,s=stages[i],j=state.checks[i].findIndex(v=>!v),finished=state.checks.filter((_,k)=>count(k)===stages[k].tasks.length).length;
 const activeJobs=state.jobs.filter(x=>!['Rejected','Withdrawn','Accepted'].includes(x.status)).length,interviews=state.jobs.filter(x=>x.status==='Interviewing').length;
 const roadmap=stages.map((s,i)=>'<button class="roadmap-card '+(i===nxt?'current ':'')+(count(i)===s.tasks.length?'done':'')+'" data-stage="'+i+'"><span class="nav-icon" aria-hidden="true">'+icons[i]+'</span><div style="flex:1"><strong>'+num(i+1)+' · '+esc(s.title)+'</strong><small>'+count(i)+' of '+s.tasks.length+' complete</small><div class="mini-bar"><i style="width:'+count(i)/s.tasks.length*100+'%"></i></div></div></button>').join('');
 const due=state.jobs.filter(x=>x.due&&!['Rejected','Withdrawn','Accepted'].includes(x.status)).sort((a,b)=>a.due.localeCompare(b.due)).slice(0,2);
 const hero=nxt<0?'<div class="eyebrow">MISSION COMPLETE</div><h2>Look how far you’ve come!</h2><p>Celebrate your progress and keep your application tracker current.</p><button class="btn primary small-btn" data-nav="tracker">Open application tracker</button>':'<div class="eyebrow">NEXT RECOMMENDED ACTION · STAGE '+num(i+1)+'</div><h2>'+esc(s.tasks[j]?.[0]||s.title)+'</h2><p>'+esc(s.tasks[j]?.[1]||s.sub)+'</p><button class="btn primary small-btn" data-taskroute="'+i+':'+j+'">Resume mission</button>';
 return '<div class="overview-head"><h1>'+esc(state.name?'Welcome, '+state.name:'Ready for launch?')+'</h1><p class="subtitle">One deliberate step at a time. Your degree is a starting point, not a deadline.</p></div>'+metrics([['Journey progress',pct()+'%'],['Stages complete',finished+' / 10'],['Active opportunities',activeJobs],['Interviewing',interviews]])+'<div class="overview-layout"><section class="mission-panel overview-roadmap"><div class="section-heading"><h2>🪐 Your career roadmap</h2><span class="small">'+allDone()+' / '+total+' actions</span></div><div class="roadmap-grid">'+roadmap+'</div></section><aside class="overview-coach"><section class="overview-hero"><div class="hero-main">'+hero+'</div></section><section class="mission-panel radar"><div class="section-heading"><h2>Follow-up radar</h2><button class="btn secondary small-btn" data-nav="tracker">Tracker</button></div>'+(due.length?due.map(x=>'<button class="next-item" data-editjob="'+esc(x.id)+'"><span class="symbol">◷</span><div><strong>'+esc(x.role)+'</strong><small>'+esc(x.next||x.company)+' · '+esc(fmtDate(x.due))+'</small></div></button>').join(''):'<p class="radar-empty">No follow-ups scheduled. Add an opportunity when ready.</p>')+'</section><section class="overview-encourage"><strong>✦ A word from Mission Control</strong><p>Approach the job hunt scientifically. Every outcome is information about the process — not a measure of your value as a person.</p></section></aside></div>'
}
function fmtDate(d){if(!d)return '—';let dt=new Date(d+'T12:00:00');return isNaN(dt)?d:dt.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})}
function today(){let d=new Date();return [d.getFullYear(),num(d.getMonth()+1),num(d.getDate())].join('-')}
function safeURL(v){try{const x=new URL(v);return ['https:','http:'].includes(x.protocol)?x.href:''}catch{return ''}}
function filteredJobs(){const q=searchText.trim().toLowerCase();return state.jobs.filter(x=>(filterStatus==='All statuses'||x.status===filterStatus)&&(!q||[x.role,x.company,x.contact,x.next,x.notes].join(' ').toLowerCase().includes(q))).sort((a,b)=>sortBy==='Company'?a.company.localeCompare(b.company):sortBy==='Most recent'?b.applied.localeCompare(a.applied):(a.due||'9999').localeCompare(b.due||'9999'))}
function pageSize(){return window.innerHeight<780?4:window.innerHeight<900?6:8}
function tableRows(){const all=filteredJobs(),size=pageSize(),pages=Math.max(1,Math.ceil(all.length/size));jobPage=Math.min(jobPage,pages-1);let rows=all.slice(jobPage*size,(jobPage+1)*size);
 if(!rows.length)return '<div class="empty"><h3>'+(state.jobs.length?'No matching opportunities':'Your mission log is ready')+'</h3><p>'+(state.jobs.length?'Try adjusting your search or status filter.':'Start by saving an interesting role, even if you haven’t applied yet.')+'</p>'+(state.jobs.length?'':'<button class="btn primary" data-addjob>Log first opportunity</button>')+'</div>';
 return '<div class="table-wrap"><table><thead><tr><th>Role & company</th><th>Status</th><th>Contact</th><th>Next action</th><th>Due</th><th>Manage</th></tr></thead><tbody>'+rows.map(j=>'<tr><td><strong>'+esc(j.role)+'</strong><small>'+esc(j.company)+'</small>'+(safeURL(j.link)?'<a class="job-link" href="'+esc(safeURL(j.link))+'" target="_blank" rel="noopener noreferrer">Job ad ↗</a>':'')+'</td><td><span class="status '+j.status.toLowerCase()+'">'+esc(j.status)+'</span></td><td>'+esc(j.contact||'—')+'</td><td>'+esc(j.next||'—')+'</td><td class="'+(j.due&&j.due<today()&&!['Accepted','Rejected','Withdrawn'].includes(j.status)?'overdue':'')+'">'+esc(fmtDate(j.due))+'</td><td><div class="inline-actions"><button class="btn secondary small-btn" data-editjob="'+esc(j.id)+'">Edit</button><button class="btn danger small-btn" data-deletejob="'+esc(j.id)+'" aria-label="Delete '+esc(j.role)+'">Delete</button></div></td></tr>').join('')+'</tbody></table></div><div class="pagination"><span>'+ (jobPage*size+1) +'–'+Math.min((jobPage+1)*size,all.length)+' of '+all.length+' opportunities</span><div class="inline-actions"><button class="btn secondary small-btn" data-jobpage="-1" '+(jobPage===0?'disabled':'')+'>Previous</button><span>Page '+(jobPage+1)+' / '+pages+'</span><button class="btn secondary small-btn" data-jobpage="1" '+(jobPage+1>=pages?'disabled':'')+'>Next</button></div></div>';
}
function tracker(){
 const applied=state.jobs.filter(x=>['Applied','Interviewing','Offer','Accepted','Rejected'].includes(x.status)).length,inter=state.jobs.filter(x=>x.status==='Interviewing').length,due=state.jobs.filter(x=>x.due&&x.due<=today()&&!['Rejected','Withdrawn','Accepted'].includes(x.status)).length;
 return header('OPPORTUNITY PIPELINE','Application tracker','Keep every job opportunity, contact, interview and follow-up in one place.','▤','<button class="btn primary" data-addjob>+ Add opportunity</button>')+metrics([['Tracked opportunities',state.jobs.length],['Applications recorded',applied],['Interviewing',inter],['Follow-ups due',due]])+'<section class="mission-panel"><div class="section-heading"><h2>Mission log</h2><button class="btn secondary small-btn" data-exportcsv>Export CSV</button></div><div class="filter-row"><input id="jobSearch" type="search" placeholder="Search roles, companies or notes" aria-label="Search job opportunities" value="'+esc(searchText)+'"><select id="jobFilter" aria-label="Filter by status">'+['All statuses',...statuses].map(x=>'<option '+(x===filterStatus?'selected':'')+'>'+x+'</option>').join('')+'</select><select id="jobSort" aria-label="Sort opportunities">'+['Due date','Company','Most recent'].map(x=>'<option '+(x===sortBy?'selected':'')+'>'+x+'</option>').join('')+'</select></div><div id="jobTable">'+tableRows()+'</div></section><div class="mission-panel tracker-tip"><h2>✦ &nbsp; Coach’s tip</h2><p>Think like an analyst: an outcome is a data point, not a verdict. Record it, set one next action, and refine your process.</p></div>'
}
function settings(){return header('YOUR WORKSPACE','Settings & backup','Manage your local workspace and keep a portable backup of your career journey.','⚙')+'<div class="settings-grid"><section class="mission-panel settings-card"><h2>Space crew profile</h2><p>Personalise your welcome message. This information stays in your browser.</p><label>Your preferred name<input id="profileName" value="'+esc(state.name)+'" maxlength="60" placeholder="Your name"></label><button class="btn teal" data-saveprofile>Save name</button></section><section class="mission-panel settings-card"><h2>Backup and transfer</h2><p>Download a JSON file of your checklists, notes and opportunities. Import it on another device to continue your progress.</p><button class="btn primary" data-backup>Download backup</button><button class="btn secondary" data-import>Import backup</button></section><section class="mission-panel settings-card"><h2>Privacy & storage</h2><p>Your workspace is stored locally on this device and browser. No information is sent to Jellyman Education. Clearing browser data may remove your workspace. Use backups regularly.</p><p>The coach uses built-in guidance and examples, not a live AI model. No account or API key is required.</p></section><section class="mission-panel settings-card"><h2>Start over</h2><p>Reset your local workspace to a blank launch plan. Download a backup first if you want to keep your notes or applications.</p><button class="btn danger" data-reset>Reset my workspace</button></section></div>'}
function render(){nav();const workspace=$('#workspace');workspace.dataset.page=typeof active==='number'?'stage':active;workspace.innerHTML=active==='overview'?overview():active==='tracker'?tracker():active==='settings'?settings():stagePage(active)}
let noteStage=null,noteTask=null;
function showNotes(j=null){
 if(typeof active!=='number')return;
 noteStage=active;noteTask=j;const s=stages[noteStage],g=j===null?null:window.EXPANDED_GUIDES[noteStage][j];
 $('#notesTitle').textContent=j===null?'Mission notes':s.tasks[j][0];
 $('#notesGuidance').innerHTML=j===null?'<p>'+esc(s.tip)+'</p><p><strong>Example:</strong> '+esc(s.example)+'</p>':'<p><strong>Why:</strong> '+esc(g[1])+'</p><p><strong>Do this:</strong> '+esc(g[2])+'</p><p><strong>Detailed action:</strong> '+esc(guides[noteStage][j][0])+'</p><p><strong>Tip:</strong> '+esc(guides[noteStage][j][1])+'</p><p><strong>Example:</strong> '+esc(g[3])+'</p>';
 $('#notesEditor').value=j===null?state.notes[noteStage]:state.taskNotes[noteStage][j];
 $('#notesDialog').showModal();$('#notesEditor').focus();
}
function closeNotes(){if($('#notesDialog').open)$('#notesDialog').close()}
$('#notesEditor').addEventListener('input',e=>{if(noteStage===null)return;if(noteTask===null)state.notes[noteStage]=clean(e.target.value);else state.taskNotes[noteStage][noteTask]=clean(e.target.value);save()});
$('#notesDialog').addEventListener('close',()=>{const j=noteTask;noteStage=null;noteTask=null;render();$(j===null?'[data-stagenote]':'[data-tasknote="'+j+'"]')?.focus({preventScroll:true})});
$('#closeNotes').addEventListener('click',closeNotes);$('#doneNotes').addEventListener('click',closeNotes);
function download(name,content,type='text/plain'){const blob=new Blob([content],{type});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function worksheet(i){const w=worksheets[i],s=stages[i];let lines=['# '+w[0],'Jellyman Career Launchpad — Stage '+num(i+1),'','## Action checklist',...s.tasks.map((t,j)=>'- ['+(state.checks[i][j]?'x':' ')+'] '+t[0]+'\n  '+guides[i][j][0]),'','## Worksheet',...w.slice(1).flatMap(x=>['### '+x,'','Write your response here.','']),'## My notes',state.notes[i]||'','## Stage deliverable',s.output];download('JME-'+num(i+1)+'-'+w[0].toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.md',lines.join('\n'),'text/markdown');toast('Worksheet downloaded.')}
function showJob(id){let j=state.jobs.find(x=>x.id===id),form=$('#jobForm');form.reset();$('#jobDialogTitle').textContent=j?'Edit opportunity':'Log an opportunity';for(const k of ['id','role','company','status','contact','applied','due','link','next','notes'])form.elements[k].value=j?.[k]??(k==='status'?'Saved':'');$('#jobDialog').showModal();form.elements.role.focus()}
function confirmAction(message,fn){pendingConfirm=fn;$('#confirmText').textContent=message;$('#confirmDialog').showModal()}
function closeConfirm(){pendingConfirm=null;$('#confirmDialog').close()}
function downloadCSV(){const fields=['role','company','status','contact','applied','due','link','next','notes'];const q=x=>'"'+String(x??'').replace(/^[=+\-@\t\r]/,"'$&").replaceAll('"','""')+'"';download('JME-application-tracker.csv','\uFEFF'+[fields.join(','),...filteredJobs().map(x=>fields.map(k=>q(x[k])).join(','))].join('\r\n'),'text/csv;charset=utf-8');toast('Application tracker exported.')}
function updateTable(){$('#jobTable').innerHTML=tableRows()}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.id==='menuBtn'){setMenu(!$('#sidebar').classList.contains('open'));return}
 if(b.hasAttribute('data-nav')){route(b.dataset.nav);return}
 if(b.hasAttribute('data-stage')){route(Number(b.dataset.stage));return}
 if(b.hasAttribute('data-taskroute')){const [i,j]=b.dataset.taskroute.split(':').map(Number);route(i);selectedTask=j;render();return}
 if(b.hasAttribute('data-tasknote')){showNotes(Number(b.dataset.tasknote));return}
 if(b.hasAttribute('data-stagenote')){showNotes();return}
 if(b.hasAttribute('data-jobpage')){jobPage+=Number(b.dataset.jobpage);updateTable();return}
 if(b.hasAttribute('data-expand')){const j=Number(b.dataset.expand);selectedTask=selectedTask===j?null:j;render();$('[data-expand="'+j+'"]')?.focus({preventScroll:true});return}
 if(b.hasAttribute('data-worksheet')){worksheet(Number(b.dataset.worksheet));return}
 if(b.hasAttribute('data-addjob')){showJob();return}
 if(b.hasAttribute('data-editjob')){showJob(b.dataset.editjob);return}
 if(b.hasAttribute('data-deletejob')){const id=b.dataset.deletejob;confirmAction('Delete this opportunity and its notes? This cannot be undone.',()=>{state.jobs=state.jobs.filter(x=>x.id!==id);save();render();toast('Opportunity deleted.')});return}
 if(b.hasAttribute('data-exportcsv')){downloadCSV();return}
 if(b.hasAttribute('data-saveprofile')){state.name=clean($('#profileName').value,60).trim();save();toast('Profile saved.');return}
 if(b.hasAttribute('data-backup')){download('JME-career-backup-'+today()+'.json',JSON.stringify(state,null,2),'application/json');toast('Backup downloaded.');return}
 if(b.hasAttribute('data-import')){$('#importFile').click();return}
 if(b.hasAttribute('data-reset')){confirmAction('Reset all checklists, notes, and applications on this device? Export a backup first if you need your records.',()=>{state=empty();save();route('overview');toast('Fresh launch plan ready.')});return}
});
document.addEventListener('input',e=>{
 const t=e.target;if(t.id==='stageNotes'&&typeof active==='number'){state.notes[active]=clean(t.value);save()}
 if(t.hasAttribute('data-tasknotes')&&typeof active==='number'){state.taskNotes[active][Number(t.dataset.tasknotes)]=clean(t.value);save()}
 if(t.id==='jobSearch'){searchText=t.value;jobPage=0;updateTable()}
});
document.addEventListener('change',e=>{
 const t=e.target;if(t.hasAttribute('data-check')&&typeof active==='number'){const i=active,j=Number(t.dataset.check),wasComplete=count(i)===stages[i].tasks.length;state.checks[i][j]=t.checked;save();render();$('[data-check="'+j+'"]')?.focus({preventScroll:true});if(!wasComplete&&count(i)===stages[i].tasks.length)toast('Mission complete! You made real progress. Take a moment to celebrate. ✦');else if(t.checked)toast('One more step forward. Progress, not perfection.');return}
 if(t.id==='jobFilter'){filterStatus=t.value;jobPage=0;updateTable()}
 if(t.id==='jobSort'){sortBy=t.value;jobPage=0;updateTable()}
});
$('#jobForm').addEventListener('submit',e=>{e.preventDefault();const f=e.currentTarget,d=Object.fromEntries(new FormData(f));let job={id:d.id||crypto.randomUUID(),role:clean(d.role,120).trim(),company:clean(d.company,120).trim(),status:statuses.includes(d.status)?d.status:'Saved',contact:clean(d.contact,180),applied:safeDate(d.applied),due:safeDate(d.due),link:safeURL(d.link),next:clean(d.next,240),notes:clean(d.notes)};if(!job.role||!job.company){toast('Enter a job title and company.');return}if(d.link&&!job.link){toast('Use an https or http link.');return}let idx=state.jobs.findIndex(x=>x.id===job.id);if(idx<0){state.jobs.push(job)}else state.jobs[idx]=job;save();$('#jobDialog').close();render();toast('Opportunity saved to your mission log.')});
for(const id of ['closeJob','cancelJob'])$('#'+id).addEventListener('click',()=>$('#jobDialog').close());
$('#closeConfirm').addEventListener('click',closeConfirm);$('#cancelConfirm').addEventListener('click',closeConfirm);$('#yesConfirm').addEventListener('click',()=>{const fn=pendingConfirm;closeConfirm();fn?.()});$('#confirmDialog').addEventListener('cancel',()=>{pendingConfirm=null});
$('#importFile').addEventListener('change',async e=>{let file=e.target.files[0];e.target.value='';if(!file)return;if(file.size>8*1024*1024){toast('Backup file is too large.');return}try{const candidate=sanitize(JSON.parse(await file.text()));confirmAction('Import this backup? It will replace your current workspace on this device.',()=>{state=candidate;save();route('overview');toast('Backup restored.')})}catch{toast('Invalid backup file. Use a Mission Control JSON backup.')}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#sidebar').classList.contains('open'))setMenu(false)});
$('#workspace').addEventListener('click',()=>{if($('#sidebar').classList.contains('open'))setMenu(false)});
render();

window.addEventListener('resize',()=>{if(active==='tracker'&&$('#jobTable'))updateTable()});
