import {readFile,writeFile,copyFile} from 'node:fs/promises';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Mic, ShieldCheck, Timer, CodeXml} from 'lucide-react';

const icons={Mic, ShieldCheck, Timer, CodeXml};

// Clarity only on production builds with a valid id; otherwise no tag at all.
const clarityId=process.env.VERCEL_ENV==='production' && /^[a-z0-9]+$/i.test(process.env.CLARITY_PROJECT_ID||'') ? process.env.CLARITY_PROJECT_ID : '';
const clarity=clarityId ? '\n  <script defer src="/clarity.js" data-id="'+clarityId+'"></script>' : '';
const files=['features','examples','docs','github','help','privacy','terms','press','404'];
const titles={
 workspace:['Screen reviews with timestamped feedback','Record your screen and voice, add timestamped notes and export a checklist. Try a checkout review or draft a GitHub issue without signing up.'],
 press:['Press kit','Download Cueframe logos, product screenshots and a social preview card.'],
 features:['Features','See how Cueframe links spoken feedback to screen controls, checklists and Git patches.'],
 examples:['Examples','Try two narrated checkout reviews. Test a shipping total or locate a button in HTML.'],
 docs:['Documentation','Record a clip, add a revision, review the frame and export your checklist.'],
 github:['Patch and pull request guide','Review a proposed change in your code and open an issue or a pull request.'],
 help:['Help','Troubleshoot uploads, playback, matching source files and exporting a review.'],
 terms:['Terms','The short rules for using the free Cueframe demo.'],
 privacy:['Privacy','What stays in your browser and what happens when you send a recording for analysis.'],
 '404':['Page not found','Find your way back to the review workspace.']
};
// Structured data for search engines and AI crawlers.
const ld='\n  <script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@type':'WebApplication',name:'Cueframe',url:'https://cueframe.tahmid.space/',applicationCategory:'DeveloperApplication',operatingSystem:'Web browser',description:titles.workspace[1],offers:{'@type':'Offer',price:'0',priceCurrency:'USD'},author:{'@type':'Person',name:'Tahmid Rafi',url:'https://tahmid.space'},codeRepository:'https://github.com/tahmidbintaslim/cueframe'})+'</script>';
const link=(url,title,key)=>'<a href="'+url+'"'+(url===(key==='workspace'?'/':'/'+key)?' aria-current="page"':'')+'>'+title+'</a>';
const brand='<a href="/" class="brand" aria-label="Cueframe"><picture><source media="(max-width:359px)" srcset="/mark.svg"><img src="/cueframe-reverse.svg" width="139" height="32" alt="Cueframe"></picture></a>';
const film='<svg aria-hidden="true"><use href="/icons.svg#play"/></svg>Watch demo · 47s';
for(const key of ['workspace',...files]){
 const app=key==='workspace';
 const [title,description]=titles[key];
 const nav=[['/','Workspace'],['/examples','Examples'],['/#compare','Compare'],['/docs','Docs'],['/privacy','Privacy']];
 const body=(await readFile(new URL(key+'.html',import.meta.url),'utf8'))
   .replace(/<!-- icon:(\w+) -->/g,(_,name)=>renderToStaticMarkup(createElement(icons[name],{'aria-hidden':true})));
 const html=`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} · Cueframe</title>
  <meta name="description" content="${description}">
  ${key==='404'?'<meta name="robots" content="noindex">':'<link rel="canonical" href="https://cueframe.tahmid.space/'+(app?'':key)+'">'}
  <meta property="og:type" content="website">
  <meta property="og:url" content="https://cueframe.tahmid.space/${app?'':key}">
  <meta property="og:site_name" content="Cueframe">
  <meta property="og:title" content="${app?'Cueframe · Every edit has a timestamp.':title+' · Cueframe'}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="https://cueframe.tahmid.space/social-preview.png?v=2">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Cueframe button review with a playable example and a timestamped edit.">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#101019">
  <link rel="icon" href="/mark.svg">
  <link rel="stylesheet" href="/style.css">${app?'\n  <link rel="preload" as="font" href="/inter.woff2" type="font/woff2" crossorigin><link rel="preload" as="image" href="/feedback.webp">':''}
  ${app?'<link rel="stylesheet" href="/review.css"><script defer src="/wave.js"></script><script defer src="/home.js"></script><script type="module" src="/app.js"></script><script type="module" src="/showcase.js"></script>':''}
  <link rel="stylesheet" href="/site.css">${app?'\n  <link rel="stylesheet" href="/home.css">':''}
  <script defer src="/site.js"></script>${clarity}${app?ld:''}
</head>
<body class="${app?'workspace-page':'reading-page'}">
<a class="skip" href="#${app?'review':'content'}">Skip to content</a>
<header class="site-header">
  <nav class="wrap" aria-label="Main navigation">
    ${brand}
    <div class="site-pages" id="pages">${nav.filter(([u])=>!app||u!=='/').map(([u,t])=>link(u,t,key)).join('')}<a class="mobile-only" href="/#demo">Watch demo · 47s</a><a class="mobile-only" href="/features">Features</a><a class="mobile-only" href="/help">Help</a></div>
    ${app?`<button id="help" title="How it works" aria-label="How it works"><svg><use href="/icons.svg#circle-help"/></svg></button>
    <button id="open" title="Open a video or .cueframe review" class="outlined"><svg><use href="/icons.svg#file-video"/></svg>Open recording</button>
    <a id="trySample" href="#review">Try sample <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 5l14 14M6 19h13V6"/></svg></a>
    <input type="file" hidden id="file" accept="video/mp4,video/webm,video/quicktime,.cueframe">`:
    `<a class="film-link" href="/#demo">${film}</a><a class="cta" href="/">Open workspace</a>`}
    <button id="nav-toggle" aria-controls="pages" aria-expanded="false" aria-label="Menu"><svg viewBox="0 0 24 24"><path d="M3 6h18M3 12h18M3 18h18"/></svg></button>
  </nav>
</header>
${body}
<footer class="end">
  <div class="wrap footer-grid">
    <div>${brand}${app?'<p><a href="https://www.producthunt.com/products/cueframe-2">Cueframe on Product Hunt</a></p>':'<p>Screen reviews with timestamped notes.</p>'}<p>Made by Tahmid Rafi.</p></div>
    <div><h2>Product</h2><a href="/">Workspace</a><a href="/features">Features</a><a href="/examples">Examples</a><a href="/press">Press kit</a><a href="https://github.com/tahmidbintaslim/cueframe">Source on GitHub</a></div>
    <div><h2>Guides</h2><a href="/docs">Documentation</a><a href="/github">Patch and pull request guide</a><a href="/#demo">Watch demo</a></div>
    <div><h2>Support</h2><a href="/help">Help &amp; FAQ</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/docs#limits">Usage limits</a><a href="https://github.com/tahmidbintaslim/cueframe/issues">Contact</a></div>
  </div>
</footer>
</body>
</html>
`;
 await writeFile(new URL('../dist/'+(app?'index':key)+'.html',import.meta.url),html.replace(/^ +$/gm,''));
}
await writeFile(new URL('../dist/sitemap.xml',import.meta.url),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+['',...files.filter(x=>x!=='404')].map(x=>'<url><loc>https://cueframe.tahmid.space/'+x+'</loc></url>').join('')+'</urlset>\n');

// Only loaded after a user starts capture. Keep the package available on static deployments.
const {build}=await import('esbuild');
await build({entryPoints:['site/package-recording.mjs'],outfile:'dist/package-recording.js',bundle:true,
  platform:'browser',format:'esm',minify:true,legalComments:'inline',target:'es2022'});

// The speech worker and its runtime are large, so they are built on deploy and not committed.
await build({entryPoints:['site/transcribe.mjs'],outfile:'dist/transcribe.js',bundle:true,
  platform:'browser',format:'esm',minify:true,legalComments:'inline',target:'es2022'});
for(const ext of ['mjs','wasm'])await copyFile('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.'+ext,'dist/ort-wasm-simd-threaded.'+ext);

await build({entryPoints:['site/showcase.jsx'],outfile:'dist/showcase.js',bundle:true,
  platform:'browser',format:'esm',minify:true,legalComments:'inline',target:'es2022'});
for (const [dir,file,name] of [
  ['@fontsource-variable/inter','inter-latin-wght-normal','inter'],
  ['@fontsource/ibm-plex-mono','ibm-plex-mono-latin-600-normal','plex-mono']
]){
  await copyFile(`node_modules/${dir}/files/${file}.woff2`,`dist/${name}.woff2`);
  await copyFile(`node_modules/${dir}/LICENSE`,`dist/${name}-license.txt`);
}
