
// ==========================================
// 1. DATA STORAGE
// ==========================================

const STORAGE_KEY = "attendly-data";

let data = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {
  subjects: [],
  records: [],
  timetable: [],
  semester: "Current Semester"
};

data.subjects ||= [];
data.records ||= [];
data.timetable ||= [];
data.semester ||= "Current Semester";

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

const TARGET = 75;

const today = new Date();

function localDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function monthValue(date = new Date()) {
  return localDate(date).slice(0, 7);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

// ==========================================
// 2. ATTENDANCE CALCULATIONS
// ==========================================

function getStats(subjectId = null, month = null) {

  let records = data.records;

  if (subjectId !== null) {
    records = records.filter(r => r.subjectId === subjectId);
  }

  if (month !== null) {
    records = records.filter(r => r.date.startsWith(month));
  }

  const total = records.length;

  const present = records.filter(
    r => r.status === "Present"
  ).length;

  const absent = total - present;

  const percentage = total === 0
    ? 0
    : (present / total) * 100;

  return {
    total,
    present,
    absent,
    percentage
  };
}


// Calculate how many more classes can be missed
// while staying at or above 75%.

function getBunkLimit(stats) {

  if (stats.total === 0) return 0;

  if (stats.percentage < TARGET) return 0;

  return Math.max(
    0,
    Math.floor(
      (stats.present / (TARGET / 100)) - stats.total + 0.0000001
    )
  );
}


// Calculate how many consecutive classes
// must be attended to reach 75%.

function getClassesNeeded(stats) {

  if (stats.total === 0 || stats.percentage >= TARGET) {
    return 0;
  }

  return Math.ceil(
    ((TARGET / 100) * stats.total - stats.present) /
    (1 - TARGET / 100)
  );
}


function formatPercent(value) {
  return `${value.toFixed(1)}%`;
}


// ==========================================
// 3. PAGE NAVIGATION
// ==========================================

const pageTitles = {
  dashboard: "Dashboard",
  subjects: "My Subjects",
  history: "Attendance History",
  calendar: "Attendance Calendar",
  timetable: "My Timetable",
  reports: "Monthly Reports",
  backup: "Backup & Settings"
};

function showPage(page) {

  document.querySelectorAll(".page").forEach(section => {
    section.classList.remove("active");
  });

  document.getElementById(page).classList.add("active");

  document.querySelectorAll(".nav-btn").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
  });

  document.getElementById("page-title").textContent =
    pageTitles[page];

  renderAll();
}

document.querySelectorAll(".nav-btn").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});


// ==========================================
// 4. ADD SUBJECT
// ==========================================

document.getElementById("subject-form")
  .addEventListener("submit", function(event) {

    event.preventDefault();

    const input = document.getElementById("subject-name");
    const name = input.value.trim();

    if (!name) return;

    const alreadyExists = data.subjects.some(
      subject => subject.name.toLowerCase() === name.toLowerCase()
    );

    if (alreadyExists) {
      alert("This subject already exists!");
      return;
    }

    data.subjects.push({
      id: crypto.randomUUID(),
      name
    });

    saveData();

    input.value = "";

    renderAll();

    alert("Subject added successfully!");
  });


// ==========================================
// 5. EDIT SUBJECT
// ==========================================

function editSubject(id) {

  const subject = data.subjects.find(s => s.id === id);

  if (!subject) return;

  const newName = prompt("Enter new subject name:", subject.name);

  if (!newName || !newName.trim()) return;

  const name = newName.trim();

  const duplicate = data.subjects.some(
    s => s.id !== id && s.name.toLowerCase() === name.toLowerCase()
  );

  if (duplicate) {
    alert("A subject with this name already exists.");
    return;
  }

  subject.name = name;

  saveData();
  renderAll();
}


// ==========================================
// 6. DELETE SUBJECT
// ==========================================

function deleteSubject(id) {

  const subject = data.subjects.find(s => s.id === id);

  if (!subject) return;

  const confirmDelete = confirm(
    `Delete ${subject.name} and all its attendance records?`
  );

  if (!confirmDelete) return;

  data.subjects = data.subjects.filter(s => s.id !== id);

  data.records = data.records.filter(r => r.subjectId !== id);

  data.timetable = data.timetable.filter(
    item => item.subjectId !== id
  );

  saveData();
  renderAll();
}


// ==========================================
// 7. MARK ATTENDANCE
// ==========================================

function markAttendance(subjectId, status) {
    const date = document.getElementById("attendance-date").value;

    if (!date) {
        alert("Please select a date first.");
        return;
    }

    // Count previous lectures for this subject on this date
    const lectureNumber = data.records.filter(record =>
        record.subjectId === subjectId && record.date === date
    ).length + 1;

    // Create a new attendance record for every lecture
    const record = {
        id: Date.now().toString() + Math.random().toString(16).slice(2),
        subjectId: subjectId,
        date: date,
        status: status,
        lectureNumber: lectureNumber
    };

    data.records.push(record);

    saveData();
    renderAll();
}


// ==========================================
// 8. DASHBOARD
// ==========================================

function renderDashboard() {

  const stats = getStats();

  document.getElementById("overall-percent").textContent =
    formatPercent(stats.percentage);

  document.getElementById("total-classes").textContent =
    stats.total;

  document.getElementById("attended-classes").textContent =
    stats.present;

  document.getElementById("total-subjects").textContent =
    data.subjects.length;


  const container = document.getElementById("dashboard-subjects");

  if (data.subjects.length === 0) {

    container.innerHTML =
      `<p class="empty">No subjects added yet. Add your first subject!</p>`;

  } else {

    container.innerHTML = data.subjects.map(subject => {

      const s = getStats(subject.id);

      const percent = s.percentage;

      const low = percent < TARGET ? "low" : "";

      return `
        <div class="subject-card">

          <div class="subject-top">
            <h3>${escapeHTML(subject.name)}</h3>
            <span class="percentage"
              style="color:${percent < TARGET ? "#d65b5b" : "#25834e"}">
              ${formatPercent(percent)}
            </span>
          </div>

          <div class="progress">
            <div class="progress-fill ${low}"
              style="width:${Math.min(percent, 100)}%">
            </div>
          </div>

          <div class="subject-info">
            <span>${s.present}/${s.total} attended</span>
            <span>${s.absent} absent</span>
          </div>

          <p class="subject-info">
            ${
              s.total === 0
                ? "No classes recorded"
                : percent >= TARGET
                  ? `${getBunkLimit(s)} more classes can be missed`
                  : `Attend ${getClassesNeeded(s)} consecutive classes to reach 75%`
            }
          </p>

        </div>
      `;

    }).join("");

  }


  // Each click creates a separate lecture record.
  const quick = document.getElementById("quick-subjects");

  if (data.subjects.length === 0) {
    quick.innerHTML = `<p class="empty">Add subjects to mark attendance.</p>`;
  } else {
    quick.innerHTML = data.subjects.map(subject => {
      const date = document.getElementById("attendance-date").value;
      const todaysRecords = data.records.filter(
        r => r.subjectId === subject.id && r.date === date
      );
      const count = todaysRecords.length;
      const presentCount = todaysRecords.filter(r => r.status === "Present").length;

      return `
        <div class="quick-item">
          <div class="quick-subject-copy">
            <strong>${escapeHTML(subject.name)}</strong>
            <br>
            <small>${count ? `${count} lecture(s) recorded · ${presentCount} present` : "No lectures recorded yet"}</small>
          </div>
          <div class="subject-actions">
            <button class="present-btn"
              onclick="markAttendance('${subject.id}', 'Present')">Present +</button>
            <button class="absent-btn"
              onclick="markAttendance('${subject.id}', 'Absent')">Absent +</button>
          </div>
        </div>
      `;
    }).join("");
  }

}

// 9. SUBJECT MANAGEMENT
// ==========================================

function renderSubjects() {

  const container = document.getElementById("all-subjects");

  if (data.subjects.length === 0) {
    container.innerHTML = `<p class="empty">No subjects added yet.</p>`;
    return;
  }

  container.innerHTML = data.subjects.map(subject => {

    const s = getStats(subject.id);

    const percent = s.percentage;

    return `
      <div class="subject-card">

        <div class="subject-top">
          <h3>${escapeHTML(subject.name)}</h3>
          <span class="percentage">
            ${formatPercent(percent)}
          </span>
        </div>

        <div class="progress">
          <div class="progress-fill ${percent < TARGET ? "low" : ""}"
            style="width:${Math.min(percent, 100)}%">
          </div>
        </div>

        <div class="subject-info">
          <span>${s.present} Present</span>
          <span>${s.absent} Absent</span>
          <span>${s.total} Total</span>
        </div>

        <div class="subject-info">
          <span>
            ${
              s.total === 0
                ? "No classes recorded"
                : percent >= TARGET
                  ? `Safe bunk limit: ${getBunkLimit(s)}`
                  : `Need ${getClassesNeeded(s)} classes to reach 75%`
            }
          </span>
        </div>

        <div class="subject-actions">
          <button class="edit-btn"
            onclick="editSubject('${subject.id}')">
            Edit
          </button>

          <button class="danger-btn"
            onclick="deleteSubject('${subject.id}')">
            Delete
          </button>
        </div>

      </div>
    `;

  }).join("");

}


// ==========================================
// 10. HISTORY
// ==========================================

function renderHistory() {

  const filter = document.getElementById("history-filter");

  const previousValue = filter.value;

  filter.innerHTML =
    `<option value="all">All subjects</option>` +
    data.subjects.map(s =>
      `<option value="${s.id}">${escapeHTML(s.name)}</option>`
    ).join("");

  filter.value = data.subjects.some(s => s.id === previousValue)
    ? previousValue
    : "all";

  const selectedSubject = filter.value;

  const month = document.getElementById("history-month").value;

  let records = [...data.records];

  if (selectedSubject !== "all") {
    records = records.filter(r => r.subjectId === selectedSubject);
  }

  if (month) {
    records = records.filter(r => r.date.startsWith(month));
  }

  records.sort((a, b) =>
    b.date.localeCompare(a.date)
  );

  const tbody = document.getElementById("history-table");

  if (records.length === 0) {
    tbody.innerHTML =
      `<tr><td colspan="4" class="empty">No attendance records found.</td></tr>`;
    return;
  }

  tbody.innerHTML = records.map(record => {

    const subject = data.subjects.find(
      s => s.id === record.subjectId
    );

    if (!subject) return "";

    return `
      <tr>
        <td>${record.date}</td>
        <td>${escapeHTML(subject.name)}</td>
        <td>
          <span class="${record.status === "Present"
            ? "status-present"
            : "status-absent"}">
            ${record.status}
          </span>
        </td>
        <td>
          <button class="danger-btn"
            onclick="deleteRecord('${record.id}')">
            Delete
          </button>
        </td>
      </tr>
    `;

  }).join("");

}


function deleteRecord(id) {

  if (!confirm("Delete this attendance record?")) return;

  data.records = data.records.filter(r => r.id !== id);

  saveData();
  renderAll();
}


// ==========================================
// 11. CALENDAR
// ==========================================

let calendarDate = new Date();
let selectedDate = localDate();

function renderCalendar() {

  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();

  const firstDay = new Date(year, month, 1).getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();

  document.getElementById("calendar-month").textContent =
    calendarDate.toLocaleDateString("en-IN", {
      month: "long",
      year: "numeric"
    });

  const grid = document.getElementById("calendar-grid");

  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  let html = weekdays.map(day =>
    `<div class="day-heading">${day}</div>`
  ).join("");

  for (let i = 0; i < firstDay; i++) {
    html += `<div></div>`;
  }

  for (let day = 1; day <= totalDays; day++) {

    const date =
      `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    const records = data.records.filter(r => r.date === date);

    const present = records.filter(r => r.status === "Present").length;
    const absent = records.filter(r => r.status === "Absent").length;

    const disabled = date > localDate();

    let marker = "";

    if (records.length) {
      marker = `<span class="day-count">
        ${present ? "🟢" : ""} ${absent ? "🔴" : ""}
      </span>`;
    }

    html += `
      <button
        class="calendar-day ${date === selectedDate ? "selected" : ""}"
        ${disabled ? "disabled" : ""}
        onclick="selectCalendarDate('${date}')">

        ${day}
        ${marker}

      </button>
    `;

  }

  grid.innerHTML = html;

  renderCalendarRecords();

}


function selectCalendarDate(date) {

  selectedDate = date;
  renderCalendar();

}


function renderCalendarRecords() {

  const records = data.records.filter(
    r => r.date === selectedDate
  );

  document.getElementById("selected-date-title").textContent =
    `Attendance on ${selectedDate}`;

  const container = document.getElementById("calendar-records");

  if (records.length === 0) {
    container.innerHTML = `<p class="empty">No attendance recorded on this date.</p>`;
    return;
  }

  container.innerHTML = records.map(record => {

    const subject = data.subjects.find(
      s => s.id === record.subjectId
    );

    if (!subject) return "";

    return `
      <div class="record-row">
        <strong>${escapeHTML(subject.name)}</strong>
        <span class="${record.status === "Present"
          ? "status-present"
          : "status-absent"}">
          ${record.status}
        </span>
      </div>
    `;

  }).join("");

}


// ==========================================
// 12. TIMETABLE
// ==========================================

const days = [
  "Monday", "Tuesday", "Wednesday",
  "Thursday", "Friday", "Saturday", "Sunday"
];


function renderTimetableOptions() {

  const select = document.getElementById("timetable-subject");

  select.innerHTML =
    `<option value="">Select subject</option>` +
    data.subjects.map(s =>
      `<option value="${s.id}">${escapeHTML(s.name)}</option>`
    ).join("");

}


document.getElementById("timetable-form")
  .addEventListener("submit", function(event) {

    event.preventDefault();

    const subjectId =
      document.getElementById("timetable-subject").value;

    const day =
      document.getElementById("timetable-day").value;

    const start =
      document.getElementById("class-start").value;

    const end =
      document.getElementById("class-end").value;

    if (!subjectId || !day || !start || !end) return;

    if (start >= end) {
      alert("End time must be after start time.");
      return;
    }

    const conflict = data.timetable.some(item =>
      item.day === day &&
      start < item.end &&
      end > item.start
    );

    if (conflict) {
      alert("This time overlaps with another class!");
      return;
    }

    data.timetable.push({
      id: crypto.randomUUID(),
      subjectId,
      day,
      start,
      end
    });

    saveData();

    this.reset();

    renderAll();

  });


function renderTimetable() {

  const container = document.getElementById("timetable-list");

  let html = "";

  days.forEach(day => {

    const classes = data.timetable
      .filter(item => item.day === day)
      .sort((a, b) => a.start.localeCompare(b.start));

    if (classes.length === 0) return;

    html += `<h3>${day}</h3>`;

    classes.forEach(item => {

      const subject = data.subjects.find(
        s => s.id === item.subjectId
      );

      if (!subject) return;

      html += `
        <div class="timetable-row">

          <div>
            <strong>${escapeHTML(subject.name)}</strong>
            <br>
            <small>${item.start} - ${item.end}</small>
          </div>

          <button class="danger-btn"
            onclick="deleteTimetable('${item.id}')">
            Remove
          </button>

        </div>
      `;

    });

  });

  container.innerHTML = html ||
    `<p class="empty">Your timetable is empty. Add your first class.</p>`;

}


function deleteTimetable(id) {

  data.timetable = data.timetable.filter(
    item => item.id !== id
  );

  saveData();
  renderAll();

}


// ==========================================
// 13. MONTHLY REPORTS
// ==========================================

function renderReports() {

  const month = document.getElementById("report-month").value;

  const stats = getStats(null, month);

  document.getElementById("monthly-percent").textContent =
    formatPercent(stats.percentage);

  document.getElementById("monthly-total").textContent =
    stats.total;

  document.getElementById("monthly-present").textContent =
    stats.present;

  const container = document.getElementById("monthly-subjects");

  if (!month) {
    container.innerHTML = `<p class="empty">Select a month to see your report.</p>`;
    return;
  }

  if (stats.total === 0) {
    container.innerHTML = `<p class="empty">No attendance records for this month.</p>`;
    return;
  }

  container.innerHTML = data.subjects.map(subject => {

    const s = getStats(subject.id, month);

    return `
      <div class="record-row">

        <div>
          <strong>${escapeHTML(subject.name)}</strong>
          <br>
          <small>${s.present}/${s.total} classes attended</small>
        </div>

        <strong style="color:${s.percentage < TARGET ? "#d65b5b" : "#25834e"}">
          ${formatPercent(s.percentage)}
        </strong>

      </div>
    `;

  }).join("");

}



// ==========================================
// BACKUP & SEMESTER SETTINGS
// ==========================================

function exportBackup() {
  const backup = {
    app: "Attendly",
    backupVersion: 1,
    exportedAt: new Date().toISOString(),
    data: data
  };

  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: "application/json"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const safeSemester = (data.semester || "semester")
    .trim().replace(/[^a-z0-9-_]+/gi, "-");

  link.href = url;
  link.download = `attendly-${safeSemester}-backup-${localDate()}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  alert("Backup downloaded. Keep this file somewhere safe.");
}

function saveSemesterName() {
  const input = document.getElementById("semester-name");
  const name = input.value.trim();

  if (!name) {
    alert("Please enter a semester name.");
    input.focus();
    return;
  }

  data.semester = name;
  saveData();
  renderAll();
  alert("Semester name saved.");
}

function importBackupFile(file) {
  if (!file) return;

  const reader = new FileReader();

  reader.onload = function() {
    try {
      const parsed = JSON.parse(reader.result);
      const restored = parsed && parsed.data ? parsed.data : parsed;

      const valid = restored &&
        Array.isArray(restored.subjects) &&
        Array.isArray(restored.records) &&
        Array.isArray(restored.timetable);

      if (!valid) throw new Error("This is not a valid Attendly backup.");

      const subjectIds = new Set(restored.subjects.map(subject => subject.id));
      const recordsAreValid = restored.records.every(record =>
        record &&
        typeof record.id === "string" &&
        typeof record.subjectId === "string" &&
        subjectIds.has(record.subjectId) &&
        typeof record.date === "string" &&
        ["Present", "Absent"].includes(record.status)
      );

      const timetableIsValid = restored.timetable.every(item =>
        item &&
        typeof item.id === "string" &&
        typeof item.subjectId === "string" &&
        subjectIds.has(item.subjectId)
      );

      if (!recordsAreValid || !timetableIsValid) {
        throw new Error("The backup contains incomplete or invalid data.");
      }

      if (!confirm(
        `Restore ${restored.records.length} attendance records and ${restored.subjects.length} subjects?\n\nThis replaces the data currently saved in this browser.`
      )) return;

      data = {
        subjects: restored.subjects,
        records: restored.records,
        timetable: restored.timetable,
        semester: typeof restored.semester === "string"
          ? restored.semester
          : "Restored Semester"
      };

      saveData();
      renderAll();
      alert("Backup restored successfully.");
    } catch (error) {
      alert(error.message || "Could not read this backup file.");
    } finally {
      document.getElementById("backup-file").value = "";
    }
  };

  reader.onerror = function() {
    alert("Could not read the selected file.");
    document.getElementById("backup-file").value = "";
  };

  reader.readAsText(file);
}

document.getElementById("backup-file").addEventListener("change", function() {
  importBackupFile(this.files[0]);
});

function renderBackupSettings() {
  const input = document.getElementById("semester-name");
  if (input && document.activeElement !== input) {
    input.value = data.semester || "Current Semester";
  }
}

// ==========================================
// 14. RENDER EVERYTHING
// ==========================================

function renderAll() {

  renderDashboard();
  renderSubjects();
  renderHistory();
  renderCalendar();
  renderTimetableOptions();
  renderTimetable();
  renderReports();
  renderBackupSettings();

}


// ==========================================
// 15. INITIALISE APP
// ==========================================

document.getElementById("today-date").textContent =
  today.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });

document.getElementById("attendance-date").value =
  localDate();

document.getElementById("history-month").value =
  monthValue();

document.getElementById("report-month").value =
  monthValue();


document.getElementById("attendance-date")
  .addEventListener("change", renderDashboard);

document.getElementById("history-filter")
  .addEventListener("change", renderHistory);

document.getElementById("history-month")
  .addEventListener("change", renderHistory);

document.getElementById("report-month")
  .addEventListener("change", renderReports);


document.getElementById("prev-month")
  .addEventListener("click", () => {

    calendarDate.setMonth(calendarDate.getMonth() - 1);
    renderCalendar();

  });


document.getElementById("next-month")
  .addEventListener("click", () => {

    const next = new Date(
      calendarDate.getFullYear(),
      calendarDate.getMonth() + 1,
      1
    );

    const currentMonth = new Date(
      today.getFullYear(),
      today.getMonth(),
      1
    );

    if (next > currentMonth) return;

    calendarDate = next;
    renderCalendar();

  });


renderAll();


// ==========================================
// 16. REGISTER SERVICE WORKER
// ==========================================

if ("serviceWorker" in navigator) {

  window.addEventListener("load", () => {

    navigator.serviceWorker.register("./service-worker.js")
      .catch(error => {
        console.error("Service worker registration failed:", error);
      });

  });

}
