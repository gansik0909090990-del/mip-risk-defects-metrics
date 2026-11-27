'use strict';
const $ = id => document.getElementById(id);
const els = sel => [...document.querySelectorAll(sel)];
const rows = [];
function note(msg) {
  rows.push('['+String(rows.length+1).padStart(2,'0')+'] '+msg);
  $('log').textContent=rows.join('\n\n');
}
function text(id,value){$(id).textContent=value;}
function cap(value){return String(value).slice(0,4000);}
function download(name, content, type='text/plain') {
  const url=URL.createObjectURL(new Blob([content],{type:type+';charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=name;
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('export').addEventListener('click',()=> {
  const hdr = [document.title,'Автор и группа: '+cap($('student').value),''];
  const fields=els('[data-report]').map(e=>e.dataset.report+'\n'+cap(e.value));
  download('Мой_отчёт.txt',hdr.concat(fields,['','Протокол стенда:',rows.join('\n\n')]).join('\n\n'));
});
