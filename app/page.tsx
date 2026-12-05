'use client';
import {OrderHandle} from '../components/order-handle';
import {useEffect,useRef,useState} from 'react';
type Row={key:string,version:string,it:number,qa:number};
type Task={id:number,title:string,version:string|null,key:string|null,done:number};
type Data={project:number,projects:{id:number,name:string}[],versions:string[],plans:{key:string,name:string}[],rows:Row[],tasks:Task[]};
type Modal='project'|'version'|'plan'|'task';
export default function Home(){
 const [data,setData]=useState<Data>({project:1,projects:[],versions:[],plans:[],rows:[],tasks:[]}),[version,V]=useState(''),[tab,T]=useState('Tracker'),[modal,M]=useState<Modal|null>(null),[busy,B]=useState(true),[error,E]=useState('');
 const [taskVersion,TV]=useState(''),[planKey,K]=useState(''),[planName,N]=useState('');
 const dialog=useRef<HTMLDialogElement>(null);
 async function load(preferred='',project=data.project){
 const r=await fetch('/api/workspace?project='+project,{cache:'no-store'});if(!r.ok)throw Error('Could not load the workspace. Refresh to try again.');
 const next:Data=await r.json();setData(next);V(next.versions.includes(preferred)?preferred:next.versions[0]||'');
 const url=new URL(window.location.href);url.searchParams.set('project',String(project));window.history.replaceState(null,'',url);
 }
 useEffect(()=>{load('',Number(new URL(window.location.href).searchParams.get('project'))||1).catch(e=>E(e.message)).finally(()=>B(false))},[]);
 useEffect(()=>{if(modal)dialog.current?.showModal();else dialog.current?.close()},[modal]);
 async function save(payload:Record<string,unknown>,next=''){
 B(true);E('');
 try{const r=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,project:data.project})});
 if(!r.ok)throw Error((await r.json() as {error:string}).error);const result=await r.json() as {project?:number};M(null);await load(result.project?'':next||version,result.project??data.project);}
 catch(e){if(payload.action==='reorder'){setData(data);try{await load(version)}catch{ /* Keep the last confirmed list. */ }}E(e instanceof Error?e.message:'Save failed. Try again.')}finally{B(false)}
 }
 async function switchProject(project:number){
  B(true);E('');
  try{await load('',project)}catch(e){E(e instanceof Error?e.message:'Could not open project.')}finally{B(false)}
 }
 function open(m:Modal){E('');TV('');K('');N('');M(m)}
 function chooseKey(value:string){K(value);const found=data.plans.find(p=>p.key===value.toUpperCase());if(found)N(found.name)}
 const rows=data.rows.filter(r=>r.version===version),total=rows.length*2,done=rows.reduce((n,r)=>n+r.it+r.qa,0);
 const percent=total?Math.round(done/total*100):0;
 const nameFor=(key:string)=>data.plans.find(p=>p.key===key)?.name;
 function orderHandle(list:'plans'|'tasks',index:number,label:string){
  const previous=list==='plans'?rows.map(r=>r.key):data.tasks.map(t=>t.id);
  function move(target:number){
   if(busy||target===index||target<0||target>=previous.length)return;
   const ids:Array<string|number>=[...previous];
   ids.splice(target,0,...ids.splice(index,1));
   if(list==='tasks'){
    const tasks=[...data.tasks];tasks.splice(target,0,...tasks.splice(index,1));setData({...data,tasks});
   }else{
    const ordered=[...rows];ordered.splice(target,0,...ordered.splice(index,1));
    setData({...data,rows:[...data.rows.filter(row=>row.version!==version),...ordered]});
   }
   save({action:'reorder',list,version,previous,ids});
  }
  return <OrderHandle label={label} index={index} count={previous.length} disabled={busy} onMove={move}/>;
 }
 function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));
 if(modal==='project')save({...f,action:'project'});else if(modal==='version')save({...f,action:modal},String(f.version).trim());else if(modal==='plan')save({...f,action:modal,version});else save({...f,action:'task'});}
 return <><header><div className="top"><div className="brand"><span className="logo" aria-hidden="true">✓</span>Test workspace</div><nav aria-label="Workspace">{['Tracker','To-do'].map(t=><button aria-current={tab===t?'page':undefined} className={tab===t?'active':''} key={t} onClick={()=>T(t)}>{t}</button>)}</nav><div className="projects"><label>Project<select value={data.project} disabled={busy} onChange={e=>switchProject(Number(e.target.value))}>{data.projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><button disabled={busy} onClick={()=>open('project')}>＋ New project</button></div></div></header>
 <main>{error&&!modal&&<p role="alert">{error}</p>}
 {tab==='Tracker'?<>
 <section className="heading"><div><h1>Test tracker</h1><p>Track test plans across IT and QA.</p></div><div className="actions"><button disabled={busy} onClick={()=>open('version')}>＋ Add version</button><button className="primary" disabled={busy||!version} onClick={()=>open('plan')}>＋ Add plan</button></div></section>
 <section className="panel"><div className="toolbar"><label className="release">Fix version<select value={version} disabled={busy||!version} onChange={e=>V(e.target.value)}>{!version&&<option value="">No versions</option>}{data.versions.map(v=><option key={v}>{v}</option>)}</select></label>
 <div className="progress"><div><strong>{done} of {total} checks done</strong><span>{percent}%</span></div><div className="progress-track" role="progressbar" aria-label="Release progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><span style={{transform:"scaleX("+percent/100+")"}}/></div></div></div>
 <table><thead><tr><th>Plan key</th><th>Test plan</th><th>IT</th><th>QA</th></tr></thead><tbody>{rows.map((r,index)=><tr key={r.key} data-order-index={index}><td><div className="key-order">{orderHandle('plans',index,r.key)}<code>{r.key}</code></div></td><td>{nameFor(r.key)}</td>{(['it','qa'] as const).map(env=><td key={env}><input type="checkbox" aria-label={r.key+' '+env.toUpperCase()+' tested'} checked={!!r[env]} disabled={busy} onChange={e=>save({action:'check',key:r.key,version,environment:env,done:e.target.checked})}/></td>)}</tr>)}</tbody></table>
 {!rows.length&&<p className="empty">{busy?'Loading…':!version?'Add your first fix version to start tracking test plans.':'No test plans in this version. Add a plan to start testing.'}</p>}
 </section></>:<>
 <section className="heading"><div><h1>To-do</h1><p>Follow up on tests and Jira tickets.</p></div><button className="primary" disabled={busy} onClick={()=>open('task')}>＋ Add task</button></section>
 <section className="panel"><div className="listhead"><h2>Tasks</h2><span>{data.tasks.filter(t=>!t.done).length} open</span></div>{data.tasks.map((t,index)=><div key={t.id} data-order-index={index} className="task">{orderHandle('tasks',index,t.title)}<label className="task-content"><input type="checkbox" checked={!!t.done} disabled={busy} onChange={e=>save({action:'taskCheck',id:t.id,done:e.target.checked})}/><span><span className={t.done?'finished':''}>{t.title}</span>{t.version&&<small>{[t.key,t.version].filter(Boolean).join(' · ')}</small>}</span></label></div>)}{!data.tasks.length&&<p className="empty">{busy?'Loading…':'No tasks yet. Add your first follow-up.'}</p>}</section></>}
 </main><dialog ref={dialog} onCancel={e=>{if(busy)e.preventDefault();else M(null)}} aria-labelledby="modal-heading">{modal&&<form key={modal} onSubmit={submit}><div className="dialoghead"><h2 id="modal-heading">{modal==='project'?'New project':modal==='version'?'Add fix version':modal==='plan'?'Add test plan':'Add task'}</h2><button disabled={busy} type="button" aria-label="Close" onClick={()=>M(null)}>×</button></div>
 {modal==='project'?<label>Project name<input name="name" autoFocus required maxLength={100}/></label>:modal==='version'?<><label>Version<input name="version" placeholder="0.7.0" required maxLength={40} autoFocus/></label><label>Copy plans from<select name="source" defaultValue={version}><option value="">Start empty</option>{data.versions.map(v=><option key={v}>{v}</option>)}</select></label><p>IT and QA start unchecked.</p></>:modal==='plan'?<><label>Plan key<input name="key" list="known-plans" value={planKey} onChange={e=>chooseKey(e.target.value)} placeholder="KEY-104" required autoFocus maxLength={50}/><datalist id="known-plans">{data.plans.filter(p=>!rows.some(r=>r.key===p.key)).map(p=><option key={p.key} value={p.key}>{p.name}</option>)}</datalist></label><label>Name<input name="name" placeholder="Session timeout" value={planName} onChange={e=>N(e.target.value)} required maxLength={150}/></label><p>Add to version {version}</p></>:<><label>Task<input name="title" placeholder="Write Robot test for SSO timeout" autoFocus required maxLength={300}/></label><label>Fix version<select name="version" value={taskVersion} onChange={e=>TV(e.target.value)}><option value="">No version</option>{data.versions.map(v=><option key={v}>{v}</option>)}</select></label>{taskVersion&&<label>Test plan<select key={taskVersion} name="key"><option value="">No plan</option>{data.rows.filter(r=>r.version===taskVersion).map(r=><option key={r.key} value={r.key}>{r.key} · {nameFor(r.key)}</option>)}</select></label>}</>}
 {error&&<p role="alert">{error}</p>}<button disabled={busy} className="primary submit">{busy?'Saving…':modal==='project'?'Create project':modal==='version'?'Create version':modal==='plan'?'Add plan':'Add task'}</button></form>}</dialog></>
}
