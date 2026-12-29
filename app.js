(() => {
  "use strict";

  // =========================================================================
  // CONSTANTS & HELPERS
  // =========================================================================
  const STORAGE_KEYS = {
    songs: "setlist_songs_v1",
    used: "setlist_used_v1",
    saved: "setlist_saved_v1",
    current: "setlist_current_v1",
    settings: "setlist_settings_v1"
  };

  const LANGUAGES = ["English", "Filipino", "Bisaya", "Mixed"];
  const ORIGINS = ["OPM", "International"];
  const ENERGIES = ["Slow", "Mid", "Upbeat"];
  const SOURCES = [
    { value: "user", label: "From Notes" },
    { value: "expanded", label: "Expanded" }
  ];
  const BASE_TAGS = [
    "Acoustic", "Pop", "Ballad", "Alternative", "Rock",
    "R&B", "Folk", "Indie", "Classic", "Jazz/Standard", "Reggae", "Country"
  ];
  const KEYS_LIST = [
    "", "C", "C#", "Db", "D", "D#", "Eb", "E", "F", "F#", "Gb", "G", "G#", "Ab", "A", "A#", "Bb", "B",
    "Cm", "C#m", "Dm", "D#m", "Ebm", "Em", "Fm", "F#m", "Gm", "G#m", "Am", "A#m", "Bbm", "Bm"
  ];

  const CHROMATIC_SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const NOTE_INDEX = {
    C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5,
    "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11
  };
  const LANG_CODE = { English: "EN", Filipino: "FIL", Bisaya: "BIS", Mixed: "MIX" };
  const LANG_CLS = { English: "", Filipino: "lang-fil", Bisaya: "lang-bis", Mixed: "lang-mix" };
  const ENERGY_RANK = { Slow: 0, Mid: 1, Upbeat: 2 };

  const ICONS = {
    lock: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5 7V5a3 3 0 0 1 6 0v2"/></svg>`,
    unlock: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5 7V5a3 3 0 0 1 5.6-1.4"/></svg>`,
    reroll: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M13 8a5 5 0 1 1-1.4-3.5M13 2.5v3h-3"/></svg>`,
    up: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3.5 10L8 5.5l4.5 4.5"/></svg>`,
    down: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3.5 6L8 10.5 12.5 6"/></svg>`,
    remove: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M4 4l8 8M12 4l-8 8"/></svg>`,
    plus: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3v10M3 8h10"/></svg>`,
    edit: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M11.2 2.4l2.4 2.4L5.2 13.2H2.8v-2.4z"/></svg>`,
    trash: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2.5 4.2h11M6 4.2V2.6h4v1.6M4.2 4.2l.7 9.2h6.2l.7-9.2"/></svg>`
  };

  const $ = (id) => document.getElementById(id);

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function durToSec(dur) {
    if (!dur || typeof dur !== "string") return 210;
    const parts = dur.trim().split(":");
    if (parts.length !== 2) return 210;
    const m = parseInt(parts[0], 10);
    const s = parseInt(parts[1], 10);
    if (Number.isNaN(m) || Number.isNaN(s)) return 210;
    return m * 60 + s;
  }

  function fmtSec(total) {
    const t = Math.max(0, Math.round(total));
    const h = Math.floor(t / 3600);
    const m = Math.floor((t % 3600) / 60);
    const s = t % 60;
    if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function norm(s) {
    return String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  }

  function computeCapoShape(key, capo) {
    const c = parseInt(capo, 10) || 0;
    if (!key || c <= 0) return "";
    const match = String(key).match(/^([A-G][#b]?)(.*)$/);
    if (!match) return "";
    const root = match[1];
    const suffix = match[2] || "";
    if (!(root in NOTE_INDEX)) return "";
    const targetIdx = (NOTE_INDEX[root] - c + 12) % 12;
    return `${CHROMATIC_SHARP[targetIdx]}${suffix}`;
  }

  function formatKeyDisplay(song) {
    if (!song.key && !song.capo) return "—";
    const keyStr = song.key || "?";
    if (song.capo && song.capo > 0) {
      const shape = computeCapoShape(song.key, song.capo);
      if (shape) return `${keyStr} · C${song.capo} (${shape})`;
      return `${keyStr} · C${song.capo}`;
    }
    return keyStr;
  }

  function formatKeyCompact(song) {
    if (!song.key && !song.capo) return "—";
    if (song.capo && song.capo > 0) {
      const shape = computeCapoShape(song.key, song.capo);
      return shape ? `${song.key} · C${song.capo}/${shape}` : `${song.key} · C${song.capo}`;
    }
    return song.key;
  }

  function slugId(title, artist) {
    const base = `${title} ${artist}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
    return `u-${Date.now().toString(36)}-${base || "song"}`;
  }

  function readLS(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeLS(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // Storage full or restricted
    }
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // =========================================================================
  // STATE
  // =========================================================================
  const state = {
    songs: [],
    usedIds: new Set(),
    savedSets: [],
    currentSet: [], // array of { id, locked }
    filters: {
      language: "All",
      origin: "All",
      energy: "All",
      source: "All",
      artist: "All",
      key: "All",
      search: "",
      tags: [],
      tagMode: "any" // "any" | "all"
    },
    lib: {
      search: "",
      language: "All",
      origin: "All",
      energy: "All",
      tag: "All",
      key: "All",
      source: "All",
      sortBy: "title",
      sortDir: "asc"
    },
    settings: {
      count: 8,
      pacing: "random",
      avoidRepeat: true,
      spreadArtists: true,
      stageFont: 20
    },
    stageDone: new Set(),
    wakeLock: null,
    activeView: "generator",
    lastDeleted: null,
    toastTimer: null,
    editingTags: []
  };

  function songById(id) {
    return state.songs.find((s) => s.id === id) || null;
  }

  function allTags() {
    const set = new Set(BASE_TAGS);
    for (const s of state.songs) {
      if (Array.isArray(s.tags)) s.tags.forEach((t) => set.add(t));
    }
    return Array.from(set);
  }

  function saveAll() {
    writeLS(STORAGE_KEYS.songs, state.songs);
    writeLS(STORAGE_KEYS.used, Array.from(state.usedIds));
    writeLS(STORAGE_KEYS.saved, state.savedSets);
    writeLS(STORAGE_KEYS.current, state.currentSet);
    writeLS(STORAGE_KEYS.settings, state.settings);
  }

  // =========================================================================
  // TOAST
  // =========================================================================
  function toast(msg, actionLabel, onAction, ms = 3200) {
    clearTimeout(state.toastTimer);
    const el = $("toast");
    $("toast-msg").textContent = msg;
    const act = $("toast-action");
    if (actionLabel && onAction) {
      act.textContent = actionLabel;
      act.classList.remove("hidden");
      act.onclick = () => {
        el.classList.add("hidden");
        onAction();
      };
    } else {
      act.classList.add("hidden");
      act.onclick = null;
    }
    el.classList.remove("hidden");
    state.toastTimer = setTimeout(() => el.classList.add("hidden"), ms);
  }

  // =========================================================================
  // FILTERING
  // =========================================================================
  function matchesFilters(song, f, skipField = null) {
    if (skipField !== "language" && f.language !== "All" && song.language !== f.language) return false;
    if (skipField !== "origin" && f.origin !== "All" && song.origin !== f.origin) return false;
    if (skipField !== "energy" && f.energy !== "All" && song.energy !== f.energy) return false;
    if (skipField !== "source" && f.source !== "All" && song.source !== f.source) return false;
    if (skipField !== "artist" && f.artist !== "All" && song.artist !== f.artist) return false;

    if (skipField !== "key" && f.key !== "All") {
      if (f.key === "__SET__" && !song.key) return false;
      if (f.key === "__UNSET__" && song.key) return false;
      if (f.key !== "__SET__" && f.key !== "__UNSET__" && song.key !== f.key) return false;
    }

    if (skipField !== "tags" && f.tags.length > 0) {
      const st = Array.isArray(song.tags) ? song.tags : [];
      if (f.tagMode === "all") {
        if (!f.tags.every((t) => st.includes(t))) return false;
      } else {
        if (!f.tags.some((t) => st.includes(t))) return false;
      }
    }

    if (skipField !== "search" && f.search) {
      const q = norm(f.search);
      const hay = norm(`${song.title} ${song.artist} ${song.key} ${(song.tags || []).join(" ")} ${song.language} ${song.origin}`);
      if (!hay.includes(q)) return false;
    }

    return true;
  }

  function getFilteredForGen() {
    return state.songs.filter((s) => matchesFilters(s, state.filters));
  }

  function countActiveFilters() {
    const f = state.filters;
    let n = 0;
    if (f.language !== "All") n++;
    if (f.origin !== "All") n++;
    if (f.energy !== "All") n++;
    if (f.source !== "All") n++;
    if (f.artist !== "All") n++;
    if (f.key !== "All") n++;
    if (f.search.trim()) n++;
    n += f.tags.length;
    return n;
  }

  // =========================================================================
  // SETLIST GENERATION & PACING
  // =========================================================================
  function arrangePacing(songList, pacing) {
    if (pacing === "random" || songList.length <= 2) return songList;
    const byEnergy = (a, b) => (ENERGY_RANK[a.energy] ?? 1) - (ENERGY_RANK[b.energy] ?? 1);
    const sorted = shuffle(songList).sort(byEnergy);
    if (pacing === "build") return sorted;
    if (pacing === "wind") return sorted.reverse();
    if (pacing === "arc") {
      // Mid -> Upbeat peak -> Slow closer
      const mids = shuffle(songList.filter((s) => s.energy === "Mid"));
      const ups = shuffle(songList.filter((s) => s.energy === "Upbeat"));
      const slows = shuffle(songList.filter((s) => s.energy === "Slow"));
      const out = [];
      const firstHalfMids = mids.slice(0, Math.ceil(mids.length / 2));
      const secondHalfMids = mids.slice(Math.ceil(mids.length / 2));
      const firstHalfSlows = slows.slice(0, Math.floor(slows.length / 2));
      const lastSlows = slows.slice(Math.floor(slows.length / 2));
      out.push(...firstHalfMids, ...firstHalfSlows, ...ups, ...secondHalfMids, ...lastSlows);
      return out;
    }
    return songList;
  }

  function spreadSameArtist(list) {
    if (list.length <= 2) return list;
    const out = list.slice();
    for (let i = 1; i < out.length; i++) {
      if (out[i].artist === out[i - 1].artist) {
        const swapIdx = out.findIndex((cand, idx) =>
          idx > i && cand.artist !== out[i - 1].artist &&
          (idx + 1 >= out.length || out[i].artist !== out[idx + 1].artist)
        );
        if (swapIdx !== -1) {
          [out[i], out[swapIdx]] = [out[swapIdx], out[i]];
        }
      }
    }
    return out;
  }

  function showNotice(msg) {
    const el = $("gen-notice");
    if (!msg) {
      el.classList.add("hidden");
      el.textContent = "";
      return;
    }
    el.textContent = msg;
    el.classList.remove("hidden");
  }

  function pickCandidates(needed, excludeIds) {
    const matching = getFilteredForGen().filter((s) => !excludeIds.has(s.id));
    if (matching.length === 0) return { picked: [], notice: "" };

    let picked = [];
    let notice = "";

    if (state.settings.avoidRepeat) {
      const unused = shuffle(matching.filter((s) => !state.usedIds.has(s.id)));
      const used = shuffle(matching.filter((s) => state.usedIds.has(s.id)));

      if (unused.length >= needed) {
        picked = unused.slice(0, needed);
      } else {
        picked = unused.slice();
        const rem = Math.min(needed - picked.length, used.length);
        if (rem > 0) {
          picked = picked.concat(used.slice(0, rem));
          notice = unused.length === 0
            ? `All ${matching.length} matching songs were already rolled. Recycled from pool — hit Reset pool anytime.`
            : `Only ${unused.length} unused matched; added ${rem} previously rolled song${rem > 1 ? "s" : ""}.`;
        }
      }
    } else {
      picked = shuffle(matching).slice(0, needed);
    }

    if (picked.length < needed && matching.length < needed) {
      notice = `Only ${matching.length} song${matching.length === 1 ? "" : "s"} match current filters.`;
    }
    return { picked, notice };
  }

  function generateSet(keepLocked = true) {
    const targetCount = Math.max(1, Math.min(50, parseInt($("gen-count").value, 10) || state.settings.count || 8));
    state.settings.count = targetCount;

    const lockedEntries = keepLocked
      ? state.currentSet
          .map((item, idx) => ({ ...item, idx }))
          .filter((item) => item.locked && songById(item.id))
      : [];

    const lockedIds = new Set(lockedEntries.map((e) => e.id));
    const needed = Math.max(0, targetCount - lockedEntries.length);

    if (needed > 0 && getFilteredForGen().length === 0) {
      showNotice("0 songs match the active filters. Clear or relax a filter.");
      return;
    }

    const { picked, notice } = pickCandidates(needed, lockedIds);
    let arranged = arrangePacing(picked, state.settings.pacing);
    if (state.settings.spreadArtists) arranged = spreadSameArtist(arranged);

    if (state.settings.avoidRepeat) {
      arranged.forEach((s) => state.usedIds.add(s.id));
    }

    // Reconstruct slots keeping locked rows anchored at their positions where possible
    const totalLen = Math.max(targetCount, lockedEntries.length);
    const slots = new Array(totalLen).fill(null);
    const overflow = [];

    for (const le of lockedEntries) {
      if (le.idx < totalLen && !slots[le.idx]) {
        slots[le.idx] = { id: le.id, locked: true };
      } else {
        overflow.push({ id: le.id, locked: true });
      }
    }

    let pi = 0;
    for (let i = 0; i < slots.length; i++) {
      if (!slots[i]) {
        if (pi < arranged.length) {
          slots[i] = { id: arranged[pi].id, locked: false };
          pi++;
        } else if (overflow.length > 0) {
          slots[i] = overflow.shift();
        }
      }
    }
    while (overflow.length > 0) slots.push(overflow.shift());

    state.currentSet = slots.filter(Boolean);
    state.stageDone.clear();
    saveAll();
    showNotice(notice);
    renderGenerator();
  }

  function rerollRow(index) {
    const entry = state.currentSet[index];
    if (!entry) return;
    const prevId = entry.id;
    const currentIds = new Set(state.currentSet.map((r) => r.id));

    const matching = getFilteredForGen().filter((s) => !currentIds.has(s.id));
    if (matching.length === 0) {
      toast("No other matching songs available to swap.");
      return;
    }

    let pool = state.settings.avoidRepeat
      ? matching.filter((s) => !state.usedIds.has(s.id))
      : matching;
    if (pool.length === 0) {
      pool = matching;
      showNotice("All matching songs have been rolled. Swapped with a previously rolled track.");
    } else {
      showNotice("");
    }

    // Prefer a different artist from neighbors when possible
    if (state.settings.spreadArtists) {
      const prevArtist = index > 0 ? songById(state.currentSet[index - 1].id)?.artist : null;
      const nextArtist = index + 1 < state.currentSet.length ? songById(state.currentSet[index + 1].id)?.artist : null;
      const better = pool.filter((s) => s.artist !== prevArtist && s.artist !== nextArtist);
      if (better.length > 0) pool = better;
    }

    const chosen = pool[Math.floor(Math.random() * pool.length)];

    // Return replaced song to pool so skipping doesn't waste it
    if (state.settings.avoidRepeat) {
      state.usedIds.delete(prevId);
      state.usedIds.add(chosen.id);
    }

    state.currentSet[index] = { id: chosen.id, locked: entry.locked };
    saveAll();
    renderGenerator();
  }

  function addOneTrack() {
    const currentIds = new Set(state.currentSet.map((r) => r.id));
    const { picked, notice } = pickCandidates(1, currentIds);
    if (picked.length === 0) {
      toast("No more matching songs to add.");
      return;
    }
    const chosen = picked[0];
    if (state.settings.avoidRepeat) state.usedIds.add(chosen.id);
    state.currentSet.push({ id: chosen.id, locked: false });
    saveAll();
    showNotice(notice);
    renderGenerator();
  }

  function toggleLock(index) {
    if (!state.currentSet[index]) return;
    state.currentSet[index].locked = !state.currentSet[index].locked;
    saveAll();
    renderSetlistTable();
  }

  function moveRow(index, dir) {
    const target = index + dir;
    if (target < 0 || target >= state.currentSet.length) return;
    [state.currentSet[index], state.currentSet[target]] = [state.currentSet[target], state.currentSet[index]];
    saveAll();
    renderSetlistTable();
  }

  function removeFromSet(index) {
    state.currentSet.splice(index, 1);
    saveAll();
    renderGenerator();
  }

  function copySetText(entries, title = "") {
    if (!entries || entries.length === 0) {
      toast("Nothing to copy.");
      return;
    }
    let totalSec = 0;
    const lines = [];
    if (title) lines.push(title);
    entries.forEach((item, idx) => {
      const s = songById(item.id);
      if (!s) return;
      totalSec += durToSec(s.duration);
      const k = s.key || s.capo ? ` [${formatKeyCompact(s)}]` : "";
      lines.push(`${idx + 1}. ${s.title} - ${s.artist}${k} (${s.duration})`);
    });
    lines.push(`Total: ${entries.length} songs · ${fmtSec(totalSec)}`);
    const text = lines.join("\n");

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => toast("Copied setlist to clipboard."),
        () => fallbackCopy(text)
      );
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      toast("Copied setlist to clipboard.");
    } catch {
      toast("Copy failed — select manually.");
    }
    ta.remove();
  }

  // =========================================================================
  // RENDERING — GENERATOR
  // =========================================================================
  function renderChipRow(containerId, items, currentValue, countsMap, onSelect) {
    const el = $(containerId);
    const allCount = countsMap.get("All") ?? 0;
    let html = `<button type="button" class="chip${currentValue === "All" ? " active" : ""}" data-val="All">All <span class="chip-n">${allCount}</span></button>`;
    items.forEach((item) => {
      const val = typeof item === "string" ? item : item.value;
      const lbl = typeof item === "string" ? item : item.label;
      const n = countsMap.get(val) ?? 0;
      const active = currentValue === val;
      html += `<button type="button" class="chip${active ? " active" : ""}${n === 0 && !active ? " empty" : ""}" data-val="${esc(val)}">${esc(lbl)} <span class="chip-n">${n}</span></button>`;
    });
    el.innerHTML = html;
    el.querySelectorAll(".chip").forEach((btn) => {
      btn.onclick = () => onSelect(btn.dataset.val);
    });
  }

  function renderFilterControls() {
    const f = state.filters;

    // Counts ignoring each field so the user sees what each chip would yield
    const makeCountMap = (field, values) => {
      const base = state.songs.filter((s) => matchesFilters(s, f, field));
      const m = new Map();
      m.set("All", base.length);
      values.forEach((v) => {
        const key = typeof v === "string" ? v : v.value;
        m.set(key, base.filter((s) => s[field] === key).length);
      });
      return m;
    };

    renderChipRow("filter-lang", LANGUAGES, f.language, makeCountMap("language", LANGUAGES), (val) => {
      f.language = val;
      renderFilterControls();
    });
    renderChipRow("filter-origin", ORIGINS, f.origin, makeCountMap("origin", ORIGINS), (val) => {
      f.origin = val;
      renderFilterControls();
    });
    renderChipRow("filter-energy", ENERGIES, f.energy, makeCountMap("energy", ENERGIES), (val) => {
      f.energy = val;
      renderFilterControls();
    });
    renderChipRow("filter-source", SOURCES, f.source, makeCountMap("source", SOURCES), (val) => {
      f.source = val;
      renderFilterControls();
    });

    // Multi-select Tags with live counts
    const tagBase = state.songs.filter((s) => matchesFilters(s, f, "tags"));
    const tags = allTags();
    const tagsEl = $("filter-tags");
    tagsEl.innerHTML = tags.map((tag) => {
      const active = f.tags.includes(tag);
      let n;
      if (f.tagMode === "all" && !active && f.tags.length > 0) {
        const req = [...f.tags, tag];
        n = tagBase.filter((s) => req.every((t) => (s.tags || []).includes(t))).length;
      } else {
        n = tagBase.filter((s) => (s.tags || []).includes(tag)).length;
      }
      return `<button type="button" class="chip${active ? " active" : ""}${n === 0 && !active ? " empty" : ""}" data-tag="${esc(tag)}">${esc(tag)} <span class="chip-n">${n}</span></button>`;
    }).join("");
    tagsEl.querySelectorAll(".chip").forEach((btn) => {
      btn.onclick = () => {
        const t = btn.dataset.tag;
        const idx = f.tags.indexOf(t);
        if (idx === -1) f.tags.push(t);
        else f.tags.splice(idx, 1);
        renderFilterControls();
      };
    });

    $("btn-tag-mode").textContent = f.tagMode === "all" ? "All" : "Any";

    // Artist dropdown
    const artistCounts = new Map();
    state.songs.forEach((s) => artistCounts.set(s.artist, (artistCounts.get(s.artist) || 0) + 1));
    const artists = Array.from(artistCounts.keys()).sort((a, b) => a.localeCompare(b));
    const artistSel = $("filter-artist");
    artistSel.innerHTML = `<option value="All">All (${state.songs.length})</option>` +
      artists.map((a) => `<option value="${esc(a)}">${esc(a)} (${artistCounts.get(a)})</option>`).join("");
    artistSel.value = artists.includes(f.artist) ? f.artist : "All";

    // Key dropdown
    const keysPresent = Array.from(new Set(state.songs.map((s) => s.key).filter(Boolean))).sort();
    const keySel = $("filter-key");
    keySel.innerHTML =
      `<option value="All">All</option>` +
      `<option value="__SET__">Key set (${state.songs.filter((s) => s.key).length})</option>` +
      `<option value="__UNSET__">Unset (${state.songs.filter((s) => !s.key).length})</option>` +
      keysPresent.map((k) => `<option value="${esc(k)}">${esc(k)}</option>`).join("");
    keySel.value = f.key;

    // Summary & badge
    const matching = getFilteredForGen();
    const unusedMatching = matching.filter((s) => !state.usedIds.has(s.id)).length;
    const totalUnused = state.songs.filter((s) => !state.usedIds.has(s.id)).length;
    $("match-summary").textContent = `${matching.length} matching`;
    $("pool-summary").textContent = `${unusedMatching} unused (${totalUnused}/${state.songs.length} total)`;

    const activeCount = countActiveFilters();
    const badge = $("active-filter-badge");
    badge.textContent = activeCount;
    badge.classList.toggle("hidden", activeCount === 0);
  }

  function renderSetlistTable() {
    // Drop orphaned IDs if any song was deleted
    state.currentSet = state.currentSet.filter((item) => songById(item.id));
    const tbody = $("setlist-body");

    let totalSec = 0;
    state.currentSet.forEach((item) => {
      const s = songById(item.id);
      if (s) totalSec += durToSec(s.duration);
    });
    $("set-stats").textContent = `${state.currentSet.length} song${state.currentSet.length === 1 ? "" : "s"} · ${fmtSec(totalSec)}`;

    if (state.currentSet.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="8">No tracks in set. Choose filters and press Generate.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.currentSet.map((item, idx) => {
      const s = songById(item.id);
      const hasKey = !!(s.key || s.capo);
      const lc = LANG_CODE[s.language] || s.language.slice(0, 3).toUpperCase();
      const lcls = LANG_CLS[s.language] || "";
      const eCls = s.energy === "Upbeat" ? "energy-upbeat" : "";
      const keyLabel = formatKeyCompact(s);

      return `<tr class="${item.locked ? "is-locked" : ""}" data-idx="${idx}">
        <td class="col-num">${idx + 1}</td>
        <td class="col-title">
          <div class="title-cell" title="${esc(s.title)}">${esc(s.title)}</div>
          <div class="mobile-sub">${esc(s.artist)} · ${esc(lc)} · ${esc(s.energy)}</div>
        </td>
        <td class="col-artist"><div class="artist-cell" title="${esc(s.artist)}">${esc(s.artist)}</div></td>
        <td class="col-key">
          <button type="button" class="key-btn${hasKey ? " has-key" : ""}" data-act="key" data-id="${esc(s.id)}" title="${esc(s.note || "Click to set key/capo")}">${esc(keyLabel)}</button>
          <span class="mobile-dur">${esc(s.duration)}</span>
        </td>
        <td class="col-lang"><span class="lang-badge ${lcls}">${esc(lc)}</span></td>
        <td class="col-energy"><span class="energy-text ${eCls}">${esc(s.energy)}</span></td>
        <td class="col-dur">${esc(s.duration)}</td>
        <td class="col-actions">
          <div class="row-actions">
            <button type="button" class="icon-btn${item.locked ? " active" : ""}" data-act="lock" title="${item.locked ? "Unlock" : "Lock"}">${item.locked ? ICONS.lock : ICONS.unlock}</button>
            <button type="button" class="icon-btn" data-act="reroll" title="Replace with another random match">${ICONS.reroll}</button>
            <button type="button" class="icon-btn" data-act="up" ${idx === 0 ? "disabled" : ""} title="Move up">${ICONS.up}</button>
            <button type="button" class="icon-btn" data-act="down" ${idx === state.currentSet.length - 1 ? "disabled" : ""} title="Move down">${ICONS.down}</button>
            <button type="button" class="icon-btn danger" data-act="remove" title="Remove from set">${ICONS.remove}</button>
          </div>
        </td>
      </tr>`;
    }).join("");
  }

  function renderGenerator() {
    // Sync count pill highlights
    const val = String(state.settings.count);
    $("gen-count").value = state.settings.count;
    $("count-pills").querySelectorAll(".pill").forEach((p) => {
      p.classList.toggle("active", p.dataset.count === val);
    });
    $("gen-pacing").value = state.settings.pacing;
    $("opt-avoid-repeat").checked = state.settings.avoidRepeat;
    $("opt-no-adj-artist").checked = state.settings.spreadArtists;

    renderFilterControls();
    renderSetlistTable();
  }

  // =========================================================================
  // RENDERING — LIBRARY
  // =========================================================================
  function getFilteredLibrary() {
    const l = state.lib;
    const rows = state.songs.filter((s) => {
      if (l.language !== "All" && s.language !== l.language) return false;
      if (l.origin !== "All" && s.origin !== l.origin) return false;
      if (l.energy !== "All" && s.energy !== l.energy) return false;
      if (l.source !== "All" && s.source !== l.source) return false;
      if (l.tag !== "All" && !(s.tags || []).includes(l.tag)) return false;
      if (l.key === "__SET__" && !s.key) return false;
      if (l.key === "__UNSET__" && s.key) return false;
      if (l.key !== "All" && l.key !== "__SET__" && l.key !== "__UNSET__" && s.key !== l.key) return false;
      if (l.search) {
        const q = norm(l.search);
        const hay = norm(`${s.title} ${s.artist} ${s.key} ${(s.tags || []).join(" ")} ${s.language} ${s.origin}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const dir = l.sortDir === "desc" ? -1 : 1;
    rows.sort((a, b) => {
      switch (l.sortBy) {
        case "duration":
          return (durToSec(a.duration) - durToSec(b.duration)) * dir;
        case "energy":
          return ((ENERGY_RANK[a.energy] ?? 1) - (ENERGY_RANK[b.energy] ?? 1)) * dir;
        case "key": {
          const ka = a.key || "zzz";
          const kb = b.key || "zzz";
          return ka.localeCompare(kb) * dir;
        }
        default:
          return String(a[l.sortBy] || "").localeCompare(String(b[l.sortBy] || "")) * dir;
      }
    });
    return rows;
  }

  function renderLibrary() {
    $("tab-count").textContent = state.songs.length;
    $("saved-count").textContent = state.savedSets.length;

    // Populate tag & key filter selects preserving selection
    const tagSel = $("lib-tag");
    const tags = allTags();
    tagSel.innerHTML = `<option value="All">All tags</option>` +
      tags.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join("");
    tagSel.value = tags.includes(state.lib.tag) ? state.lib.tag : "All";

    const keySel = $("lib-key");
    const keysPresent = Array.from(new Set(state.songs.map((s) => s.key).filter(Boolean))).sort();
    keySel.innerHTML =
      `<option value="All">All keys</option>` +
      `<option value="__SET__">Key set</option>` +
      `<option value="__UNSET__">Unset</option>` +
      keysPresent.map((k) => `<option value="${esc(k)}">${esc(k)}</option>`).join("");
    keySel.value = state.lib.key;

    // Update sort headers
    document.querySelectorAll(".library-table th.sortable").forEach((th) => {
      th.classList.remove("sort-asc", "sort-desc");
      if (th.dataset.sort === state.lib.sortBy) {
        th.classList.add(state.lib.sortDir === "desc" ? "sort-desc" : "sort-asc");
      }
    });

    const rows = getFilteredLibrary();
    const totalSec = rows.reduce((acc, s) => acc + durToSec(s.duration), 0);
    $("lib-stats").textContent = `${rows.length} of ${state.songs.length} songs · ${fmtSec(totalSec)}`;

    const tbody = $("library-body");
    if (rows.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="9">No matching songs. Clear filters or add a new song.</td></tr>`;
      return;
    }

    const inSetIds = new Set(state.currentSet.map((r) => r.id));

    tbody.innerHTML = rows.map((s, idx) => {
      const hasKey = !!(s.key || s.capo);
      const lc = LANG_CODE[s.language] || s.language.slice(0, 3).toUpperCase();
      const lcls = LANG_CLS[s.language] || "";
      const eCls = s.energy === "Upbeat" ? "energy-upbeat" : "";
      const tagStr = (s.tags || []).join(", ");
      const inSet = inSetIds.has(s.id);

      return `<tr data-id="${esc(s.id)}">
        <td class="col-num">${idx + 1}</td>
        <td class="col-title">
          <div class="title-cell" title="${esc(s.title)}">${esc(s.title)}</div>
          <div class="mobile-sub">${esc(s.artist)} · ${esc(lc)} · ${esc(s.energy)}</div>
        </td>
        <td class="col-artist"><div class="artist-cell" title="${esc(s.artist)}">${esc(s.artist)}</div></td>
        <td class="col-key">
          <button type="button" class="key-btn${hasKey ? " has-key" : ""}" data-act="key" data-id="${esc(s.id)}" title="${esc(s.note || "Click to set key/capo")}">${esc(formatKeyCompact(s))}</button>
          <span class="mobile-dur">${esc(s.duration)}</span>
        </td>
        <td class="col-lang"><span class="lang-badge ${lcls}">${esc(lc)}</span></td>
        <td class="col-tags"><div class="tag-list-inline" title="${esc(tagStr)}">${esc(tagStr || "—")}</div></td>
        <td class="col-energy"><span class="energy-text ${eCls}">${esc(s.energy)}</span></td>
        <td class="col-dur">${esc(s.duration)}</td>
        <td class="col-actions">
          <div class="row-actions">
            <button type="button" class="icon-btn${inSet ? " active" : ""}" data-act="addset" title="${inSet ? "Already in current set" : "Add to current set"}">${ICONS.plus}</button>
            <button type="button" class="icon-btn" data-act="edit" title="Edit song">${ICONS.edit}</button>
            <button type="button" class="icon-btn danger" data-act="delete" title="Delete from library">${ICONS.trash}</button>
          </div>
        </td>
      </tr>`;
    }).join("");
  }

  function renderAll() {
    renderGenerator();
    renderLibrary();
  }

  // =========================================================================
  // MODALS — SONG ADD/EDIT & QUICK KEY
  // =========================================================================
  function populateKeySelect(selectEl, value = "") {
    selectEl.innerHTML = KEYS_LIST.map((k) =>
      `<option value="${esc(k)}">${k ? esc(k) : "Unset"}</option>`
    ).join("");
    if (value && !KEYS_LIST.includes(value)) {
      const opt = document.createElement("option");
      opt.value = value;
      opt.textContent = value;
      selectEl.appendChild(opt);
    }
    selectEl.value = value || "";
  }

  function renderModalTagChips() {
    const el = $("song-tag-chips");
    const tags = Array.from(new Set([...allTags(), ...state.editingTags]));
    el.innerHTML = tags.map((t) => {
      const active = state.editingTags.includes(t);
      return `<button type="button" class="chip${active ? " active" : ""}" data-tag="${esc(t)}">${esc(t)}</button>`;
    }).join("");
    el.querySelectorAll(".chip").forEach((btn) => {
      btn.onclick = () => {
        const t = btn.dataset.tag;
        const i = state.editingTags.indexOf(t);
        if (i === -1) state.editingTags.push(t);
        else state.editingTags.splice(i, 1);
        renderModalTagChips();
      };
    });
  }

  function updateCapoHint(keyId, capoId, hintId) {
    const key = $(keyId).value;
    const capo = parseInt($(capoId).value, 10) || 0;
    const hint = $(hintId);
    const shape = computeCapoShape(key, capo);
    if (shape) {
      hint.textContent = `Concert ${key} with Capo ${capo} -> play ${shape} shapes`;
      hint.classList.remove("hidden");
    } else {
      hint.classList.add("hidden");
      hint.textContent = "";
    }
  }

  function checkDuplicateTitle() {
    const title = norm($("song-title").value);
    const editingId = $("song-id").value;
    const el = $("dup-warning");
    if (!title || title.length < 2) {
      el.classList.add("hidden");
      return;
    }
    const matches = state.songs.filter((s) => s.id !== editingId && norm(s.title) === title);
    if (matches.length > 0) {
      el.textContent = `Already in library: ${matches.map((m) => `${m.title} — ${m.artist}`).join(" | ")}`;
      el.classList.remove("hidden");
    } else {
      el.classList.add("hidden");
    }
  }

  function openSongModal(songId = null) {
    const editing = songId ? songById(songId) : null;
    $("song-modal-title").textContent = editing ? "Edit Song" : "Add Song";
    $("song-id").value = editing ? editing.id : "";
    $("song-title").value = editing ? editing.title : "";
    $("song-artist").value = editing ? editing.artist : "";
    populateKeySelect($("song-key"), editing ? editing.key : "");
    $("song-capo").value = editing ? String(editing.capo || 0) : "0";
    $("song-note").value = editing ? (editing.note || "") : "";
    $("song-lang").value = editing ? editing.language : "English";
    $("song-origin").value = editing ? editing.origin : "International";
    $("song-energy").value = editing ? editing.energy : "Mid";
    $("song-duration").value = editing ? editing.duration : "3:30";
    $("custom-tag-input").value = "";
    state.editingTags = editing && Array.isArray(editing.tags) ? editing.tags.slice() : ["Acoustic"];

    // Artist autocomplete
    const artists = Array.from(new Set(state.songs.map((s) => s.artist))).sort((a, b) => a.localeCompare(b));
    $("artist-list").innerHTML = artists.map((a) => `<option value="${esc(a)}"></option>`).join("");

    renderModalTagChips();
    updateCapoHint("song-key", "song-capo", "capo-hint");
    checkDuplicateTitle();
    $("btn-delete-in-modal").classList.toggle("hidden", !editing);

    $("modal-song").classList.remove("hidden");
    setTimeout(() => $("song-title").focus(), 30);
  }

  function openQuickKeyModal(songId) {
    const s = songById(songId);
    if (!s) return;
    $("qk-id").value = s.id;
    $("qk-song-label").textContent = `${s.title} — ${s.artist}`;
    populateKeySelect($("qk-key"), s.key || "");
    $("qk-capo").value = String(s.capo || 0);
    $("qk-note").value = s.note || "";
    updateCapoHint("qk-key", "qk-capo", "qk-capo-hint");
    $("modal-key").classList.remove("hidden");
    setTimeout(() => $("qk-key").focus(), 30);
  }

  function deleteSong(songId) {
    const idx = state.songs.findIndex((s) => s.id === songId);
    if (idx === -1) return;
    const removed = state.songs[idx];
    state.songs.splice(idx, 1);
    const inCurrent = state.currentSet.findIndex((r) => r.id === songId);
    const removedCurrent = inCurrent !== -1 ? state.currentSet[inCurrent] : null;
    if (inCurrent !== -1) state.currentSet.splice(inCurrent, 1);
    const wasUsed = state.usedIds.has(songId);
    state.usedIds.delete(songId);

    state.lastDeleted = { song: removed, idx, removedCurrent, inCurrent, wasUsed };
    saveAll();
    renderAll();

    toast(`Deleted "${removed.title}"`, "Undo", () => {
      if (!state.lastDeleted) return;
      const d = state.lastDeleted;
      state.songs.splice(Math.min(d.idx, state.songs.length), 0, d.song);
      if (d.removedCurrent) {
        state.currentSet.splice(Math.min(d.inCurrent, state.currentSet.length), 0, d.removedCurrent);
      }
      if (d.wasUsed) state.usedIds.add(d.song.id);
      state.lastDeleted = null;
      saveAll();
      renderAll();
      toast(`Restored "${d.song.title}"`);
    }, 7000);
  }

  function closeModal(id) {
    $(id).classList.add("hidden");
  }

  // =========================================================================
  // SAVED SETS
  // =========================================================================
  function renderSavedModal() {
    const list = $("saved-list");
    $("save-set-name").value = `Set ${state.savedSets.length + 1}`;
    if (state.savedSets.length === 0) {
      list.innerHTML = `<div class="saved-empty">No saved sets yet.</div>`;
      return;
    }
    list.innerHTML = state.savedSets.map((ss, idx) => {
      const totalSec = ss.items.reduce((acc, it) => {
        const s = songById(it.id);
        return acc + (s ? durToSec(s.duration) : 0);
      }, 0);
      return `<div class="saved-item" data-idx="${idx}">
        <div class="saved-item-info">
          <div class="saved-item-name">${esc(ss.name)}</div>
          <div class="saved-item-meta">${ss.items.length} songs · ${fmtSec(totalSec)}</div>
        </div>
        <div class="saved-item-actions">
          <button type="button" class="btn btn-secondary btn-xs" data-act="load">Load</button>
          <button type="button" class="btn btn-ghost btn-xs" data-act="copy">Copy</button>
          <button type="button" class="icon-btn danger" data-act="del" title="Delete saved set">${ICONS.trash}</button>
        </div>
      </div>`;
    }).join("");
  }

  // =========================================================================
  // DATA & BACKUP
  // =========================================================================
  function renderDataModal() {
    const totalSec = state.songs.reduce((acc, s) => acc + durToSec(s.duration), 0);
    const keyed = state.songs.filter((s) => s.key).length;
    const langs = {};
    state.songs.forEach((s) => { langs[s.language] = (langs[s.language] || 0) + 1; });
    const langLine = LANGUAGES.map((l) => `${l}: ${langs[l] || 0}`).join(" | ");
    $("data-stats").innerHTML =
      `Songs: ${state.songs.length} · Runtime: ${fmtSec(totalSec)} · Keys set: ${keyed}<br>` +
      `${esc(langLine)}<br>` +
      `Saved sets: ${state.savedSets.length} · Rolled pool: ${state.usedIds.size} used`;
    $("btn-restore-defaults").dataset.armed = "0";
    $("btn-restore-defaults").textContent = "Restore defaults";
  }

  function downloadJSON(obj, filename) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function mergeSongs(incomingSongs) {
    const existingKeys = new Set(state.songs.map((s) => `${norm(s.title)}::${norm(s.artist)}`));
    let added = 0;
    incomingSongs.forEach((raw) => {
      if (!raw || !raw.title || !raw.artist) return;
      const k = `${norm(raw.title)}::${norm(raw.artist)}`;
      if (existingKeys.has(k)) return;
      existingKeys.add(k);
      state.songs.push(normalizeSong(raw));
      added++;
    });
    return added;
  }

  function normalizeSong(raw) {
    return {
      id: raw.id || slugId(raw.title, raw.artist),
      title: String(raw.title).trim(),
      artist: String(raw.artist).trim(),
      language: LANGUAGES.includes(raw.language) ? raw.language : "English",
      origin: ORIGINS.includes(raw.origin) ? raw.origin : "International",
      energy: ENERGIES.includes(raw.energy) ? raw.energy : "Mid",
      duration: /^\d+:[0-5]\d$/.test(raw.duration || "") ? raw.duration : "3:30",
      tags: Array.isArray(raw.tags) ? raw.tags.map((t) => String(t).trim()).filter(Boolean) : ["Acoustic"],
      key: String(raw.key || "").trim(),
      capo: parseInt(raw.capo, 10) || 0,
      note: String(raw.note || "").trim(),
      source: raw.source === "expanded" ? "expanded" : "user"
    };
  }

  // =========================================================================
  // STAGE MODE + WAKE LOCK
  // =========================================================================
  function renderStage() {
    const list = $("stage-list");
    list.style.setProperty("--stage-size", `${state.settings.stageFont}px`);
    const valid = state.currentSet.filter((it) => songById(it.id));
    const totalSec = valid.reduce((a, it) => a + durToSec(songById(it.id).duration), 0);
    $("stage-set-stats").textContent = `${valid.length} songs · ${fmtSec(totalSec)}`;

    if (valid.length === 0) {
      list.innerHTML = `<li style="padding:24px;color:var(--text-muted);text-align:center;">No set generated.</li>`;
      return;
    }

    list.innerHTML = valid.map((it, idx) => {
      const s = songById(it.id);
      const done = state.stageDone.has(s.id);
      const keyLabel = formatKeyDisplay(s);
      return `<li class="stage-row${done ? " done" : ""}" data-id="${esc(s.id)}">
        <span class="stage-idx">${idx + 1}</span>
        <div class="stage-song">
          <div class="stage-song-title">${esc(s.title)}</div>
          <div class="stage-song-artist">${esc(s.artist)}${s.note ? ` · ${esc(s.note)}` : ""}</div>
        </div>
        <span class="stage-key">${esc(keyLabel)}</span>
        <span class="stage-dur">${esc(s.duration)}</span>
      </li>`;
    }).join("");
  }

  async function toggleWakeLock() {
    const btn = $("btn-wake");
    if (!("wakeLock" in navigator)) {
      toast("Screen Wake Lock not supported in this browser.");
      return;
    }
    if (state.wakeLock) {
      try { await state.wakeLock.release(); } catch {}
      state.wakeLock = null;
      btn.textContent = "Awake: Off";
      return;
    }
    try {
      state.wakeLock = await navigator.wakeLock.request("screen");
      btn.textContent = "Awake: On";
      state.wakeLock.addEventListener("release", () => {
        state.wakeLock = null;
        btn.textContent = "Awake: Off";
      });
    } catch {
      toast("Could not keep screen awake.");
    }
  }

  function closeStage() {
    $("stage-overlay").classList.add("hidden");
    $("stage-overlay").setAttribute("aria-hidden", "true");
    if (state.wakeLock) {
      state.wakeLock.release().catch(() => {});
      state.wakeLock = null;
      $("btn-wake").textContent = "Awake: Off";
    }
  }

  // =========================================================================
  // INITIALIZATION & EVENTS
  // =========================================================================
  async function loadInitialSongs() {
    const saved = readLS(STORAGE_KEYS.songs, null);
    if (Array.isArray(saved) && saved.length > 0) {
      return saved.map(normalizeSong);
    }
    // Try fetching songs.json (works on GitHub Pages / localhost)
    if (location.protocol.startsWith("http")) {
      try {
        const res = await fetch("./songs.json", { cache: "no-cache" });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) return data.map(normalizeSong);
        }
      } catch {}
    }
    // Zero-CORS local fallback when opened directly via file://
    if (Array.isArray(window.DEFAULT_SONGS)) {
      return window.DEFAULT_SONGS.map(normalizeSong);
    }
    return [];
  }

  function switchView(viewName) {
    state.activeView = viewName;
    document.querySelectorAll(".tab").forEach((t) => {
      const active = t.dataset.view === viewName;
      t.classList.toggle("active", active);
      t.setAttribute("aria-selected", active ? "true" : "false");
    });
    $("view-generator").classList.toggle("active", viewName === "generator");
    $("view-library").classList.toggle("active", viewName === "library");
    if (viewName === "library") renderLibrary();
    else renderGenerator();
  }

  function bindEvents() {
    // Tabs
    document.querySelectorAll(".tab").forEach((t) => {
      t.onclick = () => switchView(t.dataset.view);
    });

    // Topbar actions
    $("btn-add-song").onclick = () => openSongModal(null);
    $("btn-lib-add").onclick = () => openSongModal(null);
    $("btn-saved").onclick = () => {
      renderSavedModal();
      $("modal-saved").classList.remove("hidden");
    };
    $("btn-data").onclick = () => {
      renderDataModal();
      $("modal-data").classList.remove("hidden");
    };
    $("btn-stage").onclick = () => {
      renderStage();
      $("stage-overlay").classList.remove("hidden");
      $("stage-overlay").setAttribute("aria-hidden", "false");
    };

    // Modal close buttons / backdrops
    document.querySelectorAll("[data-close]").forEach((el) => {
      el.onclick = () => closeModal(el.dataset.close);
    });

    // Generator controls
    $("count-pills").querySelectorAll(".pill").forEach((pill) => {
      pill.onclick = () => {
        const c = parseInt(pill.dataset.count, 10);
        state.settings.count = c;
        $("gen-count").value = c;
        $("count-pills").querySelectorAll(".pill").forEach((p) => p.classList.toggle("active", p === pill));
        saveAll();
      };
    });
    $("gen-count").onchange = () => {
      const c = Math.max(1, Math.min(50, parseInt($("gen-count").value, 10) || 8));
      state.settings.count = c;
      $("gen-count").value = c;
      $("count-pills").querySelectorAll(".pill").forEach((p) => p.classList.toggle("active", parseInt(p.dataset.count, 10) === c));
      saveAll();
    };
    $("gen-pacing").onchange = () => {
      state.settings.pacing = $("gen-pacing").value;
      if (state.currentSet.length > 1) {
        const songsOnly = state.currentSet.map((it) => songById(it.id)).filter(Boolean);
        const lockedMap = new Map(state.currentSet.map((it) => [it.id, it.locked]));
        const reordered = arrangePacing(songsOnly, state.settings.pacing);
        state.currentSet = reordered.map((s) => ({ id: s.id, locked: !!lockedMap.get(s.id) }));
        renderSetlistTable();
      }
      saveAll();
    };
    $("opt-avoid-repeat").onchange = () => {
      state.settings.avoidRepeat = $("opt-avoid-repeat").checked;
      saveAll();
    };
    $("opt-no-adj-artist").onchange = () => {
      state.settings.spreadArtists = $("opt-no-adj-artist").checked;
      saveAll();
    };

    $("btn-generate").onclick = () => generateSet(true);
    $("btn-reroll-unlocked").onclick = () => generateSet(true);
    $("btn-add-one").onclick = addOneTrack;

    $("btn-toggle-filters").onclick = () => {
      $("gen-filters").classList.toggle("hidden");
    };
    $("btn-tag-mode").onclick = () => {
      state.filters.tagMode = state.filters.tagMode === "any" ? "all" : "any";
      renderFilterControls();
    };
    $("filter-artist").onchange = () => {
      state.filters.artist = $("filter-artist").value;
      renderFilterControls();
    };
    $("filter-key").onchange = () => {
      state.filters.key = $("filter-key").value;
      renderFilterControls();
    };
    $("filter-search").oninput = () => {
      state.filters.search = $("filter-search").value;
      renderFilterControls();
    };
    $("btn-clear-filters").onclick = () => {
      state.filters = {
        language: "All", origin: "All", energy: "All", source: "All",
        artist: "All", key: "All", search: "", tags: [], tagMode: "any"
      };
      $("filter-search").value = "";
      showNotice("");
      renderFilterControls();
    };
    $("btn-reset-pool").onclick = () => {
      state.usedIds.clear();
      saveAll();
      showNotice("");
      renderFilterControls();
      toast("Rolled pool reset.");
    };

    // Set header actions
    $("btn-copy-set").onclick = () => copySetText(state.currentSet);
    $("btn-save-set").onclick = () => {
      renderSavedModal();
      $("modal-saved").classList.remove("hidden");
      setTimeout(() => $("save-set-name").select(), 30);
    };
    $("btn-mark-played").onclick = () => {
      state.currentSet.forEach((it) => state.usedIds.add(it.id));
      saveAll();
      renderFilterControls();
      toast(`Marked ${state.currentSet.length} songs as used.`);
    };
    $("btn-clear-set").onclick = () => {
      state.currentSet = [];
      showNotice("");
      saveAll();
      renderSetlistTable();
    };

    // Setlist row delegation
    $("setlist-body").onclick = (e) => {
      const btn = e.target.closest("button[data-act]");
      if (!btn) return;
      const tr = btn.closest("tr");
      const act = btn.dataset.act;
      if (act === "key") {
        openQuickKeyModal(btn.dataset.id);
        return;
      }
      const idx = parseInt(tr?.dataset.idx, 10);
      if (Number.isNaN(idx)) return;
      if (act === "lock") toggleLock(idx);
      else if (act === "reroll") rerollRow(idx);
      else if (act === "up") moveRow(idx, -1);
      else if (act === "down") moveRow(idx, 1);
      else if (act === "remove") removeFromSet(idx);
    };

    // Library controls
    $("lib-search").oninput = () => { state.lib.search = $("lib-search").value; renderLibrary(); };
    $("lib-lang").onchange = () => { state.lib.language = $("lib-lang").value; renderLibrary(); };
    $("lib-origin").onchange = () => { state.lib.origin = $("lib-origin").value; renderLibrary(); };
    $("lib-tag").onchange = () => { state.lib.tag = $("lib-tag").value; renderLibrary(); };
    $("lib-energy").onchange = () => { state.lib.energy = $("lib-energy").value; renderLibrary(); };
    $("lib-key").onchange = () => { state.lib.key = $("lib-key").value; renderLibrary(); };
    $("lib-source").onchange = () => { state.lib.source = $("lib-source").value; renderLibrary(); };
    $("lib-clear").onclick = () => {
      state.lib = { search: "", language: "All", origin: "All", energy: "All", tag: "All", key: "All", source: "All", sortBy: "title", sortDir: "asc" };
      $("lib-search").value = "";
      $("lib-lang").value = "All";
      $("lib-origin").value = "All";
      $("lib-energy").value = "All";
      $("lib-source").value = "All";
      renderLibrary();
    };

    document.querySelectorAll(".library-table th.sortable").forEach((th) => {
      th.onclick = () => {
        const col = th.dataset.sort;
        if (state.lib.sortBy === col) state.lib.sortDir = state.lib.sortDir === "asc" ? "desc" : "asc";
        else { state.lib.sortBy = col; state.lib.sortDir = "asc"; }
        renderLibrary();
      };
    });

    $("library-body").onclick = (e) => {
      const btn = e.target.closest("button[data-act]");
      if (!btn) return;
      const tr = btn.closest("tr");
      const id = btn.dataset.id || tr?.dataset.id;
      if (!id) return;
      const act = btn.dataset.act;
      if (act === "key") openQuickKeyModal(id);
      else if (act === "edit") openSongModal(id);
      else if (act === "delete") deleteSong(id);
      else if (act === "addset") {
        if (state.currentSet.some((r) => r.id === id)) {
          toast("Already in current set.");
          return;
        }
        state.currentSet.push({ id, locked: true });
        if (state.settings.avoidRepeat) state.usedIds.add(id);
        saveAll();
        renderAll();
        const s = songById(id);
        toast(`Added "${s.title}" to set (locked).`);
      }
    };

    // Add / Edit song modal events
    $("song-title").oninput = checkDuplicateTitle;
    $("song-key").onchange = () => updateCapoHint("song-key", "song-capo", "capo-hint");
    $("song-capo").onchange = () => updateCapoHint("song-key", "song-capo", "capo-hint");

    const addCustomTag = () => {
      const raw = $("custom-tag-input").value.trim();
      if (!raw) return;
      const exists = allTags().find((t) => t.toLowerCase() === raw.toLowerCase());
      const tag = exists || raw;
      if (!state.editingTags.includes(tag)) state.editingTags.push(tag);
      $("custom-tag-input").value = "";
      renderModalTagChips();
    };
    $("btn-add-tag").onclick = addCustomTag;
    $("custom-tag-input").onkeydown = (e) => {
      if (e.key === "Enter") { e.preventDefault(); addCustomTag(); }
    };

    $("btn-delete-in-modal").onclick = () => {
      const id = $("song-id").value;
      if (id) {
        closeModal("modal-song");
        deleteSong(id);
      }
    };

    $("form-song").onsubmit = (e) => {
      e.preventDefault();
      const id = $("song-id").value;
      const key = $("song-key").value;
      const capo = parseInt($("song-capo").value, 10) || 0;
      let note = $("song-note").value.trim();
      if (!note && key && capo > 0) {
        const shape = computeCapoShape(key, capo);
        if (shape) note = `play ${shape} shape`;
      }
      const record = normalizeSong({
        id: id || slugId($("song-title").value, $("song-artist").value),
        title: $("song-title").value,
        artist: $("song-artist").value,
        language: $("song-lang").value,
        origin: $("song-origin").value,
        energy: $("song-energy").value,
        duration: $("song-duration").value,
        tags: state.editingTags.length > 0 ? state.editingTags : ["Acoustic"],
        key,
        capo,
        note,
        source: id ? (songById(id)?.source || "user") : "user"
      });

      if (id) {
        const idx = state.songs.findIndex((s) => s.id === id);
        if (idx !== -1) state.songs[idx] = record;
        toast(`Updated "${record.title}".`);
      } else {
        state.songs.unshift(record);
        toast(`Added "${record.title}".`);
      }
      saveAll();
      closeModal("modal-song");
      renderAll();
    };

    // Quick Key modal
    $("qk-key").onchange = () => updateCapoHint("qk-key", "qk-capo", "qk-capo-hint");
    $("qk-capo").onchange = () => updateCapoHint("qk-key", "qk-capo", "qk-capo-hint");
    $("form-key").onsubmit = (e) => {
      e.preventDefault();
      const s = songById($("qk-id").value);
      if (!s) return;
      s.key = $("qk-key").value;
      s.capo = parseInt($("qk-capo").value, 10) || 0;
      let note = $("qk-note").value.trim();
      if (!note && s.key && s.capo > 0) {
        const shape = computeCapoShape(s.key, s.capo);
        if (shape) note = `play ${shape} shape`;
      }
      s.note = note;
      saveAll();
      closeModal("modal-key");
      renderAll();
      toast(`Updated key for "${s.title}".`);
    };

    // Saved sets modal
    $("btn-confirm-save-set").onclick = () => {
      if (state.currentSet.length === 0) {
        toast("Generate a set first.");
        return;
      }
      const name = $("save-set-name").value.trim() || `Set ${state.savedSets.length + 1}`;
      state.savedSets.unshift({
        id: `set-${Date.now().toString(36)}`,
        name,
        items: state.currentSet.map((it) => ({ id: it.id, locked: !!it.locked })),
        createdAt: new Date().toISOString()
      });
      saveAll();
      renderSavedModal();
      $("saved-count").textContent = state.savedSets.length;
      toast(`Saved "${name}".`);
    };

    $("saved-list").onclick = (e) => {
      const btn = e.target.closest("button[data-act]");
      if (!btn) return;
      const itemEl = btn.closest(".saved-item");
      const idx = parseInt(itemEl?.dataset.idx, 10);
      const ss = state.savedSets[idx];
      if (!ss) return;
      if (btn.dataset.act === "load") {
        state.currentSet = ss.items.filter((it) => songById(it.id)).map((it) => ({ ...it }));
        state.stageDone.clear();
        saveAll();
        closeModal("modal-saved");
        switchView("generator");
        toast(`Loaded "${ss.name}".`);
      } else if (btn.dataset.act === "copy") {
        copySetText(ss.items, ss.name);
      } else if (btn.dataset.act === "del") {
        state.savedSets.splice(idx, 1);
        saveAll();
        renderSavedModal();
        $("saved-count").textContent = state.savedSets.length;
      }
    };

    // Data modal actions
    $("btn-export-backup").onclick = () => {
      const day = new Date().toISOString().slice(0, 10);
      downloadJSON({
        exportedAt: new Date().toISOString(),
        songs: state.songs,
        savedSets: state.savedSets,
        usedIds: Array.from(state.usedIds)
      }, `setlist-backup-${day}.json`);
    };
    $("btn-export-songs").onclick = () => downloadJSON(state.songs, "songs.json");

    $("input-import-file").onchange = async (e) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.songs) ? parsed.songs : null);
        if (!arr) throw new Error("Invalid format");
        const mode = $("import-mode").value;
        if (mode === "replace") {
          state.songs = arr.map(normalizeSong);
          if (Array.isArray(parsed.savedSets)) state.savedSets = parsed.savedSets;
          if (Array.isArray(parsed.usedIds)) state.usedIds = new Set(parsed.usedIds);
          toast(`Replaced library with ${state.songs.length} songs.`);
        } else {
          const added = mergeSongs(arr);
          toast(`Merged ${added} new song${added === 1 ? "" : "s"}.`);
        }
        saveAll();
        renderAll();
        renderDataModal();
      } catch {
        toast("Could not read JSON file.");
      }
    };

    $("btn-sync-repo").onclick = async () => {
      try {
        const res = await fetch(`./songs.json?t=${Date.now()}`, { cache: "no-store" });
        if (!res.ok) throw new Error("Fetch failed");
        const arr = await res.json();
        if (!Array.isArray(arr)) throw new Error("Invalid array");
        const added = mergeSongs(arr);
        saveAll();
        renderAll();
        renderDataModal();
        toast(added > 0 ? `Synced ${added} new song${added === 1 ? "" : "s"} from songs.json.` : "Already up to date with songs.json.");
      } catch {
        toast("Could not fetch songs.json (works when hosted on GitHub Pages).");
      }
    };

    $("btn-data-reset-pool").onclick = () => {
      state.usedIds.clear();
      saveAll();
      renderAll();
      renderDataModal();
      toast("Rolled pool reset.");
    };

    $("btn-restore-defaults").onclick = async () => {
      const btn = $("btn-restore-defaults");
      if (btn.dataset.armed !== "1") {
        btn.dataset.armed = "1";
        btn.textContent = "Confirm restore";
        return;
      }
      localStorage.removeItem(STORAGE_KEYS.songs);
      state.songs = await loadInitialSongs();
      state.usedIds.clear();
      state.currentSet = [];
      saveAll();
      generateSet(false);
      renderAll();
      renderDataModal();
      toast(`Restored ${state.songs.length} default songs.`);
    };

    // Stage mode controls
    $("btn-wake").onclick = toggleWakeLock;
    $("btn-stage-font-down").onclick = () => {
      state.settings.stageFont = Math.max(14, state.settings.stageFont - 2);
      $("stage-list").style.setProperty("--stage-size", `${state.settings.stageFont}px`);
      saveAll();
    };
    $("btn-stage-font-up").onclick = () => {
      state.settings.stageFont = Math.min(34, state.settings.stageFont + 2);
      $("stage-list").style.setProperty("--stage-size", `${state.settings.stageFont}px`);
      saveAll();
    };
    $("btn-stage-reset-done").onclick = () => {
      state.stageDone.clear();
      renderStage();
    };
    $("btn-stage-exit").onclick = closeStage;
    $("stage-list").onclick = (e) => {
      const row = e.target.closest(".stage-row");
      if (!row) return;
      const id = row.dataset.id;
      if (state.stageDone.has(id)) state.stageDone.delete(id);
      else state.stageDone.add(id);
      row.classList.toggle("done");
    };

    // Keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      const tag = document.activeElement?.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if (e.key === "Escape") {
        if (!$("stage-overlay").classList.contains("hidden")) closeStage();
        else ["modal-song", "modal-key", "modal-saved", "modal-data"].forEach(closeModal);
      } else if (!typing && e.key === "/" && state.activeView === "library") {
        e.preventDefault();
        $("lib-search").focus();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "g") {
        e.preventDefault();
        if (state.activeView === "generator") generateSet(true);
      }
    });
  }

  async function init() {
    state.songs = await loadInitialSongs();
    migrateMasterSetlist();
    const savedUsed = readLS(STORAGE_KEYS.used, []);
    state.usedIds = new Set(Array.isArray(savedUsed) ? savedUsed : []);
    const savedSets = readLS(STORAGE_KEYS.saved, []);
    state.savedSets = Array.isArray(savedSets) ? savedSets : [];
    const savedSettings = readLS(STORAGE_KEYS.settings, null);
    if (savedSettings && typeof savedSettings === "object") {
      state.settings = { ...state.settings, ...savedSettings };
    }
    const savedCurrent = readLS(STORAGE_KEYS.current, null);
    if (Array.isArray(savedCurrent) && savedCurrent.length > 0) {
      state.currentSet = savedCurrent.filter((it) => songById(it.id));
    }

    // Start filters collapsed on narrow phones so the setlist stays above the fold
    if (window.innerWidth <= 780) {
      $("gen-filters").classList.add("hidden");
    }

    bindEvents();
    if (state.currentSet.length === 0 && state.songs.length > 0) {
      generateSet(false);
    }
    renderAll();

    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  function migrateMasterSetlist() {
    const legacy = readLS("master-setlist-v1", null);
    if (!Array.isArray(legacy) || legacy.length === 0) return;
    for (const old of legacy) {
      if (!old || !old.title) continue;
      const aliases = {
        "ako y sa yo": "ako y sa yo ika y akin lamang",
        "cant take my eyes off": "cant take my eyes off you",
        "hanggang kailan": "hanggang kailan umuwi ka na baby",
        "thru the years": "through the years",
        "uhaw": "uhaw tayong lahat"
      };
      const titleKey = aliases[norm(old.title)] || norm(old.title);
      const existing = state.songs.find((song) => norm(song.title) === titleKey);
      const oldLanguage = LANGUAGES.includes(old.language) ? old.language : "";
      const oldGenre = String(old.genre || "").trim();
      const oldNote = String(old.chords || old.notes || "").trim();
      if (existing) {
        if (old.artist) existing.artist = old.artist;
        if (old.key) existing.key = old.key;
        if (Number(old.capo) > 0) existing.capo = Number(old.capo);
        if (oldNote) existing.note = oldNote;
        if (oldLanguage) existing.language = oldLanguage;
        if (oldGenre && !existing.tags.includes(oldGenre)) existing.tags.push(oldGenre);
        continue;
      }
      state.songs.push(normalizeSong({
        title: old.title,
        artist: old.artist || "",
        language: oldLanguage || "English",
        origin: oldLanguage && oldLanguage !== "English" ? "OPM" : "International",
        energy: "Mid",
        duration: "3:30",
        tags: oldGenre ? [oldGenre] : ["Acoustic"],
        key: old.key || "",
        capo: old.capo || 0,
        note: oldNote,
        source: "user",
        id: old.id || slugId(old.title, old.artist || "")
      }));
    }
    writeLS(STORAGE_KEYS.songs, state.songs);
  }

  init();
})();

