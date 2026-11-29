/* pt-save:start. Shared: saving a file: through Claude when the page runs inside it, otherwise as a download. Edit dev/shared/pt-save.js, then run `python3 dev/build.py stamp`. */
async function saveFile(blob,filename){
  if(DL){try{await DL.save({filename,data:blob});return'Saved.';}catch(err){const c=err&&err.code;if(c==='declined')return'Not saved.';if(c==='rate_limited')return'A save prompt is already open.';if(c==='too_large')return'That file is too big to save here. Try JPG.';
    if(!topLevel)return'Saving isn’t available here.';}}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;document.body.append(a);a.click();a.remove();return'Saved to your downloads.';}
/* pt-save:end */
