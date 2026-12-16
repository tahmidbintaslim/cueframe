const {chromium,firefox,webkit}=require('playwright');
const {existsSync}=require('node:fs');
function launchChromium(extraArgs=[]){
 const executablePath=process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
 return chromium.launch({executablePath,args:extraArgs});
}
module.exports=async function launch(){
 if(process.env.QA_BROWSER==='webkit')return webkit.launch({executablePath:process.env.WEBKIT_PATH});
 if(process.env.QA_BROWSER==='firefox')return firefox.launch();
 return launchChromium();
};
module.exports.chromium=launchChromium;
