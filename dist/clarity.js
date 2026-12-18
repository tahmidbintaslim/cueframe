'use strict';
// Microsoft Clarity, only after the visitor agrees. site/build.mjs adds this script
// (with data-id) only to production builds where CLARITY_PROJECT_ID is set.
(() => {
 const id=document.currentScript?.dataset.id;
 if(!id || window.self!==window.top) return;
 const KEY='cf-analytics';
 let loaded=false;
 const load=()=>{
   if(loaded)return;
   loaded=true;
   window.clarity=window.clarity||function(){(window.clarity.q=window.clarity.q||[]).push(arguments);};
   const s=document.createElement('script');
   s.async=true;
   s.src='https://www.clarity.ms/tag/'+encodeURIComponent(id);
   document.head.appendChild(s);
   window.clarity('consent');
 };
 const ask=()=>{
   if(document.getElementById('consent-bar')) return;
   const bar=document.createElement('section');
   bar.id='consent-bar';
   bar.setAttribute('aria-label','Analytics choice');
   bar.innerHTML='<p>Can we use Microsoft Clarity to see how people use this site? It records clicks and scrolls, not your recordings. <a href="/privacy#analytics">Details</a></p><div><button type="button" data-v="no">No thanks</button><button type="button" data-v="yes" class="primary">Allow</button></div>';
   bar.addEventListener('click',e=>{
     const v=e.target.closest('button')?.dataset.v;
     if(!v) return;
     try{localStorage.setItem(KEY,v);}catch{}
     bar.remove();
     if(v==='yes') load();
     else if(loaded){window.clarity('consent',false);location.reload();}
   });
   document.body.appendChild(bar);
 };
 let choice=null;
 try{choice=localStorage.getItem(KEY);}catch{}
 const start=()=>{ if(choice==='yes') load(); else if(choice!=='no') ask(); };
 if(document.readyState==='loading') addEventListener('DOMContentLoaded',start); else start();
 // The privacy page's "Change analytics choice" button reopens the question.
 addEventListener('click',e=>{
   if(!e.target.closest('#analytics-choice')) return;
   try{localStorage.removeItem(KEY);}catch{}
   ask();
 });
 document.documentElement.classList.add('has-analytics');
})();
