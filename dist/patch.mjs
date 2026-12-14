// One unified hunk, bounded to three lines of context around the change.
export function patch(path, before, after) {
  if (!/^[a-zA-Z0-9_-][a-zA-Z0-9_./-]*$/.test(path) || path.includes('..') || path.includes('//') || path.includes('/.')) throw Error('Enter a repository-relative file path.');
  if (!before || before===after) throw Error('There is no change to download.');
  const lines = s=>s.match(/[^\n]*\n|[^\n]+$/g) || [];
  const a=lines(before),b=lines(after);
  let i=0,j=0;
  while(i<a.length && a[i]===b[i]) i++;
  while(j<a.length-i && j<b.length-i && a.at(-1-j)===b.at(-1-j)) j++;
  const start=Math.max(0,i-3),end=Math.max(0,j-3);
  let result='diff --git a/'+path+' b/'+path+'\n--- a/'+path+'\n+++ b/'+path+'\n';
  result+='@@ -'+(start+1)+','+(a.length-start-end)+' +'+(start+1)+','+(b.length-start-end)+' @@\n';
  const group=(prefix,items)=>items.forEach(s=>{ result+=prefix+s+(s.endsWith('\n')?'':'\n\\ No newline at end of file\n'); });
  group(' ',a.slice(start,i));
  group('-',a.slice(i,a.length-j));
  group('+',b.slice(i,b.length-j));
  group(' ',a.slice(a.length-j,a.length-end));
  return result;
}
