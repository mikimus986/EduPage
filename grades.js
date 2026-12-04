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

  function populateSubjects() {
    const teacher = $("#gradeTeacher").value;
    const classId = $("#gradeClass").value;
    const day = dayFromDate($("#gradeDate").value);
    const subjectSelect = $("#gradeSubject");
    const previous = subjectSelect.value;
    const subjects = new Set();
    if (day) data.periods.forEach(period => {
      getItems(classId, day, period).forEach(item => {
        if (item.shortTeacher === teacher) subjects.add(item.subject);
      });
    });
    subjectSelect.innerHTML = '<option value="">Vyber předmět</option>' +
      [...subjects].sort((a,b) => a.localeCompare(b, 'cs')).map(subject =>
        `<option value="${esc(subject)}">${esc(subject)}</option>`).join("");
    if (subjects.has(previous)) subjectSelect.value = previous;
    populateLessons();
  }

  function populateLessons() {
    const teacher = $("#gradeTeacher").value;
    const classId = $("#gradeClass").value;
    const day = dayFromDate($("#gradeDate").value);
    const subject = $("#gradeSubject").value;
    const select = $("#gradeLesson");
    select.innerHTML = '<option value="">Vyber hodinu</option>';
    if (!day || !subject) {
      populateStudents();
      return;
    }
    let count = 0;
    data.periods.forEach(period => {
      const items = getItems(classId, day, period);
      items.forEach((item, index) => {
        if (item.shortTeacher !== teacher || item.subject !== subject) return;
        const option = document.createElement("option");
        option.value = `${period}|${index}`;
        const groupText = items.length > 1 ? ` · skupina ${index === 0 ? "A" : "B"}` : "";
        option.textContent = `${period}. hodina${groupText}`;
        select.appendChild(option);
        count++;
      });
    });
    if (!count) select.innerHTML = '<option value="">Pro tento předmět dnes nemáš hodinu</option>';
    populateStudents();
  }

  function populateStudents() {
    const classId = $("#gradeClass").value;
    const lessonValue = $("#gradeLesson").value;
    const container = $("#gradeStudents");
    const students = data.students[classId] || [];
    let group = "all";
    if (lessonValue) {
      const [period, indexText] = lessonValue.split("|");
      const items = getItems(classId, dayFromDate($("#gradeDate").value), period);
      if (items.length > 1) group = Number(indexText) === 0 ? "A" : "B";
    }
    const visible = students.filter(student => group === "all" || (student.group || "all") === group);
    container.innerHTML = visible.map(student => `
      <label class="grade-student-option">
        <input type="checkbox" name="gradeStudent" value="${esc(student.id)}">
        <span>${esc(student.name)}${student.group ? ` <small>Skupina ${esc(student.group)}</small>` : ""}</span>
      </label>
    `).join("") || '<div class="empty-state">Nejsou dostupní žáci.</div>';
    $("#gradeGroupHint").textContent = group === "all"
      ? "Zobrazeni jsou všichni žáci třídy."
      : `Zobrazena je pouze stálá skupina ${group}.`;
  }

  function save() {
    localStorage.setItem(STORE, JSON.stringify(grades));
  }

  function renderGradeList() {
    const teacher = $("#gradeFilterTeacher").value;
    const classFilter = $("#gradeFilterClass").value;
    const filtered = grades.filter(g =>
      (teacher === "all" || g.teacherCode === teacher) &&
      (classFilter === "all" || g.classId === classFilter)
    );
    const classes = classFilter === "all" ? data.classes : [classFilter];
    const rows = [];
    classes.forEach(classId => {
      (data.students[classId] || []).forEach(student => {
        const studentGrades = filtered.filter(g => g.classId === classId && g.studentId === student.id);
        const subjects = [...new Set(studentGrades.map(g => g.subject))]
          .sort((a,b) => a.localeCompare(b, 'cs'));
        if (!subjects.length) return;
        const detailRows = subjects.map(subject => {
          const subjectGrades = studentGrades.filter(g => g.subject === subject)
            .sort((a,b) => a.date.localeCompare(b.date) || (a.createdAt || "").localeCompare(b.createdAt || ""));
          const totalWeight = subjectGrades.reduce((sum,g) => sum + Number(g.weight || 1), 0);
          const weightedTotal = subjectGrades.reduce((sum,g) => sum + Number(g.grade) * Number(g.weight || 1), 0);
          const average = totalWeight ? (weightedTotal / totalWeight).toFixed(2).replace(/\.00$/, "") : "—";
          const marks = subjectGrades.map(g => `
            <span class="student-grade-chip" title="${esc(g.date)} · ${esc(g.teacherName)} · váha ${esc(g.weight)}">
              <strong>${esc(g.grade)}</strong>
              <small>${esc(g.date)}</small>
              <button type="button" class="grade-chip-delete" data-grade-delete="${esc(g.id)}" aria-label="Smazat známku" title="Smazat známku">×</button>
            </span>`).join("");
          return `<div class="student-subject-row"><strong class="student-subject-name">${esc(subject)}</strong><div class="student-grade-list">${marks}</div><div class="student-subject-average">Průměr: <strong>${average}</strong></div></div>`;
        }).join("");
        rows.push(`
          <details class="student-expand-row">
            <summary><span><strong>${esc(student.name)}</strong><small>${esc(classId)}. třída${student.group ? ` · skupina ${esc(student.group)}` : ""}</small></span><span class="student-subject-count">${subjects.length} ${subjects.length === 1 ? "předmět" : subjects.length < 5 ? "předměty" : "předmětů"}</span></summary>
            <div class="student-subject-list">${detailRows}</div>
          </details>`);
      });
    });
    const list = $("#gradeList");
    list.innerHTML = rows.length
      ? `<div class="student-expand-list">${rows.join("")}</div><p class="grade-average-hint">Kliknutím na jméno žáka zobrazíš jeho známky rozdělené podle předmětů. Průměr je počítán podle vah známek.</p>`
      : '<div class="empty-state">Zatím nejsou zapsané žádné známky odpovídající filtru.</div>';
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
      $(sel).addEventListener("change", populateSubjects));
    $("#gradeSubject").addEventListener("change", populateLessons);
    $("#gradeLesson").addEventListener("change", populateStudents);

    $("#gradeForm").addEventListener("submit", event => {
      event.preventDefault();
      const lessonValue = $("#gradeLesson").value;
      const selectedIds = [...document.querySelectorAll('#gradeStudents input[name="gradeStudent"]:checked')]
        .map(input => input.value);
      if (!lessonValue || !selectedIds.length) {
        alert("Vyber hodinu a alespoň jednoho žáka.");
        return;
      }
      const [period, indexText] = lessonValue.split("|");
      const classId = $("#gradeClass").value;
      const day = dayFromDate($("#gradeDate").value);
      const item = getItems(classId, day, period)[Number(indexText)];
      const teacherCode = $("#gradeTeacher").value;
      if (!item) return;

      const selectedStudents = (data.students[classId] || [])
        .filter(student => selectedIds.includes(student.id));
      selectedStudents.forEach(student => {
        grades.unshift({
          id: makeId(),
          date: $("#gradeDate").value,
          classId,
          period,
          subject: item.subject,
          teacherCode,
          teacherName: data.teacherNames[teacherCode],
          studentId: student.id,
          studentName: student.name,
          grade: $("#gradeValue").value,
          weight: $("#gradeWeight").value,
          note: $("#gradeNote").value.trim(),
          createdAt: new Date().toISOString()
        });
      });
      save();
      document.querySelectorAll('#gradeStudents input[name="gradeStudent"]').forEach(input => input.checked = false);
      $("#gradeNote").value = "";
      renderGradeList();
      alert(`Známka byla zapsána ${selectedStudents.length} žákům.`);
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

    populateSubjects();
    renderGradeList();
  }

  let initialized = false;
  function setupOnce() {
    if (initialized) return;
    initialized = true;
    setup();
  }
  const gradesNav = document.querySelector('.nav-button[data-page="grades"]');
  if (gradesNav) gradesNav.addEventListener("click", setupOnce);
})();
