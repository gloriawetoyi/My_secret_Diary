/* =====================================================
   MY SECRET DIARY ♡ · Script.js · Version 2027
   ===================================================== */

"use strict";

const STORAGE_KEY = "mySecretDiary2027";
const VAULT_KEY = "mySecretDiaryVault";
const CATEGORIES = ["diaries", "moods", "gratitude", "habits", "photos", "dreams", "vision", "relationships", "finances", "letters", "reflections", "travels"];
const habitIds = ["habitWater", "habitSkincare", "habitExercise", "habitReading", "habitPrayer", "habitSleep", "habitJournal", "habitMoney"];
const NO_ROOM = "This device has no room for more memories right now. Try a smaller photo, or remove something first.";
const VAULT_NEEDS_SECURE = "Your private vault needs a secure connection (https or localhost) to work.";
const encoder = new TextEncoder();
const decoder = new TextDecoder();

/* -------------------------------
   STORAGE
-------------------------------- */

const store = {
    get(key) {
        try { return localStorage.getItem(key); } catch (error) { return null; }
    },
    set(key, value) {
        try { localStorage.setItem(key, value); return true; } catch (error) { return false; }
    }
};

function loadData() {
    const raw = store.get(STORAGE_KEY);
    let data = {};
    try {
        const parsed = JSON.parse(raw || "{}");
        if (parsed && typeof parsed === "object") data = parsed;
    } catch (error) {
        if (raw) store.set(STORAGE_KEY + "_unreadable_backup", raw);
    }
    CATEGORIES.forEach(key => {
        if (!Array.isArray(data[key])) data[key] = [];
    });
    return data;
}

let diaryData = loadData();
let selectedMoodValue = "";
let selectedCalendarDay = "";
let calendarDate = new Date();
let unlockedVaultPassword = null;

function persist() {
    return store.set(STORAGE_KEY, JSON.stringify(diaryData));
}

function saveStorage() {
    const saved = persist();
    if (!saved) showMessage(NO_ROOM);
    refreshViews();
    return saved;
}

function addEntry(type, entry) {
    entry.id = makeId();
    diaryData[type].unshift(entry);
    if (persist()) {
        refreshViews();
        return true;
    }
    diaryData[type].shift();
    showMessage(NO_ROOM);
    return false;
}

/* -------------------------------
   HELPERS
-------------------------------- */

const byId = id => document.getElementById(id);

function getValue(id) {
    const element = byId(id);
    return element ? element.value.trim() : "";
}

function setValue(value, ...ids) {
    ids.forEach(id => {
        const element = byId(id);
        if (element) element.value = value;
    });
}

function clearFields(...ids) {
    setValue("", ...ids);
}

function setText(id, text) {
    const element = byId(id);
    if (element) element.textContent = text;
}

function setHTML(id, html) {
    const element = byId(id);
    if (element) element.innerHTML = html;
}

function setDisplay(id, show) {
    const element = byId(id);
    if (element) element.style.display = show ? "block" : "none";
}

const dateKey = date => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const today = () => dateKey(new Date());
const makeId = () => Date.now().toString(36) + Math.random().toString(36).slice(2);
const kes = value => "KES " + Number(value || 0).toLocaleString("en-KE");
const showMessage = message => alert(message);

function formatDate(value) {
    if (!value) return "";
    const date = new Date(value + "T00:00:00");
    return isNaN(date) ? value : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[character]);
}

function emptyMessage(message = "Nothing here yet ♡") {
    return `<p class="empty-message">${escapeHTML(message)}</p>`;
}

function createCard(title, description, date, type, id, extra = "", editable = false) {
    return `
        <article class="entry-card">
            <div class="entry-card-content">
                <h3>${escapeHTML(title || "Untitled")}</h3>
                ${date ? `<small>${escapeHTML(formatDate(date))}</small>` : ""}
                <p>${escapeHTML(description || "")}</p>
                ${extra}
            </div>
            ${editable ? `<button type="button" class="secondary-btn edit-btn" onclick="editDiary('${id}')">Edit</button>` : ""}
            <button type="button" class="delete-btn" onclick="deleteEntry('${type}', '${id}', this)">Delete</button>
        </article>`;
}

function renderList(containerId, items, emptyText, toCard) {
    setHTML(containerId, items.length ? items.map(item => toCard(item)).join("") : emptyMessage(emptyText));
}

function checkbox(checked, handler, label) {
    return `<label class="goal-check"><input type="checkbox" ${checked ? "checked" : ""} onchange="${handler}"> ${label}</label>`;
}

/* -------------------------------
   NAVIGATION AND REFRESH
-------------------------------- */

function showSection(sectionId, button) {
    document.querySelectorAll(".page-section").forEach(section => {
        section.classList.toggle("active", section.id === sectionId);
    });

    const current = button || document.querySelector(`.navigation button[data-section="${sectionId}"]`);
    document.querySelectorAll(".navigation button").forEach(item => {
        item.classList.toggle("active", item === current);
    });

    refreshViews();
}

function refreshViews() {
    renderDashboard();
    renderMoodAnalytics();
    renderMemoryCalendar();
}

/* Two-step delete: works even where confirm() dialogs are blocked */
let pendingDelete = null;

function resetDeleteButton(button) {
    if (button) {
        button.textContent = "Delete";
        button.classList.remove("confirming");
    }
}

function confirmDelete(key, button) {
    if (pendingDelete && pendingDelete.key === key) {
        clearTimeout(pendingDelete.timer);
        pendingDelete = null;
        return true;
    }
    if (pendingDelete) {
        clearTimeout(pendingDelete.timer);
        resetDeleteButton(pendingDelete.button);
    }
    const timer = setTimeout(() => {
        resetDeleteButton(button);
        pendingDelete = null;
    }, 4000);
    pendingDelete = { key, button, timer };
    if (button) {
        button.textContent = "Tap again to delete";
        button.classList.add("confirming");
    }
    return false;
}

function deleteEntry(type, id, button) {
    if (!confirmDelete(`${type}:${id}`, button)) return;
    diaryData[type] = diaryData[type].filter(entry => entry.id !== id);
    if (type === "diaries" && id === editingDiaryId) resetDiaryForm();
    saveStorage();
    loadAll();
}

/* -------------------------------
   DAILY DIARY
-------------------------------- */

function saveDiary() {
    const title = getValue("diaryTitle");
    const content = getValue("diaryContent");

    if (!title && !content) {
        showMessage("Please write something in your diary first ♡");
        return;
    }

    const date = getValue("diaryDate") || today();
    const mood = getValue("diaryMood");

    const existing = editingDiaryId && diaryData.diaries.find(item => item.id === editingDiaryId);
    if (existing) {
        Object.assign(existing, { title, date, mood, content });
        if (!saveStorage()) return;

        resetDiaryForm();
        displayDiary();
        showMessage("Your diary entry has been updated ♡");
        return;
    }

    if (!addEntry("diaries", { title, date, mood, content })) return;

    clearFields("diaryTitle", "diaryContent");
    displayDiary();
    showMessage("Your diary entry has been saved ♡");
}

function displayDiary() {
    renderList("diaryEntries", diaryData.diaries, "Your diary is waiting for its first story ♡", entry =>
        createCard(entry.title, entry.content, entry.date, "diaries", entry.id,
            entry.mood ? `<small>Mood: ${escapeHTML(entry.mood)}</small>` : "", true));
}

/* Editing a saved diary entry */

let editingDiaryId = null;

function setDiaryEditing(editing) {
    setText("diaryFormTitle", editing ? "Edit entry" : "Today's entry");
    setText("diarySaveBtn", editing ? "Update entry ♡" : "Save my entry ♡");
    const cancel = byId("diaryCancelBtn");
    if (cancel) cancel.style.display = editing ? "inline-flex" : "none";
}

function resetDiaryForm() {
    editingDiaryId = null;
    clearFields("diaryTitle", "diaryContent");
    setValue(today(), "diaryDate");
    setValue("", "diaryMood");
    setDiaryEditing(false);
}

function editDiary(id) {
    const entry = diaryData.diaries.find(item => item.id === id);
    if (!entry) return;

    editingDiaryId = id;
    setValue(entry.title || "", "diaryTitle");
    setValue(entry.date || today(), "diaryDate");
    setValue(entry.mood || "", "diaryMood");
    setValue(entry.content || "", "diaryContent");
    setDiaryEditing(true);

    const title = byId("diaryTitle");
    if (title) title.scrollIntoView({ behavior: "smooth", block: "center" });
    if (title) title.focus();
}

function cancelDiaryEdit() {
    resetDiaryForm();
}

/* -------------------------------
   MOOD TRACKER
-------------------------------- */

function selectMood(mood, button) {
    selectedMoodValue = mood;
    setValue(mood, "selectedMood");
    document.querySelectorAll(".mood-option").forEach(option => {
        option.classList.toggle("selected", option === button);
    });
}

function saveMood() {
    if (!selectedMoodValue) {
        showMessage("Please select your mood first ♡");
        return;
    }

    const entry = { mood: selectedMoodValue, date: getValue("moodDate") || today(), note: getValue("moodNote") };
    if (!addEntry("moods", entry)) return;

    selectedMoodValue = "";
    setValue("", "selectedMood");
    clearFields("moodNote");
    document.querySelectorAll(".mood-option").forEach(option => option.classList.remove("selected"));

    displayMoods();
    showMessage("Your mood has been recorded ♡");
}

function displayMoods() {
    renderList("moodEntries", diaryData.moods, "Your mood journey starts here ♡", entry =>
        createCard(entry.mood, entry.note, entry.date, "moods", entry.id));
}

/* -------------------------------
   GRATITUDE
-------------------------------- */

function saveGratitude() {
    const entry = {
        one: getValue("gratitudeOne"),
        two: getValue("gratitudeTwo"),
        three: getValue("gratitudeThree"),
        affirmation: getValue("affirmation")
    };

    if (!Object.values(entry).some(Boolean)) {
        showMessage("Write at least one thing you are grateful for ♡");
        return;
    }

    entry.date = getValue("gratitudeDate") || today();
    if (!addEntry("gratitude", entry)) return;

    clearFields("gratitudeOne", "gratitudeTwo", "gratitudeThree", "affirmation");
    displayGratitude();
    showMessage("Your gratitude entry has been saved ♡");
}

function displayGratitude() {
    renderList("gratitudeEntries", diaryData.gratitude, "Your gratitude journal starts here ♡", entry =>
        createCard("Gratitude journal",
            [entry.one, entry.two, entry.three, entry.affirmation && "Affirmation: " + entry.affirmation]
                .filter(Boolean).join("\n"),
            entry.date, "gratitude", entry.id));
}

/* -------------------------------
   SELF-CARE AND HABITS
-------------------------------- */

function saveHabits() {
    const date = getValue("habitDate") || today();
    const values = {};
    habitIds.forEach(id => {
        values[id] = !!(byId(id) && byId(id).checked);
    });

    const index = diaryData.habits.findIndex(item => item.date === date);
    if (index >= 0) {
        diaryData.habits[index] = { ...diaryData.habits[index], ...values };
    } else {
        diaryData.habits.unshift({ id: makeId(), date, ...values });
    }

    if (!saveStorage()) return;
    displayHabits();
    showMessage("Your self-care progress has been saved ♡");
}

function loadHabits() {
    const date = getValue("habitDate") || today();
    const entry = diaryData.habits.find(item => item.date === date);
    habitIds.forEach(id => {
        const element = byId(id);
        if (element) element.checked = !!(entry && entry[id]);
    });
}

function displayHabits() {
    renderList("habitEntries", diaryData.habits, "Your self-care journey starts here ♡", entry => {
        const done = habitIds.filter(id => entry[id]).length;
        return createCard(`${done}/${habitIds.length} habits completed`, "Daily self-care progress", entry.date, "habits", entry.id);
    });
}

/* -------------------------------
   PHOTO MEMORIES
-------------------------------- */

function shrinkImage(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(reader.error);
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error("Not an image"));
            img.onload = () => {
                const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
                const canvas = document.createElement("canvas");
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                const context = canvas.getContext("2d");
                context.fillStyle = "#ffffff";
                context.fillRect(0, 0, canvas.width, canvas.height);
                context.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL("image/jpeg", 0.85));
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

async function savePhoto() {
    const title = getValue("photoTitle");
    const description = getValue("photoDescription");
    const input = byId("photoUpload");
    const file = input && input.files[0];

    if (!title && !description && !file) {
        showMessage("Please add a title, description or photo ♡");
        return;
    }

    let image = "";
    if (file) {
        try {
            image = await shrinkImage(file);
        } catch (error) {
            showMessage("That file could not be read as a photo. Please try another one.");
            return;
        }
    }

    const entry = { title, date: getValue("photoDate") || today(), description, image };
    if (!addEntry("photos", entry)) return;

    clearFields("photoTitle", "photoDescription");
    if (input) input.value = "";
    displayPhotos();
    showMessage("Your photo memory has been saved ♡");
}

function displayPhotos() {
    renderList("photoEntries", diaryData.photos, "Your beautiful memories will appear here ♡", entry =>
        createCard(entry.title, entry.description, entry.date, "photos", entry.id,
            entry.image ? `<img src="${escapeHTML(entry.image)}" alt="Photo memory">` : ""));
}

/* -------------------------------
   DREAMS AND GOALS
-------------------------------- */

function addItem(type) {
    if (type !== "dream") return;

    const title = getValue("dreamTitle");
    if (!title) {
        showMessage("Please enter your dream or goal ♡");
        return;
    }

    const entry = { title, description: getValue("dreamDescription"), deadline: getValue("dreamDeadline"), completed: false };
    if (!addEntry("dreams", entry)) return;

    clearFields("dreamTitle", "dreamDescription", "dreamDeadline");
    displayDreams();
    showMessage("Your dream has been added ♡");
}

function displayDreams() {
    renderList("dreamEntries", diaryData.dreams, "Dream big, beautiful soul ♡", entry => {
        const details = [entry.description, entry.deadline ? "Target date: " + formatDate(entry.deadline) : ""]
            .filter(Boolean).join("\n");
        return createCard(entry.title, details, "", "dreams", entry.id,
            checkbox(entry.completed, `toggleGoal('${entry.id}')`, "Completed"));
    });
}

function toggleGoal(id) {
    const entry = diaryData.dreams.find(item => item.id === id);
    if (!entry) return;
    entry.completed = !entry.completed;
    saveStorage();
    displayDreams();
}

/* -------------------------------
   VISION BOARD
-------------------------------- */

function saveVisionImages() {
    const entry = {
        title: getValue("visionTitle"),
        image: getValue("visionImage"),
        description: getValue("visionDescription")
    };

    if (!entry.title && !entry.image && !entry.description) {
        showMessage("Please add something to your vision board ♡");
        return;
    }

    if (!addEntry("vision", entry)) return;

    clearFields("visionTitle", "visionImage", "visionDescription");
    displayVisionImages();
    showMessage("Your vision board has been updated ♡");
}

function displayVisionImages() {
    renderList("visionEntries", diaryData.vision, "Picture the life you are creating ♡", entry =>
        createCard(entry.title, entry.description, "", "vision", entry.id,
            entry.image ? `<img src="${escapeHTML(entry.image)}" alt="Vision board image">` : ""));
}

/* -------------------------------
   PEOPLE I LOVE
-------------------------------- */

function savePerson() {
    const name = getValue("personName");
    const memory = getValue("personMemory");

    if (!name && !memory) {
        showMessage("Please add a name or a memory ♡");
        return;
    }

    const entry = { name, type: getValue("personType"), date: getValue("personDate") || today(), memory };
    if (!addEntry("relationships", entry)) return;

    clearFields("personName", "personMemory");
    displayPeople();
    showMessage("Your memory has been saved ♡");
}

function displayPeople() {
    renderList("peopleEntries", diaryData.relationships, "Keep the people you love close ♡", entry =>
        createCard(entry.name || entry.type || "Special memory",
            [entry.type, entry.memory].filter(Boolean).join("\n"),
            entry.date, "relationships", entry.id));
}

/* -------------------------------
   FINANCIAL DIARY
-------------------------------- */

function saveMoney() {
    const amount = Number(getValue("moneyAmount"));

    if (!amount || amount <= 0) {
        showMessage("Please enter a valid amount ♡");
        return;
    }

    const entry = {
        type: getValue("moneyType"),
        amount,
        category: getValue("moneyCategory"),
        date: getValue("moneyDate") || today(),
        note: getValue("moneyNote")
    };
    if (!addEntry("finances", entry)) return;

    clearFields("moneyAmount", "moneyNote");
    displayMoney();
    showMessage("Your financial entry has been saved ♡");
}

function displayMoney() {
    renderList("moneyEntries", diaryData.finances, "Your financial journey starts here ♡", entry =>
        createCard(`${entry.type || "Transaction"} — ${kes(entry.amount)}`,
            [entry.category, entry.note].filter(Boolean).join("\n"),
            entry.date, "finances", entry.id));
}

/* -------------------------------
   LETTERS TO FUTURE ME
-------------------------------- */

function saveFutureLetter() {
    const content = getValue("futureContent");

    if (!content) {
        showMessage("Write a letter to your future self first ♡");
        return;
    }

    const entry = {
        title: getValue("futureTitle"),
        content,
        openDate: getValue("futureOpenDate") || today(),
        date: today()
    };
    if (!addEntry("letters", entry)) return;

    clearFields("futureTitle", "futureContent");
    displayFutureLetters();
    showMessage("Your letter has been sealed ♡");
}

function displayFutureLetters() {
    renderList("futureEntries", diaryData.letters, "A little message for the future ♡", entry => {
        const sealed = entry.openDate > today();
        return createCard(
            entry.title || "A letter to my future self",
            sealed ? `Sealed until ${formatDate(entry.openDate)} ♡` : entry.content,
            entry.date, "letters", entry.id
        );
    });
}

/* -------------------------------
   MONTHLY AND YEARLY REFLECTIONS
-------------------------------- */

function saveReflection() {
    const entry = {
        month: getValue("reflectionMonth"),
        year: getValue("reflectionYear") || String(new Date().getFullYear()),
        wins: getValue("reflectionWins"),
        challenges: getValue("reflectionChallenges"),
        lessons: getValue("reflectionLessons"),
        goals: getValue("reflectionGoals")
    };

    if (!entry.wins && !entry.challenges && !entry.lessons && !entry.goals) {
        showMessage("Please write something about your reflection ♡");
        return;
    }

    entry.date = today();
    if (!addEntry("reflections", entry)) return;

    clearFields("reflectionWins", "reflectionChallenges", "reflectionLessons", "reflectionGoals");
    displayReflections();
    showMessage("Your reflection has been saved ♡");
}

function displayReflections() {
    renderList("reflectionEntries", diaryData.reflections, "Celebrate how far you have come ♡", entry => {
        const sections = [["Wins", entry.wins], ["Challenges", entry.challenges], ["Lessons", entry.lessons], ["Goals", entry.goals]];
        const text = sections.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`).join("\n");
        return createCard(`${entry.month || "Reflection"} ${entry.year || ""}`, text, entry.date, "reflections", entry.id);
    });
}

/* -------------------------------
   BUCKET LIST AND TRAVEL
-------------------------------- */

function saveTravel() {
    const place = getValue("travelPlace");

    if (!place) {
        showMessage("Please enter a place for your bucket list ♡");
        return;
    }

    const entry = { place, date: getValue("travelDate"), notes: getValue("travelNotes"), completed: false };
    if (!addEntry("travels", entry)) return;

    clearFields("travelPlace", "travelNotes");
    displayTravel();
    showMessage("Your bucket list has been updated ♡");
}

function displayTravel() {
    renderList("travelEntries", diaryData.travels, "The world is waiting for you ♡", entry =>
        createCard(entry.place, entry.notes, entry.date, "travels", entry.id,
            checkbox(entry.completed, `toggleTravel('${entry.id}')`, "Visited")));
}

function toggleTravel(id) {
    const entry = diaryData.travels.find(item => item.id === id);
    if (!entry) return;
    entry.completed = !entry.completed;
    saveStorage();
    displayTravel();
}

/* -------------------------------
   MEMORY CALENDAR
-------------------------------- */

function changeCalendarMonth(amount) {
    calendarDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth() + amount, 1);
    renderMemoryCalendar();
}

function renderMemoryCalendar() {
    if (!byId("memoryCalendar")) return;

    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const memoryDays = new Set([...diaryData.diaries, ...diaryData.moods, ...diaryData.gratitude].map(entry => entry.date));
    const todayKey = today();

    setText("calendarMonthTitle", calendarDate.toLocaleDateString("en-GB", { month: "long", year: "numeric" }));

    let html = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
        .map(name => `<div class="calendar-weekday">${name}</div>`).join("");
    html += `<div class="calendar-day empty"></div>`.repeat(firstDay);

    for (let day = 1; day <= daysInMonth; day++) {
        const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        const hasMemory = memoryDays.has(key);
        const classes = ["calendar-day", hasMemory && "has-memory", key === todayKey && "is-today", key === selectedCalendarDay && "selected"]
            .filter(Boolean).join(" ");
        html += `<button type="button" class="${classes}" onclick="selectCalendarDate('${key}')">${day}${hasMemory ? '<span class="calendar-dot"></span>' : ""}</button>`;
    }

    setHTML("memoryCalendar", html);
}

function selectCalendarDate(date) {
    selectedCalendarDay = date;
    setText("selectedCalendarDate", formatDate(date));
    displaySelectedCalendarDate(date);
    renderMemoryCalendar();
}

function displaySelectedCalendarDate(date) {
    const items = [
        ...diaryData.diaries.map(entry => ({ kind: "Diary", text: entry.title || entry.content, date: entry.date })),
        ...diaryData.moods.map(entry => ({ kind: "Mood", text: entry.mood, date: entry.date })),
        ...diaryData.gratitude.map(entry => ({ kind: "Gratitude", text: entry.one || entry.two || entry.three, date: entry.date }))
    ].filter(item => item.date === date);

    setHTML("selectedCalendarEntries", items.length
        ? items.map(item => `<div class="entry-card"><h3>${escapeHTML(item.kind)}</h3><p>${escapeHTML(item.text || "Memory")}</p></div>`).join("")
        : emptyMessage("No memories saved on this date ♡"));
}

function writeCalendarEntry() {
    setValue(selectedCalendarDay || today(), "diaryDate");
    showSection("diary");
}

/* -------------------------------
   DASHBOARD
-------------------------------- */

function renderDashboard() {
    const month = today().slice(0, 7);
    const countThisMonth = list => list.filter(entry => (entry.date || "").startsWith(month)).length;

    const diaryThisMonth = countThisMonth(diaryData.diaries);
    const moodsThisMonth = countThisMonth(diaryData.moods);
    const gratitudeThisMonth = countThisMonth(diaryData.gratitude);

    const completedHabits = diaryData.habits.reduce((total, entry) => {
        return total + habitIds.filter(id => entry[id]).length;
    }, 0);

    const netBalance = diaryData.finances.reduce((total, entry) => {
        const type = String(entry.type || "").toLowerCase();
        const amount = Number(entry.amount || 0);
        if (type.includes("expense")) return total - amount;
        if (type.includes("income") || type.includes("saving")) return total + amount;
        return total;
    }, 0);

    const latestMood = [...diaryData.moods].sort((a, b) => (b.date || "").localeCompare(a.date || ""))[0];

    setText("dashboardMonth", new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" }));
    setText("statDiaryEntries", diaryData.diaries.length);
    setText("statLatestMood", latestMood ? latestMood.mood : "—");
    setText("statSavings", kes(netBalance));
    setText("statDreams", diaryData.dreams.length);
    setText("statHabits", completedHabits);
    setText("statPhotos", diaryData.photos.length);
    setText("monthlyDiaryCount", diaryThisMonth);
    setText("monthlyMoodCount", moodsThisMonth);
    setText("monthlyGratitudeCount", gratitudeThisMonth);

    const percentage = Math.min(100, Math.round((diaryThisMonth + moodsThisMonth + gratitudeThisMonth) / 30 * 100));
    setText("monthlyProgressText", `${percentage}% of your monthly journey`);

    const bar = byId("monthlyProgressBar");
    if (bar) bar.style.width = percentage + "%";
}

/* -------------------------------
   MOOD ANALYTICS
-------------------------------- */

function renderMoodAnalytics() {
    const moods = diaryData.moods;
    const counts = {};
    moods.forEach(entry => {
        counts[entry.mood] = (counts[entry.mood] || 0) + 1;
    });
    const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const month = today().slice(0, 7);

    setText("analyticsTotalMoods", moods.length);
    setText("analyticsMonthlyMoods", moods.filter(entry => (entry.date || "").startsWith(month)).length);
    setText("analyticsTopMood", ranked.length ? ranked[0][0] : "—");

    const week = Array.from({ length: 7 }, (_, index) => {
        const date = new Date();
        date.setDate(date.getDate() - (6 - index));
        const key = dateKey(date);
        return {
            label: date.toLocaleDateString("en-GB", { weekday: "short" }),
            count: moods.filter(entry => entry.date === key).length
        };
    });
    const peak = Math.max(1, ...week.map(day => day.count));

    setHTML("moodWeeklyChart", `<div class="weekly-chart">${week.map(day => `
        <div class="chart-column">
            <span class="chart-count">${day.count}</span>
            <div class="chart-bar-area"><div class="chart-bar" style="height:${Math.round(day.count / peak * 100)}%"></div></div>
            <span class="chart-label">${day.label}</span>
        </div>`).join("")}</div>`);

    setHTML("analyticsMoodHistory", ranked.length
        ? ranked.map(([mood, count]) => `<div class="analytics-row"><span>${escapeHTML(mood)}</span><strong>${count}</strong></div>`).join("")
        : emptyMessage("Your mood analytics will appear here ♡"));
}

/* -------------------------------
   PRIVATE VAULT (AES-GCM)
-------------------------------- */

const vaultSupported = () => !!(window.crypto && window.crypto.subtle);

function toBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
}

const fromBase64 = value => Uint8Array.from(atob(value), character => character.charCodeAt(0));

async function deriveVaultKey(password, salt) {
    const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
        { name: "PBKDF2", salt, iterations: 150000, hash: "SHA-256" },
        material,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"]
    );
}

function setVaultVisibility(unlocked) {
    const hasVault = !!store.get(VAULT_KEY);
    setDisplay("vaultSetup", !unlocked && !hasVault);
    setDisplay("vaultUnlock", !unlocked && hasVault);
    setDisplay("vaultWorkspace", unlocked);
}

async function setupVault() {
    if (!vaultSupported()) {
        showMessage(VAULT_NEEDS_SECURE);
        return;
    }

    const password = getValue("vaultNewPassword");
    const confirmPassword = getValue("vaultConfirmPassword");

    if (password.length < 6) {
        showMessage("Your password must have at least 6 characters.");
        return;
    }
    if (password !== confirmPassword) {
        showMessage("Your passwords do not match.");
        return;
    }
    if (store.get(VAULT_KEY)) {
        showMessage("Your vault is already set up. Please unlock it.");
        return;
    }

    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveVaultKey(password, salt);
    const check = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode("My Secret Diary Vault"));

    const vault = { salt: toBase64(salt), iv: toBase64(iv), data: toBase64(check), entries: [] };
    if (!store.set(VAULT_KEY, JSON.stringify(vault))) {
        showMessage(NO_ROOM);
        return;
    }

    unlockedVaultPassword = password;
    clearFields("vaultNewPassword", "vaultConfirmPassword");
    setVaultVisibility(true);
    await displayVault();
    showMessage("Your private vault has been created ♡");
}

async function unlockVault() {
    if (!vaultSupported()) {
        showMessage(VAULT_NEEDS_SECURE);
        return;
    }

    const password = getValue("vaultLoginPassword");
    const saved = store.get(VAULT_KEY);

    if (!saved) {
        showMessage("Please set up your private vault first.");
        return;
    }

    try {
        const vault = JSON.parse(saved);
        const key = await deriveVaultKey(password, fromBase64(vault.salt));
        const decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(vault.iv) }, key, fromBase64(vault.data));
        if (decoder.decode(decrypted) !== "My Secret Diary Vault") throw new Error("Wrong password");

        unlockedVaultPassword = password;
        clearFields("vaultLoginPassword");
        setText("vaultUnlockMessage", "");
        setVaultVisibility(true);
        await displayVault();
    } catch (error) {
        setText("vaultUnlockMessage", "That password did not open your vault. Please try again.");
    }
}

async function readVaultEntries(vault, password) {
    if (!vault.entries || !vault.entries.length) return [];

    const key = await deriveVaultKey(password, fromBase64(vault.salt));
    const item = vault.entries[0];
    const decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(item.iv) }, key, fromBase64(item.data));
    return JSON.parse(decoder.decode(decrypted));
}

async function writeVaultEntries(vault, entries, password) {
    const key = await deriveVaultKey(password, fromBase64(vault.salt));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(JSON.stringify(entries)));
    const updated = { ...vault, entries: [{ iv: toBase64(iv), data: toBase64(encrypted) }] };
    if (!store.set(VAULT_KEY, JSON.stringify(updated))) throw new Error("Storage full");
}

async function saveVault() {
    if (!unlockedVaultPassword) {
        showMessage("Please unlock your vault first.");
        return;
    }

    const title = getValue("vaultTitle");
    const content = getValue("vaultContent");

    if (!title && !content) {
        showMessage("Please write something for your private vault.");
        return;
    }

    try {
        const vault = JSON.parse(store.get(VAULT_KEY));
        const entries = await readVaultEntries(vault, unlockedVaultPassword);
        entries.unshift({ id: makeId(), title, content, date: today() });
        await writeVaultEntries(vault, entries, unlockedVaultPassword);

        clearFields("vaultTitle", "vaultContent");
        await displayVault();
        showMessage("Your private entry has been encrypted and saved ♡");
    } catch (error) {
        showMessage("Unable to save your private entry. This device may be out of space.");
    }
}

async function displayVault() {
    if (!unlockedVaultPassword) return;

    try {
        const vault = JSON.parse(store.get(VAULT_KEY));
        const entries = await readVaultEntries(vault, unlockedVaultPassword);

        renderList("vaultEntries", entries, "Your private memories will appear here ♡", entry => `
            <article class="entry-card">
                <div class="entry-card-content">
                    <h3>${escapeHTML(entry.title || "Private entry")}</h3>
                    ${entry.date ? `<small>${escapeHTML(formatDate(entry.date))}</small>` : ""}
                    <p>${escapeHTML(entry.content)}</p>
                </div>
                <button type="button" class="delete-btn" onclick="deleteVaultEntry('${entry.id}', this)">Delete</button>
            </article>`);
    } catch (error) {
        setHTML("vaultEntries", emptyMessage("Unable to open your vault."));
    }
}

async function deleteVaultEntry(id, button) {
    if (!unlockedVaultPassword || !confirmDelete(`vault:${id}`, button)) return;

    try {
        const vault = JSON.parse(store.get(VAULT_KEY));
        const entries = await readVaultEntries(vault, unlockedVaultPassword);
        await writeVaultEntries(vault, entries.filter(entry => entry.id !== id), unlockedVaultPassword);
        await displayVault();
    } catch (error) {
        showMessage("Unable to delete that entry. Please try again.");
    }
}

function lockVault() {
    unlockedVaultPassword = null;
    clearFields("vaultTitle", "vaultContent", "vaultLoginPassword");
    setHTML("vaultEntries", "");
    setVaultVisibility(false);
    showMessage("Your private vault is locked ♡");
}

function exportVaultBackup() {
    if (!unlockedVaultPassword) {
        showMessage("Unlock your vault before exporting.");
        return;
    }

    const saved = store.get(VAULT_KEY);
    if (!saved) return;

    const url = URL.createObjectURL(new Blob([saved], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "My_Secret_Diary_Vault_Backup.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function importVaultBackup() {
    const input = byId("vaultBackupFile");

    if (!input || !input.files.length) {
        showMessage("Please select a backup file first.");
        return;
    }

    const reader = new FileReader();
    reader.onload = () => {
        try {
            const backup = JSON.parse(reader.result);
            if (!backup.salt || !backup.iv || !backup.data) throw new Error("Invalid backup");
            if (!confirm("Import this backup? It will replace the current vault.")) return;

            if (!store.set(VAULT_KEY, JSON.stringify(backup))) throw new Error("Storage full");

            unlockedVaultPassword = null;
            setVaultVisibility(false);
            showMessage("Vault backup imported. Please unlock it.");
        } catch (error) {
            showMessage("This backup file could not be imported.");
        } finally {
            input.value = "";
        }
    };
    reader.readAsText(input.files[0]);
}

/* -------------------------------
   STARTUP
-------------------------------- */

function loadAll() {
    displayDiary();
    displayMoods();
    displayGratitude();
    displayHabits();
    loadHabits();
    displayPhotos();
    displayDreams();
    displayVisionImages();
    displayPeople();
    displayMoney();
    displayFutureLetters();
    displayReflections();
    displayTravel();
    refreshViews();
}

function initializeDiary() {
    setValue(today(), "diaryDate", "moodDate", "gratitudeDate", "habitDate", "photoDate", "moneyDate");

    const habitDate = byId("habitDate");
    if (habitDate) habitDate.addEventListener("change", loadHabits);

    setVaultVisibility(false);
    loadAll();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeDiary);
} else {
    initializeDiary();
}