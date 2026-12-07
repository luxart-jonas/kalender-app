(function () {
  "use strict";

  // ---------- Speicher ----------
  const LS_QUELLE = "kal-quelle-url";
  const LS_VORLAGEN = "kal-vorlagen-cache";
  const LS_EINTRAEGE = "kal-eintraege";
  const LS_AKTIV = "kal-vorlage";
  const STANDARD_QUELLE = "https://luxart-jonas.github.io/kalender-app/vorlagen.json";

  const laden = (k, fallback) => {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  };
  const speichern = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  let vorlagen = laden(LS_VORLAGEN, []);
  let eintraege = laden(LS_EINTRAEGE, []); // {datum, vorlage_id, halb, status: 'neu'|'synchronisiert'}
  let aktiv = localStorage.getItem(LS_AKTIV) || null;
  let heute = new Date();
  let sicht = new Date(heute.getFullYear(), heute.getMonth(), 1);

  const WOCHENTAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  const MONATSNAMEN = ["Januar","Februar","März","April","Mai","Juni","Juli","August","September","Oktober","November","Dezember"];
  const heuteStr = () => isoDatum(heute);

  function isoDatum(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  // ---------- Vorlagen ----------
  const vorlagenListeEl = document.getElementById("vorlagen-liste");

  function vorlagenRendern() {
    vorlagenListeEl.innerHTML = "";
    if (!vorlagen.length) {
      const p = document.createElement("p");
      p.className = "hinweis-klein";
      p.textContent = "Noch keine Vorlagen geladen. Unter ⚙ den Filen-Link einrichten.";
      vorlagenListeEl.appendChild(p);
      return;
    }
    vorlagen.forEach((v) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pinsel" + (String(v.id) === String(aktiv) ? " an" : "");
      btn.style.setProperty("--f", v.farbe || "#1E4038");
      btn.dataset.vorlage = v.id;
      btn.innerHTML =
        '<span class="punkt" style="background:' + (v.farbe || "#1E4038") + '"></span>' +
        "<span><b>" + escapeHtml(v.name) +
        (v.gekoppelt ? '<span class="gekoppelt-plus" title="Erzeugt zusätzlich eine gekoppelte zweite Rechnung"> +</span>' : "") +
        "</b><small>" + escapeHtml(v.kunde_name || "wechselnde Kunden") + "</small></span>";
      btn.addEventListener("click", () => {
        aktiv = String(v.id);
        localStorage.setItem(LS_AKTIV, aktiv);
        vorlagenRendern();
      });
      vorlagenListeEl.appendChild(btn);
    });
  }

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function vorlageVon(id) {
    return vorlagen.find((v) => String(v.id) === String(id));
  }

  async function vorlagenAktualisieren(stumm) {
    const url = localStorage.getItem(LS_QUELLE) || STANDARD_QUELLE;
    const statusEl = document.getElementById("einstellungen-status");
    try {
      const antwort = await fetch(url, { cache: "no-store" });
      if (!antwort.ok) throw new Error("HTTP " + antwort.status);
      const daten = await antwort.json();
      vorlagen = Array.isArray(daten) ? daten : (daten.vorlagen || []);
      speichern(LS_VORLAGEN, vorlagen);
      vorlagenRendern();
      if (statusEl) { statusEl.textContent = "Vorlagen aktuell (" + vorlagen.length + ")."; statusEl.className = "status erfolg"; }
    } catch (e) {
      if (statusEl) { statusEl.textContent = "Konnte Vorlagen nicht laden – zeige letzten Stand. (" + e.message + ")"; statusEl.className = "status fehler"; }
      vorlagenRendern();
    }
  }

  // ---------- Einstellungen ----------
  const einstellungenKarte = document.getElementById("einstellungen-karte");
  function öffneEinstellungen() {
    document.getElementById("quelle-url").value = localStorage.getItem(LS_QUELLE) || "";
    einstellungenKarte.hidden = false;
  }
  document.getElementById("btn-einstellungen").addEventListener("click", () => {
    einstellungenKarte.hidden = !einstellungenKarte.hidden;
  });
  document.getElementById("btn-quelle-speichern").addEventListener("click", () => {
    const url = document.getElementById("quelle-url").value.trim();
    if (!url) return;
    localStorage.setItem(LS_QUELLE, url);
    vorlagenAktualisieren(false);
  });
  document.getElementById("btn-vorlagen-aktualisieren").addEventListener("click", () => vorlagenAktualisieren(false));

  // ---------- Kalender ----------
  const kalEl = document.getElementById("kal");
  const monatTitelEl = document.getElementById("monat-titel");

  function kalenderRendern() {
    monatTitelEl.textContent = MONATSNAMEN[sicht.getMonth()] + " " + sicht.getFullYear();
    kalEl.innerHTML = "";
    WOCHENTAGE.forEach((w) => {
      const d = document.createElement("div");
      d.className = "wt";
      d.textContent = w;
      kalEl.appendChild(d);
    });
    const ersterDesMonats = new Date(sicht.getFullYear(), sicht.getMonth(), 1);
    const startVersatz = (ersterDesMonats.getDay() + 6) % 7; // Montag = 0
    const start = new Date(ersterDesMonats);
    start.setDate(start.getDate() - startVersatz);

    for (let i = 0; i < 42; i++) {
      const tag = new Date(start);
      tag.setDate(start.getDate() + i);
      const tagStr = isoDatum(tag);
      if (i >= 35 && tag.getMonth() !== sicht.getMonth()) break;

      const btn = document.createElement("button");
      btn.type = "button";
      const istFremd = tag.getMonth() !== sicht.getMonth();
      const istHeute = tagStr === heuteStr();
      const wochentagIdx = (tag.getDay() + 6) % 7;
      btn.className = "kal-tag" + (istFremd ? " fremd" : "") + (istHeute ? " heute" : "") + (wochentagIdx >= 5 ? " we" : "");
      btn.dataset.tag = tagStr;

      const nr = document.createElement("span");
      nr.className = "nr";
      nr.textContent = String(tag.getDate());
      btn.appendChild(nr);

      eintraege.filter((e) => e.datum === tagStr).forEach((e) => {
        const v = vorlageVon(e.vorlage_id);
        const chip = document.createElement("span");
        chip.className = "chip" + (e.status === "synchronisiert" ? " synct" : "");
        chip.style.setProperty("--f", (v && v.farbe) || "#999");
        chip.title = (v ? v.name : "?") + (e.status === "synchronisiert" ? " – synchronisiert" : "");
        chip.textContent = (e.halb ? "½ " : "") + (v ? v.name : "?");
        btn.appendChild(chip);
      });

      btn.addEventListener("click", () => tagAntippen(tagStr));
      kalEl.appendChild(btn);
    }
  }

  function tagAntippen(tagStr) {
    if (!aktiv) { alert("Bitte zuerst unten eine Vorlage auswählen."); return; }
    const halb = document.getElementById("halb").checked;
    const idx = eintraege.findIndex((e) => e.datum === tagStr && String(e.vorlage_id) === String(aktiv));
    if (idx >= 0) {
      if (eintraege[idx].status === "synchronisiert") {
        if (!confirm("Dieser Tag wurde schon synchronisiert. Trotzdem austragen?")) return;
      }
      eintraege.splice(idx, 1);
    } else {
      eintraege.push({ datum: tagStr, vorlage_id: aktiv, halb: halb, status: "neu" });
    }
    speichern(LS_EINTRAEGE, eintraege);
    kalenderRendern();
    syncKnopfAktualisieren();
  }

  document.getElementById("btn-vor").addEventListener("click", () => {
    sicht = new Date(sicht.getFullYear(), sicht.getMonth() - 1, 1);
    kalenderRendern();
  });
  document.getElementById("btn-nach").addEventListener("click", () => {
    sicht = new Date(sicht.getFullYear(), sicht.getMonth() + 1, 1);
    kalenderRendern();
  });

  // ---------- Synchronisieren ----------
  const syncBtn = document.getElementById("btn-sync");
  const syncStatus = document.getElementById("sync-status");

  function syncKnopfAktualisieren() {
    const neu = eintraege.filter((e) => e.status === "neu");
    syncBtn.textContent = neu.length ? "Synchronisieren (" + neu.length + ")" : "Synchronisieren";
    syncBtn.disabled = false;
  }

  async function synchronisieren() {
    await vorlagenAktualisieren(true);
    const neu = eintraege.filter((e) => e.status === "neu");
    if (!neu.length) {
      syncStatus.textContent = "Vorlagen aktualisiert. Keine neuen Arbeitstage zum Übertragen.";
      syncStatus.className = "status erfolg";
      return;
    }
    const payload = {
      geraet: "Kalender-App",
      erstellt_am: new Date().toISOString(),
      eintraege: neu.map((e) => ({ datum: e.datum, vorlage_id: Number(e.vorlage_id), halb: !!e.halb })),
    };
    const dateiname = "kalender-app-sync-" + payload.erstellt_am.replace(/[:.]/g, "-") + ".json";
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const datei = new File([blob], dateiname, { type: "application/json" });

    let geteilt = false;
    if (navigator.canShare && navigator.canShare({ files: [datei] })) {
      try {
        await navigator.share({ files: [datei], title: "Kalender-Sync", text: "In Filen unter /Kalender-App/Eintraege ablegen." });
        geteilt = true;
      } catch (e) {
        if (e && e.name === "AbortError") { syncStatus.textContent = "Abgebrochen."; syncStatus.className = "status"; return; }
        // Teilen nicht möglich -> Fallback unten
      }
    }
    if (!geteilt) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = dateiname;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      syncStatus.textContent = "Datei heruntergeladen – bitte manuell in Filen unter /Kalender-App/Eintraege hochladen.";
      syncStatus.className = "status";
    } else {
      syncStatus.textContent = "Geteilt. Am Mac die Buchhaltungs-App öffnen und dort abholen.";
      syncStatus.className = "status erfolg";
    }
    neu.forEach((e) => { e.status = "synchronisiert"; });
    speichern(LS_EINTRAEGE, eintraege);
    kalenderRendern();
    syncKnopfAktualisieren();
  }
  syncBtn.addEventListener("click", synchronisieren);

  // ---------- Vorlagen aus JSON-Text übernehmen (gemeinsam für Datei-Auswahl und Teilen) ----------
  function vorlagenAusJsonUebernehmen(text, statusEl) {
    try {
      const daten = JSON.parse(text);
      vorlagen = Array.isArray(daten) ? daten : (daten.vorlagen || []);
      speichern(LS_VORLAGEN, vorlagen);
      vorlagenRendern();
      if (statusEl) { statusEl.textContent = "Vorlagen empfangen (" + vorlagen.length + ")."; statusEl.className = "status erfolg"; }
      einstellungenKarte.hidden = false;
      return true;
    } catch (e) {
      if (statusEl) { statusEl.textContent = "Konnte Datei nicht lesen: " + e.message; statusEl.className = "status fehler"; }
      return false;
    }
  }

  // ---------- Direkte Datei-Auswahl (primärer Weg) ----------
  const dateiEingabe = document.getElementById("datei-eingabe");
  const btnDateiWaehlen = document.getElementById("btn-datei-waehlen");
  if (btnDateiWaehlen && dateiEingabe) {
    btnDateiWaehlen.addEventListener("click", () => dateiEingabe.click());
    dateiEingabe.addEventListener("change", () => {
      const datei = dateiEingabe.files && dateiEingabe.files[0];
      if (!datei) return;
      const statusEl = document.getElementById("einstellungen-status");
      const leser = new FileReader();
      leser.onload = () => vorlagenAusJsonUebernehmen(String(leser.result), statusEl);
      leser.onerror = () => { if (statusEl) { statusEl.textContent = "Datei konnte nicht gelesen werden."; statusEl.className = "status fehler"; } };
      leser.readAsText(datei);
      dateiEingabe.value = "";
    });
  }

  // ---------- Geteilte Vorlagen-Datei (aus der Filen-App über "Teilen") ----------
  const CACHE_NAME = "kalender-share-v1";
  const GETEILTE_DATEI_SCHLUESSEL = "geteilte-vorlagen-datei";

  async function geteilteDateiPruefen() {
    const params = new URLSearchParams(location.search);
    if (params.get("geteilt") !== "1") return;
    const statusEl = document.getElementById("einstellungen-status");
    try {
      const cache = await caches.open(CACHE_NAME);
      const antwort = await cache.match(GETEILTE_DATEI_SCHLUESSEL);
      if (!antwort) {
        if (statusEl) { statusEl.textContent = "Keine Datei empfangen – bitte nochmal über \"Teilen\" versuchen."; statusEl.className = "status fehler"; }
        return;
      }
      const text = await antwort.text();
      await cache.delete(GETEILTE_DATEI_SCHLUESSEL);
      vorlagenAusJsonUebernehmen(text, statusEl);
    } catch (e) {
      if (statusEl) { statusEl.textContent = "Konnte geteilte Datei nicht lesen: " + e.message; statusEl.className = "status fehler"; }
    } finally {
      history.replaceState(null, "", location.pathname);
    }
  }

  // ---------- Start ----------
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch((e) => console.warn("Service Worker nicht registriert:", e));
  }
  vorlagenRendern();
  kalenderRendern();
  syncKnopfAktualisieren();
  geteilteDateiPruefen();
  vorlagenAktualisieren(true);
})();
