
"use strict";

/* =====================================
   AZAN APP - MAIN SETTINGS
===================================== */

const APP_TIME_ZONE = "Africa/Cairo";
const DAILY_QURAN_GOAL = 5;

const cities = {
    "6october": { name: "6 أكتوبر", lat: 29.9285, lng: 30.9188 },
    cairo: { name: "القاهرة", lat: 30.0444, lng: 31.2357 },
    giza: { name: "الجيزة", lat: 30.0131, lng: 31.2089 },
    alex: { name: "الإسكندرية", lat: 31.2001, lng: 29.9187 },
    mansoura: { name: "المنصورة", lat: 31.0409, lng: 31.3785 },
    tanta: { name: "طنطا", lat: 30.7865, lng: 31.0004 },
    aswan: { name: "أسوان", lat: 24.0889, lng: 32.8998 },
    luxor: { name: "الأقصر", lat: 25.6872, lng: 32.6396 }
};

const prayerNames = {
    fajr: "الفجر",
    dhuhr: "الظهر",
    asr: "العصر",
    maghrib: "المغرب",
    isha: "العشاء"
};

const prayerKeys = ["fajr", "dhuhr", "asr", "maghrib", "isha"];

let selectedCity = localStorage.getItem("azan_city") || "6october";
let todayPrayerSchedule = null;
let tomorrowPrayerSchedule = null;
let nextPrayerObject = null;
let lastPrayerCheck = "";
let tasbeehCount = Number(localStorage.getItem("azan_tasbeeh") || 0);
let audioUnlocked = false;
let activeAudioUrl = null;

const audioElement = document.getElementById("adhanAudio");


/* =====================================
   BASIC HELPERS
===================================== */

function getElement(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const element = getElement(id);
    if (element) element.textContent = value;
}

function pad(number) {
    return String(number).padStart(2, "0");
}

function formatTime(date) {
    return new Intl.DateTimeFormat("ar-EG", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
        timeZone: APP_TIME_ZONE
    }).format(date);
}

function getTodayKey() {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: APP_TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());
}

function getCairoDate() {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: APP_TIME_ZONE,
        year: "numeric",
        month: "numeric",
        day: "numeric"
    }).formatToParts(new Date());

    const values = {};
    parts.forEach(part => values[part.type] = Number(part.value));

    return new Date(values.year, values.month - 1, values.day);
}

function addDays(date, days) {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
}


/* =====================================
   CLOCK AND DATE
===================================== */

function updateClock() {
    const now = new Date();

    setText("clock", new Intl.DateTimeFormat("en-GB", {
        timeZone: APP_TIME_ZONE,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
    }).format(now));

    const gregorian = new Intl.DateTimeFormat("ar-EG", {
        timeZone: APP_TIME_ZONE,
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric"
    }).format(now);

    const hijri = new Intl.DateTimeFormat("ar-SA-u-ca-islamic", {
        timeZone: APP_TIME_ZONE,
        year: "numeric",
        month: "long",
        day: "numeric"
    }).format(now);

    setText("currentDate", gregorian + " | " + hijri);
}


/* =====================================
   THEME
===================================== */

function toggleTheme() {
    document.body.classList.toggle("light");

    const light = document.body.classList.contains("light");
    localStorage.setItem("azan_theme", light ? "light" : "dark");

    const button = document.querySelector(".theme-button");
    if (button) button.textContent = light ? "🌙" : "☀️";
}

function loadTheme() {
    const theme = localStorage.getItem("azan_theme");

    if (theme === "light") {
        document.body.classList.add("light");
        const button = document.querySelector(".theme-button");
        if (button) button.textContent = "🌙";
    }
}


/* =====================================
   PRAYER TIMES
===================================== */

function calculateSchedule(date) {
    if (!window.adhan) {
        throw new Error("مكتبة حساب مواقيت الصلاة لم يتم تحميلها.");
    }

    const city = cities[selectedCity];
    const coordinates = new adhan.Coordinates(city.lat, city.lng);
    const parameters = adhan.CalculationMethod.Egyptian();

    parameters.madhab = adhan.Madhab.Shafi;

    return new adhan.PrayerTimes(coordinates, date, parameters);
}

function calculatePrayerTimes() {
    try {
        const today = getCairoDate();

        todayPrayerSchedule = calculateSchedule(today);
        tomorrowPrayerSchedule = calculateSchedule(addDays(today, 1));

        updatePrayerList();
        updateNextPrayer();
        updateLocationNote();

        lastPrayerCheck = "";
    } catch (error) {
        console.error(error);
        setText("nextPrayerName", "تعذر الحساب");
        setText("nextPrayerTime", "--:--");
        setText("countdown", "--:--:--");
    }
}

function updatePrayerList() {
    if (!todayPrayerSchedule) return;

    prayerKeys.forEach(key => {
        setText(key + "Time", formatTime(todayPrayerSchedule[key]));
    });
}

function updateLocationNote() {
    const city = cities[selectedCity];
    setText("locationNote", "الموقع: " + city.name);
}

function changeCity() {
    const select = getElement("citySelect");
    if (!select || !cities[select.value]) return;

    selectedCity = select.value;
    localStorage.setItem("azan_city", selectedCity);

    calculatePrayerTimes();
}

function getUpcomingPrayer() {
    if (!todayPrayerSchedule || !tomorrowPrayerSchedule) return null;

    const now = new Date();

    for (const key of prayerKeys) {
        const prayerDate = todayPrayerSchedule[key];

        if (prayerDate > now) {
            return {
                key,
                name: prayerNames[key],
                date: prayerDate
            };
        }
    }

    return {
        key: "fajr",
        name: prayerNames.fajr,
        date: tomorrowPrayerSchedule.fajr
    };
}

function updateNextPrayer() {
    nextPrayerObject = getUpcomingPrayer();

    if (!nextPrayerObject) return;

    setText("nextPrayerName", nextPrayerObject.name);
    setText("nextPrayerTime", formatTime(nextPrayerObject.date));

    const difference = Math.max(
        0,
        nextPrayerObject.date.getTime() - Date.now()
    );

    const totalSeconds = Math.floor(difference / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    setText(
        "countdown",
        pad(hours) + ":" + pad(minutes) + ":" + pad(seconds)
    );
}


/* =====================================
   QURAN DAILY TRACKER
===================================== */

function loadQuranProgress() {
    const today = getTodayKey();
    const savedDate = localStorage.getItem("quran_date");

    if (savedDate !== today) {
        localStorage.setItem("quran_date", today);
        localStorage.setItem("quran_pages", "0");
    }

    updateQuranProgress();
}

function getPagesRead() {
    return Number(localStorage.getItem("quran_pages") || 0);
}

function changePages(amount) {
    let pages = getPagesRead();
    pages = Math.max(0, pages + amount);

    localStorage.setItem("quran_pages", String(pages));
    updateQuranProgress();
}

function updateQuranProgress() {
    const pages = getPagesRead();
    const percentage = Math.min(100, (pages / DAILY_QURAN_GOAL) * 100);

    setText("pagesRead", pages);
    setText("dailyGoal", DAILY_QURAN_GOAL + " صفحات");
    setText(
        "progressText",
        "قرأت " + pages + " من " + DAILY_QURAN_GOAL + " صفحات"
    );

    const progress = getElement("progress");
    if (progress) progress.style.width = percentage + "%";
}


/* =====================================
   MODAL SYSTEM
===================================== */

function openPage(page) {
    const modal = getElement("pageModal");
    const title = getElement("modalTitle");
    const body = getElement("modalBody");

    if (!modal || !title || !body) return;

    const pages = {
        quran: { title: "📖 القرآن الكريم", render: renderQuran },
        azkar: { title: "📿 الأذكار", render: renderAzkar },
        adhan: { title: "🔊 إعدادات الأذان", render: renderAdhanSettings },
        dua: { title: "🤲 الأدعية", render: renderDuas },
        tasbeeh: { title: "📿 السبحة الإلكترونية", render: renderTasbeeh },
        about: { title: "ℹ️ عن التطبيق", render: renderAbout },
        worship: { title: "🌙 قيام الليل والسنن", render: renderWorship }
    };

    if (!pages[page]) return;

    title.textContent = pages[page].title;
    body.innerHTML = "";
    pages[page].render(body);

    modal.style.display = "flex";
    document.body.style.overflow = "hidden";

    if (page === "adhan") {
        loadSavedAudioNames();
    }
}

function closePage() {
    const modal = getElement("pageModal");
    if (modal) modal.style.display = "none";

    document.body.style.overflow = "";
}

function modalBackdrop(event) {
    if (event.target === getElement("pageModal")) {
        closePage();
    }
}

function scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
    document.querySelectorAll(".bottom-nav button").forEach(button => {
        button.classList.remove("active");
    });
    document.querySelector(".bottom-nav button")?.classList.add("active");
}


/* =====================================
   QURAN SECTION
===================================== */

const surahs = [
    ["الفاتحة", 7, "مكية"], ["البقرة", 286, "مدنية"],
    ["آل عمران", 200, "مدنية"], ["النساء", 176, "مدنية"],
    ["المائدة", 120, "مدنية"], ["الأنعام", 165, "مكية"],
    ["الأعراف", 206, "مكية"], ["الأنفال", 75, "مدنية"],
    ["التوبة", 129, "مدنية"], ["يونس", 109, "مكية"],
    ["هود", 123, "مكية"], ["يوسف", 111, "مكية"],
    ["الرعد", 43, "مدنية"], ["إبراهيم", 52, "مكية"],
    ["الحجر", 99, "مكية"], ["النحل", 128, "مكية"],
    ["الإسراء", 111, "مكية"], ["الكهف", 110, "مكية"],
    ["مريم", 98, "مكية"], ["طه", 135, "مكية"],
    ["الأنبياء", 112, "مكية"], ["الحج", 78, "مدنية"],
    ["المؤمنون", 118, "مكية"], ["النور", 64, "مدنية"],
    ["الفرقان", 77, "مكية"], ["الشعراء", 227, "مكية"],
    ["النمل", 93, "مكية"], ["القصص", 88, "مكية"],
    ["العنكبوت", 69, "مكية"], ["الروم", 60, "مكية"],
    ["لقمان", 34, "مكية"], ["السجدة", 30, "مكية"],
    ["الأحزاب", 73, "مدنية"], ["سبأ", 54, "مكية"],
    ["فاطر", 45, "مكية"], ["يس", 83, "مكية"],
    ["الصافات", 182, "مكية"], ["ص", 88, "مكية"],
    ["الزمر", 75, "مكية"], ["غافر", 85, "مكية"],
    ["فصلت", 54, "مكية"], ["الشورى", 53, "مكية"],
    ["الزخرف", 89, "مكية"], ["الدخان", 59, "مكية"],
    ["الجاثية", 37, "مكية"], ["الأحقاف", 35, "مكية"],
    ["محمد", 38, "مدنية"], ["الفتح", 29, "مدنية"],
    ["الحجرات", 18, "مدنية"], ["ق", 45, "مكية"],
    ["الذاريات", 60, "مكية"], ["الطور", 49, "مكية"],
    ["النجم", 62, "مكية"], ["القمر", 55, "مكية"],
    ["الرحمن", 78, "مدنية"], ["الواقعة", 96, "مكية"],
    ["الحديد", 29, "مدنية"], ["المجادلة", 22, "مدنية"],
    ["الحشر", 24, "مدنية"], ["الممتحنة", 13, "مدنية"],
    ["الصف", 14, "مدنية"], ["الجمعة", 11, "مدنية"],
    ["المنافقون", 11, "مدنية"], ["التغابن", 18, "مدنية"],
    ["الطلاق", 12, "مدنية"], ["التحريم", 12, "مدنية"],
    ["الملك", 30, "مكية"], ["القلم", 52, "مكية"],
    ["الحاقة", 52, "مكية"], ["المعارج", 44, "مكية"],
    ["نوح", 28, "مكية"], ["الجن", 28, "مكية"],
    ["المزمل", 20, "مكية"], ["المدثر", 56, "مكية"],
    ["القيامة", 40, "مكية"], ["الإنسان", 31, "مدنية"],
    ["المرسلات", 50, "مكية"], ["النبأ", 40, "مكية"],
    ["النازعات", 46, "مكية"], ["عبس", 42, "مكية"],
    ["التكوير", 29, "مكية"], ["الانفطار", 19, "مكية"],
    ["المطففين", 36, "مكية"], ["الانشقاق", 25, "مكية"],
    ["البروج", 22, "مكية"], ["الطارق", 17, "مكية"],
    ["الأعلى", 19, "مكية"], ["الغاشية", 26, "مكية"],
    ["الفجر", 30, "مكية"], ["البلد", 20, "مكية"],
    ["الشمس", 15, "مكية"], ["الليل", 21, "مكية"],
    ["الضحى", 11, "مكية"], ["الشرح", 8, "مكية"],
    ["التين", 8, "مكية"], ["العلق", 19, "مكية"],
    ["القدر", 5, "مكية"], ["البينة", 8, "مدنية"],
    ["الزلزلة", 8, "مدنية"], ["العاديات", 11, "مكية"],
    ["القارعة", 11, "مكية"], ["التكاثر", 8, "مكية"],
    ["العصر", 3, "مكية"], ["الهمزة", 9, "مكية"],
    ["الفيل", 5, "مكية"], ["قريش", 4, "مكية"],
    ["الماعون", 7, "مكية"], ["الكوثر", 3, "مكية"],
    ["الكافرون", 6, "مكية"], ["النصر", 3, "مدنية"],
    ["المسد", 5, "مكية"], ["الإخلاص", 4, "مكية"],
    ["الفلق", 5, "مكية"], ["الناس", 6, "مكية"]
];

function renderQuran(container) {
    container.innerHTML = `
        <div class="modal-card">
            <h3>وردك اليومي</h3>
            <p>هدفك اليوم ${DAILY_QURAN_GOAL} صفحات. تابع تقدمك من الصفحة الرئيسية.</p>
            <button class="action-button" onclick="closePage();scrollToTop()">متابعة الورد</button>
        </div>
        <div class="modal-card">
            <h3>معلومات عن القرآن الكريم</h3>
            <p>القرآن الكريم 114 سورة، مقسّم إلى 30 جزءًا و60 حزبًا، وعدد صفحاته في مصحف المدينة الشائع 604 صفحات. ويضم سورًا مكية ومدنية.</p>
            <p class="muted">قد تختلف بعض تفاصيل التصنيف في مواضع وقع فيها خلاف بين أهل العلم. عدد الصفحات مرتبط بطبعة المصحف.</p>
        </div>
        <div class="modal-card">
            <h3>فهرس سور القرآن الكريم</h3>
            <input class="modal-input" id="surahSearch" placeholder="ابحث عن سورة..." oninput="filterSurahs()">
            <div id="surahList"></div>
        </div>
        <p class="muted">الفهرس يعرض أسماء السور وعدد آياتها. نص المصحف والتلاوة يحتاجان إضافة مصدر قرآني موثوق في مرحلة لاحقة.</p>
    `;

    renderSurahList(surahs.map((surah, index) => [...surah, index + 1]));
}

function renderSurahList(list) {
    const target = getElement("surahList");
    if (!target) return;

    target.innerHTML = list.map(surah => `
        <div class="setting-row">
            <div>
                <strong>${surah[3]}. ${surah[0]}</strong>
                <div class="muted">${surah[2]} • ${surah[1]} آية</div>
            </div>
        </div>
    `).join("");
}

function filterSurahs() {
    const query = (getElement("surahSearch")?.value || "").trim();
    const filtered = surahs.map((surah, index) => [...surah, index + 1])
        .filter(surah => surah[0].includes(query));
    renderSurahList(filtered);
}


/* =====================================
   AZKAR
===================================== */

const azkarGroups = {
    morning: {
        title: "أذكار الصباح",
        items: [
            ["آية الكرسي", "الله لا إله إلا هو الحي القيوم لا تأخذه سنة ولا نوم له ما في السماوات وما في الأرض من ذا الذي يشفع عنده إلا بإذنه يعلم ما بين أيديهم وما خلفهم ولا يحيطون بشيء من علمه إلا بما شاء وسع كرسيه السماوات والأرض ولا يؤوده حفظهما وهو العلي العظيم.", 1],
            ["سورة الإخلاص", "قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ", 3],
            ["سورة الفلق", "قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝ مِن شَرِّ مَا خَلَقَ ۝ وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ ۝ وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ ۝ وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ", 3],
            ["سورة الناس", "قُلْ أَعُوذُ بِرَبِّ النَّاسِ ۝ مَلِكِ النَّاسِ ۝ إِلَٰهِ النَّاسِ ۝ مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ ۝ الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ ۝ مِنَ الْجِنَّةِ وَالنَّاسِ", 3],
            ["ذكر الصباح", "أصبحنا وأصبح الملك لله، والحمد لله، لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير.", 1],
            ["سيد الاستغفار", "اللهم أنت ربي لا إله إلا أنت، خلقتني وأنا عبدك، وأنا على عهدك ووعدك ما استطعت، أعوذ بك من شر ما صنعت، أبوء لك بنعمتك علي، وأبوء بذنبي فاغفر لي، فإنه لا يغفر الذنوب إلا أنت.", 1],
            ["التسبيح", "سبحان الله وبحمده.", 100]
        ]
    },
    evening: {
        title: "أذكار المساء",
        items: [
            ["آية الكرسي", "الله لا إله إلا هو الحي القيوم لا تأخذه سنة ولا نوم له ما في السماوات وما في الأرض من ذا الذي يشفع عنده إلا بإذنه يعلم ما بين أيديهم وما خلفهم ولا يحيطون بشيء من علمه إلا بما شاء وسع كرسيه السماوات والأرض ولا يؤوده حفظهما وهو العلي العظيم.", 1],
            ["سورة الإخلاص", "قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ", 3],
            ["سورة الفلق", "قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝ مِن شَرِّ مَا خَلَقَ ۝ وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ ۝ وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ ۝ وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ", 3],
            ["سورة الناس", "قُلْ أَعُوذُ بِرَبِّ النَّاسِ ۝ مَلِكِ النَّاسِ ۝ إِلَٰهِ النَّاسِ ۝ مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ ۝ الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ ۝ مِنَ الْجِنَّةِ وَالنَّاسِ", 3],
            ["ذكر المساء", "أمسينا وأمسى الملك لله، والحمد لله، لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير.", 1],
            ["الاستغفار", "أستغفر الله وأتوب إليه.", 100]
        ]
    },
    afterPrayer: {
        title: "أذكار بعد الصلاة",
        items: [
            ["الاستغفار", "أستغفر الله.", 3],
            ["دعاء السلام", "اللهم أنت السلام ومنك السلام تباركت يا ذا الجلال والإكرام.", 1],
            ["التسبيح", "سبحان الله.", 33],
            ["التحميد", "الحمد لله.", 33],
            ["التكبير", "الله أكبر.", 33],
            ["التهليل", "لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير.", 1]
        ]
    }
};

function renderAzkar(container) {
    container.innerHTML = `
        <div class="services-grid">
            <button class="service-card" onclick="showAzkarGroup('morning')">
                <div class="service-icon">🌅</div><h4>أذكار الصباح</h4>
            </button>
            <button class="service-card" onclick="showAzkarGroup('evening')">
                <div class="service-icon">🌇</div><h4>أذكار المساء</h4>
            </button>
            <button class="service-card" onclick="showAzkarGroup('afterPrayer')">
                <div class="service-icon">🤲</div><h4>بعد الصلاة</h4>
            </button>
        </div>
        <div id="azkarGroupContent"></div>
    `;
}

function showAzkarGroup(groupKey) {
    const group = azkarGroups[groupKey];
    const target = getElement("azkarGroupContent");
    if (!group || !target) return;

    target.innerHTML = `<h3 style="margin-top:20px">${group.title}</h3>` +
        group.items.map((item, index) => `
            <div class="modal-card">
                <h3>${item[0]}</h3>
                <p>${item[1]}</p>
                <div class="azkar-counter">
                    <span class="muted">التكرار: ${item[2]}</span>
                    <strong id="zekrCount${index}">${item[2]}</strong>
                    <button onclick="countZekr(${index},${item[2]})">تسبيح</button>
                </div>
            </div>
        `).join("");
}

function countZekr(index, total) {
    const element = getElement("zekrCount" + index);
    if (!element) return;

    let current = Number(element.textContent);
    if (current > 0) current--;

    element.textContent = current;

    if (current === 0) {
        element.style.color = "var(--gold2)";
        element.textContent = "اكتمل ✓";
    }
}


/* =====================================
   DUAS
===================================== */

const duas = [
    ["دعاء جامع من القرآن", "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ.", "سورة البقرة، الآية 201"],
    ["دعاء الثبات", "رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِنْ لَدُنْكَ رَحْمَةً إِنَّكَ أَنْتَ الْوَهَّابُ.", "سورة آل عمران، الآية 8"],
    ["دعاء صلاح الذرية والصلاة", "رَبِّ اجْعَلْنِي مُقِيمَ الصَّلَاةِ وَمِنْ ذُرِّيَّتِي رَبَّنَا وَتَقَبَّلْ دُعَاءِ.", "سورة إبراهيم، الآية 40"],
    ["دعاء تفريج الكرب", "لَا إِلَهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ.", "سورة الأنبياء، الآية 87"],
    ["دعاء العلم", "رَبِّ زِدْنِي عِلْمًا.", "سورة طه، الآية 114"],
    ["دعاء شرح الصدر", "رَبِّ اشْرَحْ لِي صَدْرِي ۝ وَيَسِّرْ لِي أَمْرِي ۝ وَاحْلُلْ عُقْدَةً مِنْ لِسَانِي ۝ يَفْقَهُوا قَوْلِي.", "سورة طه، الآيات 25–28"],
    ["دعاء الوالدين", "رَبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا.", "سورة الإسراء، الآية 24"],
    ["دعاء الرزق", "رَبِّ إِنِّي لِمَا أَنْزَلْتَ إِلَيَّ مِنْ خَيْرٍ فَقِيرٌ.", "سورة القصص، الآية 24"],
    ["دعاء المغفرة", "رَبَّنَا ظَلَمْنَا أَنْفُسَنَا وَإِنْ لَمْ تَغْفِرْ لَنَا وَتَرْحَمْنَا لَنَكُونَنَّ مِنَ الْخَاسِرِينَ.", "سورة الأعراف، الآية 23"],
    ["دعاء الهداية والسداد", "اللَّهُمَّ اهْدِنِي وَسَدِّدْنِي.", "صحيح مسلم، حديث 2725"],
    ["دعاء التيسير", "اللَّهُمَّ لَا سَهْلَ إِلَّا مَا جَعَلْتَهُ سَهْلًا، وَأَنْتَ تَجْعَلُ الْحَزْنَ إِذَا شِئْتَ سَهْلًا.", "رواه ابن حبان في صحيحه، وصححه الألباني"],
    ["سيد الاستغفار", "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي، فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ.", "صحيح البخاري، حديث 6306"]
];

function renderDuas(container) {
    container.innerHTML = duas.map(dua => `
        <div class="modal-card">
            <h3>${dua[0]}</h3>
            <p>${dua[1]}</p>
            <p class="muted">المصدر: ${dua[2]}</p>
            <button class="action-button secondary" onclick="copyText(${JSON.stringify(dua[1])})">نسخ الدعاء</button>
        </div>
    `).join("");
}

async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        alert("تم نسخ الدعاء");
    } catch (error) {
        alert("ميزة النسخ غير متاحة في هذا المتصفح.");
    }
}


/* =====================================
   TASBEEH
===================================== */

function renderTasbeeh(container) {
    container.innerHTML = `
        <div class="tasbeeh-display">
            <p>سبحان الله وبحمده</p>
            <div class="tasbeeh-number" id="tasbeehNumber">${tasbeehCount}</div>
            <button class="tasbeeh-button" onclick="increaseTasbeeh()">سبّح</button>
            <button class="action-button secondary" onclick="resetTasbeeh()">إعادة العداد</button>
        </div>
    `;
}

function increaseTasbeeh() {
    tasbeehCount++;
    localStorage.setItem("azan_tasbeeh", String(tasbeehCount));
    setText("tasbeehNumber", tasbeehCount);
}

function resetTasbeeh() {
    if (!confirm("هل تريد تصفير العداد؟")) return;
    tasbeehCount = 0;
    localStorage.setItem("azan_tasbeeh", "0");
    setText("tasbeehNumber", "0");
}


/* =====================================
   SUNNAH PRAYERS & NIGHT PRAYER
===================================== */

function renderWorship(container) {
    const sunnah = [
        ["قبل الفجر", "ركعتان", "من السنن الرواتب المؤكدة."],
        ["قبل الظهر", "أربع ركعات (مثنى مثنى)", "وردت أربع ركعات قبل الظهر، ويجوز صلاتها ركعتين ثم ركعتين."],
        ["بعد الظهر", "ركعتان", "من السنن الرواتب."],
        ["بعد المغرب", "ركعتان", "من السنن الرواتب."],
        ["بعد العشاء", "ركعتان", "من السنن الرواتب."],
        ["قبل العصر", "أربع ركعات مستحبة", "ورد الترغيب فيها، وليست من الرواتب المؤكدة."]
    ];

    container.innerHTML = `
        <div class="modal-card">
            <h3>السنن الرواتب</h3>
            <p>المشهور من السنن الرواتب اثنتا عشرة ركعة: ركعتان قبل الفجر، وأربع قبل الظهر، وركعتان بعد الظهر، وركعتان بعد المغرب، وركعتان بعد العشاء.</p>
            <p class="muted">تُصلّى النوافل ركعتين ركعتين. توجد اختلافات فقهية في بعض التفاصيل، فاسأل أهل العلم عند الحاجة.</p>
        </div>
        ${sunnah.map(item => `
            <div class="modal-card">
                <h3>${item[0]}</h3>
                <p><strong>${item[1]}</strong></p>
                <p class="muted">${item[2]}</p>
            </div>
        `).join("")}
        <div class="modal-card">
            <h3>قيام الليل والتهجد</h3>
            <p>وقت قيام الليل من بعد صلاة العشاء إلى طلوع الفجر. ويُسمّى تهجدًا غالبًا إذا كانت الصلاة بعد نوم.</p>
            <p>تُصلّى صلاة الليل ركعتين ركعتين، ويُختم بالوتر. ليس هناك عدد واحد لازم لكل الناس؛ صلِّ ما تيسّر لك.</p>
            <p class="muted">قال النبي ﷺ: «صلاة الليل مثنى مثنى» — صحيح البخاري وصحيح مسلم.</p>
        </div>
        <div class="modal-card">
            <h3>متابعة قيام الليل</h3>
            <label class="muted" for="qiyamRakaat">عدد الركعات (سجل شخصي)</label>
            <input class="modal-input" id="qiyamRakaat" type="number" min="0" max="30" step="1" value="${Number(localStorage.getItem("azan_qiyam_rakaat") || 0)}">
            <button class="action-button" onclick="saveQiyamRakaat()">حفظ العدد</button>
            <p class="muted">السجل للتذكير فقط، ولا يحدد عددًا شرعيًا واجبًا.</p>
        </div>
    `;
}

function saveQiyamRakaat() {
    const field = getElement("qiyamRakaat");
    if (!field) return;
    const parsed = Number.parseInt(field.value, 10);
    const value = Number.isFinite(parsed) ? Math.max(0, Math.min(30, parsed)) : 0;
    localStorage.setItem("azan_qiyam_rakaat", String(value));
    field.value = String(value);
    alert("تم حفظ عدد الركعات.");
}


/* =====================================
   ABOUT
===================================== */

function renderAbout(container) {
    container.innerHTML = `
        <div class="modal-card">
            <h3>AZAN | أذان</h3>
            <p>تطبيق إسلامي يساعدك على متابعة مواقيت الصلاة والأذكار والورد اليومي.</p>
        </div>
        <div class="modal-card">
            <h3>المميزات الحالية</h3>
            <p>• مواقيت الصلاة حسب المدينة
• عداد الصلاة القادمة
• أذكار الصباح والمساء
• أذكار بعد الصلاة
• أدعية متنوعة
• سبحة إلكترونية
• متابعة ورد القرآن
• الوضع الليلي والنهاري
• إعدادات صوت الأذان</p>
        </div>
        <div class="modal-card">
            <p class="muted">تنبيه: يجب إبقاء التطبيق مفتوحًا حتى يعمل التنبيه الصوتي في نسخة المتصفح. تشغيل الأذان في الخلفية بعد إغلاق التطبيق يحتاج إصدار Android Native.</p>
        </div>
    `;
}


/* =====================================
   AUDIO DATABASE - INDEXED DB
===================================== */

const DB_NAME = "AzanAudioDB";
const DB_STORE = "audio";

function openAudioDB() {
    return new Promise((resolve, reject) => {
        if (!window.indexedDB) {
            reject(new Error("التخزين المحلي غير مدعوم."));
            return;
        }

        const request = indexedDB.open(DB_NAME, 1);

        request.onupgradeneeded = event => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(DB_STORE)) {
                db.createObjectStore(DB_STORE);
            }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function saveAudio(key, file) {
    const db = await openAudioDB();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(DB_STORE, "readwrite");
        transaction.objectStore(DB_STORE).put(file, key);

        transaction.oncomplete = () => {
            db.close();
            resolve(true);
        };

        transaction.onerror = () => {
            db.close();
            reject(transaction.error);
        };
    });
}

async function getAudio(key) {
    const db = await openAudioDB();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(DB_STORE, "readonly");
        const request = transaction.objectStore(DB_STORE).get(key);

        request.onsuccess = () => {
            db.close();
            resolve(request.result || null);
        };

        request.onerror = () => {
            db.close();
            reject(request.error);
        };
    });
}

async function deleteAudio(key) {
    const db = await openAudioDB();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(DB_STORE, "readwrite");
        transaction.objectStore(DB_STORE).delete(key);

        transaction.oncomplete = () => {
            db.close();
            resolve(true);
        };

        transaction.onerror = () => {
            db.close();
            reject(transaction.error);
        };
    });
}


/* =====================================
   ADHAN SETTINGS
===================================== */

function getAdhanEnabled(key) {
    return localStorage.getItem("adhan_enabled_" + key) === "true";
}

function setAdhanEnabled(key, enabled) {
    localStorage.setItem("adhan_enabled_" + key, String(enabled));
}

function getPrayerNotificationEnabled(key) {
    return localStorage.getItem("azan_prayer_notification_" + key) !== "false";
}

function savePrayerNotificationToggle(key, enabled) {
    localStorage.setItem("azan_prayer_notification_" + key, String(enabled));
}

function renderAdhanSettings(container) {
    container.innerHTML = `
        <div class="modal-card">
            <h3>إعدادات التنبيه</h3>
            <p class="muted">فعّل التنبيه للصلاة التي تريدها، ثم اختر ملف الصوت الخاص بها.</p>
            <div class="setting-row">
                <span>تفعيل إشعارات الصلاة</span>
                <input type="checkbox" id="globalNotifications" ${getNotificationSetting() ? "checked" : ""}
                    onchange="saveNotificationSetting(this.checked)">
            </div>
            <div class="setting-row">
                <span>إذن المتصفح</span>
                <button class="action-button" style="width:auto;margin:0" onclick="enableNotifications()">طلب الإذن</button>
            </div>
            <div class="setting-row">
                <span>تفعيل عدم الإزعاج</span>
                <input type="checkbox" id="dndEnabled" ${getDndSettings().enabled ? "checked" : ""}
                    onchange="saveDndEnabled(this.checked)">
            </div>
            <label class="muted" for="dndStart">بداية عدم الإزعاج</label>
            <input class="modal-input" type="time" id="dndStart" value="${getDndSettings().start}" onchange="saveDndTimes()">
            <label class="muted" for="dndEnd">نهاية عدم الإزعاج</label>
            <input class="modal-input" type="time" id="dndEnd" value="${getDndSettings().end}" onchange="saveDndTimes()">
            <p class="muted">خلال الفترة المحددة لن يصدر صوت الأذان ولن تظهر إشعارات الصلاة من التطبيق.</p>
        </div>
        <div id="adhanSettingsList"></div>
        <div class="modal-card">
            <h3>ملاحظات مهمة</h3>
            <p class="muted">التنبيه الصوتي يعمل عندما تكون الصفحة مفتوحة ويكون المتصفح قادرًا على تشغيل الصوت. لا يمكن ضمان تشغيله بعد إغلاق الصفحة أو قفل الهاتف في نسخة الويب.</p>
        </div>
    `;

    const list = getElement("adhanSettingsList");

    list.innerHTML = prayerKeys.map(key => `
        <div class="modal-card">
            <h3>${prayerNames[key]}</h3>
            <div class="setting-row">
                <span>تشغيل صوت الأذان</span>
                <input type="checkbox" id="enabled_${key}" ${getAdhanEnabled(key) ? "checked" : ""}
                    onchange="savePrayerToggle('${key}', this.checked)">
            </div>
            <div class="setting-row">
                <span>إشعار موعد الصلاة</span>
                <input type="checkbox" id="notify_${key}" ${getPrayerNotificationEnabled(key) ? "checked" : ""}
                    onchange="savePrayerNotificationToggle('${key}', this.checked)">
            </div>
            <label class="muted" for="audio_${key}">ملف صوت الأذان</label>
            <input class="modal-input" type="file" id="audio_${key}" accept="audio/*"
                onchange="uploadAdhanAudio('${key}', this.files[0])">
            <p class="muted" id="audioName_${key}">لا يوجد ملف صوت محفوظ</p>
            <button class="action-button secondary" onclick="previewAdhan('${key}')">تجربة الصوت</button>
            <button class="action-button danger" onclick="removeAdhanAudio('${key}')">حذف الصوت</button>
        </div>
    `).join("");
}

function savePrayerToggle(key, enabled) {
    setAdhanEnabled(key, enabled);
}

async function uploadAdhanAudio(key, file) {
    if (!file) return;

    if (!file.type.startsWith("audio/")) {
        alert("من فضلك اختر ملف صوت فقط.");
        return;
    }

    try {
        await saveAudio(key, file);
        setText("audioName_" + key, file.name);
        alert("تم حفظ ملف الصوت بنجاح.");
    } catch (error) {
        console.error(error);
        alert("تعذر حفظ الملف. جرّب ملفًا أصغر.");
    }
}

async function loadSavedAudioNames() {
    for (const key of prayerKeys) {
        try {
            const file = await getAudio(key);
            setText(
                "audioName_" + key,
                file ? file.name || "ملف صوت محفوظ" : "لا يوجد ملف صوت محفوظ"
            );
        } catch (error) {
            console.error(error);
        }
    }
}

async function removeAdhanAudio(key) {
    try {
        await deleteAudio(key);
        setText("audioName_" + key, "لا يوجد ملف صوت محفوظ");
        alert("تم حذف الملف الصوتي.");
    } catch (error) {
        alert("تعذر حذف الملف.");
    }
}

async function previewAdhan(key) {
    try {
        const file = await getAudio(key);

        if (!file) {
            alert("ارفع ملف صوت لهذا الأذان أولًا.");
            return;
        }

        if (activeAudioUrl) URL.revokeObjectURL(activeAudioUrl);

        activeAudioUrl = URL.createObjectURL(file);
        audioElement.src = activeAudioUrl;

        await audioElement.play();
    } catch (error) {
        console.error(error);
        alert("لم يتمكن المتصفح من تشغيل الصوت. جرّب الضغط مرة أخرى.");
    }
}


/* =====================================
   NOTIFICATIONS
===================================== */

const DEFAULT_DND = { enabled: false, start: "23:00", end: "06:00" };

function getNotificationSetting() {
    return localStorage.getItem("azan_notifications_enabled") !== "false";
}

function saveNotificationSetting(enabled) {
    localStorage.setItem("azan_notifications_enabled", String(enabled));
}

function getDndSettings() {
    try {
        const saved = JSON.parse(localStorage.getItem("azan_dnd") || "null");
        return { ...DEFAULT_DND, ...(saved || {}) };
    } catch {
        return { ...DEFAULT_DND };
    }
}

function saveDndEnabled(enabled) {
    const settings = getDndSettings();
    settings.enabled = Boolean(enabled);
    localStorage.setItem("azan_dnd", JSON.stringify(settings));
}

function saveDndTimes() {
    const start = getElement("dndStart")?.value || DEFAULT_DND.start;
    const end = getElement("dndEnd")?.value || DEFAULT_DND.end;
    const settings = getDndSettings();
    settings.start = start;
    settings.end = end;
    localStorage.setItem("azan_dnd", JSON.stringify(settings));
}

function isDoNotDisturbNow(date = new Date()) {
    const settings = getDndSettings();
    if (!settings.enabled) return false;

    const current = date.toLocaleTimeString("en-GB", {
        timeZone: APP_TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false
    });
    const toMinutes = value => {
        const parts = String(value || "").split(":").map(Number);
        return parts.length === 2 && parts.every(Number.isFinite) ? parts[0] * 60 + parts[1] : 0;
    };

    const nowMinutes = toMinutes(current);
    const start = toMinutes(settings.start);
    const end = toMinutes(settings.end);

    if (start === end) return true;
    if (start < end) return nowMinutes >= start && nowMinutes < end;
    return nowMinutes >= start || nowMinutes < end;
}

async function enableNotifications() {
    if (!("Notification" in window)) {
        alert("هذا المتصفح لا يدعم الإشعارات.");
        return;
    }

    try {
        const permission = await Notification.requestPermission();

        if (permission === "granted") {
            saveNotificationSetting(true);
            const toggle = getElement("globalNotifications");
            if (toggle) toggle.checked = true;
            alert("تم السماح بإشعارات المتصفح. تأكد من تفعيل الإشعارات من إعدادات الجهاز أيضًا.");
        } else {
            alert("لم يتم السماح بالإشعارات.");
        }
    } catch (error) {
        alert("تعذر طلب إذن الإشعارات.");
    }
}

function showPrayerNotification(key) {
    if (!getNotificationSetting() || !getPrayerNotificationEnabled(key) || isDoNotDisturbNow()) return;
    if (!("Notification" in window)) return;
    if (Notification.permission !== "granted") return;

    try {
        new Notification("حان الآن موعد صلاة " + prayerNames[key], {
            body: "حي على الصلاة",
            icon: "images/icon.png"
        });
    } catch (error) {
        console.error(error);
    }
}


/* =====================================
   ADHAN SCHEDULER
===================================== */

async function playScheduledAdhan(key) {
    if (!getAdhanEnabled(key) || isDoNotDisturbNow()) return;

    try {
        const file = await getAudio(key);
        if (!file) return;

        if (activeAudioUrl) URL.revokeObjectURL(activeAudioUrl);

        activeAudioUrl = URL.createObjectURL(file);
        audioElement.src = activeAudioUrl;
        await audioElement.play();
    } catch (error) {
        console.warn("تعذر تشغيل الأذان تلقائيًا:", error);
    }
}

function checkPrayerTime() {
    if (!todayPrayerSchedule) return;

    const now = new Date();

    for (const key of prayerKeys) {
        const prayerDate = todayPrayerSchedule[key];
        const difference = Math.abs(now.getTime() - prayerDate.getTime());

        const prayerStamp = key + "_" + prayerDate.getTime();

        if (difference <= 1500 && lastPrayerCheck !== prayerStamp) {
            lastPrayerCheck = prayerStamp;
            showPrayerNotification(key);
            playScheduledAdhan(key);
        }
    }
}


/* =====================================
   APP LOOP
===================================== */

function appTick() {
    updateClock();

    if (!todayPrayerSchedule || !tomorrowPrayerSchedule) {
        calculatePrayerTimes();
    }

    updateNextPrayer();
    checkPrayerTime();

    if (getTodayKey() !== localStorage.getItem("quran_date")) {
        loadQuranProgress();
    }
}


/* =====================================
   START APP
===================================== */

function startApp() {
    loadTheme();

    const citySelect = getElement("citySelect");
    if (citySelect && cities[selectedCity]) {
        citySelect.value = selectedCity;
    } else {
        selectedCity = "6october";
    }

    calculatePrayerTimes();
    loadQuranProgress();
    updateClock();

    setInterval(appTick, 1000);

    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
            calculatePrayerTimes();
            updateClock();
        }
    });
}

document.addEventListener("DOMContentLoaded", startApp);
