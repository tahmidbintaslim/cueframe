const {chromium,firefox,webkit}=require('playwright');
module.exports=async function launch(){
 if(process.env.QA_BROWSER==='webkit')return webkit.launch({executablePath:process.env.WEBKIT_PATH});
 if(process.env.QA_BROWSER==='firefox')return firefox.launch();
 return chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
};
