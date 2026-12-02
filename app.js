document.addEventListener("DOMContentLoaded", () => {
  // Template Style Switcher (applies to Resume or CV sheet on the current page)
  const resumeSheet = document.getElementById("resume-sheet");
  const cvSheet = document.getElementById("cv-sheet");
  const stylePills = Array.from(document.querySelectorAll(".style-pill"));

  let activeTemplate = "executive";

  const applyTemplateStyle = (template) => {
    activeTemplate = template;
    [resumeSheet, cvSheet].filter(Boolean).forEach((sheet) => {
      sheet.classList.remove("template-executive", "template-editorial", "template-minimal");
      sheet.classList.add(`template-${template}`);
    });

    stylePills.forEach((btn) => {
      const active = btn.dataset.template === template;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  };

  stylePills.forEach((pill) => {
    pill.addEventListener("click", () => {
      const template = pill.dataset.template;
      if (template) applyTemplateStyle(template);
    });
  });

  // Print / Save PDF (strictly gated by sign-in + uploads PDF to Supabase Storage & saves to Profile > Documents)
  const printBtn = document.getElementById("print-resume-btn");
  if (printBtn) {
    printBtn.addEventListener("click", () => {
      if (typeof window.requireAuthForDownload === "function") {
        window.requireAuthForDownload(async () => {
          const docRecord = captureCurrentDocument();
          const activeSheet = cvSheet || resumeSheet;
          if (activeSheet && typeof window.html2pdf === "function") {
            try {
              printBtn.disabled = true;
              printBtn.textContent = "Saving PDF...";
              docRecord.pdfBlob = await window
                .html2pdf()
                .set({
                  margin: 10,
                  image: { type: "jpeg", quality: 0.96 },
                  html2canvas: { scale: 2, useCORS: true },
                  jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
                })
                .from(activeSheet)
                .outputPdf("blob");
            } catch (err) {
              console.warn("PDF generation failed, falling back to print:", err);
            } finally {
              printBtn.disabled = false;
              printBtn.textContent = "Print / Save PDF";
            }
          }

          if (typeof window.saveDownloadedDocument === "function") {
            await window.saveDownloadedDocument(docRecord);
          }
          window.print();
        });
      }
    });
  }

  // -------------------------
  // RESUME STUDIO
  // -------------------------
  const inputName = document.getElementById("input-name");
  const inputRole = document.getElementById("input-role");
  const inputEmail = document.getElementById("input-email");
  const inputPhone = document.getElementById("input-phone");
  const inputLocation = document.getElementById("input-location");
  const inputSummary = document.getElementById("input-summary");
  const inputEduDegree = document.getElementById("input-edu-degree");
  const inputEduSchool = document.getElementById("input-edu-school");
  const inputSkills = document.getElementById("input-skills");

  const previewName = document.getElementById("preview-name");
  const previewRole = document.getElementById("preview-role");
  const previewContact = document.getElementById("preview-contact");
  const previewSummary = document.getElementById("preview-summary");
  const previewExperience = document.getElementById("preview-experience");
  const previewEduDegree = document.getElementById("preview-edu-degree");
  const previewEduSchool = document.getElementById("preview-edu-school");
  const previewSkills = document.getElementById("preview-skills");

  const experienceData = [
    {
      title: "Senior Financial Analyst",
      company: "Harborview Capital Partners",
      period: "2022 – Present",
      summary:
        "Lead quarterly board reporting and multi-year forecasting models across three business units, reducing budget variance by 18%.",
    },
    {
      title: "Financial Analyst",
      company: "Beacon Hill Advisory",
      period: "2018 – 2022",
      summary:
        "Built valuation models and executive pitch decks for mid-market acquisitions totaling $140M in transaction value.",
    },
  ];

  const experienceContainer = document.getElementById("experience-fields");
  const addExpBtn = document.getElementById("add-exp-btn");

  const renderExperiencePreview = () => {
    if (!previewExperience) return;
    previewExperience.replaceChildren();

    experienceData.forEach((item) => {
      const wrapper = document.createElement("div");
      wrapper.className = "sheet-exp-item";

      const head = document.createElement("div");
      head.className = "sheet-exp-item-head";

      const roleEl = document.createElement("strong");
      roleEl.textContent = item.title || "Role Title";

      const periodEl = document.createElement("span");
      periodEl.textContent = item.period || "";

      head.append(roleEl, periodEl);

      const companyEl = document.createElement("div");
      companyEl.className = "sheet-exp-company";
      companyEl.textContent = item.company || "";

      const descEl = document.createElement("p");
      descEl.className = "sheet-exp-desc";
      descEl.textContent = item.summary || "";

      wrapper.append(head, companyEl, descEl);
      previewExperience.appendChild(wrapper);
    });
  };

  const createField = (prefix, index, labelText, value, onInput, isTextarea = false) => {
    const field = document.createElement("div");
    field.className = "field";

    const label = document.createElement("label");
    const inputId = `${prefix}-${index}-${labelText.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
    label.setAttribute("for", inputId);
    label.textContent = labelText;

    const control = document.createElement(isTextarea ? "textarea" : "input");
    control.id = inputId;
    if (!isTextarea) control.type = "text";
    else control.rows = 2;
    control.value = value;
    control.addEventListener("input", (e) => onInput(e.target.value));

    field.append(label, control);
    return field;
  };

  const renderExperienceEditor = () => {
    if (!experienceContainer) return;
    experienceContainer.replaceChildren();

    experienceData.forEach((item, index) => {
      const card = document.createElement("div");
      card.className = "exp-card";

      const cardHead = document.createElement("div");
      cardHead.className = "exp-card-head";

      const cardTitle = document.createElement("span");
      cardTitle.className = "exp-card-title";
      cardTitle.textContent = `Position ${index + 1}`;
      cardHead.appendChild(cardTitle);

      if (experienceData.length > 1) {
        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "remove-exp-btn";
        removeBtn.textContent = "Remove";
        removeBtn.addEventListener("click", () => {
          experienceData.splice(index, 1);
          renderExperienceEditor();
          renderExperiencePreview();
        });
        cardHead.appendChild(removeBtn);
      }

      const row = document.createElement("div");
      row.className = "field-row";
      row.append(
        createField("exp", index, "Job Title", item.title, (val) => {
          experienceData[index].title = val;
          renderExperiencePreview();
        }),
        createField("exp", index, "Dates", item.period, (val) => {
          experienceData[index].period = val;
          renderExperiencePreview();
        })
      );

      card.append(
        cardHead,
        row,
        createField("exp", index, "Company", item.company, (val) => {
          experienceData[index].company = val;
          renderExperiencePreview();
        }),
        createField(
          "exp",
          index,
          "Key Achievements",
          item.summary,
          (val) => {
            experienceData[index].summary = val;
            renderExperiencePreview();
          },
          true
        )
      );

      experienceContainer.appendChild(card);
    });
  };

  if (addExpBtn) {
    addExpBtn.addEventListener("click", () => {
      experienceData.push({
        title: "New Role",
        company: "Company Name",
        period: "2020 – 2022",
        summary: "Describe your measurable impact and key responsibilities.",
      });
      renderExperienceEditor();
      renderExperiencePreview();
    });
  }

  const syncBasicPreview = () => {
    if (previewName && inputName) previewName.textContent = inputName.value.trim() || "Your Name";
    if (previewRole && inputRole) previewRole.textContent = inputRole.value.trim() || "Target Role";

    if (previewContact) {
      const contactParts = [
        inputEmail?.value.trim(),
        inputPhone?.value.trim(),
        inputLocation?.value.trim(),
      ].filter(Boolean);
      previewContact.textContent = contactParts.join(" · ");
    }

    if (previewSummary && inputSummary) {
      previewSummary.textContent = inputSummary.value.trim();
    }

    if (previewEduDegree && inputEduDegree) {
      previewEduDegree.textContent = inputEduDegree.value.trim();
    }

    if (previewEduSchool && inputEduSchool) {
      previewEduSchool.textContent = inputEduSchool.value.trim();
    }

    if (previewSkills && inputSkills) {
      previewSkills.replaceChildren();
      inputSkills.value
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((skill) => {
          const li = document.createElement("li");
          li.textContent = skill;
          previewSkills.appendChild(li);
        });
    }
  };

  [
    inputName,
    inputRole,
    inputEmail,
    inputPhone,
    inputLocation,
    inputSummary,
    inputEduDegree,
    inputEduSchool,
    inputSkills,
  ]
    .filter(Boolean)
    .forEach((el) => el.addEventListener("input", syncBasicPreview));

  // -------------------------
  // CURRICULUM VITAE (CV) STUDIO
  // -------------------------
  const cvInputName = document.getElementById("cv-input-name");
  const cvInputTitle = document.getElementById("cv-input-title");
  const cvInputEmail = document.getElementById("cv-input-email");
  const cvInputLocation = document.getElementById("cv-input-location");
  const cvInputOrcid = document.getElementById("cv-input-orcid");
  const cvInputStatement = document.getElementById("cv-input-statement");
  const cvInputEducation = document.getElementById("cv-input-education");
  const cvInputGrants = document.getElementById("cv-input-grants");
  const cvInputActivities = document.getElementById("cv-input-activities");

  const cvPreviewName = document.getElementById("cv-preview-name");
  const cvPreviewTitle = document.getElementById("cv-preview-title");
  const cvPreviewContact = document.getElementById("cv-preview-contact");
  const cvPreviewStatement = document.getElementById("cv-preview-statement");
  const cvPreviewEducation = document.getElementById("cv-preview-education");
  const cvPreviewAppointments = document.getElementById("cv-preview-appointments");
  const cvPreviewPublications = document.getElementById("cv-preview-publications");
  const cvPreviewGrants = document.getElementById("cv-preview-grants");
  const cvPreviewActivities = document.getElementById("cv-preview-activities");

  const cvAppointmentsData = [
    {
      title: "Assistant Professor of Economics",
      institution: "Boston Commonwealth University",
      period: "2021 – Present",
      summary: "Teach undergraduate and doctoral macroeconomics; supervise 4 Ph.D. dissertations.",
    },
    {
      title: "Postdoctoral Research Fellow",
      institution: "Institute for Monetary Research",
      period: "2020 – 2021",
      summary: "Conducted empirical research on central bank liquidity facilities and inflation expectations.",
    },
  ];

  const cvPublicationsData = [
    {
      citation: "Mercer, J., & Lin, S. (2024). Forward Guidance and Household Expectations. Journal of Monetary Economics, 142, 45–68.",
    },
    {
      citation: "Mercer, J. (2022). Credit Channels in Regional Labor Markets. Quarterly Economic Review, 38(3), 210–234.",
    },
  ];

  const cvApptContainer = document.getElementById("cv-appointments-fields");
  const addCvApptBtn = document.getElementById("add-cv-appt-btn");
  const cvPubContainer = document.getElementById("cv-publications-fields");
  const addCvPubBtn = document.getElementById("add-cv-pub-btn");

  const renderCvAppointmentsPreview = () => {
    if (!cvPreviewAppointments) return;
    cvPreviewAppointments.replaceChildren();

    cvAppointmentsData.forEach((item) => {
      const wrapper = document.createElement("div");
      wrapper.className = "sheet-exp-item";

      const head = document.createElement("div");
      head.className = "sheet-exp-item-head";

      const roleEl = document.createElement("strong");
      roleEl.textContent = item.title || "Appointment Title";

      const periodEl = document.createElement("span");
      periodEl.textContent = item.period || "";

      head.append(roleEl, periodEl);

      const instEl = document.createElement("div");
      instEl.className = "sheet-exp-company";
      instEl.textContent = item.institution || "";

      const descEl = document.createElement("p");
      descEl.className = "sheet-exp-desc";
      descEl.textContent = item.summary || "";

      wrapper.append(head, instEl, descEl);
      cvPreviewAppointments.appendChild(wrapper);
    });
  };

  const renderCvAppointmentsEditor = () => {
    if (!cvApptContainer) return;
    cvApptContainer.replaceChildren();

    cvAppointmentsData.forEach((item, index) => {
      const card = document.createElement("div");
      card.className = "exp-card";

      const cardHead = document.createElement("div");
      cardHead.className = "exp-card-head";

      const cardTitle = document.createElement("span");
      cardTitle.className = "exp-card-title";
      cardTitle.textContent = `Appointment ${index + 1}`;
      cardHead.appendChild(cardTitle);

      if (cvAppointmentsData.length > 1) {
        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "remove-exp-btn";
        removeBtn.textContent = "Remove";
        removeBtn.addEventListener("click", () => {
          cvAppointmentsData.splice(index, 1);
          renderCvAppointmentsEditor();
          renderCvAppointmentsPreview();
        });
        cardHead.appendChild(removeBtn);
      }

      const row = document.createElement("div");
      row.className = "field-row";
      row.append(
        createField("cv-appt", index, "Role / Rank", item.title, (val) => {
          cvAppointmentsData[index].title = val;
          renderCvAppointmentsPreview();
        }),
        createField("cv-appt", index, "Dates", item.period, (val) => {
          cvAppointmentsData[index].period = val;
          renderCvAppointmentsPreview();
        })
      );

      card.append(
        cardHead,
        row,
        createField("cv-appt", index, "Institution", item.institution, (val) => {
          cvAppointmentsData[index].institution = val;
          renderCvAppointmentsPreview();
        }),
        createField(
          "cv-appt",
          index,
          "Details",
          item.summary,
          (val) => {
            cvAppointmentsData[index].summary = val;
            renderCvAppointmentsPreview();
          },
          true
        )
      );

      cvApptContainer.appendChild(card);
    });
  };

  const renderCvPublicationsPreview = () => {
    if (!cvPreviewPublications) return;
    cvPreviewPublications.replaceChildren();

    cvPublicationsData.forEach((item) => {
      if (!item.citation.trim()) return;
      const li = document.createElement("li");
      li.textContent = item.citation.trim();
      cvPreviewPublications.appendChild(li);
    });
  };

  const renderCvPublicationsEditor = () => {
    if (!cvPubContainer) return;
    cvPubContainer.replaceChildren();

    cvPublicationsData.forEach((item, index) => {
      const card = document.createElement("div");
      card.className = "exp-card";

      const cardHead = document.createElement("div");
      cardHead.className = "exp-card-head";

      const cardTitle = document.createElement("span");
      cardTitle.className = "exp-card-title";
      cardTitle.textContent = `Publication ${index + 1}`;
      cardHead.appendChild(cardTitle);

      if (cvPublicationsData.length > 1) {
        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "remove-exp-btn";
        removeBtn.textContent = "Remove";
        removeBtn.addEventListener("click", () => {
          cvPublicationsData.splice(index, 1);
          renderCvPublicationsEditor();
          renderCvPublicationsPreview();
        });
        cardHead.appendChild(removeBtn);
      }

      card.append(
        cardHead,
        createField(
          "cv-pub",
          index,
          "Full Citation",
          item.citation,
          (val) => {
            cvPublicationsData[index].citation = val;
            renderCvPublicationsPreview();
          },
          true
        )
      );

      cvPubContainer.appendChild(card);
    });
  };

  if (addCvApptBtn) {
    addCvApptBtn.addEventListener("click", () => {
      cvAppointmentsData.push({
        title: "Visiting Researcher",
        institution: "Institution Name",
        period: "2019 – 2020",
        summary: "Describe research scope or teaching responsibilities.",
      });
      renderCvAppointmentsEditor();
      renderCvAppointmentsPreview();
    });
  }

  if (addCvPubBtn) {
    addCvPubBtn.addEventListener("click", () => {
      cvPublicationsData.push({
        citation: "Author, A. (Year). Article Title. Journal Name, Volume(Issue), Pages.",
      });
      renderCvPublicationsEditor();
      renderCvPublicationsPreview();
    });
  }

  const syncLineList = (textarea, listEl) => {
    if (!textarea || !listEl) return;
    listEl.replaceChildren();
    textarea.value
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .forEach((line) => {
        const li = document.createElement("li");
        li.textContent = line;
        listEl.appendChild(li);
      });
  };

  const syncCvPreview = () => {
    if (cvPreviewName && cvInputName) cvPreviewName.textContent = cvInputName.value.trim() || "Your Name";
    if (cvPreviewTitle && cvInputTitle) cvPreviewTitle.textContent = cvInputTitle.value.trim() || "Academic Title";

    if (cvPreviewContact) {
      const parts = [
        cvInputEmail?.value.trim(),
        cvInputLocation?.value.trim(),
        cvInputOrcid?.value.trim(),
      ].filter(Boolean);
      cvPreviewContact.textContent = parts.join(" · ");
    }

    if (cvPreviewStatement && cvInputStatement) {
      cvPreviewStatement.textContent = cvInputStatement.value.trim();
    }

    syncLineList(cvInputEducation, cvPreviewEducation);
    syncLineList(cvInputGrants, cvPreviewGrants);
    syncLineList(cvInputActivities, cvPreviewActivities);
  };

  [
    cvInputName,
    cvInputTitle,
    cvInputEmail,
    cvInputLocation,
    cvInputOrcid,
    cvInputStatement,
    cvInputEducation,
    cvInputGrants,
    cvInputActivities,
  ]
    .filter(Boolean)
    .forEach((el) => el.addEventListener("input", syncCvPreview));

  const buildStandaloneHtml = (sheetEl, titleText) => {
    const safeTitle = (titleText || "Document").replace(/[<>&"]/g, "");
    const sheetMarkup = sheetEl ? sheetEl.outerHTML : "";
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeTitle}</title>
  <style>
    body { margin: 0; padding: 2rem; background: #faf8f4; color: #1f2933; font-family: "Source Sans 3", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; line-height: 1.6; }
    .resume-sheet { max-width: 820px; margin: 0 auto; background: #ffffff; border: 1px solid #e4dfd5; padding: 2.5rem 2.75rem; }
    .sheet-header { padding-bottom: 1rem; margin-bottom: 1.25rem; border-bottom: 2px solid #14243b; }
    .resume-sheet.template-editorial .sheet-header { text-align: center; border-bottom-color: #9a7b4f; }
    .resume-sheet.template-minimal .sheet-header { border-bottom-width: 1px; border-bottom-color: #cfc7b8; }
    .sheet-name { margin: 0; font-family: Georgia, serif; font-size: 2rem; color: #14243b; }
    .sheet-role { margin: 0.25rem 0 0.45rem; font-size: 1.05rem; font-weight: 600; color: #9a7b4f; }
    .sheet-contact { margin: 0; font-size: 0.9rem; color: #5c6773; }
    .sheet-section { margin-bottom: 1.2rem; }
    .sheet-section-title { margin: 0 0 0.5rem; font-size: 0.8rem; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #1b365d; border-bottom: 1px solid #e4dfd5; padding-bottom: 0.25rem; }
    .sheet-body, .sheet-exp-desc { margin: 0; font-size: 0.94rem; }
    .sheet-experience-list { display: flex; flex-direction: column; gap: 0.85rem; }
    .sheet-exp-item-head, .sheet-edu-row { display: flex; justify-content: space-between; gap: 0.75rem; }
    .sheet-exp-company { font-size: 0.88rem; color: #5c6773; margin-bottom: 0.2rem; }
    .sheet-skills { display: flex; flex-wrap: wrap; gap: 0.45rem; list-style: none; margin: 0; padding: 0; }
    .sheet-skills li { padding: 0.2rem 0.6rem; background: #faf8f4; border: 1px solid #e4dfd5; border-radius: 4px; font-size: 0.84rem; }
    .sheet-cv-list { margin: 0; padding-left: 1.2rem; font-size: 0.92rem; }
    @media print { body { background: #fff; padding: 0; } .resume-sheet { border: none; padding: 0; } }
  </style>
</head>
<body>${sheetMarkup}</body>
</html>`;
  };

  const captureCurrentDocument = () => {
    if (cvSheet) {
      const name = cvInputName?.value.trim() || "Untitled CV";
      const role = cvInputTitle?.value.trim();
      const title = role ? `${name} — ${role}` : name;
      return {
        docType: "cv",
        title,
        templateStyle: activeTemplate,
        payload: {
          name: cvInputName?.value || "",
          title: cvInputTitle?.value || "",
          email: cvInputEmail?.value || "",
          location: cvInputLocation?.value || "",
          orcid: cvInputOrcid?.value || "",
          statement: cvInputStatement?.value || "",
          education: cvInputEducation?.value || "",
          grants: cvInputGrants?.value || "",
          activities: cvInputActivities?.value || "",
          appointments: structuredClone(cvAppointmentsData),
          publications: structuredClone(cvPublicationsData),
          htmlSnapshot: buildStandaloneHtml(cvSheet, title),
        },
      };
    }

    const name = inputName?.value.trim() || "Untitled Resume";
    const role = inputRole?.value.trim();
    const title = role ? `${name} — ${role}` : name;
    return {
      docType: "resume",
      title,
      templateStyle: activeTemplate,
      payload: {
        name: inputName?.value || "",
        role: inputRole?.value || "",
        email: inputEmail?.value || "",
        phone: inputPhone?.value || "",
        location: inputLocation?.value || "",
        summary: inputSummary?.value || "",
        eduDegree: inputEduDegree?.value || "",
        eduSchool: inputEduSchool?.value || "",
        skills: inputSkills?.value || "",
        experience: structuredClone(experienceData),
        htmlSnapshot: buildStandaloneHtml(resumeSheet, title),
      },
    };
  };

  const showLoadedBanner = (title) => {
    const header = document.querySelector(".workspace-header");
    if (!header || !title) return;
    const banner = document.createElement("div");
    banner.className = "doc-loaded-banner";
    banner.setAttribute("role", "status");
    banner.textContent = `Opened saved document: ${title}`;
    header.insertAdjacentElement("afterend", banner);
  };

  const restoreSavedDocument = () => {
    try {
      const raw = localStorage.getItem("resumecv_load_doc");
      if (!raw) return;
      const doc = JSON.parse(raw);
      if (cvSheet && doc.docType === "cv" && doc.payload) {
        const p = doc.payload;
        if (cvInputName) cvInputName.value = p.name ?? "";
        if (cvInputTitle) cvInputTitle.value = p.title ?? "";
        if (cvInputEmail) cvInputEmail.value = p.email ?? "";
        if (cvInputLocation) cvInputLocation.value = p.location ?? "";
        if (cvInputOrcid) cvInputOrcid.value = p.orcid ?? "";
        if (cvInputStatement) cvInputStatement.value = p.statement ?? "";
        if (cvInputEducation) cvInputEducation.value = p.education ?? "";
        if (cvInputGrants) cvInputGrants.value = p.grants ?? "";
        if (cvInputActivities) cvInputActivities.value = p.activities ?? "";
        if (Array.isArray(p.appointments) && p.appointments.length) {
          cvAppointmentsData.splice(0, cvAppointmentsData.length, ...p.appointments);
        }
        if (Array.isArray(p.publications) && p.publications.length) {
          cvPublicationsData.splice(0, cvPublicationsData.length, ...p.publications);
        }
        if (doc.templateStyle) applyTemplateStyle(doc.templateStyle);
        localStorage.removeItem("resumecv_load_doc");
        showLoadedBanner(doc.title);
      } else if (resumeSheet && doc.docType === "resume" && doc.payload) {
        const p = doc.payload;
        if (inputName) inputName.value = p.name ?? "";
        if (inputRole) inputRole.value = p.role ?? "";
        if (inputEmail) inputEmail.value = p.email ?? "";
        if (inputPhone) inputPhone.value = p.phone ?? "";
        if (inputLocation) inputLocation.value = p.location ?? "";
        if (inputSummary) inputSummary.value = p.summary ?? "";
        if (inputEduDegree) inputEduDegree.value = p.eduDegree ?? "";
        if (inputEduSchool) inputEduSchool.value = p.eduSchool ?? "";
        if (inputSkills) inputSkills.value = p.skills ?? "";
        if (Array.isArray(p.experience) && p.experience.length) {
          experienceData.splice(0, experienceData.length, ...p.experience);
        }
        if (doc.templateStyle) applyTemplateStyle(doc.templateStyle);
        localStorage.removeItem("resumecv_load_doc");
        showLoadedBanner(doc.title);
      }
    } catch {
      // Ignore malformed stored document
    }
  };

  restoreSavedDocument();

  // Initial renders
  renderExperienceEditor();
  renderExperiencePreview();
  syncBasicPreview();

  renderCvAppointmentsEditor();
  renderCvAppointmentsPreview();
  renderCvPublicationsEditor();
  renderCvPublicationsPreview();
  syncCvPreview();
});
