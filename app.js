/**
 * PARIVESH_OCR - Main Application Controller
 */

(function () {
  // Application State
  const state = {
    documents: [],
    auditResult: null,
    selectedErrorId: null,
    selectedFileFilter: "ALL",
    selectedSeverityFilter: "ALL",
    selectedCategoryFilter: "ALL",
    searchQuery: "",
    companyMode: "auto", // "auto" or "manual"
    userCompanyInput: "",
    skipPageFrom: "",
    skipPageTo: ""
  };

  document.addEventListener("DOMContentLoaded", () => {
    initLucideIcons();
    setupEventListeners();

    // Initialize to empty state (no pre-loaded example documents)
    resetToEmptyState();
  });

  function initLucideIcons() {
    if (window.lucide) {
      window.lucide.createIcons();
    }
  }

  function setupEventListeners() {
    // Dropzone drag & drop
    const dropzone = document.getElementById("uploadDropzone");
    const fileInput = document.getElementById("fileInput");

    if (dropzone && fileInput) {
      dropzone.addEventListener("click", () => fileInput.click());

      dropzone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropzone.classList.add("drag-over");
      });

      dropzone.addEventListener("dragleave", () => {
        dropzone.classList.remove("drag-over");
      });

      dropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropzone.classList.remove("drag-over");
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          handleUploadedFiles(Array.from(e.dataTransfer.files));
        }
      });

      fileInput.addEventListener("change", (e) => {
        if (e.target.files && e.target.files.length > 0) {
          handleUploadedFiles(Array.from(e.target.files));
        }
      });
    }

    // Company Input Box & Mode Selection Listeners
    const companyInput = document.getElementById("companyInput");
    const companyInputWrapper = document.getElementById("companyInputWrapper");
    const companyAutoDisplay = document.getElementById("companyAutoDisplay");
    const modeAutoBtn = document.getElementById("modeAutoBtn");
    const modeManualBtn = document.getElementById("modeManualBtn");
    const clearCompanyBtn = document.getElementById("clearCompanyBtn");

    function setCompanyMode(mode) {
      state.companyMode = mode;
      if (mode === "auto") {
        if (modeAutoBtn) modeAutoBtn.classList.add("active");
        if (modeManualBtn) modeManualBtn.classList.remove("active");
        if (companyInputWrapper) companyInputWrapper.classList.add("hidden-box");
        if (companyAutoDisplay) companyAutoDisplay.classList.remove("hidden-box");
        if (companyInput) {
          companyInput.value = "";
        }
        state.userCompanyInput = "";
      } else {
        if (modeManualBtn) modeManualBtn.classList.add("active");
        if (modeAutoBtn) modeAutoBtn.classList.remove("active");
        if (companyInputWrapper) companyInputWrapper.classList.remove("hidden-box");
        if (companyAutoDisplay) companyAutoDisplay.classList.add("hidden-box");
        if (companyInput) {
          companyInput.value = "";
          companyInput.focus();
        }
        state.userCompanyInput = "";
      }
      runAuditPipeline();
    }

    if (modeAutoBtn) {
      modeAutoBtn.addEventListener("click", () => setCompanyMode("auto"));
    }

    if (modeManualBtn) {
      modeManualBtn.addEventListener("click", () => setCompanyMode("manual"));
    }

    if (companyAutoDisplay) {
      companyAutoDisplay.addEventListener("click", () => setCompanyMode("manual"));
    }

    if (companyInput) {
      companyInput.addEventListener("input", (e) => {
        state.userCompanyInput = e.target.value;
        runAuditPipeline();
      });
    }

    if (clearCompanyBtn) {
      clearCompanyBtn.addEventListener("click", () => {
        if (companyInput) {
          companyInput.value = "";
          companyInput.focus();
        }
        state.userCompanyInput = "";
        runAuditPipeline();
      });
    }

    // Skip Page Range Box Listeners
    const skipPageFrom = document.getElementById("skipPageFrom");
    const skipPageTo = document.getElementById("skipPageTo");
    const clearSkipPagesBtn = document.getElementById("clearSkipPagesBtn");

    if (skipPageFrom) {
      skipPageFrom.addEventListener("input", (e) => {
        state.skipPageFrom = e.target.value;
        runAuditPipeline();
      });
    }

    if (skipPageTo) {
      skipPageTo.addEventListener("input", (e) => {
        state.skipPageTo = e.target.value;
        runAuditPipeline();
      });
    }

    if (clearSkipPagesBtn) {
      clearSkipPagesBtn.addEventListener("click", () => {
        if (skipPageFrom) skipPageFrom.value = "";
        if (skipPageTo) skipPageTo.value = "";
        state.skipPageFrom = "";
        state.skipPageTo = "";
        runAuditPipeline();
      });
    }

    // Demo Data Button
    const loadDemoBtn = document.getElementById("loadDemoDatasetBtn");
    if (loadDemoBtn) {
      loadDemoBtn.addEventListener("click", () => loadSampleDataset());
    }

    // Filters
    const severityFilter = document.getElementById("severityFilter");
    const categoryFilter = document.getElementById("categoryFilter");
    const searchInput = document.getElementById("searchInput");

    if (severityFilter) {
      severityFilter.addEventListener("change", (e) => {
        state.selectedSeverityFilter = e.target.value;
        renderErrorsTable();
      });
    }

    if (categoryFilter) {
      categoryFilter.addEventListener("change", (e) => {
        state.selectedCategoryFilter = e.target.value;
        renderErrorsTable();
      });
    }

    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        state.searchQuery = e.target.value.toLowerCase();
        renderErrorsTable();
      });
    }

    // Page Controls for Viewer
    const prevPageBtn = document.getElementById("prevPageBtn");
    const nextPageBtn = document.getElementById("nextPageBtn");

    if (prevPageBtn) prevPageBtn.addEventListener("click", () => window.PARIVESH_VIEWER.prevPage());
    if (nextPageBtn) nextPageBtn.addEventListener("click", () => window.PARIVESH_VIEWER.nextPage());

    // Export Buttons
    const exportCsvBtn = document.getElementById("exportCsvBtn");
    const exportPdfBtn = document.getElementById("exportPdfBtn");

    if (exportCsvBtn) exportCsvBtn.addEventListener("click", () => exportCSVReport());
    if (exportPdfBtn) exportPdfBtn.addEventListener("click", () => exportPDFReport());
  }

  /**
   * Reset application state to empty (no pre-loaded documents)
   */
  function resetToEmptyState() {
    state.documents = [];
    state.auditResult = null;
    state.selectedErrorId = null;

    const totalFilesEl = document.getElementById("statTotalFiles");
    const totalPagesEl = document.getElementById("statTotalPages");
    const totalErrorsEl = document.getElementById("statTotalErrors");
    const eiaScoreEl = document.getElementById("statEiaScore");
    const queueCountBadge = document.getElementById("queueCountBadge");
    const queueContainer = document.getElementById("fileQueueList");
    const errorsContainer = document.getElementById("errorsTableBody");
    const eiaTreeContainer = document.getElementById("eiaChapterTree");
    const countBadge = document.getElementById("filteredErrorCount");

    if (totalFilesEl) totalFilesEl.textContent = "0";
    if (totalPagesEl) totalPagesEl.textContent = "0 p. (0 lines)";
    if (totalErrorsEl) totalErrorsEl.textContent = "0";
    if (eiaScoreEl) eiaScoreEl.textContent = "0%";
    if (queueCountBadge) queueCountBadge.textContent = "(0)";
    if (countBadge) countBadge.textContent = "0 Items";

    if (queueContainer) {
      queueContainer.innerHTML = `
        <div class="empty-queue-msg" style="text-align:center; padding:1.2rem; color:var(--text-muted); font-size:0.8rem;">
          <i data-lucide="file-minus" style="width:20px; height:20px; display:block; margin:0 auto 0.4rem; color:var(--text-muted);"></i>
          <p>No documents in queue. Drag & drop or pick files above.</p>
        </div>
      `;
    }

    if (errorsContainer) {
      // Middle panel left blank when no PDF/document is uploaded
      errorsContainer.innerHTML = "";
    }

    if (eiaTreeContainer) eiaTreeContainer.innerHTML = "";

    if (window.PARIVESH_VIEWER && window.PARIVESH_VIEWER.clear) {
      window.PARIVESH_VIEWER.clear();
    }

    updateCompanyBadgeInfo();
    initLucideIcons();
  }

  /**
   * Load sample demo files into memory
   */
  function loadSampleDataset() {
    showOverlay(true, "Loading MoEFCC Sample EIA & Form-1 Document Set...");
    setTimeout(() => {
      state.documents = window.PARIVESH_SAMPLE_DATA;
      runAuditPipeline();
      showOverlay(false);
    }, 600);
  }

  /**
   * Process uploaded files from user (supports appending multiple files at once)
   */
  async function handleUploadedFiles(files) {
    showOverlay(true, `Starting Multi-File Line Indexing (${files.length} file${files.length > 1 ? 's' : ''})...`);

    try {
      const parsedDocs = await window.PARIVESH_PARSERS.parseFiles(files, (percent, msg) => {
        updateProgress(percent, msg);
      });

      if (parsedDocs.length > 0) {
        // Append newly parsed files to state.documents while avoiding duplicate filenames
        const existingDocsMap = new Map();
        state.documents.forEach(doc => existingDocsMap.set(doc.fileName, doc));
        parsedDocs.forEach(doc => existingDocsMap.set(doc.fileName, doc));

        state.documents = Array.from(existingDocsMap.values());
        runAuditPipeline();
      }
    } catch (err) {
      console.error("Failed to parse uploaded files:", err);
      alert("Error parsing documents: " + err.message);
    } finally {
      showOverlay(false);
    }
  }

  /**
   * Run Rules & Verification Engine
   */
  function runAuditPipeline() {
    if (!state.documents || state.documents.length === 0) {
      resetToEmptyState();
      return;
    }

    // Run audit
    state.auditResult = window.PARIVESH_RULES_ENGINE.runAudit(
      state.documents, 
      state.userCompanyInput,
      state.skipPageFrom,
      state.skipPageTo,
      state.companyMode
    );

    // Update Company Verification Status Badge
    updateCompanyBadgeInfo();

    // Update Statistics Bar
    updateStatsBar();

    // Render Queue
    renderFileQueueList();

    // Render EIA Chapters Tree
    renderEIAChapterTree();

    // Render Error Table
    renderErrorsTable();

    // Render initial page in viewer
    if (state.documents.length > 0) {
      window.PARIVESH_VIEWER.renderPage(state.documents[0], 1);
    }

    initLucideIcons();
  }

  /**
   * Update top company badge and auto-detect tag
   */
  function updateCompanyBadgeInfo() {
    const badgeEl = document.getElementById("companyStatusBadge");
    const autoTagEl = document.getElementById("autoNameTag");

    if (!state.auditResult || !state.documents || state.documents.length === 0) {
      if (badgeEl) {
        badgeEl.textContent = `No Document`;
        badgeEl.className = "btn-pill-small status-badge ready";
      }
      if (autoTagEl) {
        autoTagEl.innerHTML = `<i data-lucide="info" style="width:12px;"></i> Upload PDF to detect`;
        autoTagEl.className = "auto-name-tag";
      }
      return;
    }

    if (state.companyMode === "manual") {
      const val = state.userCompanyInput.trim();
      if (val) {
        if (badgeEl) {
          badgeEl.textContent = `Manual: ${val}`;
          badgeEl.className = "btn-pill-small status-badge ready";
        }
      } else {
        if (badgeEl) {
          badgeEl.textContent = `⚠️ Company Missing (Write in box)`;
          badgeEl.className = "btn-pill-small status-badge error";
        }
      }
    } else {
      const detected = state.auditResult.discoveredCompany;
      if (detected) {
        if (badgeEl) {
          badgeEl.textContent = `Auto-Detected: ${detected}`;
          badgeEl.className = "btn-pill-small status-badge ready";
        }
        if (autoTagEl) {
          autoTagEl.innerHTML = `<i data-lucide="sparkles" style="width:12px;"></i> Auto: ${detected}`;
          autoTagEl.className = "auto-name-tag";
        }
      } else {
        if (badgeEl) {
          badgeEl.textContent = `⚠️ Company Missing`;
          badgeEl.className = "btn-pill-small status-badge error";
        }
        if (autoTagEl) {
          autoTagEl.innerHTML = `<i data-lucide="alert-triangle" style="width:12px;"></i> Company Missing (Click Manual)`;
          autoTagEl.className = "auto-name-tag missing";
        }
      }
    }
  }

  /**
   * Update top statistics summary cards
   */
  function updateStatsBar() {
    const res = state.auditResult;
    if (!res || !state.documents || state.documents.length === 0) {
      document.getElementById("statTotalFiles").textContent = "0";
      document.getElementById("statTotalPages").textContent = "0 p. (0 lines)";
      document.getElementById("statTotalErrors").textContent = "0";
      document.getElementById("statEiaScore").textContent = "0%";
      return;
    }

    document.getElementById("statTotalFiles").textContent = res.totalDocs;
    document.getElementById("statTotalPages").textContent = `${res.totalPages} p. (${res.totalLines} lines)`;
    document.getElementById("statTotalErrors").textContent = res.totalErrors;
    document.getElementById("statEiaScore").textContent = `${res.eiaScore}%`;
  }

  /**
   * Remove a specific document from the uploaded queue
   */
  function removeDocument(fileName) {
    state.documents = state.documents.filter(doc => doc.fileName !== fileName);

    if (state.documents.length === 0) {
      resetToEmptyState();
    } else {
      runAuditPipeline();
    }
  }

  /**
   * Render file queue with file count and remove options
   */
  function renderFileQueueList() {
    const container = document.getElementById("fileQueueList");
    const countBadge = document.getElementById("queueCountBadge");
    if (!container) return;

    if (countBadge) {
      countBadge.textContent = `(${state.documents.length})`;
    }

    if (state.documents.length === 0) {
      container.innerHTML = `
        <div class="empty-queue-msg" style="text-align:center; padding:1.2rem; color:var(--text-muted); font-size:0.8rem;">
          <i data-lucide="file-minus" style="width:20px; height:20px; display:block; margin:0 auto 0.4rem; color:var(--text-muted);"></i>
          <p>No documents in queue. Drag & drop or pick files above.</p>
        </div>
      `;
      initLucideIcons();
      return;
    }

    let html = "";
    state.documents.forEach(doc => {
      const isSelected = window.PARIVESH_VIEWER && window.PARIVESH_VIEWER.currentDoc && window.PARIVESH_VIEWER.currentDoc.fileName === doc.fileName;

      let iconName = "file-text";
      if (doc.fileType === "pdf" || (doc.fileName && doc.fileName.endsWith(".pdf"))) iconName = "file-text";
      else if (doc.fileType === "docx" || (doc.fileName && doc.fileName.endsWith(".docx"))) iconName = "file-type-2";
      else if (doc.fileType === "xlsx" || (doc.fileName && (doc.fileName.endsWith(".xlsx") || doc.fileName.endsWith(".csv")))) iconName = "table";

      html += `
        <div class="queue-item ${isSelected ? 'active-doc' : ''}" onclick="window.PARIVESH_APP.selectDocInViewer('${doc.fileName}')" title="Click to view '${doc.fileName}' in canvas">
          <div class="queue-item-info">
            <i data-lucide="${iconName}" style="width:16px; height:16px; color:#10b981; flex-shrink:0;"></i>
            <div>
              <div class="queue-file-name" title="${doc.fileName}">${doc.fileName}</div>
              <div class="queue-file-meta">${doc.totalPages} Pages &bull; ${doc.fileSize || 'Scanned'}</div>
            </div>
          </div>
          <div class="queue-item-actions">
            <span class="status-badge ready">Scanned</span>
            <button 
              type="button" 
              class="btn-remove-queue-doc" 
              onclick="event.stopPropagation(); window.PARIVESH_APP.removeDocument('${doc.fileName}')" 
              title="Remove ${doc.fileName} from queue"
            >
              <i data-lucide="trash-2" style="width:13px; height:13px;"></i>
            </button>
          </div>
        </div>
      `;
    });
    container.innerHTML = html;
    initLucideIcons();
  }

  /**
   * Render EIA Chapter checklist
   */
  function renderEIAChapterTree() {
    const container = document.getElementById("eiaChapterTree");
    if (!container || !state.auditResult) return;

    const map = state.auditResult.chapterStatusMap;
    let html = "";

    Object.values(map).forEach(ch => {
      const badgeClass = ch.found ? "ok" : "fail";
      const badgeText = ch.found ? `Found (${ch.location})` : "Missing";

      html += `
        <div class="chapter-node ${ch.found ? '' : 'missing'}">
          <div class="chapter-title">
            <i data-lucide="${ch.found ? 'check-circle-2' : 'alert-circle'}" style="width:14px; color:${ch.found ? '#10b981' : '#f43f5e'};"></i>
            <span>Ch.${ch.id}: ${ch.name.split(':')[1] || ch.name}</span>
          </div>
          <span class="chapter-badge ${badgeClass}">${badgeText}</span>
        </div>
      `;
    });

    container.innerHTML = html;
  }

  /**
   * Render Error Table with filtering & search
   */
  function renderErrorsTable() {
    const container = document.getElementById("errorsTableBody");
    const countBadge = document.getElementById("filteredErrorCount");
    if (!container) return;

    if (!state.auditResult || !state.documents || state.documents.length === 0) {
      if (countBadge) countBadge.textContent = "0 Items";
      container.innerHTML = "";
      return;
    }

    let filtered = state.auditResult.errors;

    // Severity Filter
    if (state.selectedSeverityFilter !== "ALL") {
      filtered = filtered.filter(e => e.severity === state.selectedSeverityFilter);
    }

    // Category Filter
    if (state.selectedCategoryFilter !== "ALL") {
      filtered = filtered.filter(e => e.category === state.selectedCategoryFilter);
    }

    // Search Query
    if (state.searchQuery) {
      filtered = filtered.filter(e =>
        e.description.toLowerCase().includes(state.searchQuery) ||
        e.snippet.toLowerCase().includes(state.searchQuery) ||
        e.fileName.toLowerCase().includes(state.searchQuery) ||
        e.category.toLowerCase().includes(state.searchQuery)
      );
    }

    let skipNotice = "";
    if (state.skipPageFrom || state.skipPageTo) {
      const fromP = state.skipPageFrom || state.skipPageTo;
      const toP = state.skipPageTo || state.skipPageFrom;
      skipNotice = ` (Skipping P.${fromP}-${toP})`;
    }

    if (countBadge) countBadge.textContent = `${filtered.length} Items${skipNotice}`;

    if (filtered.length === 0) {
      const emptyMsg = skipNotice 
        ? `No matching errors! (Page checking bypassed for ${skipNotice.trim()})` 
        : `No matching errors found for current filters!`;
      container.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:2rem; color:var(--text-muted);">${emptyMsg}</td></tr>`;
      return;
    }

    let html = "";
    filtered.forEach(err => {
      const isSelected = state.selectedErrorId === err.id;
      const rowClass = isSelected ? "selected" : "";
      const isCompanyMissing = err.category === "Company Missing" || err.isMissingCompanyPrompt;

      const inlineBoxHtml = isCompanyMissing ? `
        <div class="inline-company-write-box" onclick="event.stopPropagation()">
          <span class="inline-box-label">
            <i data-lucide="edit-3" style="width:13px; height:13px;"></i>
            Write Company Name manually for this PDF:
          </span>
          <div class="inline-box-input-group">
            <input 
              type="text" 
              class="inline-company-input" 
              id="inlineInput_${err.id}" 
              placeholder="Write company name here (e.g. M/s Hindustan Mining Ltd)..." 
              value="${state.userCompanyInput || ''}"
            />
            <button type="button" class="btn-pill-action" onclick="window.PARIVESH_APP.applyCompanyFromInline('inlineInput_${err.id}')">Apply Name & Re-audit PDF</button>
          </div>
        </div>
      ` : "";

      html += `
        <tr class="${rowClass}" onclick="window.PARIVESH_APP.onSelectError('${err.id}')">
          <td>
            <span class="pos-tag">P.${err.pageNumber} | Line ${err.lineNumber}</span>
            <div style="font-size:0.68rem; color:var(--text-dim); margin-top:0.2rem; max-width:110px; overflow:hidden; text-overflow:ellipsis;">${err.fileName}</div>
          </td>
          <td>
            <span class="severity-pill ${err.severity}">
              <i data-lucide="${err.severity === 'critical' ? 'x-octagon' : err.severity === 'warning' ? 'alert-triangle' : 'info'}" style="width:12px;"></i>
              ${err.severity}
            </span>
          </td>
          <td>
            <strong style="color:#e2e8f0;">${err.category}</strong>
            <div class="snippet-box" style="margin-top:0.2rem;">${err.snippet}</div>
          </td>
          <td>
            <div>${err.description}</div>
            <div class="suggestion-box">&rarr; ${err.suggestion}</div>
            ${inlineBoxHtml}
          </td>
        </tr>
      `;
    });

    container.innerHTML = html;
    initLucideIcons();
  }

  /**
   * Handle Error Selection in table -> Jump to line in Viewer
   */
  function onSelectError(errorId) {
    state.selectedErrorId = errorId;
    renderErrorsTable();

    const err = state.auditResult.errors.find(e => e.id === errorId);
    if (!err) return;

    // Find doc
    const targetDoc = state.documents.find(d => d.fileName === err.fileName) || state.documents[0];
    if (targetDoc) {
      window.PARIVESH_VIEWER.renderPage(targetDoc, err.pageNumber, err.lineNumber);
    }
  }

  function selectDocInViewer(fileName) {
    const targetDoc = state.documents.find(d => d.fileName === fileName);
    if (targetDoc) {
      window.PARIVESH_VIEWER.renderPage(targetDoc, 1);
    }
  }

  /**
   * Export Error Audit Report as CSV
   */
  function exportCSVReport() {
    if (!state.auditResult || state.auditResult.errors.length === 0) {
      alert("No errors to export!");
      return;
    }

    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Error ID,File Name,Page Number,Line Number,Severity,Category,Flagged Snippet,Description,Suggested Fix\n";

    state.auditResult.errors.forEach(e => {
      const row = [
        `"${e.id}"`,
        `"${e.fileName}"`,
        e.pageNumber,
        e.lineNumber,
        `"${e.severity}"`,
        `"${e.category}"`,
        `"${e.snippet.replace(/"/g, '""')}"`,
        `"${e.description.replace(/"/g, '""')}"`,
        `"${e.suggestion.replace(/"/g, '""')}"`
      ].join(",");
      csvContent += row + "\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `PARIVESH_OCR_Audit_Report_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  /**
   * Export Printable PDF Audit Summary Report
   */
  function exportPDFReport() {
    if (!state.auditResult) return;
    window.print();
  }

  function showOverlay(visible, message = "Processing Documents...") {
    const overlay = document.getElementById("progressOverlay");
    const statusMsg = document.getElementById("progressStatusMsg");
    if (overlay) {
      if (visible) overlay.classList.remove("hidden");
      else overlay.classList.add("hidden");
    }
    if (statusMsg) statusMsg.textContent = message;
  }

  function updateProgress(percent, message) {
    const fill = document.getElementById("progressBarFill");
    const msg = document.getElementById("progressStatusMsg");
    if (fill) fill.style.width = `${percent}%`;
    if (msg) msg.textContent = message;
  }

  function applyCompanyFromInline(inputId) {
    const inputEl = document.getElementById(inputId);
    if (!inputEl || !inputEl.value.trim()) {
      alert("Please write a company name in the blank box first.");
      return;
    }
    const val = inputEl.value.trim();
    const companyInput = document.getElementById("companyInput");
    const companyInputWrapper = document.getElementById("companyInputWrapper");
    const companyAutoDisplay = document.getElementById("companyAutoDisplay");
    const modeManualBtn = document.getElementById("modeManualBtn");
    const modeAutoBtn = document.getElementById("modeAutoBtn");

    if (companyInput) companyInput.value = val;
    state.userCompanyInput = val;
    state.companyMode = "manual";

    if (modeManualBtn) modeManualBtn.classList.add("active");
    if (modeAutoBtn) modeAutoBtn.classList.remove("active");
    if (companyInputWrapper) companyInputWrapper.classList.remove("hidden-box");
    if (companyAutoDisplay) companyAutoDisplay.classList.add("hidden-box");

    runAuditPipeline();
  }

  // Global namespace exports for inline onclick handlers
  window.PARIVESH_APP = {
    onSelectError: onSelectError,
    selectDocInViewer: selectDocInViewer,
    applyCompanyFromInline: applyCompanyFromInline,
    removeDocument: removeDocument
  };

})();
