(() => {
  const SUPABASE_URL = "https://gemezkvpngzqlerrloyy.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_1ng2Zr89HdzHt6HDyU-02g_Oo5JSaJ2";

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    console.warn("Supabase client library failed to load.");
    return;
  }

  const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

  let currentUser = null;
  let pendingDownloadCallback = null;
  let authMode = "signin"; // "signin" | "signup"

  const getDocsStorageKey = (userId) => `resumecv_docs_${userId}`;
  const LOAD_DOC_KEY = "resumecv_load_doc";

  const getLocalDocuments = () => {
    if (!currentUser) return [];
    try {
      const raw = localStorage.getItem(getDocsStorageKey(currentUser.id));
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  };

  const setLocalDocuments = (docs) => {
    if (!currentUser) return;
    try {
      localStorage.setItem(getDocsStorageKey(currentUser.id), JSON.stringify(docs));
    } catch {
      // Ignore storage quota errors
    }
  };

  const normalizeDocRow = (row) => ({
    id: row.id,
    docType: row.doc_type ?? row.docType,
    title: row.title,
    templateStyle: row.template_style ?? row.templateStyle ?? "executive",
    storagePath: row.storage_path ?? row.storagePath ?? null,
    payload: row.payload || {},
    downloadedAt: row.created_at ?? row.downloadedAt,
  });

  const buildFallbackHtml = (doc) => {
    if (doc?.payload?.htmlSnapshot) return doc.payload.htmlSnapshot;
    const safeTitle = (doc?.title || "Document").replace(/[<>&"]/g, "");
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${safeTitle}</title></head><body><h1>${safeTitle}</h1><pre>${JSON.stringify(doc?.payload || {}, null, 2)}</pre></body></html>`;
  };

  const fetchUserDocuments = async () => {
    if (!currentUser) return { docs: [], source: "none", errorMessage: "" };
    try {
      const { data, error } = await supabaseClient
        .from("user_documents")
        .select("id, doc_type, title, template_style, storage_path, payload, created_at")
        .order("created_at", { ascending: false })
        .limit(30);

      if (!error && Array.isArray(data)) {
        // Auto-migrate any locally saved documents into Supabase once the table exists
        const localDocs = getLocalDocuments();
        if (localDocs.length > 0) {
          for (const localDoc of localDocs) {
            await window.saveDownloadedDocument(localDoc);
          }
          setLocalDocuments([]);
          const refreshed = await supabaseClient
            .from("user_documents")
            .select("id, doc_type, title, template_style, storage_path, payload, created_at")
            .order("created_at", { ascending: false })
            .limit(30);
          if (!refreshed.error && Array.isArray(refreshed.data)) {
            return { docs: refreshed.data.map(normalizeDocRow), source: "supabase", errorMessage: "" };
          }
        }
        return { docs: data.map(normalizeDocRow), source: "supabase", errorMessage: "" };
      }
      if (error) {
        console.warn("Supabase user_documents error:", error);
        return { docs: getLocalDocuments(), source: "local", errorMessage: error.message || error.code || "" };
      }
    } catch (err) {
      console.warn("Supabase user_documents exception:", err);
      return { docs: getLocalDocuments(), source: "local", errorMessage: err?.message || "" };
    }
    return { docs: getLocalDocuments(), source: "local", errorMessage: "" };
  };

  const deleteUserDocument = async (doc) => {
    if (!currentUser || !doc) return;
    try {
      if (doc.storagePath) {
        await supabaseClient.storage.from("documents").remove([doc.storagePath]);
      }
      const { error } = await supabaseClient
        .from("user_documents")
        .delete()
        .eq("id", doc.id);
      if (!error) return;
    } catch {
      // Fall back to localStorage
    }
    const updated = getLocalDocuments().filter((d) => d.id !== doc.id);
    setLocalDocuments(updated);
  };

  const triggerBlobDownload = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  window.downloadPdfFromStorage = async (doc, fallbackSheetEl = null) => {
    if (!doc) return;
    const baseName = (doc.title || "document").replace(/[^a-z0-9-_]+/gi, "-").toLowerCase();
    const pdfFilename = `${baseName}.pdf`;

    if (doc.storagePath && doc.storagePath.endsWith(".pdf")) {
      try {
        const { data: blob, error } = await supabaseClient.storage
          .from("documents")
          .download(doc.storagePath);
        if (!error && blob) {
          triggerBlobDownload(blob, pdfFilename);
          return;
        }
      } catch (err) {
        console.warn("Supabase storage PDF download failed:", err);
      }
    }

    if (fallbackSheetEl && typeof window.html2pdf === "function") {
      await window
        .html2pdf()
        .set({
          margin: 10,
          filename: pdfFilename,
          image: { type: "jpeg", quality: 0.96 },
          html2canvas: { scale: 2, useCORS: true },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        })
        .from(fallbackSheetEl)
        .save();
      return;
    }

    window.print();
  };

  window.saveDownloadedDocument = async (docRecord) => {
    if (!currentUser || !docRecord) return;

    const fileId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const isPdf = docRecord.pdfBlob instanceof Blob;
    const storagePath = `${currentUser.id}/${fileId}.${isPdf ? "pdf" : "html"}`;
    let uploadedPath = null;

    try {
      const uploadBlob = isPdf
        ? docRecord.pdfBlob
        : new Blob([buildFallbackHtml(docRecord)], { type: "text/html;charset=utf-8" });
      const contentType = isPdf ? "application/pdf" : "text/html;charset=utf-8";

      const { error: uploadError } = await supabaseClient.storage
        .from("documents")
        .upload(storagePath, uploadBlob, {
          contentType,
          upsert: true,
        });
      if (!uploadError) {
        uploadedPath = storagePath;
      } else {
        console.warn("Supabase storage upload error:", uploadError);
      }
    } catch (err) {
      console.warn("Supabase storage upload exception:", err);
    }

    try {
      const { error } = await supabaseClient.from("user_documents").insert({
        user_id: currentUser.id,
        doc_type: docRecord.docType,
        title: docRecord.title,
        template_style: docRecord.templateStyle || "executive",
        storage_path: uploadedPath,
        payload: docRecord.payload || {},
      });
      if (!error) return;
      console.warn("Supabase user_documents insert error:", error);
    } catch (err) {
      console.warn("Supabase user_documents insert exception:", err);
    }

    const docs = getLocalDocuments();
    const entry = {
      id: fileId,
      docType: docRecord.docType,
      title: docRecord.title,
      templateStyle: docRecord.templateStyle || "executive",
      storagePath: uploadedPath,
      payload: docRecord.payload,
      downloadedAt: new Date().toISOString(),
    };
    docs.unshift(entry);
    setLocalDocuments(docs.slice(0, 30));
  };

  const ensureAuthDialog = () => {
    let dialog = document.getElementById("auth-dialog");
    if (dialog) return dialog;

    dialog = document.createElement("dialog");
    dialog.id = "auth-dialog";
    dialog.className = "classic-dialog";
    dialog.setAttribute("closedby", "any");
    dialog.setAttribute("aria-labelledby", "auth-dialog-title");

    dialog.innerHTML = `
      <div class="dialog-card">
        <div class="dialog-header">
          <h2 id="auth-dialog-title" class="dialog-title">Sign In to Download</h2>
          <button type="button" class="dialog-close" id="auth-close-btn" aria-label="Close dialog">&times;</button>
        </div>
        <p class="dialog-body" id="auth-dialog-subtitle">
          Explore and edit freely anytime. Please sign in or sign up to save or print your Resume &amp; CV.
        </p>

        <div class="auth-tabs" role="tablist" aria-label="Authentication mode">
          <button type="button" class="auth-tab is-active" id="auth-tab-signin" role="tab" aria-selected="true" data-auth-mode="signin">Sign In</button>
          <button type="button" class="auth-tab" id="auth-tab-signup" role="tab" aria-selected="false" data-auth-mode="signup">Sign Up</button>
        </div>

        <form id="auth-form" class="auth-form">
          <div class="field" id="auth-username-field" hidden>
            <label for="auth-username">Username</label>
            <input type="text" id="auth-username" autocomplete="username" minlength="2" maxlength="30" placeholder="e.g. eleanor_vance">
          </div>
          <div class="field">
            <label for="auth-email">Email Address</label>
            <input type="email" id="auth-email" inputmode="email" autocomplete="email" required placeholder="you@example.com">
          </div>
          <div class="field">
            <label for="auth-password">Password</label>
            <input type="password" id="auth-password" autocomplete="current-password" minlength="6" required placeholder="At least 6 characters">
          </div>
          <p id="auth-feedback" class="auth-feedback" role="status" aria-live="polite" hidden></p>
          <div class="dialog-actions auth-actions">
            <button type="submit" class="btn btn-primary" id="auth-submit-btn">Sign In</button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(dialog);

    const closeBtn = dialog.querySelector("#auth-close-btn");
    const form = dialog.querySelector("#auth-form");
    const tabs = Array.from(dialog.querySelectorAll(".auth-tab"));
    const titleEl = dialog.querySelector("#auth-dialog-title");
    const submitBtn = dialog.querySelector("#auth-submit-btn");
    const usernameField = dialog.querySelector("#auth-username-field");
    const usernameInput = dialog.querySelector("#auth-username");
    const passwordInput = dialog.querySelector("#auth-password");
    const feedbackEl = dialog.querySelector("#auth-feedback");

    const setFeedback = (message, type = "error") => {
      feedbackEl.textContent = message;
      feedbackEl.className = `auth-feedback is-${type}`;
      feedbackEl.hidden = !message;
    };

    const setMode = (mode) => {
      authMode = mode;
      const isSignup = mode === "signup";
      titleEl.textContent = isSignup ? "Sign Up to Save & Print" : "Sign In to Save & Print";
      submitBtn.textContent = isSignup ? "Sign Up" : "Sign In";
      usernameField.hidden = !isSignup;
      usernameInput.required = isSignup;
      passwordInput.setAttribute("autocomplete", isSignup ? "new-password" : "current-password");
      tabs.forEach((tab) => {
        const active = tab.dataset.authMode === mode;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-selected", String(active));
      });
      setFeedback("");
    };

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        if (tab.dataset.authMode) setMode(tab.dataset.authMode);
      });
    });

    closeBtn.addEventListener("click", () => {
      pendingDownloadCallback = null;
      dialog.close();
    });

    dialog.addEventListener("close", () => {
      setFeedback("");
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const username = usernameInput.value.trim();
      const email = dialog.querySelector("#auth-email").value.trim();
      const password = passwordInput.value;

      if (authMode === "signup" && username.length < 2) {
        setFeedback("Please enter a username (at least 2 characters).");
        return;
      }

      if (!email || password.length < 6) {
        setFeedback("Please enter a valid email and a password of at least 6 characters.");
        return;
      }

      submitBtn.disabled = true;
      setFeedback("");

      try {
        if (authMode === "signup") {
          const { data, error } = await supabaseClient.auth.signUp({
            email,
            password,
            options: {
              data: { username },
            },
          });
          if (error) {
            setFeedback(error.message);
            return;
          }
          if (data.session) {
            dialog.close();
            if (pendingDownloadCallback) {
              const cb = pendingDownloadCallback;
              pendingDownloadCallback = null;
              cb();
            }
          } else {
            setFeedback(
              "Account created! Check your email to confirm your address, then sign in to download.",
              "success"
            );
          }
        } else {
          const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
          if (error) {
            setFeedback(error.message);
            return;
          }
          if (data.session) {
            dialog.close();
            if (pendingDownloadCallback) {
              const cb = pendingDownloadCallback;
              pendingDownloadCallback = null;
              cb();
            }
          }
        }
      } catch (err) {
        setFeedback(err?.message || "Authentication failed. Please try again.");
      } finally {
        submitBtn.disabled = false;
      }
    });

    return dialog;
  };

  const ensureProfileDialog = () => {
    let dialog = document.getElementById("profile-dialog");
    if (dialog) return dialog;

    dialog = document.createElement("dialog");
    dialog.id = "profile-dialog";
    dialog.className = "classic-dialog profile-dialog";
    dialog.setAttribute("closedby", "any");
    dialog.setAttribute("aria-labelledby", "profile-dialog-title");

    dialog.innerHTML = `
      <div class="dialog-card">
        <div class="dialog-header">
          <h2 id="profile-dialog-title" class="dialog-title">Account Profile</h2>
          <button type="button" class="dialog-close" id="profile-close-btn" aria-label="Close dialog">&times;</button>
        </div>

        <section class="profile-highlight-card" aria-label="Basic account information">
          <div class="profile-avatar-lg" id="profile-avatar-lg" aria-hidden="true">U</div>
          <div class="profile-info">
            <div class="profile-name-row">
              <strong class="profile-display-name" id="profile-display-name">User</strong>
              <span class="badge badge-active">Signed In</span>
            </div>
            <p class="profile-display-email" id="profile-display-email"></p>
            <p class="profile-member-since" id="profile-member-since"></p>
          </div>
        </section>

        <section class="profile-docs-section" aria-labelledby="profile-docs-heading">
          <div class="profile-docs-header">
            <h3 id="profile-docs-heading" class="profile-docs-title">Documents</h3>
            <span class="profile-docs-count" id="profile-docs-count">0 saved</span>
          </div>
          <p class="profile-docs-sub">Previously downloaded Resumes &amp; CVs</p>
          <p class="profile-backend-note" id="profile-backend-note" hidden></p>
          <div id="profile-docs-list" class="profile-docs-list"></div>
        </section>
      </div>
    `;

    document.body.appendChild(dialog);
    dialog.querySelector("#profile-close-btn").addEventListener("click", () => dialog.close());
    return dialog;
  };

  const renderProfileDocuments = async (dialog) => {
    const listEl = dialog.querySelector("#profile-docs-list");
    const countEl = dialog.querySelector("#profile-docs-count");
    const noteEl = dialog.querySelector("#profile-backend-note");
    if (!listEl || !countEl) return;

    countEl.textContent = "Loading...";
    listEl.replaceChildren();

    const { docs, source } = await fetchUserDocuments();
    countEl.textContent = `${docs.length} ${docs.length === 1 ? "document" : "documents"}`;
    listEl.replaceChildren();

    if (noteEl) {
      if (source === "supabase") {
        noteEl.textContent = "Synced with Supabase Database & Storage.";
        noteEl.className = "profile-backend-note is-synced";
        noteEl.hidden = false;
      } else {
        noteEl.textContent = "Saved locally. Run supabase_user_documents.sql in Supabase SQL Editor to enable database & storage sync.";
        noteEl.className = "profile-backend-note is-local";
        noteEl.hidden = false;
      }
    }

    if (docs.length === 0) {
      const empty = document.createElement("p");
      empty.className = "profile-docs-empty";
      empty.textContent = "No downloaded documents yet. Click Print / Save PDF in the Resume or CV workspace to save one here.";
      listEl.appendChild(empty);
      return;
    }

    docs.forEach((doc) => {
      const item = document.createElement("div");
      item.className = "doc-item";

      const info = document.createElement("div");
      info.className = "doc-item-info";

      const topRow = document.createElement("div");
      topRow.className = "doc-item-top";

      const typeBadge = document.createElement("span");
      typeBadge.className = "badge badge-active";
      typeBadge.textContent = doc.docType === "cv" ? "CV" : "Resume";

      const titleEl = document.createElement("strong");
      titleEl.className = "doc-item-title";
      titleEl.textContent = doc.title || "Untitled Document";

      topRow.append(typeBadge, titleEl);

      const metaEl = document.createElement("span");
      metaEl.className = "doc-item-meta";
      const dateStr = doc.downloadedAt ? new Date(doc.downloadedAt).toLocaleString() : "";
      metaEl.textContent = `${doc.templateStyle || "executive"} style · ${dateStr}`;

      info.append(topRow, metaEl);

      const actions = document.createElement("div");
      actions.className = "doc-item-actions";

      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "btn btn-primary btn-sm";
      openBtn.textContent = "Open";
      openBtn.addEventListener("click", () => {
        try {
          localStorage.setItem(LOAD_DOC_KEY, JSON.stringify(doc));
        } catch {
          // Ignore storage errors
        }
        window.location.href = `download.html?doc=${encodeURIComponent(doc.id)}`;
      });

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "btn btn-outline btn-sm";
      deleteBtn.textContent = "Delete";
      deleteBtn.addEventListener("click", async () => {
        deleteBtn.disabled = true;
        await deleteUserDocument(doc);
        await renderProfileDocuments(dialog);
      });

      actions.append(openBtn, deleteBtn);
      item.append(info, actions);
      listEl.appendChild(item);
    });
  };

  const openProfileDialog = () => {
    if (!currentUser) return;
    const dialog = ensureProfileDialog();
    const signupName = currentUser.user_metadata?.username;
    const fallbackName = (currentUser.email || "User").split("@")[0];
    const displayName = signupName || fallbackName;

    dialog.querySelector("#profile-avatar-lg").textContent = displayName.charAt(0).toUpperCase();
    dialog.querySelector("#profile-display-name").textContent = displayName;
    dialog.querySelector("#profile-display-email").textContent = currentUser.email || "";

    const createdAt = currentUser.created_at
      ? `Member since ${new Date(currentUser.created_at).toLocaleDateString()}`
      : "Active member";
    dialog.querySelector("#profile-member-since").textContent = createdAt;

    renderProfileDocuments(dialog);
    dialog.showModal();
  };

  const renderAuthNav = () => {
    const slot = document.getElementById("auth-nav-slot");
    if (!slot) return;
    slot.replaceChildren();

    if (currentUser) {
      const userWrap = document.createElement("div");
      userWrap.className = "auth-user-pill";

      const metaWrap = document.createElement("div");
      metaWrap.className = "auth-user-meta";

      const signupName = currentUser.user_metadata?.username;
      const fallbackName = (currentUser.email || "User").split("@")[0];
      const displayName = signupName || fallbackName;

      const nameSpan = document.createElement("span");
      nameSpan.className = "auth-user-name";
      nameSpan.textContent = displayName;
      metaWrap.appendChild(nameSpan);

      const emailSpan = document.createElement("span");
      emailSpan.className = "auth-user-email";
      emailSpan.textContent = currentUser.email || "Signed in";
      metaWrap.appendChild(emailSpan);

      const signOutBtn = document.createElement("button");
      signOutBtn.type = "button";
      signOutBtn.className = "btn btn-outline btn-sm";
      signOutBtn.textContent = "Sign Out";
      signOutBtn.addEventListener("click", async () => {
        await supabaseClient.auth.signOut();
      });

      const profileLogoBtn = document.createElement("button");
      profileLogoBtn.type = "button";
      profileLogoBtn.className = "profile-logo-btn";
      profileLogoBtn.setAttribute("aria-label", "Open profile and documents");
      profileLogoBtn.title = "Profile & Documents";
      profileLogoBtn.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
          <circle cx="12" cy="7" r="4"></circle>
        </svg>
      `;
      profileLogoBtn.addEventListener("click", openProfileDialog);

      userWrap.append(metaWrap, signOutBtn, profileLogoBtn);
      slot.appendChild(userWrap);
    } else {
      const signInBtn = document.createElement("button");
      signInBtn.type = "button";
      signInBtn.className = "btn btn-outline btn-sm";
      signInBtn.textContent = "Sign In / Sign Up";
      signInBtn.addEventListener("click", () => {
        pendingDownloadCallback = null;
        ensureAuthDialog().showModal();
      });
      slot.appendChild(signInBtn);
    }
  };

  const updateAuthState = (session) => {
    currentUser = session?.user ?? null;
    document.body.classList.toggle("is-authenticated", Boolean(currentUser));
    renderAuthNav();
  };

  window.requireAuthForDownload = (onAuthorized) => {
    if (currentUser) {
      onAuthorized();
      return;
    }
    pendingDownloadCallback = onAuthorized;
    ensureAuthDialog().showModal();
  };

  supabaseClient.auth.getSession().then(({ data }) => {
    updateAuthState(data.session);
  });

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    updateAuthState(session);
  });
})();
