'use strict';
// Microsoft Clarity, loaded once the page is idle. site/build.mjs adds this script
// (with data-id) only to production builds where CLARITY_PROJECT_ID is set.
(() => {
 const id=document.currentScript?.dataset.id;
 if(!id) return;
 const load=()=>{
   window.clarity=window.clarity||function(){(window.clarity.q=window.clarity.q||[]).push(arguments);};
   const s=document.createElement('script');
   s.async=true;
   s.src='https://www.clarity.ms/tag/'+encodeURIComponent(id);
   document.head.appendChild(s);
 };
 if('requestIdleCallback' in window) requestIdleCallback(load,{timeout:4000});
 else addEventListener('load',()=>setTimeout(load,1));
})();
