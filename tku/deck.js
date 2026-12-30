'use strict';
const $ = id => document.getElementById(id);
const slides = [...$('slides').children];
const tour = $('tour');
const buttons = slides.map((s,i) => {
  const btn=document.createElement('button');
  const label='第 '+(i+1)+' 頁，'+s.querySelector('h1,h2').textContent;
  btn.setAttribute('aria-label', label);
  btn.title=label;
  btn.onclick=()=>go(i);
  $('pages').append(btn);
  return btn;
});
let current=-1;
function go(index,update=true){
  const to=Math.max(0,Math.min(slides.length-1,index));
  if(current===to) return;
  current=to;
  slides.forEach((el,i)=>{
    el.hidden = i!==to;
    if(i===to) buttons[i].setAttribute('aria-current','page');
    else buttons[i].removeAttribute('aria-current');
  });
  slides[to].scrollTop=0;
  $('num').textContent=String(to+1).padStart(2,'0');
  $('prev').disabled=to===0;
  $('next').disabled=to===slides.length-1;
  if(update) history.replaceState(null,'',location.pathname+location.search+(to?'#'+(to+1):''));
}
function dismiss(){
  if(!tour.open)return;
  tour.close();
  $('world').replaceChildren();
}
function enter(){
  if(tour.open)return;
  const scene=document.createElement('iframe');
  scene.title='工學大樓玻璃門廳與淡江校園漫遊';
  scene.allowFullscreen=true;
  scene.src=document.querySelector('.launch').href;
  scene.addEventListener('load',()=>{ if(tour.open)scene.contentWindow.focus() });
  tour.showModal();
  $('world').replaceChildren(scene);
}
function readAddress(){
  const id=location.hash.slice(1);
  if(id==='walk'){
    go(4,false);
    enter();
  }else{
    dismiss();
    go(/^[1-6]$/.test(id)?Number(id)-1:0,false);
  }
}
function closeTour(){
  if(history.state?.fromSlide) history.back();
  else{
    history.replaceState(null,'',location.pathname+location.search+'#5');
    readAddress();
  }
}
$('back').onclick=closeTour;
tour.addEventListener('cancel',e=>{e.preventDefault();closeTour()});
for(const a of document.querySelectorAll('.launch')){
  a.addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!tour.showModal)return;
    e.preventDefault();
    history.pushState({fromSlide:true},'','#walk');
    enter();
  });
}
window.addEventListener('hashchange',readAddress);
window.addEventListener('popstate',readAddress);
$('prev').onclick=()=>go(current-1);
$('next').onclick=()=>go(current+1);
const full=$('fullscreen');
if(document.fullscreenEnabled){
  full.hidden=false;
  full.onclick=async()=>{
    try{
      if(document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{full.hidden=true}
  };
  document.addEventListener('fullscreenchange',()=>{
    const active=!!document.fullscreenElement;
    full.setAttribute('aria-label',active?'離開全螢幕':'全螢幕');
    full.title=full.getAttribute('aria-label')+'（F）';
    full.querySelector('path').setAttribute('d',active?'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5':'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5');
  });
}
document.addEventListener('keydown',e=>{
  if(tour.open||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
  if(e.key===' '&&e.target.closest('button,a'))return;
  switch(e.key){
    case ' ':case 'ArrowRight':case 'PageDown':go(current+1);break;
    case 'ArrowLeft':case 'PageUp':go(current-1);break;
    case 'Home':go(0);break;
    case 'End':go(slides.length-1);break;
    case 'f':case 'F':if(!full.hidden)full.click();break;
    default:if(/^[1-6]$/.test(e.key))go(+e.key-1);else return;
  }
  e.preventDefault();
});
let down;
const board=$('slides');
board.addEventListener('touchstart',e=>{down=e.touches.length===1?e.touches[0]:null},{passive:true});
board.addEventListener('touchcancel',()=>{down=null});
board.addEventListener('touchend',e=>{
  if(!down||e.touches.length||window.visualViewport?.scale>1)return;
  const end=e.changedTouches[0],dx=end.clientX-down.clientX,dy=end.clientY-down.clientY;
  down=null;
  if(Math.abs(dx)>48&&Math.abs(dx)>1.45*Math.abs(dy)){
    if(e.cancelable)e.preventDefault();
    go(current+(dx<0?1:-1));
  }
},{passive:false});
readAddress();
