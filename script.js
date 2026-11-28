// ===== PAGE ELEMENTS =====
const timeDisplay = document.getElementById("time-display");
const modeLabel = document.getElementById("mode-label");
const startButton = document.getElementById("start-button");
const sessionCountText = document.getElementById("session-count");
const messageBox = document.getElementById("message");
const progressRing = document.getElementById("progress-ring");
const modeButtons = document.querySelectorAll(".mode-button");
const taskInput = document.getElementById("task-input");
const taskList = document.getElementById("task-list");
const taskCountText = document.getElementById("task-count");
const taskError = document.getElementById("task-error");
const themeButton = document.getElementById("theme-button");

// ===== TIMER =====
const MODES = {
  focus: { label: "Focus", minutes: 25 },
  short: { label: "Short Break", minutes: 5 },
  long: { label: "Long Break", minutes: 15 }
};
const RING_LENGTH = 2 * Math.PI * 96; // length around the ring (radius 96)

let mode = "focus";
let totalTime = MODES.focus.minutes * 60; // seconds in this mode
let timeLeft = totalTime;                 // seconds still left
let timerId = null;                       // null = timer stopped
let sessionCount = 0;                     // focus sessions done today
const audioContext = new AudioContext();  // used for the beep

// Turns seconds into text like "05:09".
function formatTime(seconds) {
  const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secs = String(seconds % 60).padStart(2, "0");
  return minutes + ":" + secs;
}

// Updates the clock, the tab title and the progress ring.
function updateDisplay() {
  const timeText = formatTime(timeLeft);
  timeDisplay.textContent = timeText;
  modeLabel.textContent = MODES[mode].label;
  document.title = timeText + " - " + MODES[mode].label;

  // Offset 0 = full ring. Offset = RING_LENGTH = empty ring.
  const fractionLeft = timeLeft / totalTime;
  const offset = RING_LENGTH * (1 - fractionLeft);
  progressRing.style.strokeDasharray = RING_LENGTH;
  progressRing.style.strokeDashoffset = offset;
}

// Shows a message. Empty text hides it.
function showMessage(text) {
  messageBox.textContent = text;
  messageBox.classList.toggle("show", text !== ""); // add "show" if text, else remove
}

// Plays one short quiet beep.
function playBeep() {
  const oscillator = audioContext.createOscillator();
  const volume = audioContext.createGain();
  oscillator.frequency.value = 880; // pitch
  volume.gain.value = 0.1;          // loudness
  oscillator.connect(volume);
  volume.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + 0.4);
}

// Stops the countdown but keeps the time left.
function pauseTimer() {
  clearInterval(timerId);
  timerId = null;
  startButton.textContent = "Start";
}

// Start button: starts the timer, or pauses it if it is running.
function toggleTimer() {
  if (timerId === null) {
    audioContext.resume(); // browsers allow sound only after a click
    timerId = setInterval(tick, 1000); // run tick() every second
    startButton.textContent = "Pause";
    showMessage("");
  } else {
    pauseTimer();
  }
}

// Loads a mode with its full time. Also used by the Reset button.
function setMode(newMode) {
  pauseTimer();
  mode = newMode;
  totalTime = MODES[mode].minutes * 60;
  timeLeft = totalTime;
  document.body.setAttribute("data-mode", mode); // CSS changes the colour
  for (const button of modeButtons) {
    // add "active" only to the button of the current mode
    button.classList.toggle("active", button.getAttribute("data-mode") === mode);
  }
  showMessage("");
  updateDisplay();
}

// Called when the clock reaches zero.
function finishTimer() {
  playBeep();
  const finishedLabel = MODES[mode].label;
  let nextMode = "focus"; // after a break, go back to focus

  if (mode === "focus") {
    sessionCount = sessionCount + 1;
    localStorage.setItem("lockdin-sessions", JSON.stringify({ date: new Date().toDateString(), count: sessionCount }));
    sessionCountText.textContent = "Focus sessions today: " + sessionCount;
    nextMode = "short";
    if (sessionCount % 4 === 0) {
      nextMode = "long"; // every 4th session earns a long break
    }
  }

  setMode(nextMode);
  showMessage(finishedLabel + " finished. Switched to " + MODES[nextMode].label + ".");
}

// Runs every second while the timer is going.
function tick() {
  timeLeft = timeLeft - 1;
  updateDisplay();
  if (timeLeft <= 0) {
    finishTimer();
  }
}

// ===== TASKS =====
// Each task is an object like { id: 123, text: "Study", done: false }
let tasks = [];

function saveTasks() {
  localStorage.setItem("lockdin-tasks", JSON.stringify(tasks)); // array -> text
}

// Adds a task from the input box. Empty text is not allowed.
function addTask() {
  const text = taskInput.value.trim(); // trim() removes spaces at both ends
  if (text === "") {
    taskError.textContent = "Please type a task first.";
    return;
  }
  tasks.push({ id: Date.now(), text: text, done: false });
  taskInput.value = "";
  taskError.textContent = "";
  saveTasks();
  renderTasks();
  taskList.lastElementChild.classList.add("task-enter"); // slide-in animation
}

// Ticks or unticks a task.
function toggleTask(task) {
  task.done = !task.done;
  saveTasks();
  renderTasks();
}

// Fades a task out, then removes it.
function deleteTask(id, item) {
  item.classList.add("removing"); // fade-out animation
  setTimeout(function () {
    // keep every task except the one with this id
    tasks = tasks.filter(function (task) {
      return task.id !== id;
    });
    saveTasks();
    renderTasks();
  }, 280); // wait for the animation to finish
}

// Draws the whole list again from the tasks array.
function renderTasks() {
  taskList.innerHTML = "";
  let left = 0; // tasks not done yet

  for (const task of tasks) {
    const item = document.createElement("li");
    item.className = "task-item";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.done;
    checkbox.addEventListener("change", function () {
      toggleTask(task);
    });

    const text = document.createElement("span");
    text.className = "task-text";
    text.textContent = task.text;
    if (task.done) {
      text.classList.add("done");
    } else {
      left = left + 1;
    }

    const removeButton = document.createElement("button");
    removeButton.className = "delete-button";
    removeButton.textContent = "Delete";
    removeButton.addEventListener("click", function () {
      deleteTask(task.id, item);
    });

    item.append(checkbox, text, removeButton);
    taskList.appendChild(item);
  }

  taskCountText.textContent = "Tasks left: " + left;
}

// ===== THEME =====
// Applies "light" or "dark" and updates the button text.
function applyTheme(theme) {
  document.body.setAttribute("data-theme", theme);
  themeButton.textContent = theme === "dark" ? "Light mode" : "Dark mode";
}

// Flips between light and dark, and saves the choice.
function toggleTheme() {
  const newTheme = document.body.getAttribute("data-theme") === "dark" ? "light" : "dark";
  applyTheme(newTheme);
  localStorage.setItem("lockdin-theme", newTheme);
}

// ===== START THE APP =====
startButton.addEventListener("click", toggleTimer);
document.getElementById("reset-button").addEventListener("click", function () {
  setMode(mode); // reloading the current mode = reset
});
document.getElementById("add-button").addEventListener("click", addTask);
themeButton.addEventListener("click", toggleTheme);
taskInput.addEventListener("keydown", function (event) {
  if (event.key === "Enter") {
    addTask();
  }
});
for (const button of modeButtons) {
  button.addEventListener("click", function () {
    setMode(button.getAttribute("data-mode"));
  });
}

// Load saved data. "|| value" means: use this value if nothing was saved.
tasks = JSON.parse(localStorage.getItem("lockdin-tasks")) || [];
const savedSessions = JSON.parse(localStorage.getItem("lockdin-sessions"));
if (savedSessions && savedSessions.date === new Date().toDateString()) {
  sessionCount = savedSessions.count; // count only counts for today
}
applyTheme(localStorage.getItem("lockdin-theme") || "light");

sessionCountText.textContent = "Focus sessions today: " + sessionCount;
updateDisplay();
renderTasks();
