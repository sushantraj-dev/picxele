/* Picxele — Hot leads tab.
 * Self-contained: adds a tab bar above the React leads app and a tracker panel
 * backed by Supabase, so the rows are the same on every device.
 * The daily refresh only rewrites assets/app.js and never touches this file
 * or the table, so manual rows survive.
 */
(function () {
  var SUPABASE_URL = "https://kihrczgomlbtncbdeesy.supabase.co";
  var SUPABASE_KEY = "sb_publishable_oKUTZVXV9IJ0yIsy4nM0WA_d_V1NmJo";
  var TABLE = SUPABASE_URL + "/rest/v1/hot_leads";
  var STATUSES = ["Message sent", "In conversation", "Call booked"];
  var DEFAULT_STATUS = "Message sent";

  var HEADERS = {
    apikey: SUPABASE_KEY,
    Authorization: "Bearer " + SUPABASE_KEY,
    "Content-Type": "application/json",
  };

  var rows = [];
  var loading = true;
  var errorText = "";

  /* ---------- styles ---------- */
  var CSS = [
    "#px-tabs{display:flex;gap:6px;align-items:center;padding:14px 22px 0;max-width:1240px;margin:0 auto;}",
    "#px-tabs .px-tab{appearance:none;border:1px solid rgba(255,255,255,.14);background:transparent;color:#c9d4e3;font:600 14px/1 'Geist',system-ui,sans-serif;padding:9px 16px;border-radius:999px;cursor:pointer;}",
    "#px-tabs .px-tab[aria-selected='true']{background:#e8eefc;color:#0a1018;border-color:#e8eefc;}",
    "#hot-root{padding:18px 22px 60px;max-width:1240px;margin:0 auto;color:#e8eefc;font-family:'Geist',system-ui,sans-serif;}",
    ".hot-head{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;margin-bottom:14px;}",
    ".hot-title{font:600 22px/1.2 'Stack Sans Notch','Geist',system-ui,sans-serif;margin:0;}",
    ".hot-sub{color:#8b9bb4;font-size:13px;margin:4px 0 0;}",
    ".hot-counters{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px;}",
    ".hot-chip{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:999px;padding:6px 12px;font-size:12px;color:#c9d4e3;}",
    ".hot-chip b{color:#fff;font-weight:600;}",
    ".hot-btn{appearance:none;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#e8eefc;font:600 13px/1 'Geist',system-ui,sans-serif;padding:9px 14px;border-radius:10px;cursor:pointer;}",
    ".hot-btn:hover{background:rgba(255,255,255,.12);}",
    ".hot-btn.primary{background:#3ddc97;border-color:#3ddc97;color:#04231a;}",
    ".hot-btn.primary:hover{background:#31c384;}",
    ".hot-table{width:100%;border-collapse:separate;border-spacing:0;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.1);border-radius:14px;overflow:hidden;}",
    ".hot-table th{text-align:left;font:600 11px/1 'Geist',system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#7f8fa8;padding:12px 14px;border-bottom:1px solid rgba(255,255,255,.08);white-space:nowrap;}",
    ".hot-table td{padding:0;border-bottom:1px solid rgba(255,255,255,.06);vertical-align:top;}",
    ".hot-table tr:last-child td{border-bottom:0;}",
    ".hot-table input,.hot-table textarea,.hot-table select{width:100%;box-sizing:border-box;background:transparent;border:0;color:#e8eefc;font:400 14px/1.4 'Geist',system-ui,sans-serif;padding:12px 14px;outline:none;resize:vertical;}",
    ".hot-table input:focus,.hot-table textarea:focus,.hot-table select:focus{background:rgba(61,220,151,.08);box-shadow:inset 0 0 0 1px rgba(61,220,151,.5);}",
    ".hot-table input::placeholder,.hot-table textarea::placeholder{color:#5c6b82;}",
    ".hot-table select{appearance:none;cursor:pointer;}",
    ".hot-table select option{background:#0b1219;color:#e8eefc;}",
    ".hot-status-0{color:#ffd166 !important;}",
    ".hot-status-1{color:#7cc4ff !important;}",
    ".hot-status-2{color:#3ddc97 !important;}",
    ".hot-del{appearance:none;background:transparent;border:0;color:#5c6b82;font-size:18px;line-height:1;cursor:pointer;padding:14px 12px;}",
    ".hot-del:hover{color:#ff6b6b;}",
    ".hot-empty{padding:34px 18px;text-align:center;color:#8b9bb4;font-size:14px;}",
    ".hot-err{margin:0 0 14px;padding:11px 14px;border-radius:10px;background:rgba(255,107,107,.12);border:1px solid rgba(255,107,107,.4);color:#ffb3b3;font-size:13px;}",
    ".hot-foot{display:flex;gap:10px;align-items:center;margin-top:14px;flex-wrap:wrap;}",
    ".hot-note{color:#6f7f97;font-size:12px;}",
    ".hot-status-btn{appearance:none;width:100%;text-align:left;background:transparent;border:0;font:600 13px/1 'Geist',system-ui,sans-serif;padding:13px 14px;cursor:pointer;}",
    ".hot-status-btn:hover{background:rgba(255,255,255,.06);}",
    ".hot-status-btn:after{content:' \25BE';opacity:.6;font-size:10px;}",
    ".hot-cell{position:relative;}",
    ".hot-menu{position:absolute;z-index:40;top:calc(100% - 4px);left:8px;min-width:190px;background:#0d151d;border:1px solid rgba(255,255,255,.16);border-radius:10px;box-shadow:0 12px 30px rgba(0,0,0,.55);padding:5px;}",
    ".hot-menu button{display:block;width:100%;text-align:left;appearance:none;background:transparent;border:0;color:#e8eefc;font:500 13px/1 'Geist',system-ui,sans-serif;padding:10px 11px;border-radius:7px;cursor:pointer;}",
    ".hot-menu button:hover{background:rgba(255,255,255,.1);}",
    "@media(max-width:820px){.hot-table thead{display:none;}.hot-table,.hot-table tbody,.hot-table tr,.hot-table td{display:block;width:100%;}.hot-table tr{border-bottom:1px solid rgba(255,255,255,.1);padding:6px 0;}.hot-table td{position:relative;padding-left:96px;}.hot-table td:before{content:attr(data-label);position:absolute;left:14px;top:14px;width:76px;font:600 10px/1 'Geist',sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#7f8fa8;}.hot-table input,.hot-table textarea,.hot-table select{padding:10px 14px 10px 0;}.hot-table td.hot-actions{padding-left:0;}.hot-table td.hot-actions:before{display:none;}#hot-root{padding:14px 12px 60px;}#px-tabs{padding:12px 12px 0;}}",
  ].join("\n");

  /* ---------- helpers ---------- */
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        if (k === "class") n.className = attrs[k];
        else if (k === "text") n.textContent = attrs[k];
        else if (k.slice(0, 2) === "on") n.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] != null) n.setAttribute(k, attrs[k]);
      }
    }
    (kids || []).forEach(function (c) {
      if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return n;
  }

  function api(path, opts) {
    var o = opts || {};
    var headers = {};
    for (var k in HEADERS) headers[k] = HEADERS[k];
    if (o.headers) for (var j in o.headers) headers[j] = o.headers[j];
    return fetch(TABLE + path, {
      method: o.method || "GET",
      headers: headers,
      body: o.body,
      cache: "no-store",
    }).then(function (r) {
      if (!r.ok) {
        return r.text().then(function (t) {
          throw new Error("Supabase " + r.status + ": " + t.slice(0, 200));
        });
      }
      return r.text().then(function (t) {
        return t ? JSON.parse(t) : null;
      });
    });
  }

  /* ---------- data ---------- */
  function load() {
    loading = true;
    errorText = "";
    render();
    return api("?select=*&order=created_at.asc")
      .then(function (data) {
        rows = data || [];
        loading = false;
        render();
      })
      .catch(function (e) {
        loading = false;
        errorText = "Could not load your Hot leads. " + e.message;
        render();
      });
  }

  function addRow() {
    var row = {
      lead_name: "",
      whatsapp: "",
      phone: "",
      job_desc: "",
      status: DEFAULT_STATUS,
    };
    return api("", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(row),
    })
      .then(function (created) {
        var r = (created && created[0]) || row;
        rows.push(r);
        render();
        var inp = document.querySelector('[data-id="' + r.id + '"][data-field="lead_name"]');
        if (inp) inp.focus();
      })
      .catch(function (e) {
        errorText = "Could not add a lead. " + e.message;
        render();
      });
  }

  var saveTimers = {};
  function saveField(id, field, value) {
    var row = rows.filter(function (r) { return r.id === id; })[0];
    if (!row) return;
    if ((row[field] || "") === value) return;
    row[field] = value;
    var patch = {};
    patch[field] = value;
    patch.updated_at = new Date().toISOString();
    clearTimeout(saveTimers[id + field]);
    saveTimers[id + field] = setTimeout(function () {
      api("?id=eq." + id, { method: "PATCH", body: JSON.stringify(patch) }).catch(function (e) {
        errorText = "Could not save that change. " + e.message;
        render();
      });
    }, 400);
  }

  function removeRow(id) {
    var before = rows.slice();
    rows = rows.filter(function (r) { return r.id !== id; });
    render();
    api("?id=eq." + id, { method: "DELETE" }).catch(function (e) {
      rows = before;
      errorText = "Could not remove that lead. " + e.message;
      render();
    });
  }

  function copyText() {
    var lines = rows.map(function (r) {
      var bits = [r.lead_name || "(no name)", r.whatsapp || r.phone || "", r.status || ""];
      if (r.job_desc) bits.push(r.job_desc.replace(/\s+/g, " ").slice(0, 90));
      return bits.filter(Boolean).join(" | ");
    });
    var text = lines.join("\n");
    var done = function () {
      var b = document.getElementById("hot-copy");
      if (b) { var old = b.textContent; b.textContent = "Copied"; setTimeout(function () { b.textContent = old; }, 1400); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { window.prompt("Copy:", text); });
    } else {
      window.prompt("Copy:", text);
    }
  }

  /* ---------- render ---------- */
  function counts() {
    var c = { total: rows.length, s: [0, 0, 0] };
    rows.forEach(function (r) {
      var i = STATUSES.indexOf(r.status);
      if (i >= 0) c.s[i] += 1;
    });
    return c;
  }

  function cellInput(r, field, label, multiline) {
    var td = el("td", { "data-label": label });
    var v = r[field] || "";
    var input = el(multiline ? "textarea" : "input", {
      "data-id": r.id,
      "data-field": field,
      placeholder: label,
      rows: multiline ? 2 : null,
    });
    input.value = v;
    input.addEventListener("input", function () { saveField(r.id, field, input.value); });
    input.addEventListener("blur", function () { saveField(r.id, field, input.value); });
    td.appendChild(input);
    return td;
  }

  function render() {
    var root = document.getElementById("hot-root");
    if (!root) return;
    root.innerHTML = "";

    var c = counts();
    var head = el("div", { class: "hot-head" }, [
      el("div", {}, [
        el("h1", { class: "hot-title", text: "Hot leads" }),
        el("p", { class: "hot-sub", text: "Channels you have messaged. Saves as you type, on every device." }),
      ]),
      el("div", { style: "display:flex;gap:8px;flex-wrap:wrap" }, [
        el("button", { class: "hot-btn", id: "hot-copy", onclick: copyText, text: "Copy as text" }),
        el("button", { class: "hot-btn", onclick: load, text: "Refresh" }),
        el("button", { class: "hot-btn primary", onclick: addRow, text: "+ Add lead" }),
      ]),
    ]);
    root.appendChild(head);

    var chips = el("div", { class: "hot-counters" }, [
      el("span", { class: "hot-chip" }, [el("b", { text: String(c.total) }), " total"]),
      el("span", { class: "hot-chip" }, [el("b", { text: String(c.s[0]) }), " message sent"]),
      el("span", { class: "hot-chip" }, [el("b", { text: String(c.s[1]) }), " in conversation"]),
      el("span", { class: "hot-chip" }, [el("b", { text: String(c.s[2]) }), " call booked"]),
    ]);
    root.appendChild(chips);

    if (errorText) root.appendChild(el("p", { class: "hot-err", text: errorText }));

    var table = el("table", { class: "hot-table" });
    var thead = el("thead", {}, [
      el("tr", {}, [
        el("th", { text: "Lead name" }),
        el("th", { text: "WhatsApp no." }),
        el("th", { text: "Phone no." }),
        el("th", { text: "Job description" }),
        el("th", { text: "Status" }),
        el("th", { text: "" }),
      ]),
    ]);
    table.appendChild(thead);

    var tbody = el("tbody", {});
    if (loading) {
      tbody.appendChild(el("tr", {}, [el("td", { colspan: 6 }, [el("div", { class: "hot-empty", text: "Loading your leads…" })])]));
    } else if (!rows.length) {
      tbody.appendChild(el("tr", {}, [el("td", { colspan: 6 }, [el("div", { class: "hot-empty", text: "No hot leads yet. Tap + Add lead when a channel replies." })])]));
    } else {
      rows.forEach(function (r) {
        var tr = el("tr", {});
        tr.appendChild(cellInput(r, "lead_name", "Lead name", false));
        tr.appendChild(cellInput(r, "whatsapp", "WhatsApp", false));
        tr.appendChild(cellInput(r, "phone", "Phone", false));
        tr.appendChild(cellInput(r, "job_desc", "Job description", true));

        var std = el("td", { "data-label": "Status", class: "hot-cell" });
        var statusBtn = el("button", {
          class: "hot-status-btn hot-status-" + STATUSES.indexOf(r.status),
          title: "Change status",
          text: r.status || DEFAULT_STATUS,
        });
        statusBtn.addEventListener("click", function (ev) {
          ev.stopPropagation();
          var open = std.querySelector(".hot-menu");
          if (open) { open.remove(); return; }
          document.querySelectorAll(".hot-menu").forEach(function (m) { m.remove(); });
          var menu = el("div", { class: "hot-menu", role: "menu" });
          STATUSES.forEach(function (s) {
            menu.appendChild(el("button", {
              role: "menuitem",
              text: s,
              onclick: function (e2) {
                e2.stopPropagation();
                r.status = s;
                saveField(r.id, "status", s);
                menu.remove();
                render();
              },
            }));
          });
          std.appendChild(menu);
        });
        std.appendChild(statusBtn);
        tr.appendChild(std);

        var act = el("td", { class: "hot-actions" }, [
          el("button", { class: "hot-del", title: "Remove", onclick: function () { removeRow(r.id); }, text: "×" }),
        ]);
        tr.appendChild(act);
        tbody.appendChild(tr);
      });
    }
    table.appendChild(tbody);
    root.appendChild(table);

    root.appendChild(el("div", { class: "hot-foot" }, [
      el("span", { class: "hot-note", text: "Synced with Supabase. The daily leads refresh never changes these rows." }),
    ]));
  }

  /* ---------- tabs ---------- */
  function showTab(which) {
    var leadsRoot = document.getElementById("root");
    var hotRoot = document.getElementById("hot-root");
    var tabs = document.querySelectorAll("#px-tabs .px-tab");
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].setAttribute("aria-selected", tabs[i].getAttribute("data-tab") === which ? "true" : "false");
    }
    if (leadsRoot) leadsRoot.style.display = which === "leads" ? "" : "none";
    if (hotRoot) hotRoot.hidden = which !== "hot";
    try { localStorage.setItem("picxele.tab", which); } catch (e) {}
    if (which === "hot" && !rows.length && !loading) load();
  }

  function buildTabs() {
    var bar = document.getElementById("px-tabs");
    if (!bar || bar.getAttribute("data-built")) return;
    bar.setAttribute("data-built", "1");
    [["leads", "Leads"], ["hot", "Hot"]].forEach(function (t) {
      bar.appendChild(el("button", {
        class: "px-tab",
        "data-tab": t[0],
        role: "tab",
        "aria-selected": t[0] === "leads" ? "true" : "false",
        onclick: function () { showTab(t[0]); },
        text: t[1],
      }));
    });
    var start = "leads";
    try { start = localStorage.getItem("picxele.tab") || "leads"; } catch (e) {}
    showTab(start);
  }

  function boot() {
    var style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    buildTabs();
    load();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
