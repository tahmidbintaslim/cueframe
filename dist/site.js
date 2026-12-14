'use strict';
(() => {
 const toggle=document.getElementById('nav-toggle');
 const pages=document.getElementById('pages');
 function menu(open){
   toggle.setAttribute('aria-expanded',String(open));
   pages.classList.toggle('expanded',open);
 }
 toggle.onclick=()=>menu(!pages.classList.contains('expanded'));
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape' && pages.classList.contains('expanded')){menu(false);toggle.focus();}
 });
 document.addEventListener('click',e=>{if(!toggle.contains(e.target)) menu(false);});
 document.addEventListener('focusin',e=>{if(!toggle.contains(e.target)&&!pages.contains(e.target))menu(false);});
 toggle.addEventListener('click',()=>{if(pages.classList.contains('expanded'))pages.querySelector('a').focus();});
 const search=document.querySelector('#query');
 if(search){
   const all=[...document.querySelectorAll('.answers details')];
   const filter=()=>{
     const q=search.value.trim().toLowerCase();
     let hits=0;
     for(const row of all){
       row.hidden=!row.textContent.toLowerCase().includes(q);
       if(!row.hidden) hits++;
     }
     document.getElementById('results').textContent=q?(hits?hits+(hits===1?' answer':' answers'):'No matches. Try “MP4”, “patch” or “limits”.'):'';
   };
   search.addEventListener('input',filter);
   filter();
 }
 for(const el of document.querySelectorAll('.copy-code')){
   el.onclick=async()=>{
     const code=el.parentElement.querySelector('code');
     try {await navigator.clipboard.writeText(code.innerText);el.textContent='Copied';}
     catch {window.getSelection().selectAllChildren(code);el.textContent='Text selected';}
     setTimeout(()=>el.textContent='Copy',2000);
   };
 }
})();
function showAnswer(){
  const found=document.getElementById(location.hash.slice(1));
  if (found?.matches('.answers details')){
    found.open=true;
    found.scrollIntoView();
  }
}
window.addEventListener('hashchange',showAnswer);
showAnswer();
