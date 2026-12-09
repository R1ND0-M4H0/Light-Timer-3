// ============================================================================
// 가벼운 타이머 - 공통 JavaScript (기초 문법 위주 구현)
// ============================================================================

// 숫자를 2자리 문자열로 변환하는 보조 함수 (예: 5 -> "05")
function padZero(num) {
  if (num < 10) {
    return "0" + num;
  }
  return String(num);
}

// 초(seconds)를 "MM:SS" 형식 문자열로 변환하는 함수 (미니 타이머용)
function formatTime(totalSeconds) {
  if (totalSeconds < 0) {
    totalSeconds = 0;
  }
  var minutes = Math.floor(totalSeconds / 60);
  var seconds = totalSeconds % 60;
  return padZero(minutes) + ":" + padZero(seconds);
}

// 초(seconds)를 "HH:MM:SS" 형식 문자열로 변환하는 함수 (메인 중앙 타이머용)
function formatHMS(totalSeconds) {
  if (totalSeconds < 0) {
    totalSeconds = 0;
  }
  var hours = Math.floor(totalSeconds / 3600);
  var minutes = Math.floor((totalSeconds % 3600) / 60);
  var seconds = totalSeconds % 60;
  return padZero(hours) + ":" + padZero(minutes) + ":" + padZero(seconds);
}

// 오늘 날짜를 "YYYY-MM-DD" 형식으로 반환하는 함수
function getTodayKey() {
  var now = new Date();
  var year = now.getFullYear();
  var month = padZero(now.getMonth() + 1);
  var day = padZero(now.getDate());
  return year + "-" + month + "-" + day;
}

// ============================================================================
// 1. 실시간 시계 및 날짜 표시 (모든 페이지 공통)
// ============================================================================
function updateClock() {
  var timeEl = document.querySelector(".clock-time");
  var dateEl = document.querySelector(".clock-date");
  if (!timeEl || !dateEl) {
    return;
  }

  var now = new Date();
  var hours = padZero(now.getHours());
  var minutes = padZero(now.getMinutes());
  var seconds = padZero(now.getSeconds());

  var year = now.getFullYear();
  var month = padZero(now.getMonth() + 1);
  var day = padZero(now.getDate());

  timeEl.textContent = hours + ":" + minutes + ":" + seconds;
  dateEl.textContent = year + "." + month + "." + day;
}

// ============================================================================
// 2. 타이머 상태 저장/불러오기 (페이지 이동 후에도 유지)
// ============================================================================
var TIMER_STORAGE_KEY = "pomodoro_timer_state";
var FOCUS_LOG_KEY = "pomodoro_focus_logs";

function getDefaultTimerState() {
  return {
    focusMinutes: 30,
    breakMinutes: 5,
    repeatTotal: 2,
    repeatLeft: 2,
    mode: "focus", // "focus" 또는 "break"
    remainingSeconds: 30 * 60,
    hasStarted: false,
    isRunning: false,
    endTime: null
  };
}

function loadTimerState() {
  var saved = localStorage.getItem(TIMER_STORAGE_KEY);
  if (!saved) {
    return getDefaultTimerState();
  }
  try {
    var parsed = JSON.parse(saved);
    if (typeof parsed.hasStarted === "undefined") {
      parsed.hasStarted = parsed.isRunning;
    }
    return parsed;
  } catch (e) {
    return getDefaultTimerState();
  }
}

function saveTimerState(state) {
  localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(state));
}

// 오늘 날짜의 집중 시간(분) 누적 저장
function addFocusMinutesToLog(minutesToAdd) {
  var saved = localStorage.getItem(FOCUS_LOG_KEY);
  var logs = {};
  if (saved) {
    try {
      logs = JSON.parse(saved);
    } catch (e) {
      logs = {};
    }
  }
  var today = getTodayKey();
  if (!logs[today]) {
    logs[today] = 0;
  }
  logs[today] = logs[today] + minutesToAdd;
  localStorage.setItem(FOCUS_LOG_KEY, JSON.stringify(logs));
}

// 다음 단계로 전환하는 공통 함수 (완료 또는 건너뛰기 시 사용)
function moveToNextPhase(state, recordFocusLog) {
  var nowMs = Date.now();

  if (state.mode === "focus") {
    if (recordFocusLog) {
      addFocusMinutesToLog(state.focusMinutes);
    }
    state.mode = "break";
    state.remainingSeconds = state.breakMinutes * 60;
    state.endTime = state.isRunning ? nowMs + state.remainingSeconds * 1000 : null;
  } else {
    state.repeatLeft = state.repeatLeft - 1;
    if (state.repeatLeft > 0) {
      state.mode = "focus";
      state.remainingSeconds = state.focusMinutes * 60;
      state.endTime = state.isRunning ? nowMs + state.remainingSeconds * 1000 : null;
    } else {
      state.hasStarted = false;
      state.isRunning = false;
      state.endTime = null;
      state.mode = "focus";
      state.repeatLeft = state.repeatTotal;
      state.remainingSeconds = state.focusMinutes * 60;
      saveTimerState(state);
      alert("포모도로 타이머를 모두 완료했습니다!");
      return state;
    }
  }

  saveTimerState(state);
  return state;
}

// 현재 남은 시간 계산 및 단계 전환 처리
function syncRunningTimer(state) {
  if (!state.isRunning || !state.endTime) {
    return state;
  }

  var nowMs = Date.now();
  var diffSeconds = Math.ceil((state.endTime - nowMs) / 1000);

  if (diffSeconds > 0) {
    state.remainingSeconds = diffSeconds;
    return state;
  }

  return moveToNextPhase(state, true);
}

// 서브 페이지 상단 미니 타이머 업데이트
function updateMiniTimer() {
  var miniValueEl = document.querySelector(".mini-timer-value");
  var miniLabelEl = document.querySelector(".mini-timer-label");
  if (!miniValueEl) {
    return;
  }

  var state = loadTimerState();
  state = syncRunningTimer(state);

  miniValueEl.textContent = formatTime(state.remainingSeconds);
  if (miniLabelEl) {
    if (state.isRunning) {
      var modeText = state.mode === "focus" ? "작업 중" : "휴식 중";
      miniLabelEl.textContent = modeText + " · 클릭 시 메인으로 복귀";
    } else if (state.hasStarted) {
      miniLabelEl.textContent = "일시 정지 · 메인으로 복귀";
    } else {
      miniLabelEl.textContent = "대기 중 · 메인으로 복귀";
    }
  }
}

// ============================================================================
// 3. 메인 페이지 포모도로 타이머 기능 (index.html)
// ============================================================================
function initMainTimer() {
  var setupView = document.getElementById("timer-setup-view");
  var runningView = document.getElementById("timer-running-view");
  var focusInput = document.getElementById("focus-length");
  var breakInput = document.getElementById("break-length");
  var repeatValueEl = document.querySelector(".repeat-value");
  var startBtn = document.getElementById("start-btn");

  var progressBar = document.getElementById("progress-ring-bar");
  var runningRepeatEl = document.getElementById("running-repeat");
  var runningModeEl = document.getElementById("running-mode");
  var runningTimeEl = document.getElementById("running-time");
  var stopBtn = document.getElementById("stop-btn");
  var pauseBtn = document.getElementById("pause-btn");
  var pauseIconEl = document.getElementById("pause-icon");
  var skipBtn = document.getElementById("skip-btn");

  if (!setupView || !runningView || !focusInput || !breakInput || !startBtn) {
    return;
  }

  var ringCircumference = 2 * Math.PI * 188;
  if (progressBar) {
    progressBar.style.strokeDasharray = String(ringCircumference);
  }

  var repeatBtns = document.querySelectorAll(".circle-arrow-btn");
  var repeatMinusBtn = repeatBtns[0];
  var repeatPlusBtn = repeatBtns[1];

  var chevronBtns = document.querySelectorAll(".chevron-btn");
  var focusUpBtn = chevronBtns[0];
  var focusDownBtn = chevronBtns[1];
  var breakUpBtn = chevronBtns[2];
  var breakDownBtn = chevronBtns[3];

  function renderMainTimer() {
    var state = loadTimerState();
    state = syncRunningTimer(state);

    if (state.hasStarted) {
      setupView.classList.add("hidden");
      runningView.classList.remove("hidden");

      var currentRound = state.repeatTotal - state.repeatLeft + 1;
      if (runningRepeatEl) {
        runningRepeatEl.textContent = currentRound + "/" + state.repeatTotal;
      }

      if (runningModeEl) {
        if (!state.isRunning) {
          runningModeEl.textContent = "일시 정지";
        } else {
          runningModeEl.textContent = state.mode === "focus" ? "작업 중" : "휴식 중";
        }
      }

      if (runningTimeEl) {
        runningTimeEl.textContent = formatHMS(state.remainingSeconds);
      }

      if (pauseIconEl) {
        pauseIconEl.className = state.isRunning ? "pause-icon" : "resume-icon";
      }

      if (progressBar) {
        var totalSeconds = (state.mode === "focus" ? state.focusMinutes : state.breakMinutes) * 60;
        var elapsed = totalSeconds - state.remainingSeconds;
        var ratio = totalSeconds > 0 ? elapsed / totalSeconds : 0;
        if (ratio < 0) {
          ratio = 0;
        }
        if (ratio > 1) {
          ratio = 1;
        }
        progressBar.style.strokeDashoffset = String(ringCircumference * (1 - ratio));
      }
    } else {
      setupView.classList.remove("hidden");
      runningView.classList.add("hidden");

      focusInput.value = state.focusMinutes;
      breakInput.value = state.breakMinutes;
      if (repeatValueEl) {
        repeatValueEl.textContent = state.repeatTotal;
      }
    }
  }

  // 반복 횟수 감소/증가
  if (repeatMinusBtn) {
    repeatMinusBtn.addEventListener("click", function () {
      var state = loadTimerState();
      if (state.hasStarted) {
        return;
      }
      if (state.repeatTotal > 1) {
        state.repeatTotal = state.repeatTotal - 1;
        state.repeatLeft = state.repeatTotal;
        saveTimerState(state);
        renderMainTimer();
      }
    });
  }

  if (repeatPlusBtn) {
    repeatPlusBtn.addEventListener("click", function () {
      var state = loadTimerState();
      if (state.hasStarted) {
        return;
      }
      state.repeatTotal = state.repeatTotal + 1;
      state.repeatLeft = state.repeatTotal;
      saveTimerState(state);
      renderMainTimer();
    });
  }

  // 작업 시간 조절
  function changeFocusMinutes(delta) {
    var state = loadTimerState();
    if (state.hasStarted) {
      return;
    }
    var nextVal = state.focusMinutes + delta;
    if (nextVal < 1) {
      nextVal = 1;
    }
    state.focusMinutes = nextVal;
    state.remainingSeconds = nextVal * 60;
    saveTimerState(state);
    renderMainTimer();
  }

  // 휴식 시간 조절
  function changeBreakMinutes(delta) {
    var state = loadTimerState();
    if (state.hasStarted) {
      return;
    }
    var nextVal = state.breakMinutes + delta;
    if (nextVal < 1) {
      nextVal = 1;
    }
    state.breakMinutes = nextVal;
    saveTimerState(state);
    renderMainTimer();
  }

  if (focusUpBtn) {
    focusUpBtn.addEventListener("click", function () { changeFocusMinutes(1); });
  }
  if (focusDownBtn) {
    focusDownBtn.addEventListener("click", function () { changeFocusMinutes(-1); });
  }
  if (breakUpBtn) {
    breakUpBtn.addEventListener("click", function () { changeBreakMinutes(1); });
  }
  if (breakDownBtn) {
    breakDownBtn.addEventListener("click", function () { changeBreakMinutes(-1); });
  }

  focusInput.addEventListener("change", function () {
    var state = loadTimerState();
    if (state.hasStarted) {
      return;
    }
    var val = parseInt(focusInput.value, 10);
    if (isNaN(val) || val < 1) {
      val = 1;
    }
    state.focusMinutes = val;
    state.remainingSeconds = val * 60;
    saveTimerState(state);
    renderMainTimer();
  });

  breakInput.addEventListener("change", function () {
    var state = loadTimerState();
    if (state.hasStarted) {
      return;
    }
    var val = parseInt(breakInput.value, 10);
    if (isNaN(val) || val < 1) {
      val = 1;
    }
    state.breakMinutes = val;
    saveTimerState(state);
    renderMainTimer();
  });

  // 시작 버튼
  startBtn.addEventListener("click", function () {
    var state = loadTimerState();
    state.hasStarted = true;
    state.isRunning = true;
    state.mode = "focus";
    state.repeatLeft = state.repeatTotal;
    state.remainingSeconds = state.focusMinutes * 60;
    state.endTime = Date.now() + state.remainingSeconds * 1000;
    saveTimerState(state);
    renderMainTimer();
  });

  // 일시 정지 / 재개 버튼
  if (pauseBtn) {
    pauseBtn.addEventListener("click", function () {
      var state = loadTimerState();
      if (!state.hasStarted) {
        return;
      }
      if (state.isRunning) {
        state = syncRunningTimer(state);
        state.isRunning = false;
        state.endTime = null;
      } else {
        state.isRunning = true;
        state.endTime = Date.now() + state.remainingSeconds * 1000;
      }
      saveTimerState(state);
      renderMainTimer();
    });
  }

  // 타이머 중지 버튼
  if (stopBtn) {
    stopBtn.addEventListener("click", function () {
      var state = loadTimerState();
      state.hasStarted = false;
      state.isRunning = false;
      state.endTime = null;
      state.mode = "focus";
      state.repeatLeft = state.repeatTotal;
      state.remainingSeconds = state.focusMinutes * 60;
      saveTimerState(state);
      renderMainTimer();
    });
  }

  // 단계 건너뛰기 버튼
  if (skipBtn) {
    skipBtn.addEventListener("click", function () {
      var state = loadTimerState();
      if (!state.hasStarted) {
        return;
      }
      moveToNextPhase(state, false);
      renderMainTimer();
    });
  }

  renderMainTimer();
  setInterval(renderMainTimer, 1000);
}

// ============================================================================
// 4. 캘린더 페이지 기능 (calendar.html) - 동적 년/월 + ToDo 마감일 연동
// ============================================================================
var CALENDAR_EVENTS_KEY = "pomodoro_calendar_events";
var TODO_STORAGE_KEY = "pomodoro_todos";

function loadTodos() {
  var saved = localStorage.getItem(TODO_STORAGE_KEY);
  if (!saved) {
    return [];
  }
  try {
    return JSON.parse(saved);
  } catch (e) {
    return [];
  }
}

function saveTodos(todos) {
  localStorage.setItem(TODO_STORAGE_KEY, JSON.stringify(todos));
}

function loadCalendarEvents() {
  var saved = localStorage.getItem(CALENDAR_EVENTS_KEY);
  if (!saved) {
    return [];
  }
  try {
    return JSON.parse(saved);
  } catch (e) {
    return [];
  }
}

function saveCalendarEvents(events) {
  localStorage.setItem(CALENDAR_EVENTS_KEY, JSON.stringify(events));
}

function initCalendarPage() {
  var calendarBody = document.getElementById("calendar-body");
  var monthTitleEl = document.getElementById("calendar-month-title");
  var captionEl = document.getElementById("calendar-caption");
  var prevMonthBtn = document.getElementById("prev-month-btn");
  var nextMonthBtn = document.getElementById("next-month-btn");
  var infoEl = document.getElementById("selected-date-info");
  var eventForm = document.getElementById("calendar-form");
  var titleInput = document.getElementById("event-title");
  var dateLabelEl = document.getElementById("selected-event-date-label");
  var eventListEl = document.getElementById("calendar-event-list");

  if (!calendarBody || !monthTitleEl || !infoEl || !eventForm) {
    return;
  }

  var today = new Date();
  var currentYear = today.getFullYear();
  var currentMonth = today.getMonth(); // 0 ~ 11
  var todayKey = getTodayKey();
  var selectedDate = todayKey;

  function getFocusMinutesForDate(dateKey) {
    var saved = localStorage.getItem(FOCUS_LOG_KEY);
    if (!saved) {
      return 0;
    }
    try {
      var logs = JSON.parse(saved);
      return logs[dateKey] || 0;
    } catch (e) {
      return 0;
    }
  }

  // 해당 날짜에 마감인 미완료 ToDo가 있는지 확인
  function hasTodoDueOnDate(dateKey) {
    var todos = loadTodos();
    for (var i = 0; i < todos.length; i++) {
      if (!todos[i].done && todos[i].due === dateKey) {
        return true;
      }
    }
    return false;
  }

  function renderSelectedDate() {
    var focusMin = getFocusMinutesForDate(selectedDate);
    infoEl.textContent = selectedDate + " · 누적 집중 시간: " + focusMin + "분";
    if (dateLabelEl) {
      dateLabelEl.textContent = "선택된 날짜: " + selectedDate;
    }

    if (!eventListEl) {
      return;
    }
    eventListEl.innerHTML = "";

    var matchedCount = 0;

    // 1) ToDo 마감 일정 표시
    var todos = loadTodos();
    for (var t = 0; t < todos.length; t++) {
      if (!todos[t].done && todos[t].due === selectedDate) {
        matchedCount = matchedCount + 1;
        var todoLi = document.createElement("li");
        todoLi.className = "list-item-row";
        todoLi.textContent = "[ToDo 마감] " + todos[t].title;
        todoLi.style.color = "#ff8585";
        eventListEl.appendChild(todoLi);
      }
    }

    // 2) 개인 일정 표시
    var events = loadCalendarEvents();
    for (var i = 0; i < events.length; i++) {
      if (events[i].date === selectedDate) {
        matchedCount = matchedCount + 1;
        var li = document.createElement("li");
        li.className = "list-item-row";

        var span = document.createElement("span");
        span.textContent = events[i].title;

        var delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "small-action-btn";
        delBtn.textContent = "삭제";
        delBtn.setAttribute("data-id", String(events[i].id));
        delBtn.addEventListener("click", function () {
          var targetId = Number(this.getAttribute("data-id"));
          var allEvents = loadCalendarEvents();
          var nextEvents = [];
          for (var j = 0; j < allEvents.length; j++) {
            if (allEvents[j].id !== targetId) {
              nextEvents.push(allEvents[j]);
            }
          }
          saveCalendarEvents(nextEvents);
          renderSelectedDate();
        });

        li.appendChild(span);
        li.appendChild(delBtn);
        eventListEl.appendChild(li);
      }
    }

    if (matchedCount === 0) {
      var emptyLi = document.createElement("li");
      emptyLi.textContent = "등록된 일정이 없습니다.";
      eventListEl.appendChild(emptyLi);
    }
  }

  function renderCalendarGrid() {
    var monthNumber = currentMonth + 1;
    monthTitleEl.textContent = currentYear + "년 " + monthNumber + "월";
    if (captionEl) {
      captionEl.textContent = currentYear + "년 " + monthNumber + "월 일정표";
    }

    calendarBody.innerHTML = "";

    var firstDayOfWeek = new Date(currentYear, currentMonth, 1).getDay();
    var lastDate = new Date(currentYear, currentMonth + 1, 0).getDate();

    var row = document.createElement("tr");
    for (var empty = 0; empty < firstDayOfWeek; empty++) {
      var emptyTd = document.createElement("td");
      row.appendChild(emptyTd);
    }

    for (var day = 1; day <= lastDate; day++) {
      if ((firstDayOfWeek + day - 1) % 7 === 0 && day !== 1) {
        calendarBody.appendChild(row);
        row = document.createElement("tr");
      }

      var td = document.createElement("td");
      td.textContent = String(day);
      td.className = "calendar-day";

      var dateKey = currentYear + "-" + padZero(monthNumber) + "-" + padZero(day);
      td.setAttribute("data-date", dateKey);

      if (dateKey === todayKey) {
        td.classList.add("today-day");
      }
      if (hasTodoDueOnDate(dateKey)) {
        td.classList.add("has-todo-due");
      }
      if (dateKey === selectedDate) {
        td.classList.add("selected-day");
      }

      td.addEventListener("click", function () {
        selectedDate = this.getAttribute("data-date");
        renderCalendarGrid();
        renderSelectedDate();
      });

      row.appendChild(td);
    }

    while (row.children.length < 7) {
      row.appendChild(document.createElement("td"));
    }
    calendarBody.appendChild(row);
  }

  if (prevMonthBtn) {
    prevMonthBtn.addEventListener("click", function () {
      currentMonth = currentMonth - 1;
      if (currentMonth < 0) {
        currentMonth = 11;
        currentYear = currentYear - 1;
      }
      renderCalendarGrid();
    });
  }

  if (nextMonthBtn) {
    nextMonthBtn.addEventListener("click", function () {
      currentMonth = currentMonth + 1;
      if (currentMonth > 11) {
        currentMonth = 0;
        currentYear = currentYear + 1;
      }
      renderCalendarGrid();
    });
  }

  // 일정 추가 폼 제출 (캘린더에서 클릭한 날짜로 자동 등록)
  eventForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var title = titleInput.value.trim();

    if (title === "") {
      alert("일정 이름을 입력해주세요.");
      return;
    }

    var events = loadCalendarEvents();
    events.push({
      id: Date.now(),
      title: title,
      date: selectedDate
    });
    saveCalendarEvents(events);

    titleInput.value = "";
    renderCalendarGrid();
    renderSelectedDate();
  });

  renderCalendarGrid();
  renderSelectedDate();
}

// ============================================================================
// 5. 메모장 페이지 기능 (memo.html)
// ============================================================================
var MEMO_STORAGE_KEY = "pomodoro_memos";

function loadMemos() {
  var saved = localStorage.getItem(MEMO_STORAGE_KEY);
  if (!saved) {
    return [];
  }
  try {
    return JSON.parse(saved);
  } catch (e) {
    return [];
  }
}

function saveMemos(memos) {
  localStorage.setItem(MEMO_STORAGE_KEY, JSON.stringify(memos));
}

function initMemoPage() {
  var memoForm = document.getElementById("memo-form");
  var titleInput = document.getElementById("memo-title");
  var contentInput = document.getElementById("memo-content");
  var memoListEl = document.getElementById("memo-list");

  if (!memoForm || !titleInput || !contentInput || !memoListEl) {
    return;
  }

  function renderMemos() {
    var memos = loadMemos();
    memoListEl.innerHTML = "";

    if (memos.length === 0) {
      var emptyLi = document.createElement("li");
      emptyLi.textContent = "작성한 메모가 여기에 표시됩니다.";
      memoListEl.appendChild(emptyLi);
      return;
    }

    for (var i = 0; i < memos.length; i++) {
      var li = document.createElement("li");
      li.className = "memo-item";

      var headerDiv = document.createElement("div");
      headerDiv.className = "list-item-row";

      var strong = document.createElement("strong");
      strong.textContent = memos[i].title;

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "small-action-btn";
      delBtn.textContent = "삭제";
      delBtn.setAttribute("data-id", String(memos[i].id));
      delBtn.addEventListener("click", function () {
        var targetId = Number(this.getAttribute("data-id"));
        var current = loadMemos();
        var next = [];
        for (var j = 0; j < current.length; j++) {
          if (current[j].id !== targetId) {
            next.push(current[j]);
          }
        }
        saveMemos(next);
        renderMemos();
      });

      var bodyP = document.createElement("p");
      bodyP.className = "memo-body-text";
      bodyP.textContent = memos[i].content;

      headerDiv.appendChild(strong);
      headerDiv.appendChild(delBtn);
      li.appendChild(headerDiv);
      li.appendChild(bodyP);
      memoListEl.appendChild(li);
    }
  }

  memoForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var title = titleInput.value.trim();
    var content = contentInput.value.trim();

    if (title === "" || content === "") {
      alert("메모 제목과 내용을 모두 입력해주세요.");
      return;
    }

    var memos = loadMemos();
    memos.unshift({
      id: Date.now(),
      title: title,
      content: content
    });
    saveMemos(memos);

    titleInput.value = "";
    contentInput.value = "";
    renderMemos();
  });

  renderMemos();
}

// ============================================================================
// 6. ToDo 페이지 기능 (todo.html)
// ============================================================================
function initTodoPage() {
  var todoForm = document.getElementById("todo-form");
  var titleInput = document.getElementById("todo-title");
  var dueInput = document.getElementById("todo-due");
  var pendingListEl = document.getElementById("todo-pending-list");
  var completedListEl = document.getElementById("todo-completed-list");

  if (!todoForm || !titleInput || !dueInput || !pendingListEl || !completedListEl) {
    return;
  }

  function renderTodos() {
    var todos = loadTodos();
    pendingListEl.innerHTML = "";
    completedListEl.innerHTML = "";

    var pendingCount = 0;
    var completedCount = 0;

    for (var i = 0; i < todos.length; i++) {
      var item = todos[i];
      var li = document.createElement("li");
      li.className = "list-item-row";

      var textSpan = document.createElement("span");
      var dueText = item.due ? " (마감: " + item.due + ")" : "";
      textSpan.textContent = item.title + dueText;

      var btnGroup = document.createElement("div");
      btnGroup.className = "item-btn-group";

      var toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.className = "small-action-btn";
      toggleBtn.textContent = item.done ? "되돌리기" : "완료";
      toggleBtn.setAttribute("data-id", String(item.id));
      toggleBtn.addEventListener("click", function () {
        var targetId = Number(this.getAttribute("data-id"));
        var allTodos = loadTodos();
        for (var j = 0; j < allTodos.length; j++) {
          if (allTodos[j].id === targetId) {
            allTodos[j].done = !allTodos[j].done;
          }
        }
        saveTodos(allTodos);
        renderTodos();
      });

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "small-action-btn";
      delBtn.textContent = "삭제";
      delBtn.setAttribute("data-id", String(item.id));
      delBtn.addEventListener("click", function () {
        var targetId = Number(this.getAttribute("data-id"));
        var allTodos = loadTodos();
        var nextTodos = [];
        for (var j = 0; j < allTodos.length; j++) {
          if (allTodos[j].id !== targetId) {
            nextTodos.push(allTodos[j]);
          }
        }
        saveTodos(nextTodos);
        renderTodos();
      });

      btnGroup.appendChild(toggleBtn);
      btnGroup.appendChild(delBtn);
      li.appendChild(textSpan);
      li.appendChild(btnGroup);

      if (item.done) {
        completedListEl.appendChild(li);
        completedCount = completedCount + 1;
      } else {
        pendingListEl.appendChild(li);
        pendingCount = pendingCount + 1;
      }
    }

    if (pendingCount === 0) {
      var emptyPending = document.createElement("li");
      emptyPending.textContent = "추가한 미완료 작업이 여기에 표시됩니다.";
      pendingListEl.appendChild(emptyPending);
    }

    if (completedCount === 0) {
      var emptyCompleted = document.createElement("li");
      emptyCompleted.textContent = "완료한 작업이 여기에 표시됩니다.";
      completedListEl.appendChild(emptyCompleted);
    }
  }

  todoForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var title = titleInput.value.trim();
    var due = dueInput.value;

    if (title === "") {
      alert("할 일을 입력해주세요.");
      return;
    }

    var todos = loadTodos();
    todos.push({
      id: Date.now(),
      title: title,
      due: due,
      done: false
    });
    saveTodos(todos);

    titleInput.value = "";
    dueInput.value = "";
    renderTodos();
  });

  renderTodos();
}

// ============================================================================
// 7. 페이지 로드 시 초기화 실행
// ============================================================================
document.addEventListener("DOMContentLoaded", function () {
  updateClock();
  setInterval(updateClock, 1000);

  updateMiniTimer();
  setInterval(updateMiniTimer, 1000);

  initMainTimer();
  initCalendarPage();
  initMemoPage();
  initTodoPage();
});
