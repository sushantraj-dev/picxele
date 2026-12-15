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

  /* ---------- auth ----------
   * The table is protected by row-level security: only the signed-in owner can
   * read or write it. The publishable key in this file is public by design and
   * grants nothing on its own.
   */
  var AUTH_URL = SUPABASE_URL + "/auth/v1";
  var SESSION_KEY = "px.supabase.session";
  var session = null;
  var authError = "";

  function loadSession() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      if (raw) session = JSON.parse(raw);
    } catch (e) { session = null; }
    if (session && !session.access_token) session = null;
  }
  function saveSession(s) {
    session = s;
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (e) {}
  }
  function clearSession() {
    session = null;
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }
  function signedOut(msg) {
    clearSession();
    authError = msg || "";
    rows = [];
    render();
  }
  function authRequest(grant, body) {
    return fetch(AUTH_URL + "/token?grant_type=" + grant, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    }).then(function (r) {
      return r.text().then(function (t) {
        var data = {};
        try { data = t ? JSON.parse(t) : {}; } catch (e) { data = {}; }
        if (!r.ok) {
          var m = data.error_description || data.msg || data.error || ("Sign-in failed (" + r.status + ")");
          throw new Error(m);
        }
        return data;
      });
    });
  }
  function storeAuth(d) {
    saveSession({
      access_token: d.access_token,
      refresh_token: d.refresh_token,
      expires_at: Date.now() + ((d.expires_in || 3600) * 1000),
      email: (d.user && d.user.email) || "",
    });
  }
  function refreshSession() {
    if (!session || !session.refresh_token) return Promise.resolve(false);
    return authRequest("refresh_token", { refresh_token: session.refresh_token })
      .then(function (d) { storeAuth(d); return true; })
      .catch(function () { return false; });
  }
  function ensureFresh() {
    if (!session) return Promise.resolve(false);
    if (session.expires_at && session.expires_at - Date.now() > 60000) return Promise.resolve(true);
    return refreshSession();
  }
  function signIn(email, password) {
    return authRequest("password", { email: email, password: password }).then(function (d) {
      storeAuth(d);
      authError = "";
      return true;
    });
  }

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
    ".hot-table textarea{overflow-y:hidden;resize:none;}",
    ".hot-table input,.hot-table textarea,.hot-table select{width:100%;box-sizing:border-box;background:transparent;border:0;color:#e8eefc;font:400 14px/1.4 'Geist',system-ui,sans-serif;padding:12px 14px;outline:none;resize:none;}",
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
    ".hot-status-btn:after{content:' ▾';opacity:.6;font-size:10px;}",
    ".hot-cell{position:relative;}",
    ".hot-menu{position:absolute;z-index:40;top:calc(100% - 4px);left:8px;min-width:190px;background:#0d151d;border:1px solid rgba(255,255,255,.16);border-radius:10px;box-shadow:0 12px 30px rgba(0,0,0,.55);padding:5px;}",
    ".hot-menu button{display:block;width:100%;text-align:left;appearance:none;background:transparent;border:0;color:#e8eefc;font:500 13px/1 'Geist',system-ui,sans-serif;padding:10px 11px;border-radius:7px;cursor:pointer;}",
    ".hot-menu button:hover{background:rgba(255,255,255,.1);}",
    ".hot-signin{max-width:420px;margin:26px auto 0;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:22px;}",
    ".hot-photo-cell{padding:8px 10px !important;}",
    ".hot-thumb{width:52px;height:52px;border-radius:9px;object-fit:cover;display:block;cursor:zoom-in;border:1px solid rgba(255,255,255,.14);background:#0d151d;}",
    ".hot-thumb-add{width:52px;height:52px;border-radius:9px;border:1px dashed rgba(255,255,255,.24);background:rgba(255,255,255,.04);color:#8b9bb4;font:400 20px/1 'Geist',sans-serif;cursor:pointer;}",
    ".hot-thumb-add:hover{border-color:#3ddc97;color:#3ddc97;}",
    ".hot-modal-wrap{position:fixed;inset:0;z-index:900;background:rgba(4,8,12,.72);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:22px 14px;}",
    ".hot-modal{width:100%;max-width:520px;background:#0d151d;border:1px solid rgba(255,255,255,.16);border-radius:16px;box-shadow:0 24px 60px rgba(0,0,0,.6);padding:20px;}",
    ".hot-modal h2{font:600 19px/1.2 'Stack Sans Notch','Geist',sans-serif;margin:0 0 4px;}",
    ".hot-modal-sub{color:#8b9bb4;font-size:12.5px;margin:0 0 16px;}",
    ".hot-field{margin:0 0 13px;}",
    ".hot-field label{display:block;font:600 11px/1 'Geist',sans-serif;letter-spacing:.07em;text-transform:uppercase;color:#7f8fa8;margin:0 0 6px;}",
    ".hot-field input,.hot-field textarea{width:100%;box-sizing:border-box;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.14);border-radius:10px;color:#e8eefc;font:400 14.5px/1.45 'Geist',sans-serif;padding:11px 12px;outline:none;}",
    ".hot-field input:focus,.hot-field textarea:focus{border-color:#3ddc97;background:rgba(61,220,151,.08);}",
    ".hot-field textarea{resize:vertical;min-height:74px;}",
    ".hot-photo-pick{display:flex;align-items:center;gap:12px;}",
    ".hot-photo-preview{width:74px;height:74px;border-radius:11px;object-fit:cover;border:1px solid rgba(255,255,255,.16);background:#0a1018;}",
    ".hot-photo-empty{width:74px;height:74px;border-radius:11px;border:1px dashed rgba(255,255,255,.26);display:flex;align-items:center;justify-content:center;color:#7f8fa8;font-size:22px;background:rgba(255,255,255,.03);}",
    ".hot-photo-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:9px;}",
    ".hot-pill{appearance:none;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.05);color:#c9d4e3;font:600 12.5px/1 'Geist',sans-serif;padding:9px 13px;border-radius:999px;cursor:pointer;}",
    ".hot-pill[aria-pressed='true']{background:#e8eefc;border-color:#e8eefc;color:#0a1018;}",
    ".hot-modal-foot{display:flex;gap:9px;justify-content:flex-end;margin-top:18px;flex-wrap:wrap;}",
    ".hot-lightbox{position:fixed;inset:0;z-index:950;background:rgba(3,6,10,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:18px;}",
    ".hot-lightbox img{max-width:94vw;max-height:74vh;border-radius:12px;box-shadow:0 20px 60px rgba(0,0,0,.7);}",
    ".hot-lb-actions{display:flex;gap:9px;flex-wrap:wrap;justify-content:center;}",
    "@media(max-width:820px){.hot-table thead{display:none;}.hot-table,.hot-table tbody,.hot-table tr,.hot-table td{display:block;width:100%;}.hot-table tr{border-bottom:1px solid rgba(255,255,255,.1);padding:6px 0;}.hot-table td{position:relative;padding-left:96px;}.hot-table td:before{content:attr(data-label);position:absolute;left:14px;top:14px;width:76px;font:600 10px/1 'Geist',sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#7f8fa8;}.hot-table input,.hot-table textarea,.hot-table select{padding:10px 14px 10px 0;}.hot-table td.hot-actions{padding-left:0;}.hot-table td.hot-actions:before{display:none;}#hot-root{padding:14px 12px 60px;}.hot-table td.hot-photo-cell{padding:8px 14px !important;}.hot-table td.hot-photo-cell:before{display:none;}#px-tabs{padding:12px 12px 0;}}",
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

  function api(path, opts, retried) {
    var o = opts || {};
    var headers = {};
    for (var k in HEADERS) headers[k] = HEADERS[k];
    if (o.headers) for (var j in o.headers) headers[j] = o.headers[j];
    headers.Authorization = "Bearer " + (session && session.access_token ? session.access_token : SUPABASE_KEY);
    return fetch(TABLE + path, {
      method: o.method || "GET",
      headers: headers,
      body: o.body,
      cache: "no-store",
    }).then(function (r) {
      if (r.status === 401 && session && !retried) {
        return refreshSession().then(function (ok) {
          if (!ok) {
            signedOut("Your session expired. Sign in again.");
            throw new Error("Signed out");
          }
          return api(path, opts, true);
        });
      }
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

  /* Downscale a picked photo so it stays small enough to live inside the row. */
  function compressImage(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error("Could not read that photo.")); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error("That file is not an image.")); };
        img.onload = function () {
          var max = 900;
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          var scale = Math.min(1, max / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * scale));
          var ch = Math.max(1, Math.round(h * scale));
          var canvas = document.createElement("canvas");
          canvas.width = cw;
          canvas.height = ch;
          canvas.getContext("2d").drawImage(img, 0, 0, cw, ch);
          try { resolve(canvas.toDataURL("image/jpeg", 0.82)); }
          catch (e) { resolve(reader.result); }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* accept="image/*" opens the camera straight away on a phone. */
  function pickPhoto() {
    return new Promise(function (resolve) {
      var input = el("input", { type: "file", accept: "image/*", style: "display:none" });
      document.body.appendChild(input);
      input.addEventListener("change", function () {
        var f = input.files && input.files[0];
        input.remove();
        if (!f) { resolve(null); return; }
        compressImage(f).then(resolve).catch(function () { resolve(null); });
      });
      input.click();
    });
  }

  /* ---------- data ---------- */
  function load() {
    if (!session) {
      loading = false;
      render();
      return Promise.resolve();
    }
    loading = true;
    errorText = "";
    render();
    return ensureFresh().then(function (ok) {
      if (!ok) {
        signedOut("Your session expired. Sign in again.");
        return null;
      }
      return api("?select=*&order=created_at.desc");
    })
      .then(function (data) {
        if (data === null) return;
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

  function saveNewLead(data) {
    var row = {
      lead_name: data.lead_name || "",
      whatsapp: data.whatsapp || "",
      phone: data.phone || "",
      job_desc: data.job_desc || "",
      status: data.status || DEFAULT_STATUS,
      photo: data.photo || "",
    };
    return api("", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(row),
    }).then(function (created) {
      var r = (created && created[0]) || row;
      rows.unshift(r);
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

  function setPhoto(id, dataUrl) {
    var row = rows.filter(function (r) { return r.id === id; })[0];
    if (!row) return Promise.resolve();
    row.photo = dataUrl;
    render();
    return api("?id=eq." + id, {
      method: "PATCH",
      body: JSON.stringify({ photo: dataUrl, updated_at: new Date().toISOString() }),
    }).catch(function (e) {
      errorText = "Could not save that photo. " + e.message;
      render();
    });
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

  /* ---------- new lead form ---------- */
  function openForm() {
    var state = { photo: "", status: DEFAULT_STATUS };
    var photoWrap = el("div", { class: "hot-photo-pick" });
    var photoActions = el("div", { class: "hot-photo-actions" });

    function choosePhoto() {
      pickPhoto().then(function (d) { if (d) { state.photo = d; paintPhoto(); } });
    }
    function paintPhoto() {
      photoWrap.innerHTML = "";
      photoActions.innerHTML = "";
      if (state.photo) {
        photoWrap.appendChild(el("img", { class: "hot-photo-preview", src: state.photo, alt: "Lead photo" }));
        photoActions.appendChild(el("button", { type: "button", class: "hot-btn", text: "Replace photo", onclick: choosePhoto }));
        photoActions.appendChild(el("button", { type: "button", class: "hot-btn", text: "Remove", onclick: function () { state.photo = ""; paintPhoto(); } }));
      } else {
        photoWrap.appendChild(el("div", { class: "hot-photo-empty", text: "+" }));
        photoActions.appendChild(el("button", { type: "button", class: "hot-btn", text: "Add photo", onclick: choosePhoto }));
      }
    }

    var nameIn = el("input", { type: "text", placeholder: "Channel or person name", autocomplete: "off" });
    var waIn = el("input", { type: "tel", placeholder: "WhatsApp number", autocomplete: "off" });
    var phIn = el("input", { type: "tel", placeholder: "Phone number", autocomplete: "off" });
    var descIn = el("textarea", { placeholder: "What they need, rate, deadline" });

    var statusRow = el("div", { style: "display:flex;gap:8px;flex-wrap:wrap" });
    STATUSES.forEach(function (st) {
      statusRow.appendChild(el("button", {
        type: "button",
        class: "hot-pill",
        "aria-pressed": st === state.status ? "true" : "false",
        text: st,
        onclick: function () {
          state.status = st;
          Array.prototype.forEach.call(statusRow.children, function (b) {
            b.setAttribute("aria-pressed", b.textContent === st ? "true" : "false");
          });
        },
      }));
    });

    var err = el("p", { class: "hot-err", style: "display:none;margin:12px 0 0" });
    var saveBtn = el("button", { type: "button", class: "hot-btn primary", text: "Save lead" });

    var wrap = el("div", { class: "hot-modal-wrap" }, [
      el("div", { class: "hot-modal", role: "dialog", "aria-modal": "true" }, [
        el("h2", { text: "New lead" }),
        el("p", { class: "hot-modal-sub", text: "Fill what you have. It saves to the row and shows on every device." }),
        el("div", { class: "hot-field" }, [el("label", { text: "Lead name" }), nameIn]),
        el("div", { class: "hot-field" }, [el("label", { text: "WhatsApp no." }), waIn]),
        el("div", { class: "hot-field" }, [el("label", { text: "Phone no." }), phIn]),
        el("div", { class: "hot-field" }, [el("label", { text: "Job description" }), descIn]),
        el("div", { class: "hot-field" }, [el("label", { text: "Photo" }), photoWrap, photoActions]),
        el("div", { class: "hot-field" }, [el("label", { text: "Status" }), statusRow]),
        err,
        el("div", { class: "hot-modal-foot" }, [
          el("button", { type: "button", class: "hot-btn", text: "Cancel", onclick: function () { wrap.remove(); } }),
          saveBtn,
        ]),
      ]),
    ]);

    saveBtn.addEventListener("click", function () {
      if (!nameIn.value.trim() && !waIn.value.trim() && !phIn.value.trim()) {
        err.textContent = "Add at least a name or a number.";
        err.style.display = "";
        nameIn.focus();
        return;
      }
      saveBtn.disabled = true;
      saveBtn.textContent = "Saving…";
      saveNewLead({
        lead_name: nameIn.value.trim(),
        whatsapp: waIn.value.trim(),
        phone: phIn.value.trim(),
        job_desc: descIn.value,
        status: state.status,
        photo: state.photo,
      }).then(function () { wrap.remove(); }).catch(function (e) {
        saveBtn.disabled = false;
        saveBtn.textContent = "Save lead";
        err.textContent = "Could not save. " + e.message;
        err.style.display = "";
      });
    });

    wrap.addEventListener("click", function (ev) { if (ev.target === wrap) wrap.remove(); });
    document.addEventListener("keydown", function esc(ev) {
      if (ev.key === "Escape") { wrap.remove(); document.removeEventListener("keydown", esc); }
    });

    paintPhoto();
    document.body.appendChild(wrap);
    setTimeout(function () { nameIn.focus(); }, 40);
  }

  function openLightbox(r) {
    var lb = el("div", { class: "hot-lightbox" }, [
      el("img", { src: r.photo, alt: r.lead_name || "Lead photo" }),
      el("div", { class: "hot-lb-actions" }, [
        el("button", { class: "hot-btn", text: "Replace photo", onclick: function () {
          pickPhoto().then(function (d) { if (d) { lb.remove(); setPhoto(r.id, d); } });
        } }),
        el("button", { class: "hot-btn", text: "Remove photo", onclick: function () { lb.remove(); setPhoto(r.id, ""); } }),
        el("button", { class: "hot-btn primary", text: "Close", onclick: function () { lb.remove(); } }),
      ]),
    ]);
    lb.addEventListener("click", function (ev) { if (ev.target === lb) lb.remove(); });
    document.body.appendChild(lb);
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

  function photoCell(r) {
    var td = el("td", { "data-label": "Photo", class: "hot-photo-cell" });
    if (r.photo) {
      var img = el("img", { class: "hot-thumb", src: r.photo, alt: r.lead_name || "Lead photo", title: "Tap to open" });
      img.addEventListener("click", function () { openLightbox(r); });
      td.appendChild(img);
    } else {
      td.appendChild(el("button", {
        class: "hot-thumb-add",
        title: "Add a photo",
        text: "+",
        onclick: function () { pickPhoto().then(function (d) { if (d) setPhoto(r.id, d); }); },
      }));
    }
    return td;
  }

  function cellInput(r, field, label, multiline) {
    var td = el("td", { "data-label": label });
    var v = r[field] || "";
    var input = el(multiline ? "textarea" : "input", {
      "data-id": r.id,
      "data-field": field,
      placeholder: label,
      rows: multiline ? 3 : null,
    });
    input.value = v;
    if (multiline) {
      var grow = function () { input.style.height = "auto"; input.style.height = Math.max(48, input.scrollHeight) + "px"; };
      input.addEventListener("input", grow);
      setTimeout(grow, 0);
    }
    input.addEventListener("input", function () { saveField(r.id, field, input.value); });
    input.addEventListener("blur", function () { saveField(r.id, field, input.value); });
    td.appendChild(input);
    return td;
  }

  function signInPanel() {
    var emailIn = el("input", { type: "email", placeholder: "you@example.com", autocomplete: "username" });
    var pwIn = el("input", { type: "password", placeholder: "Password", autocomplete: "current-password" });
    var err = el("p", { class: "hot-err", style: authError ? "" : "display:none", text: authError });
    var btn = el("button", { type: "button", class: "hot-btn primary", text: "Sign in" });

    function submit() {
      var e = emailIn.value.trim();
      var p = pwIn.value;
      if (!e || !p) {
        err.textContent = "Enter your email and password.";
        err.style.display = "";
        return;
      }
      btn.disabled = true;
      btn.textContent = "Signing in\u2026";
      signIn(e, p)
        .then(function () {
          btn.disabled = false;
          btn.textContent = "Sign in";
          load();
        })
        .catch(function (ex) {
          btn.disabled = false;
          btn.textContent = "Sign in";
          err.textContent = /invalid/i.test(ex.message) ? "Email or password is wrong." : ex.message;
          err.style.display = "";
        });
    }
    btn.addEventListener("click", submit);
    pwIn.addEventListener("keydown", function (ev) { if (ev.key === "Enter") submit(); });
    emailIn.addEventListener("keydown", function (ev) { if (ev.key === "Enter") pwIn.focus(); });

    return el("div", { class: "hot-signin" }, [
      el("h1", { class: "hot-title", text: "Hot leads" }),
      el("p", { class: "hot-sub", text: "Your lead tracker is private. Sign in once on this device and it stays signed in." }),
      el("div", { class: "hot-field" }, [el("label", { text: "Email" }), emailIn]),
      el("div", { class: "hot-field" }, [el("label", { text: "Password" }), pwIn]),
      err,
      el("div", { class: "hot-modal-foot", style: "justify-content:flex-start" }, [btn]),
      el("p", { class: "hot-note", style: "margin-top:14px", text: "The Leads tab is public and needs no sign-in." }),
    ]);
  }

  function render() {
    var root = document.getElementById("hot-root");
    if (!root) return;
    root.innerHTML = "";
    if (!session) { root.appendChild(signInPanel()); return; }

    var c = counts();
    var head = el("div", { class: "hot-head" }, [
      el("div", {}, [
        el("h1", { class: "hot-title", text: "Hot leads" }),
        el("p", { class: "hot-sub", text: "Channels you have messaged. Saves as you type, on every device." }),
      ]),
      el("div", { style: "display:flex;gap:8px;flex-wrap:wrap" }, [
        el("button", { class: "hot-btn", id: "hot-copy", onclick: copyText, text: "Copy as text" }),
        el("button", { class: "hot-btn", onclick: load, text: "Refresh" }),
        el("button", { class: "hot-btn", onclick: function () { signedOut(""); }, text: "Sign out" }),
        el("button", { class: "hot-btn primary", onclick: openForm, text: "New lead" }),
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
        el("th", { text: "Photo" }),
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
      tbody.appendChild(el("tr", {}, [el("td", { colspan: 7 }, [el("div", { class: "hot-empty", text: "Loading your leads…" })])]));
    } else if (!rows.length) {
      tbody.appendChild(el("tr", {}, [el("td", { colspan: 7 }, [el("div", { class: "hot-empty", text: "No hot leads yet. Tap New lead when a channel replies." })])]));
    } else {
      rows.forEach(function (r) {
        var tr = el("tr", {});
        tr.appendChild(photoCell(r));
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
    loadSession();
    load();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
