'use strict';
const riskItems={
  K1:'Потеря или двойной учёт корректной записи',
  K2:'Изменение состояния вопреки действию пользователя',
  K3:'Неточная сводка или выгрузка'
};
const checks=[
  ['T01','K1',3,'Граница: создать «B1» со значением 0',{type:'create',code:'B1',num:0},{ok:true,rows:2}],
  ['T02','K1',3,'Неверное число: создать «B1» со значением 101',{type:'create',code:'B1',num:101},{ok:false,rows:1}],
  ['T03','K1',4,'Дубль из-за регистра: создать «a1» при существующей «A1»',{type:'create',code:'a1',num:24},{ok:false,rows:1}],
  ['T04','K1',4,'Дубль из-за пробелов: создать « A1 » при существующей «A1»',{type:'create',code:' A1 ',num:24},{ok:false,rows:1}],
  ['T05','K2',5,'Устаревшая версия: закрыть запись A1 с версией 1 вместо 2',{type:'close',version:1},{ok:false,status:'Открыта',version:2}],
  ['T06','K2',4,'Отменить удаление A1 в окне подтверждения',{type:'remove',confirm:false},{ok:false,rows:1}],
  ['T07','K2',3,'Полный цикл: закрыть A1 с актуальной версией 2',{type:'close',version:2},{ok:true,status:'Закрыта',version:3}],
  ['T08','K3',4,'Включить фильтр «Открыта» на двух записях разных статусов',{type:'filter'},{visible:1,counter:1}],
  ['T09','K3',5,'Выгрузить CSV после сортировки списка B1 → A1',{type:'csv'},{csv:'code,status\nB1,Закрыта\nA1,Открыта'}]
];
const labelMap={ok:'операция принята',rows:'строк после',status:'статус после',version:'версия после',visible:'видимых строк',counter:'счётчик',csv:'выгрузка'};
function execute(op,fresh){
  const records=[{code:'A1',num:30,status:'Открыта',version:2}];
  const row=records[0];
  if(op.type==='create'){
    const clean=s=>s.trim().toUpperCase();
    const candidate=clean(op.code);
    const duplicate=records.some(r=>r.code===(fresh?op.code:candidate));
    if(!candidate||duplicate||!Number.isInteger(op.num)||op.num<0||op.num>100)return {ok:false,rows:records.length};
    records.push({code:candidate,num:op.num,status:'Открыта',version:1});
    return {ok:true,rows:records.length};
  }
  if(op.type==='close'){
    if(op.version===row.version||fresh){row.status='Закрыта';row.version++;}
    return {ok:op.version===2,status:row.status,version:row.version};
  }
  if(op.type==='remove'){
    if(op.confirm)records.pop();
    return {ok:op.confirm,rows:records.length};
  }
  records.push({code:'B1',num:12,status:'Закрыта',version:1});
  if(op.type==='filter'){
    const visible=records.filter(r=>r.status==='Открыта').length;
    return {visible,counter:fresh?records.length:visible};
  }
  if(op.type==='csv'){
    if(fresh)records.reverse();
    return {csv:'code,status\n'+records.map(r=>r.code+','+r.status).join('\n')};
  }
  throw new Error('Неизвестное действие');
}
function riskInput(id,axis){
  return '<select id="'+id+axis+'" aria-label="'+id+' '+axis+'"><option value="">—</option><option>1</option><option>2</option><option>3</option></select>';
}
$('riskRows').innerHTML=Object.entries(riskItems).map(([id,what])=>'<tr><th scope="row">'+id+' · '+what+'</th><td>'+riskInput(id,'P')+'</td><td>'+riskInput(id,'I')+'</td><td id="'+id+'Score">—</td></tr>').join('');
$('checks').insertAdjacentHTML('beforeend',checks.map(([id,risk,cost,title])=>'<label><input type="checkbox" value="'+id+'"> <b>'+id+'</b> · '+title+' <span class="muted">('+risk+', '+cost+' ед.)</span></label>').join(''));
function chosen(){return els('#checks input:checked').map(e=>e.value);}
function cost(ids){return checks.filter(x=>ids.includes(x[0])).reduce((a,c)=>a+c[2],0);}
function scores(){
  return Object.keys(riskItems).map(k=>{
    const p=$ (k+'P').value,i=$(k+'I').value;
    return {id:k,p,i,score:p&&i?p*i:'—'};
  });
}
$('riskRows').addEventListener('change',()=>{for(const x of scores())text(x.id+'Score',x.score);});
$('checks').addEventListener('change',()=>{const n=cost(chosen());text('spent','Выбрано: '+n+' из 18 ед.'+(n>18?' · уберите одну или несколько проверок.':''));});
function asLine(o){return Object.entries(o).map(([k,v])=>labelMap[k]+' = '+(typeof v==='boolean'?(v?'да':'нет'):JSON.stringify(v))).join(' · ');}
$('run').addEventListener('click',()=>{
  const ids=chosen(),c=cost(ids),reason=$('reason').value.trim(),ranking=scores();
  if(!ids.length||c>18||!reason||ranking.some(x=>!x.p||!x.i)){text('result','Для запуска задайте P и I для всех рисков, выберите проверки до 18 ед. и обоснуйте набор.');return;}
  let passed=0,failed=0,blocked=0;
  const fresh=$('build').value==='new',fixture=$('fixture').checked;
  const out=checks.filter(([id])=>ids.includes(id)).map(([id,risk,_,title,op,expect])=>{
    if(op.type==='csv'&&!fixture){blocked++;return id+' · ЗАБЛОКИРОВАН · нет контрольного набора.';}
    const got=execute(op,fresh),ok=Object.keys(expect).every(k=>Object.is(got[k],expect[k]));
    if(ok)passed++;else failed++;
    return id+' · '+(ok?'ПРОЙДЕН':'ПРОВАЛЕН')+' · '+title+'\nОжидание: '+asLine(expect)+'\nФакт: '+asLine(got);
  });
  const totals='Пройдено: '+passed+' · Провалено: '+failed+' · Заблокировано: '+blocked+' · Не выбрано: '+(checks.length-ids.length)+' · Всего в каталоге: '+checks.length;
  const msg='Версия '+(fresh?'2':'1')+' · стоимость '+c+'/18 · данные выгрузки: '+(fixture?'есть':'нет')+'\n'+totals+'\n\n'+out.join('\n\n');
  text('result',msg);note('Оценки P × I: '+ranking.map(x=>x.id+' '+x.p+' × '+x.i+' = '+x.score).join('; ')+'\nОбоснование: '+reason+'\n'+msg);
});
