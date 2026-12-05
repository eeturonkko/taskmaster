'use client';
import {useEffect,useRef,useState} from 'react';
import {flushSync} from 'react-dom';

type Props={label:string,index:number,count:number,disabled:boolean,onMove:(target:number)=>void};
type RowSlot={row:HTMLElement,top:number,height:number};
type Drag={
 slots:RowSlot[], origin:number, startY:number, startScroll:number,
 x:number,y:number,target:number,active:boolean,frame:number
};

function measure(handle:HTMLElement):RowSlot[]{
 const parent=handle.closest('[data-order-index]')?.parentElement;
 return Array.from(parent?.querySelectorAll<HTMLElement>(':scope > [data-order-index]')??[],row=>{
  const bounds=row.getBoundingClientRect();
  return {row,top:bounds.top,height:bounds.height};
 });
}

function clear(drag:Drag){
 cancelAnimationFrame(drag.frame);
 for(const {row} of drag.slots){
  delete row.dataset.motion;
  row.style.removeProperty('transform');
 }
}

function paint(drag:Drag){
 const {slots,origin,x,y}=drag;
 const bounds=slots[origin].row.parentElement!.getBoundingClientRect();
 const inside=x>=bounds.left&&x<=bounds.right;
 if(inside){
  const edge=44;
  const speed=y<edge?-Math.min(14,(edge-y)/3):y>innerHeight-edge?Math.min(14,(y-innerHeight+edge)/3):0;
  if(speed)window.scrollBy(0,speed);
 }
 const source=slots[origin];
 const delta=y-drag.startY+scrollY-drag.startScroll;
 const shift=Math.max(slots[0].top-source.top,Math.min(delta,slots.at(-1)!.top+slots.at(-1)!.height-source.height-source.top));
 const edge=source.top+shift+(shift>0?source.height:0);
 let target=origin;
 while(shift<0&&target>0&&edge<=slots[target-1].top+slots[target-1].height/2)target--;
 while(shift>0&&target<slots.length-1&&edge>=slots[target+1].top+slots[target+1].height/2)target++;
 drag.target=inside?target:origin;
 slots.forEach(({row},i)=>{
  const offset=i===origin?shift:i>origin&&i<=drag.target?-source.height:i<origin&&i>=drag.target?source.height:0;
  row.dataset.motion=i===origin?'lifted':'sliding';
  row.style.transform='translateY('+offset+'px)';
 });
 drag.frame=requestAnimationFrame(()=>paint(drag));
}

export function OrderHandle({label,index,count,disabled,onMove}:Props){
 const [expanded,setExpanded]=useState(false);
 const handle=useRef<HTMLButtonElement>(null);
 const drag=useRef<Drag|null>(null);
 const suppressClick=useRef(false);
 useEffect(()=>()=>{if(drag.current)clear(drag.current)},[]);

 function settle(target:number){
  const current=drag.current;
  const slots=current?.slots??measure(handle.current!);
  const from=slots.map(({row})=>row.getBoundingClientRect().top);
  drag.current=null;
  if(current)clear(current);
  flushSync(()=>{
   setExpanded(false);
   if(target!==index)onMove(target);
  });
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  slots.forEach(({row},i)=>{
   const distance=from[i]-row.getBoundingClientRect().top;
   if(Math.abs(distance)>0.5)row.animate([
    {transform:'translateY('+distance+'px)'},{transform:'translateY(0)'}
   ],{duration:190,easing:'cubic-bezier(.2,.8,.2,1)'});
  });
 }
 function cancel(){if(drag.current){if(drag.current.active)settle(index);else{clear(drag.current);drag.current=null}}}

 return <span className="order-control" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setExpanded(false)}}>
  <button ref={handle} type="button" className="grip" aria-label={'Reorder '+label} aria-expanded={expanded}
   title={'Drag to reorder '+label+', or select for move buttons'} disabled={disabled||count<2}
   onClick={()=>{if(!suppressClick.current)setExpanded(!expanded);suppressClick.current=false}}
   onPointerDown={e=>{
    if(!e.isPrimary||e.button!==0)return;
    const slots=measure(e.currentTarget);
    suppressClick.current=false;
    drag.current={slots,origin:index,startY:e.clientY,startScroll:scrollY,x:e.clientX,y:e.clientY,target:index,active:false,frame:0};
    e.currentTarget.setPointerCapture(e.pointerId);
   }}
   onPointerMove={e=>{
    const d=drag.current;
    if(!d)return;
    d.x=e.clientX;d.y=e.clientY;
    if(!d.active&&Math.abs(d.y-d.startY)>=5){d.active=true;setExpanded(false);paint(d)}
   }}
   onPointerUp={e=>{
    const d=drag.current;
    if(d?.active){suppressClick.current=true;d.x=e.clientX;d.y=e.clientY;cancelAnimationFrame(d.frame);paint(d);settle(d.target)}
    else cancel();
   }}
   onPointerCancel={cancel} onLostPointerCapture={cancel}>⠿</button>
  {expanded&&<span className="move-options">
   <button type="button" aria-label={'Move '+label+' up'} disabled={index===0||disabled} onClick={()=>settle(index-1)}>↑</button>
   <button type="button" aria-label={'Move '+label+' down'} disabled={index===count-1||disabled} onClick={()=>settle(index+1)}>↓</button>
  </span>}
 </span>
}
