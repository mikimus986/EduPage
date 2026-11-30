
// ZNÁMKOVÁNÍ – samostatný modul
(() => {
  "use strict";
  const data = window.schoolData;
  if (!data || !data.students) return;

  const $ = s => document.querySelector(s);
  const STORE = "school_grades_v1";
  const read = () => {
    try {
      const value = JSON.parse(localStorage.getItem(STORE) || "[]");
      return Array.isArray(value) ? value : [];
    } catch { return []; }
  };
  let grades = read();

  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;"
  })[c]);
  const makeId = () => crypto.randomUUID
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2);
  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  };
  const dayFromDate = value => {
    if (!value) return null;
    const [y,m,d] = value.split("-").map(Number);
    const n = new Date(y,m-1,d).getDay();
    return n >= 1 && n <= 5 ? data.days[n-1] : null;
  };
  const getItems = (classId, day, period) => {
    const value = data.schedules[classId]?.[day]?.[period];
    return !value ? [] : Array.isArray(value) ? value : [value];
  };
  const studentGroup = student => student.group || "all";

  function populateLessons() {
    const teacher = $("#gradeTeacher").value;
    const classId = $("#gradeClass").value;
    const date = $("#gradeDate").value;
    const day = dayFromDate(date);
    const select = $("#gradeLesson");
    select.innerHTML = "";
    if (!day) {
      select.innerHTML = '<option value="">Vyber školní den</option>';
      populateStudents();
      return;
    }
    const periods = data.periods;
    let count = 0;
    periods.forEach(period => {
      const items = getItems(classId, day, period);
      items.forEach((item, index) => {
        if (item.shortTeacher !== teacher) return;
        const option = document.createElement("option");
        option.value = `${period}|${index}`;
        const groupText = items.length > 1 ? ` · skupina ${index === 0 ? "A" : "B"}` : "";
        option.textContent = `${period}. hodina – ${item.subject}${groupText}`;
        select.appendChild(option);
        count++;
      });
    });
    if (!count) select.innerHTML = '<option value="">Tento učitel nemá v tento den v této třídě hodinu</option>';
    populateStudents();
  }

  function populateStudents() {
    const classId = $("#gradeClass").value;
    const lessonValue = $("#gradeLesson").value;
    const select = $("#gradeStudent");
    const students = data.students[classId] || [];
    let group = "all";
    if (lessonValue) {
      const [period, indexText] = lessonValue.split("|");
      const items = getItems(classId, dayFromDate($("#gradeDate").value), period);
      if (items.length > 1) group = Number(indexText) === 0 ? "A" : "B";
    }
    const visible = students.filter(student => group === "all" || studentGroup(student) === group);
    select.innerHTML = visible.map(student =>
      `<option value="${esc(student.id)}">${esc(student.name)}${student.group ? ` · skupina ${esc(student.group)}` : ""}</option>`
    ).join("");
    if (!visible.length) select.innerHTML = '<option value="">Nejsou dostupní žáci</option>';
    $("#gradeGroupHint").textContent = group === "all"
      ? "Zobrazeni jsou všichni žáci třídy."
      : `Zobrazena je pouze stálá skupina ${group}.`;
  }

  function save() {
    localStorage.setItem(STORE, JSON.stringify(grades));
  }

  function renderGradeList() {
    const teacher = $("#gradeFilterTeacher").value;
    const classId = $("#gradeFilterClass").value;
    const filtered = grades.filter(g =>
      (teacher === "all" || g.teacherCode === teacher) &&
      (classId === "all" || g.classId === classId)
    ).sort((a,b) => b.date.localeCompare(a.date));
    const list = $("#gradeList");
    if (!filtered.length) {
      list.innerHTML = '<div class="empty-state">Zatím tu nejsou žádné známky.</div>';
      return;
    }
    list.innerHTML = filtered.map(g => `
      <article class="item-card grade-card">
        <div class="item-meta">${esc(g.date)} · ${esc(g.classId)}. třída · ${esc(g.period)}. hodina</div>
        <h4>${esc(g.studentName)} <span class="grade-mark">${esc(g.grade)}</span></h4>
        <p><strong>Předmět:</strong> ${esc(g.subject)} · <strong>Učitel:</strong> ${esc(g.teacherName)}</p>
        <p><strong>Váha:</strong> ${esc(g.weight)}${g.note ? ` · ${esc(g.note)}` : ""}</p>
        <div class="item-actions">
          <button class="danger-button" data-grade-delete="${esc(g.id)}">Smazat známku</button>
        </div>
      </article>
    `).join("");
  }

  function setup() {
    const teacherOptions = Object.entries(data.teacherNames)
      .map(([code,name]) => `<option value="${esc(code)}">${esc(name)}</option>`).join("");
    $("#gradeTeacher").innerHTML = teacherOptions;
    $("#gradeFilterTeacher").innerHTML = '<option value="all">Všichni učitelé</option>' + teacherOptions;
    $("#gradeClass").innerHTML = data.classes.map(c => `<option value="${esc(c)}">${esc(c)}. třída</option>`).join("");
    $("#gradeFilterClass").innerHTML = '<option value="all">Všechny třídy</option>' +
      data.classes.map(c => `<option value="${esc(c)}">${esc(c)}. třída</option>`).join("");
    $("#gradeDate").value = today();

    ["#gradeTeacher", "#gradeClass", "#gradeDate"].forEach(sel =>
      $(sel).addEventListener("change", populateLessons));
    $("#gradeLesson").addEventListener("change", populateStudents);

    $("#gradeForm").addEventListener("submit", event => {
      event.preventDefault();
      const lessonValue = $("#gradeLesson").value;
      const studentId = $("#gradeStudent").value;
      if (!lessonValue || !studentId) {
        alert("Vyber hodinu a žáka.");
        return;
      }
      const [period, indexText] = lessonValue.split("|");
      const classId = $("#gradeClass").value;
      const day = dayFromDate($("#gradeDate").value);
      const item = getItems(classId, day, period)[Number(indexText)];
      const student = (data.students[classId] || []).find(s => s.id === studentId);
      if (!item || !student) return;
      const teacherCode = $("#gradeTeacher").value;
      grades.unshift({
        id: makeId(),
        date: $("#gradeDate").value,
        classId,
        period,
        subject: item.subject,
        teacherCode,
        teacherName: data.teacherNames[teacherCode],
        studentId,
        studentName: student.name,
        grade: $("#gradeValue").value,
        weight: $("#gradeWeight").value,
        note: $("#gradeNote").value.trim(),
        createdAt: new Date().toISOString()
      });
      save();
      $("#gradeNote").value = "";
      renderGradeList();
    });

    $("#gradeFilterTeacher").addEventListener("change", renderGradeList);
    $("#gradeFilterClass").addEventListener("change", renderGradeList);
    $("#gradeList").addEventListener("click", event => {
      const button = event.target.closest("[data-grade-delete]");
      if (!button) return;
      if (!confirm("Opravdu chceš tuto známku smazat?")) return;
      grades = grades.filter(g => g.id !== button.dataset.gradeDelete);
      save();
      renderGradeList();
    });

    populateLessons();
    renderGradeList();
  }

  document.querySelectorAll(".nav-button").forEach(button => {
    button.addEventListener("click", () => {
      if (button.dataset.page === "grades") {
        setupOnce();
      }
    });
  });
  let initialized = false;
  function setupOnce() {
    if (initialized) return;
    initialized = true;
    setup();
  }
  // Při prvním otevření stránky známek se formulář inicializuje.
  const gradesNav = document.querySelector('.nav-button[data-page="grades"]');
  if (gradesNav) gradesNav.addEventListener("click", setupOnce);
})();
