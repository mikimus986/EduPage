// ZNÁMKOVÁNÍ – předmětové řádky a zápis omezený na učitele/předmět
(() => {
  "use strict";
  const data = window.schoolData;
  if (!data || !data.students) return;
  const $ = s => document.querySelector(s);
  const STORE = "school_grades_v1";
  const read = () => { try { const v = JSON.parse(localStorage.getItem(STORE) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
  let grades = read();
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"})[c]);
  const makeId = () => crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)+Math.random().toString(36).slice(2);
  const today = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
  const dayFromDate = value => { if(!value) return null; const [y,m,d]=value.split("-").map(Number); const n=new Date(y,m-1,d).getDay(); return n>=1&&n<=5?data.days[n-1]:null; };
  const getItems = (c,d,p) => { const v=data.schedules[c]?.[d]?.[p]; return !v?[]:Array.isArray(v)?v:[v]; };
  const subjectKey = item => item.shortSubject || item.subject;
  const subjectLabel = item => item.subject || item.shortSubject;

  function subjectsFor(teacher,classId) {
    const found=new Map();
    data.days.forEach(day=>data.periods.forEach(period=>getItems(classId,day,period).forEach(item=>{
      if(item.shortTeacher===teacher) found.set(subjectKey(item),subjectLabel(item));
    })));
    return [...found.entries()].sort((a,b)=>a[1].localeCompare(b[1],"cs"));
  }
  function populateSubjects() {
    const teacher=$("#gradeTeacher").value, classId=$("#gradeClass").value, select=$("#gradeSubject");
    const previous=select.value;
    select.innerHTML=subjectsFor(teacher,classId).map(([key,label])=>`<option value="${esc(key)}">${esc(label)}</option>`).join("");
    if([...select.options].some(o=>o.value===previous)) select.value=previous;
    if(!select.options.length) select.innerHTML='<option value="">Tento učitel v této třídě nemá předmět</option>';
    populateLessons();
  }
  function populateLessons() {
    const teacher=$("#gradeTeacher").value, classId=$("#gradeClass").value, subject=$("#gradeSubject").value;
    const day=dayFromDate($("#gradeDate").value), select=$("#gradeLesson");
    select.innerHTML="";
    if(!day){ select.innerHTML='<option value="">Vyber školní den</option>'; populateStudents(); return; }
    let count=0;
    data.periods.forEach(period=>getItems(classId,day,period).forEach((item,index)=>{
      if(item.shortTeacher!==teacher || subjectKey(item)!==subject) return;
      const items=getItems(classId,day,period);
      const option=document.createElement("option"); option.value=`${period}|${index}`;
      option.textContent=`${period}. hodina${items.length>1?` · skupina ${index===0?"A":"B"}`:""}`;
      select.appendChild(option); count++;
    }));
    if(!count) select.innerHTML='<option value="">Tento předmět tento den nemá hodinu</option>';
    populateStudents();
  }
  function populateStudents() {
    const classId=$("#gradeClass").value, lessonValue=$("#gradeLesson").value, container=$("#gradeStudents");
    let group="all";
    if(lessonValue){ const [period,indexText]=lessonValue.split("|"); const items=getItems(classId,dayFromDate($("#gradeDate").value),period); if(items.length>1) group=Number(indexText)===0?"A":"B"; }
    const visible=(data.students[classId]||[]).filter(s=>group==="all"||(s.group||"all")===group);
    container.innerHTML=visible.map(s=>`<label class="grade-student-option"><input type="checkbox" name="gradeStudent" value="${esc(s.id)}"><span>${esc(s.name)}${s.group?` <small>Skupina ${esc(s.group)}</small>`:""}</span></label>`).join("")||'<div class="empty-state">Nejsou dostupní žáci.</div>';
    $("#gradeGroupHint").textContent=group==="all"?"Zobrazeni jsou všichni žáci třídy.":`Zobrazena je pouze stálá skupina ${group}.`;
  }
  const save=()=>localStorage.setItem(STORE,JSON.stringify(grades));

  function renderGradeList() {
    const teacher=$("#gradeFilterTeacher").value, classFilter=$("#gradeFilterClass").value;
    const classes=classFilter==="all"?data.classes:[classFilter], rows=[];
    classes.forEach(classId=>{
      const subjects=new Map();
      data.days.forEach(day=>data.periods.forEach(period=>getItems(classId,day,period).forEach(item=>subjects.set(subjectKey(item),subjectLabel(item)))));
      grades.filter(g=>g.classId===classId).forEach(g=>subjects.set(g.subjectKey||g.subject,g.subject));
      (data.students[classId]||[]).forEach(student=>{
        [...subjects.entries()].sort((a,b)=>a[1].localeCompare(b[1],"cs")).forEach(([key,label])=>{
          const sg=grades.filter(g=>g.classId===classId&&g.studentId===student.id&&(g.subjectKey||g.subject)===key&&(teacher==="all"||g.teacherCode===teacher)).sort((a,b)=>b.date.localeCompare(a.date)||(b.createdAt||"").localeCompare(a.createdAt||""));
          const weight=sg.reduce((s,g)=>s+Number(g.weight||1),0), total=sg.reduce((s,g)=>s+Number(g.grade)*Number(g.weight||1),0);
          const average=weight?(total/weight).toFixed(2).replace(/\.00$/,""):"—";
          const marks=sg.length?sg.map(g=>`<span class="student-grade-chip" title="${esc(g.date)} · ${esc(g.teacherName)} · váha ${esc(g.weight)}"><strong>${esc(g.grade)}</strong><small>${esc(g.date)}</small><button type="button" class="grade-chip-delete" data-grade-delete="${esc(g.id)}" aria-label="Smazat známku" title="Smazat známku">×</button></span>`).join(""):'<span class="no-grades">Zatím bez známek</span>';
          rows.push(`<tr><td><strong>${esc(student.name)}</strong><small class="student-class-label">${esc(classId)}. třída${student.group?` · skupina ${esc(student.group)}`:""}</small></td><td>${esc(label)}</td><td><div class="student-grade-list">${marks}</div></td><td class="student-average"><strong>${average}</strong></td></tr>`);
        });
      });
    });
    $("#gradeList").innerHTML=rows.length?`<div class="student-grade-table-wrap"><table class="student-grade-table"><thead><tr><th>Žák</th><th>Předmět</th><th>Známky</th><th>Průměr z předmětu</th></tr></thead><tbody>${rows.join("")}</tbody></table></div><p class="grade-average-hint">Každý předmět má vlastní řádek. Průměr se počítá pouze ze známek daného předmětu a zohledňuje jejich váhu.</p>`:'<div class="empty-state">V této třídě nejsou žádní žáci.</div>';
  }
  function setup(){
    const teacherOptions=Object.entries(data.teacherNames).map(([code,name])=>`<option value="${esc(code)}">${esc(name)}</option>`).join("");
    $("#gradeTeacher").innerHTML='<option value="">Nejprve vyber sebe</option>'+teacherOptions;
    $("#gradeFilterTeacher").innerHTML='<option value="all">Všichni učitelé</option>'+teacherOptions;
    $("#gradeClass").innerHTML=data.classes.map(c=>`<option value="${esc(c)}">${esc(c)}. třída</option>`).join("");
    $("#gradeFilterClass").innerHTML='<option value="all">Všechny třídy</option>'+data.classes.map(c=>`<option value="${esc(c)}">${esc(c)}. třída</option>`).join("");
    $("#gradeDate").value=today();
    $("#gradeTeacher").addEventListener("change",populateSubjects);
    $("#gradeClass").addEventListener("change",populateSubjects);
    $("#gradeSubject").addEventListener("change",populateLessons);
    $("#gradeDate").addEventListener("change",populateLessons);
    $("#gradeLesson").addEventListener("change",populateStudents);
    $("#gradeForm").addEventListener("submit",event=>{
      event.preventDefault();
      const teacherCode=$("#gradeTeacher").value, subject=$("#gradeSubject").value, lesson=$("#gradeLesson").value;
      const selectedIds=[...document.querySelectorAll('#gradeStudents input[name="gradeStudent"]:checked')].map(i=>i.value);
      if(!teacherCode||!subject||!lesson||!selectedIds.length){alert("Vyber učitele, jeho předmět, hodinu a alespoň jednoho žáka.");return;}
      const [period,indexText]=lesson.split("|"), classId=$("#gradeClass").value, day=dayFromDate($("#gradeDate").value);
      const item=getItems(classId,day,period)[Number(indexText)];
      if(!item||item.shortTeacher!==teacherCode||subjectKey(item)!==subject){alert("Tuto známku nelze zapsat: předmět nepatří vybranému učiteli.");return;}
      const chosen=(data.students[classId]||[]).filter(s=>selectedIds.includes(s.id));
      chosen.forEach(student=>grades.unshift({id:makeId(),date:$("#gradeDate").value,classId,period,subject:item.subject,subjectKey:subject,teacherCode,teacherName:data.teacherNames[teacherCode],studentId:student.id,studentName:student.name,grade:$("#gradeValue").value,weight:$("#gradeWeight").value,note:$("#gradeNote").value.trim(),createdAt:new Date().toISOString()}));
      save(); document.querySelectorAll('#gradeStudents input[name="gradeStudent"]').forEach(i=>i.checked=false); $("#gradeNote").value=""; renderGradeList(); alert(`Známka byla zapsána ${chosen.length} žákům.`);
    });
    $("#gradeFilterTeacher").addEventListener("change",renderGradeList);
    $("#gradeFilterClass").addEventListener("change",renderGradeList);
    $("#gradeList").addEventListener("click",event=>{const b=event.target.closest("[data-grade-delete]");if(!b)return;if(!confirm("Opravdu chceš tuto známku smazat?"))return;grades=grades.filter(g=>g.id!==b.dataset.gradeDelete);save();renderGradeList();});
    populateSubjects(); renderGradeList();
  }
  let initialized=false;
  const nav=document.querySelector('.nav-button[data-page="grades"]');
  if(nav)nav.addEventListener("click",()=>{if(initialized)return;initialized=true;setup();});
})();
