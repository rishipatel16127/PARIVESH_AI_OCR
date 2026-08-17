/**
 * PARIVESH_OCR - Document Parsing Engine
 * Supports PDF (PDF.js), Word DOCX (Mammoth.js), and Excel XLSX/CSV (SheetJS)
 * Extracts page numbers, line numbers, and structured layout text.
 */

window.PARIVESH_PARSERS = {
  /**
   * Main multi-file parser entry point
   * @param {File[]} fileList - Array of uploaded browser File objects
   * @param {Function} onProgress - Progress status update callback (0-100, message)
   * @returns {Promise<Object[]>} Array of parsed document structures
   */
  async parseFiles(fileList, onProgress) {
    const parsedDocs = [];
    const totalFiles = fileList.length;

    for (let i = 0; i < totalFiles; i++) {
      const file = fileList[i];
      const percent = Math.round(((i) / totalFiles) * 100);
      if (onProgress) onProgress(percent, `Processing file ${i + 1} of ${totalFiles}: ${file.name}`);

      try {
        const ext = file.name.split('.').pop().toLowerCase();
        let docStructure = null;

        if (ext === 'pdf') {
          docStructure = await this.parsePDF(file, (pPercent, msg) => {
            if (onProgress) onProgress(Math.round(percent + (pPercent / totalFiles)), msg);
          });
        } else if (ext === 'docx') {
          docStructure = await this.parseDOCX(file);
        } else if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
          docStructure = await this.parseExcel(file);
        } else {
          // Plain text fallback
          docStructure = await this.parseTXT(file);
        }

        if (docStructure) {
          parsedDocs.push(docStructure);
        }
      } catch (err) {
        console.error(`Error parsing file ${file.name}:`, err);
        // Soft fallback for unreadable / damaged files
        parsedDocs.push({
          fileName: file.name,
          fileType: file.name.split('.').pop(),
          fileSize: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
          totalPages: 1,
          pages: [
            {
              pageNumber: 1,
              lines: [
                `[SYSTEM WARNING]: File ${file.name} encountered layout parsing warning.`,
                `Error detail: ${err.message || 'Standard binary format'}`
              ]
            }
          ]
        });
      }
    }

    if (onProgress) onProgress(100, "All documents indexed and indexed for line-level inspection!");
    return parsedDocs;
  },

  /**
   * PDF Document Parser using PDF.js
   */
  async parsePDF(file, onProgress) {
    const arrayBuffer = await file.arrayBuffer();
    
    // Check if pdfjsLib is available
    if (typeof window.pdfjsLib === 'undefined') {
      throw new Error("PDF.js library not loaded");
    }

    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

    const loadingTask = window.pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    const totalPages = pdf.numPages;
    const pages = [];

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      if (onProgress && pageNum % 5 === 0) {
        onProgress(Math.round((pageNum / totalPages) * 100), `Extracting PDF Page ${pageNum} / ${totalPages}`);
      }

      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      
      // Group items into lines based on Y coordinate
      const lineMap = new Map();
      textContent.items.forEach(item => {
        const y = Math.round(item.transform[5]); // Y coordinate
        if (!lineMap.has(y)) {
          lineMap.set(y, []);
        }
        lineMap.get(y).push(item.str);
      });

      // Sort lines top to bottom (higher Y in PDF means higher on page)
      const sortedYs = Array.from(lineMap.keys()).sort((a, b) => b - a);
      const pageLines = [];

      sortedYs.forEach(y => {
        const lineText = lineMap.get(y).join(" ").trim();
        if (lineText.length > 0) {
          pageLines.push(lineText);
        }
      });

      pages.push({
        pageNumber: pageNum,
        lines: pageLines.length > 0 ? pageLines : [`[Page ${pageNum} - Blank or Scanned Image Area]`]
      });
    }

    return {
      fileName: file.name,
      fileType: "pdf",
      fileSize: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
      totalPages: totalPages,
      pages: pages
    };
  },

  /**
   * Word DOCX Parser using Mammoth.js
   */
  async parseDOCX(file) {
    const arrayBuffer = await file.arrayBuffer();

    if (typeof window.mammoth === 'undefined') {
      throw new Error("Mammoth.js library not loaded");
    }

    const result = await window.mammoth.extractRawText({ arrayBuffer: arrayBuffer });
    const rawText = result.value || "";
    const allLines = rawText.split('\n').map(l => l.trim()).filter(l => l.length > 0);

    // Group lines into simulated ~35 lines per page
    const LINES_PER_PAGE = 35;
    const totalPages = Math.max(1, Math.ceil(allLines.length / LINES_PER_PAGE));
    const pages = [];

    for (let p = 1; p <= totalPages; p++) {
      const pageLines = allLines.slice((p - 1) * LINES_PER_PAGE, p * LINES_PER_PAGE);
      pages.push({
        pageNumber: p,
        lines: pageLines.length > 0 ? pageLines : [`[Page ${p} - Blank Section]`]
      });
    }

    return {
      fileName: file.name,
      fileType: "docx",
      fileSize: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
      totalPages: totalPages,
      pages: pages
    };
  },

  /**
   * Excel Parser using SheetJS (XLSX)
   */
  async parseExcel(file) {
    const arrayBuffer = await file.arrayBuffer();

    if (typeof window.XLSX === 'undefined') {
      throw new Error("SheetJS XLSX library not loaded");
    }

    const workbook = window.XLSX.read(arrayBuffer, { type: 'array' });
    const pages = [];
    let pageCount = 0;

    workbook.SheetNames.forEach(sheetName => {
      pageCount++;
      const worksheet = workbook.Sheets[sheetName];
      const jsonRows = window.XLSX.utils.sheet_to_json(worksheet, { header: 1 });
      const sheetLines = [];

      jsonRows.forEach((row, rowIndex) => {
        if (Array.isArray(row) && row.length > 0) {
          const rowStr = row.map(cell => (cell !== undefined && cell !== null) ? String(cell).trim() : "").join(" | ");
          if (rowStr.trim().length > 0) {
            sheetLines.push(`Row ${rowIndex + 1}: ${rowStr}`);
          }
        }
      });

      pages.push({
        pageNumber: pageCount,
        sheetName: sheetName,
        lines: sheetLines.length > 0 ? sheetLines : [`Sheet ${sheetName}: [Empty Data]`]
      });
    });

    return {
      fileName: file.name,
      fileType: file.name.endsWith('.csv') ? 'csv' : 'excel',
      fileSize: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
      totalPages: pageCount,
      pages: pages
    };
  },

  /**
   * Plain text fallback parser
   */
  async parseTXT(file) {
    const text = await file.text();
    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    const LINES_PER_PAGE = 40;
    const totalPages = Math.max(1, Math.ceil(lines.length / LINES_PER_PAGE));
    const pages = [];

    for (let p = 1; p <= totalPages; p++) {
      pages.push({
        pageNumber: p,
        lines: lines.slice((p - 1) * LINES_PER_PAGE, p * LINES_PER_PAGE)
      });
    }

    return {
      fileName: file.name,
      fileType: "txt",
      fileSize: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
      totalPages: totalPages,
      pages: pages
    };
  }
};
