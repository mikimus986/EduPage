(() => {
"use strict";
const data=window.schoolData;if(!data||!data.students)return;
const $=s=>document.querySelector(s), esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
const GKEY="school_grades_v1", EKEY="school_events_v1";
const read=k=>{try{const x=JSON.parse(localStorage.getItem(k)||"[]");return Array.isArray(x)?x:[]}catch{return[]}};
let grades=read(GKEY),events=read(EKEY),initialized=false;
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`};
const dayOf=date=>{if(!date)return null;const [y,m,d]=date.split("-").map(Number),n=new Date(y,m-1,d).getDay();return n>0&&n<6?data.days[n-1]:null};
const items=(c,d,p)=>{const v=data.schedules[c]?.[d]?.[p];return !v?[]:Array.isArray(v)?v:[v]};
const save=()=>localStorage.setItem(GKEY,JSON.stringify(grades));
const saveEvents=()=>localStorage.setItem(EKEY,JSON.stringify(events));
const id=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
function subjectsForTeacher(code){const set=new Set();data.classes.forEach(c=>data.days.forEach(d=>data.periods.forEach(p=>items(c,d,p).forEach(x=>{if(x.shortTeacher===code)set.add(x.subject)}))));return [...set].sort((a,b)=>a.localeCompare(b,"cs"))}
function fillSubjects(select,code,placeholder="Vyber předmět"){const vals=subjectsForTeacher(code);select.innerHTML=`<option value="">${placeholder}</option>`+vals.map(v=>`<option>${esc(v)}</option>`).join("");}
function fillLessons(prefix){
 const teacher=$("#"+prefix+"Teacher").value,subject=$("#"+prefix+"Subject").value,c=$("#"+prefix+"Class").value,date=$("#"+prefix+"Date").value,d=dayOf(date),sel=$("#"+prefix+"Lesson");
 sel.innerHTML='<option value="">Vyber hodinu</option>';if(!d||!subject)return;
 data.periods.forEach(p=>items(c,d,p).forEach((x,i)=>{if(x.shortTeacher!==teacher||x.subject!==subject)return;const o=document.createElement("option");o.value=`${p}|${i}`;o.textContent=`${p}. hodina${items(c,d,p).length>1?` · skupina ${i+1}`:""}`;sel.appendChild(o)}));
 if(sel.options.length===1)sel.innerHTML='<option value="">V tento den nemáš tento předmět</option>';
}
function fillStudents(){
 const c=$("#gradeClass").value,d=dayOf($("#gradeDate").value),teacher=$("#gradeTeacher").value,subject=$("#gradeSubject").value,pick=$("#gradeLesson").value,container=$("#gradeStudents");
 let group=null,gender=null,allowedNames=null,hint="Zobrazeni jsou všichni žáci třídy podle stálého rozdělení skupin.";
 let lesson=null;
 if(pick){const [p,i]=pick.split("|");lesson=items(c,d,p)[Number(i)];
  if(lesson?.shortSubject==="Tv"){
   gender=teacher==="NEZD"?"kluci":teacher==="BALU"?"holky":null;
   hint=gender?`Tělocvik – zobrazeni jsou pouze ${gender}.`:"Vyber učitele tělocviku.";
  }else if(items(c,d,p).length>1){group=Number(i)===0?"A":"B";hint=`Vybrána stálá ${group}. skupina.`;}
  if(lesson?.shortSubject==="PnP"){
   if(c==="7"){
    allowedNames=data.enrollment?.pnp7||[];
    hint="Přípravu na přijímací zkoušky v 7. třídě mají pouze určení žáci.";
   }else if(c==="9"){
    allowedNames=data.enrollment?.pnp9ByGroup?.[group]||[];
    hint=`Příprava na přijímací zkoušky – 9. třída, skupina ${group}: pouze 5 určených žáků.`;
   }
  }
  if(lesson?.shortSubject==="sAj"&&c==="9"){
   allowedNames=data.enrollment?.englishSeminar9||[];
   hint="Seminář anglického jazyka v 9. třídě má pouze 7 určených žáků.";
  }
 }
 const roster=data.students[c]||[];
 const visible=roster.filter(st=>(!group||st.group===group)&&(!gender||st.gender===gender)&&(!allowedNames||allowedNames.includes(st.name)));
 container.innerHTML=visible.map(st=>`<label class="grade-student-option"><input type="checkbox" name="gradeStudent" value="${esc(st.id)}"><span>${esc(st.name)} <small>${esc(st.group=== "A"?"Skupina A":"Skupina B")}${lesson?.shortSubject==="Tv"?` · ${esc(st.gender)}`:""}</small></span></label>`).join("")||'<p class="empty-state">Pro tuto hodinu nejsou žádní zařazení žáci.</p>';
 $("#gradeGroupHint").textContent=hint;
}
function renderGrades(){
 const teacher=$("#gradeFilterTeacher").value,c=$("#gradeFilterClass").value,list=$("#gradeList"),students=[];
 (c==="all"?data.classes:[c]).forEach(cid=>{
  (data.students[cid]||[]).forEach(st=>{
   const own=grades.filter(g=>g.classId===cid&&g.studentId===st.id&&(teacher==="all"||g.teacherCode===teacher));
   const subjects=[...new Set(own.map(g=>g.subject))].sort((a,b)=>a.localeCompare(b,"cs"));
   if(!subjects.length)return;
   const subjectRows=subjects.map(sub=>{
    const gs=own.filter(g=>g.subject===sub).sort((a,b)=>a.date.localeCompare(b.date)||(a.createdAt||"").localeCompare(b.createdAt||""));
    const w=gs.reduce((a,g)=>a+Number(g.weight||1),0),avg=w?gs.reduce((a,g)=>a+Number(g.grade)*Number(g.weight||1),0)/w:null;
    const marks=gs.map(g=>`<span class="student-grade-chip" title="${esc(g.date)} · ${esc(g.teacherName)} · váha ${esc(g.weight)}"><strong>${esc(g.grade)}</strong><small>${esc(g.date)}</small><button type="button" class="grade-chip-delete" data-grade-delete="${esc(g.id)}" aria-label="Smazat známku">×</button></span>`).join("");
    return `<div class="student-subject-row"><strong class="student-subject-name">${esc(sub)}</strong><div class="student-grade-list">${marks}</div><div class="student-subject-average">Průměr:<strong>${avg===null?"—":avg.toFixed(2).replace(/\.00$/," ").trim()}</strong></div></div>`;
   }).join("");
   students.push(`<details class="student-expand-row"><summary><span><strong>${esc(st.name)}</strong><small>${esc(cid)}. třída</small></span><span class="student-subject-count">${subjects.length} ${subjects.length===1?"předmět":subjects.length<5?"předměty":"předmětů"}</span></summary><div class="student-subject-list">${subjectRows}</div></details>`);
  });
 });
 list.innerHTML=students.length?`<div class="student-expand-list">${students.join("")}</div><p class="grade-average-hint">Rozkliknutím žáka zobrazíš známky rozdělené podle předmětů. Průměr zohledňuje váhu známek.</p>`:'<div class="empty-state">Pro zvolený filtr zatím nejsou žádné známky.</div>';
}
function setup(){
 const opts=Object.entries(data.teacherNames).map(([k,v])=>`<option value="${esc(k)}">${esc(v)}</option>`).join("");
 ["#gradeTeacher","#eventTeacher"].forEach(s=>$(s).innerHTML=opts);
 $("#gradeClass").innerHTML=$("#eventClass").innerHTML=data.classes.map(c=>`<option value="${c}">${c}. třída</option>`).join("");
 $("#gradeFilterTeacher").innerHTML='<option value="all">Všichni učitelé</option>'+opts;
 $("#gradeFilterClass").innerHTML='<option value="all">Všechny třídy</option>'+data.classes.map(c=>`<option value="${c}">${c}. třída</option>`).join("");
 $("#gradeDate").value=$("#eventDate").value=today();
 fillSubjects($("#gradeSubject"),$("#gradeTeacher").value);
 fillSubjects($("#eventSubject"),$("#eventTeacher").value);
 ["grade","event"].forEach(prefix=>{
  $("#"+prefix+"Teacher").addEventListener("change",()=>{fillSubjects($("#"+prefix+"Subject"),$("#"+prefix+"Teacher").value);fillLessons(prefix);if(prefix==="grade")fillStudents()});
  ["Subject","Class","Date"].forEach(suffix=>$("#"+prefix+suffix).addEventListener("change",()=>{fillLessons(prefix);if(prefix==="grade")fillStudents()}));
  $("#"+prefix+"Lesson").addEventListener("change",()=>{if(prefix==="grade")fillStudents()});
 });
 $("#gradeForm").addEventListener("submit",e=>{
  e.preventDefault();const pick=$("#gradeLesson").value,selected=[...document.querySelectorAll('#gradeStudents input:checked')].map(x=>x.value);
  if(!pick||!selected.length){alert("Vyber platnou hodinu a alespoň jednoho žáka.");return}
  const [period,index]=pick.split("|"),c=$("#gradeClass").value,d=dayOf($("#gradeDate").value),lesson=items(c,d,period)[Number(index)],code=$("#gradeTeacher").value;
  if(!lesson||lesson.shortTeacher!==code||lesson.subject!==$("#gradeSubject").value){alert("Tento učitel nemá v této hodině vybraný předmět.");return}
  selected.forEach(sid=>{const st=data.students[c].find(s=>s.id===sid);if(!st)return;grades.unshift({id:id(),date:$("#gradeDate").value,classId:c,period,subject:lesson.subject,teacherCode:code,teacherName:data.teacherNames[code],studentId:sid,studentName:st.name,grade:$("#gradeValue").value,weight:$("#gradeWeight").value,note:$("#gradeNote").value.trim(),createdAt:new Date().toISOString()})});
  save();$("#gradeNote").value="";document.querySelectorAll('#gradeStudents input').forEach(x=>x.checked=false);renderGrades();alert(`Známka zapsána ${selected.length} žákům.`);
 });
 $("#eventForm").addEventListener("submit",e=>{
  e.preventDefault();const pick=$("#eventLesson").value;if(!pick){alert("Vyber hodinu, kterou skutečně učíš.");return}
  const [period,index]=pick.split("|"),c=$("#eventClass").value,d=dayOf($("#eventDate").value),lesson=items(c,d,period)[Number(index)],code=$("#eventTeacher").value;
  if(!lesson||lesson.shortTeacher!==code||lesson.subject!==$("#eventSubject").value){alert("Událost lze přidat pouze do vlastní hodiny.");return}
  events.push({id:id(),date:$("#eventDate").value,classId:c,period,title:$("#eventTitle").value.trim(),type:$("#eventType").value,subject:lesson.subject,teacherName:data.teacherNames[code]});
  saveEvents();$("#eventTitle").value="";alert("Událost byla přidána do denního rozvrhu.");
 });
 $("#gradeFilterTeacher").addEventListener("change",renderGrades);$("#gradeFilterClass").addEventListener("change",renderGrades);
 $("#gradeList").addEventListener("click",e=>{const b=e.target.closest("[data-grade-delete]");if(!b)return;if(!confirm("Smazat tuto známku?"))return;grades=grades.filter(g=>g.id!==b.dataset.gradeDelete);save();renderGrades()});
 renderGrades();
}
const nav=document.querySelector('.nav-button[data-page="grades"]');if(nav)nav.addEventListener("click",()=>{if(!initialized){initialized=true;setup()}});
window.schoolEvents=()=>read(EKEY);
})();