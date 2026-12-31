/*
 * Anbieterkonto: Das Kursformular (erstellen, bearbeiten, kopieren) als Fenster über der Seite.
 *
 * anbieter-account.js blendet wie bisher nur [data-course-editor] ein und aus. Diese Datei öffnet
 * und schliesst dazu das umgebende <dialog>, fragt bei ungespeicherten Änderungen nach und zeigt
 * Fehler beim Speichern im Fenster, weil die Statuszeile der Seite dahinter liegt.
 */
(()=>{
'use strict';
const dialog=document.querySelector('[data-course-dialog]');
const editor=dialog?.querySelector('[data-course-editor]'),form=editor?.querySelector('form');
if(!form)return;
const errorBox=dialog.querySelector('[data-course-dialog-error]');
const status=document.querySelector('[data-provider-status]');
const calendar=()=>form.elements.namedItem('starts_at')?._flatpickr;
const root=document.documentElement;
let before=null,touched=false;
form.addEventListener('input',()=>{touched=true;},true);

const snapshot=()=>JSON.stringify([...new FormData(form)].filter(([,value])=>typeof value==='string'));

function open(){
 if(dialog.open)return;
 root.style.setProperty('--sponti-scrollbar',Math.max(0,window.innerWidth-root.clientWidth)+'px');
 root.classList.add('sponti-course-dialog-open');
 errorBox.hidden=true;
 dialog.showModal();
 dialog.scrollTop=0;
 before=snapshot();touched=false;
 // Die Wiederholung wird einen Moment später zurückgesetzt (sponti-course-series.js).
 setTimeout(()=>{if(!touched)before=snapshot();},0);
}
function close(){
 calendar()?.close();
 root.classList.remove('sponti-course-dialog-open');
 if(dialog.open)dialog.close();
}
function requestClose(){
 if(before!==null&&snapshot()!==before&&!window.confirm('Änderungen verwerfen?\n\nDeine Angaben sind noch nicht gespeichert.'))return;
 editor.hidden=true;
}

new MutationObserver(()=>editor.hidden?close():open()).observe(editor,{attributes:true,attributeFilter:['hidden']});
dialog.querySelectorAll('[data-close-course]').forEach(button=>button.addEventListener('click',requestClose));
// Klick neben das Fenster. mousedown, damit das Markieren von Text bis über den Rand nicht schliesst.
dialog.addEventListener('mousedown',event=>{
 if(event.target!==dialog)return;
 const box=dialog.getBoundingClientRect();
 if(event.clientX>=box.left&&event.clientX<=box.right&&event.clientY>=box.top&&event.clientY<=box.bottom)return;
 event.preventDefault();
 requestClose();
});
// Escape. Auch die Dateiauswahl löst «cancel» aus, das betrifft das Fenster nicht.
dialog.addEventListener('cancel',event=>{
 if(event.target!==dialog)return;
 event.preventDefault();
 if(calendar()?.isOpen)calendar().close();else requestClose();
});
// Falls der Browser das Fenster selbst schliesst.
dialog.addEventListener('close',()=>{editor.hidden=true;});

if(status)new MutationObserver(()=>{
 const failed=dialog.open&&status.classList.contains('is-error')&&!status.hidden&&!!status.textContent.trim();
 errorBox.hidden=!failed;
 if(!failed)return;
 if(errorBox.textContent!==status.textContent)errorBox.textContent=status.textContent;
 errorBox.scrollIntoView({block:'nearest'});
}).observe(status,{attributes:true,attributeFilter:['class','hidden'],childList:true,characterData:true,subtree:true});
})();
