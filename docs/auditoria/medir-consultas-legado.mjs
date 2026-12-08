import fs from 'node:fs';
const dir = process.argv[2];
function parse(name){const t=fs.readFileSync(dir+'/'+name+'.csv','utf8');const rows=[];let row=[],f='',q=false;for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}else if(c==='"')q=true;else if(c===','){row.push(f);f=''}else if(c==='\n'){row.push(f);rows.push(row);row=[];f=''}else if(c!=='\r')f+=c}const h=rows.shift();return rows.filter(r=>r.length>1).map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]])))}
const T={};for(const n of ['reuniao','reuniao_usuario','reuniao_pilar','indicador_valor','meta_indicador','plano_acao','piap','escalonamento','comentario','dashboard_snapshot'])T[n]=parse(n);
const cnt=(arr,key)=>{const m=new Map();for(const r of arr){const k=key(r);m.set(k,(m.get(k)||0)+1)}return m};
const pres=cnt(T.reuniao_usuario,r=>r.reuniao_id), pil=cnt(T.reuniao_pilar,r=>r.reuniao_id), ind=cnt(T.indicador_valor,r=>r.reuniao_id), pl=cnt(T.plano_acao,r=>r.reuniao_id), pi=cnt(T.piap,r=>r.reuniao_id), esc=cnt(T.escalonamento,r=>r.piap_id);
const com=cnt(T.comentario,r=>r.entidade_tipo+':'+r.entidade_id);
const g=(m,k)=>m.get(String(k))||0;
// resumo
const planosPorReuniao=new Map();for(const p of T.plano_acao){(planosPorReuniao.get(p.reuniao_id)||planosPorReuniao.set(p.reuniao_id,[]).get(p.reuniao_id)).push(p.id)}
const piapsPorReuniao=new Map();for(const p of T.piap){(piapsPorReuniao.get(p.reuniao_id)||piapsPorReuniao.set(p.reuniao_id,[]).get(p.reuniao_id)).push(p.id)}
let tot=0,max=0,maxId=0;const resumo=id=>{let q=1+1+1+g(pres,id)+1+g(pil,id)+1+2*g(ind,id)+1;for(const p of planosPorReuniao.get(String(id))||[])q+=2;q+=1;for(const p of piapsPorReuniao.get(String(id))||[])q+=1;q+=1+g(com,'REUNIAO:'+id);return q};
for(const r of T.reuniao){const q=resumo(r.id);tot+=q;if(q>max){max=q;maxId=r.id}}
console.log('resumo: medio',(tot/T.reuniao.length).toFixed(1),'max',max,'(reuniao',maxId+')','reuniao 1:',resumo(1));
// dashboard
const ivPorDia=cnt(T.indicador_valor,r=>r.planta_id+'|'+r.periodo);
const snapsPorPlanta=new Map();for(const s of T.dashboard_snapshot){(snapsPorPlanta.get(s.planta_id)||snapsPorPlanta.set(s.planta_id,[]).get(s.planta_id)).push(s)}
for(const [p,arr] of [...snapsPorPlanta].sort((a,b)=>a[0]-b[0])){arr.sort((a,b)=>a.periodo<b.periodo?1:a.periodo>b.periodo?-1:b.id-a.id);const top=arr.slice(0,10);let q=3;for(const s of top){q+=1+Math.min(8,ivPorDia.get(p+'|'+s.periodo)||0)}q+=Math.min(3,top.length);process.stdout.write('dash p'+p+'='+q+' ')}
console.log();
// piaps default (12 primeiros)
let qp=1;for(let i=1;i<=12;i++){qp+=3+Math.min(5,g(com,'PIAP:'+i))}console.log('piaps default:',qp);
// escalonamentos default (15 primeiros) - planta consultada so na 1a vez (cache global)
const E=T.escalonamento.slice(0,15);const byId=new Map(T.escalonamento.map(e=>[e.id,e]));let qe=1;const plantas=new Set();
for(const e of E){qe+=1;const pid=T.piap[Number(e.piap_id)-1].planta_id;if(!plantas.has(pid)){plantas.add(pid);qe++}if(e.campo_escalonado_id){qe+=1;let cur=byId.get(e.campo_escalonado_id).campo_escalonado_id,gd=0;while(cur&&gd<3){gd++;qe++;cur=byId.get(cur).campo_escalonado_id}}}
console.log('escalonamentos default (1a chamada):',qe);
// duplicidades
const snapDup=[...cnt(T.dashboard_snapshot,r=>r.planta_id+'|'+r.periodo).values()].filter(v=>v>1).length;
console.log('pares planta+dia com >1 snapshot:',snapDup,'de',cnt(T.dashboard_snapshot,r=>r.planta_id+'|'+r.periodo).size);
const metaG=new Map();for(const m of T.meta_indicador){const k=m.planta_id+'|'+m.indicador_id+'|'+m.periodo;(metaG.get(k)||metaG.set(k,new Set()).get(k)).add(m.tipo_periodo)}
console.log('combinacoes planta+ind+dia com metas de tipo_periodo diferentes:',[...metaG.values()].filter(s=>s.size>1).length,'de',metaG.size);
console.log('dias planta com >8 medicoes:',[...ivPorDia.values()].filter(v=>v>8).length,'de',ivPorDia.size,'max',Math.max(...ivPorDia.values()));
// OEE divergente
const oee=T.indicador_valor.filter(r=>r.indicador_id==='4');let div=0;for(const r of oee){const v=r.override_valor!==''?Number(r.override_valor):Number(r.real);if(v>=75&&v<85)div++}console.log('medicoes OEE com cor divergente (75<=v<85):',div,'de',oee.length);
const ovr=T.indicador_valor.filter(r=>r.override_valor!=='').length;console.log('overrides:',ovr);
console.log('payload contendo contingência:',T.indicador_valor.filter(r=>r.payload.includes('contingência')).length,' sem acento:',T.indicador_valor.filter(r=>r.payload.includes('contingencia')).length);
console.log('status piap:',JSON.stringify(Object.fromEntries(cnt(T.piap,r=>r.status))));
console.log('reunioes por dia/planta max:',Math.max(...cnt(T.reuniao,r=>r.planta_id+'|'+r.data_reuniao).values()));
