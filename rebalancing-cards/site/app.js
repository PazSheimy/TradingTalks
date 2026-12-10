(function () {
  "use strict";
  var CARDS = window.CARDS || [], PAPER = window.PAPER || {};
  var $ = function (id) { return document.getElementById(id); };
  var feed = $("feed"), chips = $("chips"), counter = $("counter"), barFill = $("barFill");

  var COLORS = ["#b4432c", "#2f6f8f", "#5b7a2e", "#8a4fa0", "#b07a12", "#1f7a6b", "#a23b6a", "#4a5fb0", "#7a5a3a", "#55606e"];
  var sections = [];
  CARDS.forEach(function (c) { if (sections.indexOf(c.section) < 0) sections.push(c.section); });

  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var KEY = "cards:" + (PAPER.title || "paper");
  var saved = store.get(KEY + ":saved", []);
  var todo = store.get(KEY + ":todo", []);
  var LISTS = {
    save: { ids: saved, store: ":saved", chip: "saved", on: "Saved", off: "Save", added: "Saved", removed: "Removed from saved" },
    todo: { ids: todo, store: ":todo", chip: "todo", on: "On list", off: "Implement", added: "Added to your To implement list", removed: "Removed from To implement" }
  };
  var questions = store.get(KEY + ":questions", []);   /* {id, card, text, found, done} */
  function saveQs() { store.set(KEY + ":questions", questions); }
  function cardQs(id) { return questions.filter(function (q) { return q.card === id; }); }
  function cardById(id) { return CARDS.filter(function (c) { return c.id === id; })[0]; }
  var filter = "all", shown = [], current = 0, speakingId = null;

  var sectionChips = sections.map(function (s) { return { key: "s:" + s, label: s, test: function (c) { return c.section === s; } }; });
  /* the first section (the research question) gets the first tab, then All, then the rest */
  var FILTERS = sectionChips.slice(0, 1)
    .concat([{ key: "all", label: "All", test: function () { return true; } }])
    .concat(sectionChips.slice(1))
    .concat([
      { key: "numbers", label: "Key numbers", sep: true, test: function (c) { return c.type === "number"; } },
      { key: "compare", label: "A vs. B", test: function (c) { return c.type === "compare"; } },
      { key: "limits", label: "Limitations", test: function (c) { return c.tags.indexOf("limitation") >= 0; } },
      { key: "future", label: "Future work", test: function (c) { return c.tags.indexOf("future") >= 0; } },
      { key: "questions", label: "My questions", sep: true, count: function () { return questions.length; }, test: function () { return false; } },
      { key: "todo", label: "To implement", test: function (c) { return todo.indexOf(c.id) >= 0; } },
      { key: "saved", label: "Saved", test: function (c) { return saved.indexOf(c.id) >= 0; } }
    ]);

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function icon(path) {
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("fill", "none");
    s.setAttribute("stroke", "currentColor"); s.setAttribute("stroke-width", "2");
    s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round");
    s.setAttribute("aria-hidden", "true");
    var p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", path); s.appendChild(p); return s;
  }
  var ICON = {
    save: "M6 3h12v18l-6-4-6 4z",
    todo: "M9 11l3 3 8-8M20 12v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h10",
    ask: "M9.2 9a3 3 0 1 1 4.3 2.7c-.9.5-1.5 1.2-1.5 2.3M12 17.5v.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
    listen: "M4 9v6h4l5 4V5L8 9zM16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12",
    share: "M12 15V3M8 7l4-4 4 4M5 12v8h14v-8"
  };
  var toastTimer;
  function toast(msg) {
    var t = $("toast"); t.textContent = msg; t.classList.add("on");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove("on"); }, 2200);
  }

  /* ---------- glossary: tap a term for its meaning ---------- */
  var GLOSS = window.GLOSSARY || [], glossExact = {}, glossLower = {}, glossRe = null;
  (function () {
    var all = [];
    GLOSS.forEach(function (g) {
      g.t.forEach(function (t) {
        if (t !== t.toLowerCase()) glossExact[t] = g; else glossLower[t] = g;   /* capitals: exact spelling only */
        all.push(t);
      });
    });
    if (!all.length) return;
    all.sort(function (a, b) { return b.length - a.length; });
    var alt = all.map(function (t) { return t.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&"); }).join("|");
    glossRe = new RegExp("(^|[^A-Za-z0-9])(" + alt + ")(s|es)?(?![A-Za-z0-9])", "gi");
  })();
  function glossFind(word, plural) {
    var full = word + (plural || "");
    return glossExact[full] || glossExact[word] || glossLower[full.toLowerCase()] || glossLower[word.toLowerCase()] || null;
  }
  /* text -> nodes, with the first use of each glossary term in this card made tappable */
  function gloss(parent, text, used) {
    if (!glossRe) { parent.appendChild(document.createTextNode(text)); return; }
    var last = 0, m; glossRe.lastIndex = 0;
    while ((m = glossRe.exec(text))) {
      var g = glossFind(m[2], m[3]), start = m.index + m[1].length, end = m.index + m[0].length;
      if (g && used.indexOf(g) < 0) {
        used.push(g);
        if (start > last) parent.appendChild(document.createTextNode(text.slice(last, start)));
        var b = el("button", "term", text.slice(start, end)); b.type = "button";
        b.addEventListener("click", (function (g, shown) { return function () { openTerm(g, shown); }; })(g, text.slice(start, end)));
        parent.appendChild(b);
        last = end;
      }
      glossRe.lastIndex = end;   /* the character after a term may start the next one */
    }
    if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
  }
  function openTerm(g, shown) {
    $("termTitle").textContent = g.t[0];
    $("termAs").textContent = shown.toLowerCase() !== g.t[0].toLowerCase() ? "On the card: “" + shown + "”" : "";
    $("termAs").hidden = !$("termAs").textContent;
    $("termText").textContent = g.d;
    $("term").showModal();
  }
  $("termClose").addEventListener("click", function () { $("term").close(); });

  /* ---------- chips ---------- */
  function drawChips() {
    chips.textContent = "";
    FILTERS.forEach(function (f) {
      var n = f.count ? f.count() : CARDS.filter(f.test).length;
      var b = el("button", "chip" + (f.sep ? " sep" : ""), f.label);
      b.type = "button"; b.dataset.key = f.key;
      b.setAttribute("aria-pressed", String(f.key === filter));
      b.appendChild(el("small", null, String(n)));
      b.addEventListener("click", function () { setFilter(f.key); });
      chips.appendChild(b);
    });
  }
  function setFilter(key, jumpId) {
    stopSpeaking();
    filter = key;
    drawChips();
    var active = chips.querySelector('[aria-pressed="true"]');
    if (active && active.scrollIntoView) active.scrollIntoView({ block: "nearest", inline: "center" });
    drawFeed(jumpId);
  }

  /* ---------- cards ---------- */
  var KIND = { idea: "", compare: "A vs. B", number: "Key number" };
  function cardText(c) {
    var parts = [c.title + "."];
    if (c.number) parts.push(c.number + ".");
    parts = parts.concat(c.lines);
    if (c.a) parts.push(c.a.label + ": " + c.a.text, c.b.label + ": " + c.b.text);
    return parts;
  }
  function buildCard(c) {
    var sec = el("section", "card"); sec.id = "c-" + c.id; sec.dataset.id = c.id;
    sec.style.setProperty("--c", COLORS[sections.indexOf(c.section) % COLORS.length]);
    var box = el("article", "card-in");
    var k = el("div", "kicker"); k.appendChild(el("span", null, c.section)); k.appendChild(el("span", "kind", KIND[c.type] || ""));
    box.appendChild(k);
    box.appendChild(el("h2", null, c.title));
    if (c.number) box.appendChild(el("div", "big", c.number));
    if (c.image) {
      var fig = el("button", "fig"); fig.type = "button";
      fig.setAttribute("aria-label", "Enlarge: " + (c.caption || c.title));
      var img = el("img"); img.src = "images/" + c.image; img.alt = c.caption || c.title; img.loading = "lazy";
      fig.appendChild(img);
      fig.addEventListener("click", function () { openZoom(c); });
      box.appendChild(fig);
      if (c.caption) box.appendChild(el("p", "cap", c.caption));
    }
    var body = el("div", "body"), used = [];
    c.lines.forEach(function (l) { var p = el("p"); gloss(p, l, used); body.appendChild(p); });
    box.appendChild(body);
    if (c.a) {
      var vs = el("div", "vs");
      [c.a, c.b].forEach(function (s) {
        var d = el("div"), p = el("p"); gloss(p, s.text, used); d.appendChild(el("h3", null, s.label)); d.appendChild(p); vs.appendChild(d);
      });
      box.insertBefore(vs, body);
    }
    if (c.note) {
      var n = el("div", "note"); n.appendChild(el("b", null, "In plain words (added, not from the paper)"));
      n.appendChild(document.createTextNode(c.note)); box.appendChild(n);
    }
    var foot = el("div", "foot");
    var src = el("div", "src"); src.appendChild(el("b", null, "Source: ")); src.appendChild(document.createTextNode(c.source));
    foot.appendChild(src);
    var acts = el("div", "acts");
    ["save", "todo"].forEach(function (kind) {
      var L = LISTS[kind], on = L.ids.indexOf(c.id) >= 0;
      acts.appendChild(action(kind, on ? L.on : L.off, function (b) { toggleList(kind, c, b); }, on));
    });
    acts.appendChild(action("ask", askLabel(c.id), function () { openAsk(c); }, cardQs(c.id).length > 0));
    acts.appendChild(action("listen", "Listen", function (b) { toggleSpeak(c, b); }, false));
    acts.appendChild(action("share", "Share", function () { share(c); }, null));
    foot.appendChild(acts);
    box.appendChild(foot);
    sec.appendChild(box);
    return sec;
  }
  function action(kind, label, fn, pressed) {
    var b = el("button", "act act-" + kind); b.type = "button";
    b.appendChild(icon(ICON[kind])); b.appendChild(el("span", null, label));
    if (pressed !== null) b.setAttribute("aria-pressed", String(pressed));
    b.addEventListener("click", function () { fn(b); });
    return b;
  }

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) setCurrent(shown.findIndex(function (c) { return c.id === e.target.dataset.id; }));
    });
  }, { root: feed, threshold: 0.55 });

  function drawFeed(jumpId) {
    observer.disconnect();
    feed.textContent = "";
    feed.classList.toggle("list", filter === "questions");
    if (filter === "questions") { drawQuestions(); return; }
    var f = FILTERS.filter(function (x) { return x.key === filter; })[0] || FILTERS[1];
    shown = CARDS.filter(f.test);
    if (!shown.length) {
      feed.appendChild(el("div", "empty", filter === "saved" ? "Nothing saved yet. Tap Save on a card to keep it here."
        : filter === "todo" ? "Your To implement list is empty. Tap Implement on a card with an idea you want to try." : "No cards here."));
      counter.textContent = "0 / 0"; barFill.style.width = "0";
      return;
    }
    var frag = document.createDocumentFragment();
    shown.forEach(function (c) { frag.appendChild(buildCard(c)); });
    feed.appendChild(frag);
    Array.prototype.forEach.call(feed.children, function (n) { observer.observe(n); });
    var want = jumpId || (filter === "all" ? store.get(KEY + ":pos", null) : null);
    var i = Math.max(0, shown.findIndex(function (c) { return c.id === want; }));
    feed.scrollTop = 0;
    if (i > 0) feed.children[i].scrollIntoView();
    setCurrent(i);
  }
  function setCurrent(i) {
    if (i < 0) return;
    if (i !== current) stopSpeaking();
    current = i;
    counter.textContent = (i + 1) + " / " + shown.length;
    barFill.style.width = ((i + 1) / shown.length * 100) + "%";
    if (filter === "all") store.set(KEY + ":pos", shown[i].id);
  }
  function go(delta) {
    var i = Math.min(shown.length - 1, Math.max(0, current + delta));
    if (feed.children[i]) feed.children[i].scrollIntoView({ behavior: "smooth" });
  }

  /* ---------- save / listen / share ---------- */
  function toggleList(kind, c, b) {
    var L = LISTS[kind], i = L.ids.indexOf(c.id);
    if (i >= 0) L.ids.splice(i, 1); else L.ids.push(c.id);
    store.set(KEY + L.store, L.ids);
    var on = i < 0;
    b.setAttribute("aria-pressed", String(on)); b.lastChild.textContent = on ? L.on : L.off;
    toast(on ? L.added : L.removed);
    var chip = chips.querySelector('[data-key="' + L.chip + '"] small'); if (chip) chip.textContent = String(L.ids.length);
  }
  function stopSpeaking() {
    if (!speakingId) return;
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    var b = document.querySelector("#c-" + speakingId + " .act-listen");
    if (b) { b.setAttribute("aria-pressed", "false"); b.lastChild.textContent = "Listen"; }
    speakingId = null;
  }
  function toggleSpeak(c, b) {
    if (!("speechSynthesis" in window) || !window.SpeechSynthesisUtterance) { toast("Read aloud is not available in this browser"); return; }
    if (speakingId === c.id) { stopSpeaking(); return; }
    stopSpeaking();
    var u = new SpeechSynthesisUtterance(cardText(c).join(" "));
    u.lang = "en-US"; u.rate = 0.95;
    u.onend = u.onerror = function () { if (speakingId === c.id) stopSpeaking(); };
    speakingId = c.id;
    b.setAttribute("aria-pressed", "true"); b.lastChild.textContent = "Stop";
    window.speechSynthesis.speak(u);
  }
  function share(c) {
    var text = cardText(c).join("\n") + "\n\nSource: " + (PAPER.authors || "") + ", \"" + (PAPER.title || "") + "\" (" + (PAPER.date || "") + "), " + c.source;
    if (navigator.share) {
      navigator.share({ title: c.title, text: text }).catch(function () {});
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast("Card text copied"); }, function () { copyFallback(text); });
    } else copyFallback(text);
  }
  function copyFallback(text) {
    var t = el("textarea"); t.value = text; t.style.position = "fixed"; t.style.opacity = "0";
    document.body.appendChild(t); t.select();
    var ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
    t.remove(); toast(ok ? "Card text copied" : "Could not copy on this browser");
  }

  /* ---------- my questions ---------- */
  function askLabel(id) { var n = cardQs(id).length; return n ? "Ask · " + n : "Ask"; }
  function addQuestion(text, cardId) {
    text = text.trim();
    if (!text) { toast("Write your question first"); return false; }
    questions.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), card: cardId || null, text: text, found: "", done: false });
    saveQs(); refreshQs(cardId);
    toast("Added to My questions");
    return true;
  }
  function refreshQs(cardId) {
    var chip = chips.querySelector('[data-key="questions"] small'); if (chip) chip.textContent = String(questions.length);
    if (cardId) {
      var b = document.querySelector("#c-" + cardId + " .act-ask");
      if (b) { b.setAttribute("aria-pressed", String(cardQs(cardId).length > 0)); b.lastChild.textContent = askLabel(cardId); }
    }
  }
  var askCard = null;
  function openAsk(c) {
    askCard = c;
    $("askAbout").textContent = "About: " + c.title + " (" + c.source + ")";
    $("askText").value = "";
    drawAskList();
    $("ask").showModal();
    $("askText").focus();
  }
  function drawAskList() {
    var box = $("askList"), mine = cardQs(askCard.id);
    box.textContent = "";
    if (!mine.length) return;
    box.appendChild(el("h3", null, "Already asked on this card"));
    var ul = el("ul");
    mine.forEach(function (q) { ul.appendChild(el("li", null, q.text)); });
    box.appendChild(ul);
  }
  $("askSave").addEventListener("click", function () {
    if (addQuestion($("askText").value, askCard.id)) { $("askText").value = ""; drawAskList(); }
  });
  $("askAll").addEventListener("click", function () { $("ask").close(); setFilter("questions"); });
  $("askClose").addEventListener("click", function () { $("ask").close(); });

  function questionsText() {
    return questions.map(function (q, i) {
      var c = q.card && cardById(q.card);
      return (i + 1) + ". " + (q.done ? "[answered] " : "") + q.text
        + (c ? "\n   From: " + c.title + " (" + c.source + ")" : "")
        + (q.found ? "\n   What I found: " + q.found : "");
    }).join("\n\n");
  }
  function qCounter() {
    var open = questions.filter(function (q) { return !q.done; }).length;
    counter.textContent = questions.length ? open + " open / " + questions.length : "0 questions";
    barFill.style.width = questions.length ? ((questions.length - open) / questions.length * 100) + "%" : "0";
  }
  function drawQuestions() {
    var wrap = el("div", "qs");
    wrap.appendChild(el("h2", null, "My questions"));
    wrap.appendChild(el("p", "qs-help", "Write down what you want to look into yourself. To ask about one card, tap Ask on that card. Your questions are kept on this device only."));
    var ta = el("textarea"); ta.rows = 3; ta.placeholder = "A question about what you just read…"; ta.setAttribute("aria-label", "New question");
    wrap.appendChild(ta);
    var add = el("button", "primary", "Add question"); add.type = "button";
    add.addEventListener("click", function () { if (addQuestion(ta.value, null)) drawFeed(); });
    wrap.appendChild(add);
    if (!questions.length) wrap.appendChild(el("p", "qs-empty", "No questions yet."));
    else {
      var copy = el("button", "close", "Copy all questions"); copy.type = "button";
      copy.addEventListener("click", function () {
        var text = questionsText();
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { toast("Questions copied"); }, function () { copyFallback(text); });
        else copyFallback(text);
      });
      wrap.appendChild(copy);
    }
    questions.slice().reverse().forEach(function (q) {
      var item = el("article", "q" + (q.done ? " done" : ""));
      item.appendChild(el("p", "q-text", q.text));
      var c = q.card && cardById(q.card);
      if (c) {
        var from = el("button", "q-from", "From the card: " + c.title + " (" + c.source + ")"); from.type = "button";
        from.addEventListener("click", function () { setFilter("all", c.id); });
        item.appendChild(from);
      }
      var found = el("textarea"); found.rows = 2; found.placeholder = "What I found (optional)"; found.value = q.found || "";
      found.setAttribute("aria-label", "What I found");
      found.addEventListener("input", function () { q.found = found.value; saveQs(); });
      item.appendChild(found);
      var row = el("div", "q-row");
      var done = el("button", "close", q.done ? "Answered ✓" : "Mark answered"); done.type = "button";
      done.setAttribute("aria-pressed", String(!!q.done));
      done.addEventListener("click", function () {
        q.done = !q.done; saveQs();
        item.classList.toggle("done", q.done); done.setAttribute("aria-pressed", String(q.done));
        done.textContent = q.done ? "Answered ✓" : "Mark answered"; qCounter();
      });
      var del = el("button", "close q-del", "Delete"); del.type = "button";
      del.addEventListener("click", function () {
        if (del.dataset.sure !== "1") { del.dataset.sure = "1"; del.textContent = "Tap again to delete"; return; }
        questions.splice(questions.indexOf(q), 1); saveQs(); refreshQs(q.card); drawFeed();
      });
      row.appendChild(done); row.appendChild(del);
      item.appendChild(row);
      wrap.appendChild(item);
    });
    feed.appendChild(wrap);
    feed.scrollTop = 0;
    qCounter();
  }

  /* ---------- dialogs ---------- */
  function openZoom(c) {
    $("zoomImg").src = "images/" + c.image; $("zoomImg").alt = c.caption || c.title;
    $("zoomCap").textContent = (c.caption || "") + "  [" + c.source + "]";
    $("zoom").showModal();
  }
  $("zoomClose").addEventListener("click", function () { $("zoom").close(); });
  $("infoBtn").addEventListener("click", function () { $("info").showModal(); });
  $("infoClose").addEventListener("click", function () { $("info").close(); });

  document.addEventListener("keydown", function (e) {
    if (document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return;
    if (filter === "questions" || (e.target && /^(TEXTAREA|INPUT)$/.test(e.target.tagName))) return;
    var onButton = e.target && e.target.tagName === "BUTTON";
    if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === "j" || (e.key === " " && !onButton)) { e.preventDefault(); go(1); }
    else if (e.key === "ArrowUp" || e.key === "PageUp" || e.key === "k") { e.preventDefault(); go(-1); }
    else if (e.key === "s" || e.key === "l" || e.key === "i" || e.key === "q") {
      e.preventDefault();
      var b = feed.children[current] && feed.children[current].querySelector({ s: ".act-save", l: ".act-listen", i: ".act-todo", q: ".act-ask" }[e.key]);
      if (b) b.click();
    }
  });
  window.addEventListener("pagehide", function () { if (window.speechSynthesis) window.speechSynthesis.cancel(); });

  /* ---------- add to home screen ---------- */
  var installEvent = null, ua = navigator.userAgent || "";
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/.test(ua);
  var standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  if (standalone) $("installBtn").hidden = true;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); installEvent = e; $("installNow").hidden = false; });
  window.addEventListener("appinstalled", function () { $("installBtn").hidden = true; $("install").close(); toast("Added to your home screen"); });
  $("installBtn").addEventListener("click", function () {
    $("installNow").hidden = !installEvent;
    ["ios", "android"].forEach(function (os) {
      var hide = (os === "ios" && isAndroid) || (os === "android" && isIOS);
      $(os + "Head").hidden = hide; $(os + "Steps").hidden = hide;
    });
    var note = $("installNote"), local = location.protocol === "file:";
    note.hidden = !local;
    if (local) note.textContent = "You opened this page as a file on this computer. To add it to a phone, the phone has to open it from a web address (a local server on your Wi-Fi, or a hosted site).";
    $("install").showModal();
  });
  $("installNow").addEventListener("click", function () {
    if (!installEvent) return;
    installEvent.prompt();
    installEvent.userChoice.then(function () { installEvent = null; $("installNow").hidden = true; });
  });
  $("installClose").addEventListener("click", function () { $("install").close(); });
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }

  /* ---------- start ---------- */
  document.title = (PAPER.title || "Paper") + " · cards";
  $("paperTitle").textContent = PAPER.title || "Paper cards";
  $("infoTitle").textContent = PAPER.title || "";
  $("infoAuthors").textContent = [PAPER.authors, PAPER.date].filter(Boolean).join(" · ");
  $("infoSeries").textContent = PAPER.series || "";
  $("infoRights").textContent = PAPER.rights || "";
  function fitTop() { document.documentElement.style.setProperty("--top", document.querySelector(".top").offsetHeight + "px"); }
  drawChips(); fitTop(); window.addEventListener("resize", fitTop);
  var hash = location.hash.replace("#", "");
  drawFeed(CARDS.some(function (c) { return c.id === hash; }) ? hash : null);
})();
