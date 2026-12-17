
(function () {
  "use strict";

  const data = window.schoolData;
  if (!data || !data.students || !data.schedules) {
    console.error("Učitelský portál: školní data nebyla načtena.");
    return;
  }

  const $ = selector => document.querySelector(selector);
  const STORAGE_KEY = "school_teacher_records_v1";
  const DAYS = data.days;
  const PERIODS = data.periods;

  let selectedLesson = null;

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function readRecords() {
    try {
      const records = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(records) ? records : [];
    } catch {
      return [];
    }
  }

  function saveRecords(records) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  }

  function dateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function parseDate(value) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
  }

  function addDays(date, amount) {
    const result = new Date(date);
    result.setDate(result.getDate() + amount);
    return result;
  }

  function mondayOf(date) {
    const result = new Date(date);
    const day = result.getDay();
    result.setDate(result.getDate() - (day === 0 ? 6 : day - 1));
    result.setHours(0, 0, 0, 0);
    return result;
  }

  function formatDate(value) {
    return parseDate(value).toLocaleDateString("cs-CZ", {
      day: "numeric",
      month: "numeric",
      year: "numeric"
    });
  }

  function dayName(date) {
    const index = date.getDay();
    return DAYS[index - 1] || null;
  }

  function getItems(classId, day, period) {
    const value = data.schedules[classId]?.[day]?.[period];
    if (!value) return [];
    return Array.isArray(value) ? value : [value];
  }

  function getTeacherCode() {
    return $("#teacherSelect").value;
  }

  function getLessonKey(lesson) {
    return [
      lesson.date,
      lesson.classId,
      lesson.period,
      lesson.groupIndex,
      lesson.teacherCode
    ].join("|");
  }

  function fillTeacherSelect() {
    const select = $("#teacherSelect");

    select.innerHTML =
      '<option value="">Vyber učitele</option>' +
      Object.entries(data.teacherNames)
        .sort((a, b) => a[1].localeCompare(b[1], "cs"))
        .map(([code, name]) =>
          `<option value="${escapeHtml(code)}">${escapeHtml(name)}</option>`
        )
        .join("");
  }

  function getStudents(lesson) {
    let students = [...(data.students[lesson.classId] || [])];

    const items = getItems(
      lesson.classId,
      lesson.day,
      lesson.period
    );

    const isSplit = items.length > 1;
    const group = isSplit
      ? (lesson.groupIndex === 0 ? "A" : "B")
      : null;

    if (lesson.shortSubject === "Tv") {
      const gender =
        lesson.teacherCode === "NEZD" ? "kluci" :
        lesson.teacherCode === "BALU" ? "holky" : null;

      if (gender) {
        students = students.filter(student => student.gender === gender);
      }
    } else if (group) {
      students = students.filter(student => student.group === group);
    }

    if (lesson.shortSubject === "PnP") {
      if (lesson.classId === "7") {
        const allowed = data.enrollment?.pnp7 || [];
        students = students.filter(student =>
          allowed.includes(student.name)
        );
      }

      if (lesson.classId === "9") {
        const allowed =
          data.enrollment?.pnp9ByGroup?.[group] || [];

        students = students.filter(student =>
          allowed.includes(student.name)
        );
      }
    }

    if (lesson.shortSubject === "sAj" && lesson.classId === "9") {
      const allowed = data.enrollment?.englishSeminar9 || [];
      students = students.filter(student =>
        allowed.includes(student.name)
      );
    }

    return students;
  }

  function getTeacherLessons(teacherCode, date) {
    const day = dayName(date);
    if (!day) return [];

    const dateValue = dateString(date);
    const lessons = [];

    data.classes.forEach(classId => {
      PERIODS.forEach(period => {
        const items = getItems(classId, day, period);

        items.forEach((item, index) => {
          if (item.shortTeacher !== teacherCode) return;

          lessons.push({
            date: dateValue,
            day,
            classId,
            period,
            groupIndex: index,
            subject: item.subject,
            shortSubject: item.shortSubject,
            room: item.room || "",
            teacherCode,
            teacherName: data.teacherNames[teacherCode]
          });
        });
      });
    });

    return lessons;
  }

  function renderWeek() {
    const teacherCode = getTeacherCode();
    const container = $("#teacherWeek");

    if (!teacherCode) {
      container.innerHTML =
        '<p class="empty-state">Nejprve vyber učitele.</p>';
      return;
    }

    const selectedDate = $("#teacherWeekDate").value;
    if (!selectedDate) return;

    const monday = mondayOf(parseDate(selectedDate));
    let html = "";

    for (let dayIndex = 0; dayIndex < 5; dayIndex++) {
      const date = addDays(monday, dayIndex);
      const dateValue = dateString(date);
      const day = DAYS[dayIndex];
      const lessons = getTeacherLessons(teacherCode, date);

      html += `
        <div class="teacher-day">
          <div class="teacher-day-heading">
            <strong>${escapeHtml(day)}</strong>
            <span>${formatDate(dateValue)}</span>
          </div>
          <div class="teacher-day-lessons">
      `;

      if (!lessons.length) {
        html += '<p class="teacher-no-lessons">Žádné hodiny</p>';
      } else {
        lessons.sort((a, b) =>
          PERIODS.indexOf(a.period) - PERIODS.indexOf(b.period) ||
          a.classId.localeCompare(b.classId)
        );

        lessons.forEach(lesson => {
          const key = getLessonKey(lesson);
          const saved = readRecords().find(record => record.key === key);

          const groupLabel =
            getItems(lesson.classId, lesson.day, lesson.period).length > 1
              ? (lesson.shortSubject === "Tv"
                  ? (lesson.teacherCode === "NEZD" ? "Kluci" : "Holky")
                  : `Skupina ${lesson.groupIndex === 0 ? "A" : "B"}`)
              : "";

          html += `
            <button type="button"
              class="teacher-lesson ${saved ? "has-record" : ""}"
              data-teacher-lesson="${escapeHtml(key)}">
              <span class="teacher-period">${escapeHtml(lesson.period)}.</span>
              <span class="teacher-lesson-main">
                <strong>${escapeHtml(lesson.subject)}</strong>
                <small>${escapeHtml(lesson.classId)}. třída
                  ${groupLabel ? " · " + escapeHtml(groupLabel) : ""}
                  ${lesson.room ? " · " + escapeHtml(lesson.room) : ""}
                </small>
                <small>${saved ? "Záznam uložen" : "Klikni pro zápis"}</small>
              </span>
              <span class="teacher-lesson-arrow">›</span>
            </button>
          `;
        });
      }

      html += `
          </div>
        </div>
      `;
    }

    container.innerHTML = html;
  }

  function openLesson(key) {
    const record = readRecords().find(item => item.key === key);
    const parts = key.split("|");

    const [date, classId, period, groupIndex, teacherCode] = parts;

    const day = dayName(parseDate(date));
    if (!day) return;

    const items = getItems(classId, day, period);
    const lesson = items[Number(groupIndex)];

    if (!lesson || lesson.shortTeacher !== teacherCode) {
      alert("Tuto hodinu se nepodařilo načíst.");
      return;
    }

    selectedLesson = {
      key,
      date,
      classId,
      period,
      groupIndex: Number(groupIndex),
      day,
      teacherCode,
      teacherName: data.teacherNames[teacherCode],
      subject: lesson.subject,
      shortSubject: lesson.shortSubject,
      room: lesson.room || ""
    };

    $("#teacherEditorTitle").textContent =
      `${lesson.subject} – ${classId}. třída`;

    $("#teacherEditorInfo").textContent =
      `${formatDate(date)} · ${day} · ${period}. hodina` +
      (lesson.room ? ` · učebna ${lesson.room}` : "");

    $("#teacherTopic").value = record?.topic || "";

    const attendance = record?.attendance || {};
    const students = getStudents(selectedLesson);

    $("#teacherStudents").innerHTML = students.map(student => {
      const status = attendance[student.id] || "";

      return `
        <div class="teacher-student">
          <span>${escapeHtml(student.name)}</span>
          <select data-attendance="${escapeHtml(student.id)}">
            <option value="" ${status === "" ? "selected" : ""}>
              Nevyplněno
            </option>
            <option value="present" ${status === "present" ? "selected" : ""}>
              Přítomen
            </option>
            <option value="absent" ${status === "absent" ? "selected" : ""}>
              Nepřítomen
            </option>
            <option value="late" ${status === "late" ? "selected" : ""}>
              Pozdní příchod
            </option>
          </select>
        </div>
      `;
    }).join("") || '<p class="empty-state">V této hodině nejsou žádní žáci.</p>';

    $("#teacherSaveMessage").textContent = "";
    $("#teacherEditor").classList.remove("hidden");

    $("#teacherEditor").scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  function saveLesson() {
    if (!selectedLesson) return;

    const attendance = {};

    document.querySelectorAll("[data-attendance]").forEach(select => {
      attendance[select.dataset.attendance] = select.value;
    });

    const records = readRecords();
    const existingIndex = records.findIndex(
      record => record.key === selectedLesson.key
    );

    const record = {
      ...selectedLesson,
      topic: $("#teacherTopic").value.trim(),
      attendance,
      updatedAt: new Date().toISOString()
    };

    if (existingIndex >= 0) {
      records[existingIndex] = record;
    } else {
      records.push(record);
    }

    try {
      saveRecords(records);
      $("#teacherSaveMessage").textContent = "Záznam byl uložen.";
      renderWeek();
    } catch (error) {
      console.error(error);
      alert("Záznam se nepodařilo uložit. Zkontroluj místo v prohlížeči.");
    }
  }

  function setAllPresent() {
    document.querySelectorAll("[data-attendance]").forEach(select => {
      select.value = "present";
    });
  }

  function initialize() {
    const today = new Date();

    $("#teacherWeekDate").value = dateString(today);

    fillTeacherSelect();

    $("#teacherSelect").addEventListener("change", renderWeek);
    $("#teacherWeekDate").addEventListener("change", renderWeek);

    $("#teacherWeek").addEventListener("click", event => {
      const button = event.target.closest("[data-teacher-lesson]");
      if (!button) return;
      openLesson(button.dataset.teacherLesson);
    });

    $("#teacherSave").addEventListener("click", saveLesson);
    $("#teacherAllPresent").addEventListener("click", setAllPresent);

    $("#teacherClose").addEventListener("click", () => {
      $("#teacherEditor").classList.add("hidden");
      selectedLesson = null;
    });

    const teacherNav = document.querySelector(
      '.nav-button[data-page="teacher"]'
    );

    if (teacherNav) {
      teacherNav.addEventListener("click", renderWeek);
    }
  }

  initialize();
})();
