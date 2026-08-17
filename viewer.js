/**
 * PARIVESH_OCR - Document & Line Highlighter Viewer
 * Renders pages, line numbers, and highlights exact line position when errors are selected.
 */

window.PARIVESH_VIEWER = {
  currentDoc: null,
  currentPageNum: 1,

  /**
   * Render active document page in viewer
   * @param {Object} doc - Document object with pages and lines
   * @param {number} pageNum - Target page number to render
   * @param {number} highlightLineNum - Optional line number to highlight
   */
  renderPage(doc, pageNum = 1, highlightLineNum = null) {
    if (!doc || !doc.pages || doc.pages.length === 0) return;

    this.currentDoc = doc;
    this.currentPageNum = Math.max(1, Math.min(pageNum, doc.totalPages));

    const pageObj = doc.pages.find(p => p.pageNumber === this.currentPageNum) || doc.pages[0];
    const docContainer = document.getElementById("docPageContent");
    const pageTitleEl = document.getElementById("docTitleInfo");
    const pageCounterEl = document.getElementById("docPageCounter");

    if (!docContainer) return;

    if (pageTitleEl) {
      pageTitleEl.textContent = `${doc.fileName} (${doc.fileType.toUpperCase()})`;
    }
    if (pageCounterEl) {
      pageCounterEl.textContent = `Page ${this.currentPageNum} of ${doc.totalPages}`;
    }

    // Build Paper Canvas HTML
    let paperHtml = `<div class="paper-page" id="paperCanvas">`;
    paperHtml += `<div style="border-bottom: 2px solid #e2e8f0; padding-bottom: 0.5rem; margin-bottom: 1.5rem; display:flex; justify-between; align-items:center;">
      <span style="font-weight:700; color:#0f172a; font-size:0.8rem;">PARIVESH_OCR PAGE CANVAS &bull; ${doc.fileName}</span>
      <span style="font-family:var(--font-mono); font-size:0.75rem; color:#64748b;">PAGE ${this.currentPageNum}</span>
    </div>`;

    const lines = pageObj.lines || [];
    lines.forEach((lineText, idx) => {
      const lineNum = idx + 1;
      const isHighlighted = (highlightLineNum === lineNum);
      const highlightClass = isHighlighted ? 'highlighted-error' : '';

      paperHtml += `
        <div class="doc-line-row ${highlightClass}" id="line-row-${lineNum}">
          <div class="line-num-gutter">${lineNum}</div>
          <div class="line-text-content">${this.escapeHtml(lineText)}</div>
        </div>
      `;
    });

    paperHtml += `</div>`;
    docContainer.innerHTML = paperHtml;

    // Scroll to highlighted line if present
    if (highlightLineNum) {
      setTimeout(() => {
        const lineEl = document.getElementById(`line-row-${highlightLineNum}`);
        if (lineEl) {
          lineEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 100);
    }
  },

  /**
   * Jump to next page
   */
  nextPage() {
    if (this.currentDoc && this.currentPageNum < this.currentDoc.totalPages) {
      this.renderPage(this.currentDoc, this.currentPageNum + 1);
    }
  },

  /**
   * Jump to previous page
   */
  prevPage() {
    if (this.currentDoc && this.currentPageNum > 1) {
      this.renderPage(this.currentDoc, this.currentPageNum - 1);
    }
  },

  /**
   * Clear viewer when no documents are loaded
   */
  clear() {
    this.currentDoc = null;
    this.currentPageNum = 1;
    const docContainer = document.getElementById("docPageContent");
    const pageTitleEl = document.getElementById("docTitleInfo");
    const pageCounterEl = document.getElementById("docPageCounter");

    if (pageTitleEl) {
      pageTitleEl.innerHTML = `<i data-lucide="file-text" style="width:16px;"></i> Select an error or file to view document canvas`;
    }
    if (pageCounterEl) {
      pageCounterEl.textContent = `Page 0 of 0`;
    }
    if (docContainer) {
      docContainer.innerHTML = `
        <div class="empty-viewer-msg" style="text-align:center; padding:5rem 1rem; color:var(--text-muted); font-size:0.85rem;">
          <i data-lucide="file-minus" style="width:44px; height:44px; display:block; margin:0 auto 1rem; color:var(--text-muted); opacity:0.4;"></i>
          <p style="font-weight:600; color:#94a3b8; margin-bottom:0.3rem;">No Document Loaded</p>
          <p style="color:#64748b; font-size:0.78rem;">Upload PDF files above to preview pages and inspect flagged line errors.</p>
        </div>
      `;
    }
  },

  escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }
};
