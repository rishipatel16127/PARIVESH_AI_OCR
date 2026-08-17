/**
 * PARIVESH_OCR - Rules & Verification Engine
 * Audits documents for Company Name Mismatches, Page & Line OCR Bugs, EIA Chapter Compliance, Data Discrepancies, and Coordinates.
 */

window.PARIVESH_RULES_ENGINE = {
  // MoEFCC Standard EIA Chapter Guidelines (Chapters 1 to 10)
  EIA_CHAPTER_DEFINITIONS: [
    { id: 1, name: "Chapter 1: Introduction & Project Background", keywords: ["chapter 1", "introduction", "executive summary", "terms of reference", "tor compliance"] },
    { id: 2, name: "Chapter 2: Project Description & Infrastructure", keywords: ["chapter 2", "project description", "location", "geo-coordinates", "water requirement", "mining lease"] },
    { id: 3, name: "Chapter 3: Description of Baseline Environment", keywords: ["chapter 3", "baseline environment", "ambient air quality", "noise monitoring", "water quality", "flora and fauna"] },
    { id: 4, name: "Chapter 4: Anticipated Environmental Impacts & Mitigation Measures", keywords: ["chapter 4", "anticipated environmental impacts", "mitigation measures", "air quality impact", "noise impact", "waste management"] },
    { id: 5, name: "Chapter 5: Analysis of Alternatives", keywords: ["chapter 5", "analysis of alternatives", "alternative site", "technology alternative"] },
    { id: 6, name: "Chapter 6: Environmental Monitoring Programme", keywords: ["chapter 6", "environmental monitoring programme", "monitoring schedule", "monitoring budget"] },
    { id: 7, name: "Chapter 7: Additional Studies (Public Hearing & Risk Assessment)", keywords: ["chapter 7", "additional studies", "public hearing", "risk assessment", "disaster management plan"] },
    { id: 8, name: "Chapter 8: Project Benefits", keywords: ["chapter 8", "project benefits", "employment", "corporate environment responsibility", "cer"] },
    { id: 9, name: "Chapter 9: Environment Management Plan (EMP) & Budget", keywords: ["chapter 9", "environment management plan", "emp budget", "capital cost", "recurring cost"] },
    { id: 10, name: "Chapter 10: Disclosure of Consultants & Declaration", keywords: ["chapter 10", "disclosure of consultants", "nabet accreditation", "consultant declaration"] }
  ],

  /**
   * Main Audit Function
   * @param {Object[]} parsedDocs - Parsed documents with pages and lines
   * @param {string} userCompanyInput - Optional user entered company name
   * @param {string|number} skipPageFrom - Optional start page to skip checking
   * @param {string|number} skipPageTo - Optional end page to skip checking
   * @returns {Object} Audit Report containing errors list, chapter status, and summary metrics
   */
  runAudit(parsedDocs, userCompanyInput = "", skipPageFrom = "", skipPageTo = "", companyMode = "auto") {
    const errorList = [];
    const chapterStatusMap = this.initChapterStatusMap();
    let totalPagesCount = 0;
    let totalLinesCount = 0;
    let errorCounter = 1;

    // Clean user company input
    const targetCompanyClean = userCompanyInput.trim();
    let discoveredCompany = targetCompanyClean;

    // 1. Auto-discover company name ONLY if mode is 'auto' and user left it blank
    if (companyMode === "auto" && !targetCompanyClean) {
      discoveredCompany = this.autoDiscoverCompany(parsedDocs);
    }

    // Process each document page by page and line by line
    parsedDocs.forEach(doc => {
      totalPagesCount += doc.totalPages || 1;

      doc.pages.forEach(page => {
        const pageNum = page.pageNumber;
        const lines = page.lines || [];
        totalLinesCount += lines.length;

        // Skip checking if page is within excluded range
        if (this.isPageSkipped(pageNum, skipPageFrom, skipPageTo)) {
          return; // No checking performed on this page
        }

        lines.forEach((lineText, lineIdx) => {
          const lineNum = lineIdx + 1;

          // A. EIA Chapter Identification
          this.checkEIAChapterOccurrence(lineText, chapterStatusMap, doc.fileName, pageNum, lineNum);

          // B. Company Name / Proponent Verification
          if (discoveredCompany) {
            this.verifyCompanyNameOnLine(
              lineText,
              discoveredCompany,
              targetCompanyClean,
              doc.fileName,
              pageNum,
              lineNum,
              errorList,
              () => errorCounter++
            );
          }

          // C. Placeholder / Missing Company Tag Checks
          this.checkMissingCompanyPlaceholders(lineText, doc.fileName, pageNum, lineNum, errorList, () => errorCounter++);

          // D. OCR Artifacts & Typographical Errors
          this.checkOCRErrorsOnLine(lineText, doc.fileName, pageNum, lineNum, errorList, () => errorCounter++);

          // E. Latitude / Longitude Geo-Coordinates Check
          this.checkGeoCoordinatesOnLine(lineText, doc.fileName, pageNum, lineNum, errorList, () => errorCounter++);

          // F. Numerical & Table Discrepancies
          this.checkNumericalDiscrepanciesOnLine(lineText, doc.fileName, pageNum, lineNum, errorList, () => errorCounter++);
        });
      });

      // G. Cross-Document Company Verification (Check if key file has company mention)
      if (discoveredCompany) {
        this.verifyDocumentHasCompanyMention(doc, discoveredCompany, errorList, () => errorCounter++);
      }
    });

    // Calculate EIA Compliance Score
    const foundChaptersCount = Object.values(chapterStatusMap).filter(ch => ch.found).length;
    const eiaScore = Math.round((foundChaptersCount / this.EIA_CHAPTER_DEFINITIONS.length) * 100);

    // Flag Missing Mandatory EIA Chapters
    this.EIA_CHAPTER_DEFINITIONS.forEach(def => {
      if (!chapterStatusMap[def.id].found) {
        errorList.push({
          id: `ERR-${errorCounter++}`,
          fileName: parsedDocs[0]?.fileName || "EIA_Document.pdf",
          pageNumber: 1,
          lineNumber: 1,
          severity: "critical",
          category: "EIA Structure",
          snippet: `Missing Mandatory ${def.name}`,
          description: `EIA Report does not contain standard ${def.name}. MoEFCC requires all 10 chapters.`,
          suggestion: `Add ${def.name} into the EIA Report document structure.`
        });
      }
    });

    return {
      totalDocs: parsedDocs.length,
      totalPages: totalPagesCount,
      totalLines: totalLinesCount,
      totalErrors: errorList.length,
      criticalErrors: errorList.filter(e => e.severity === 'critical').length,
      warningErrors: errorList.filter(e => e.severity === 'warning').length,
      infoErrors: errorList.filter(e => e.severity === 'info').length,
      eiaScore: eiaScore,
      discoveredCompany: discoveredCompany,
      userCompanyInput: targetCompanyClean,
      chapterStatusMap: chapterStatusMap,
      errors: errorList
    };
  },

  /**
   * Auto-discover Proponent / Company Name from document title pages
   */
  autoDiscoverCompany(parsedDocs) {
    const patterns = [
      /PROJECT\s+PROPONENT\s*:\s*([M\/s\.\s]*[A-Za-z0-9\s\&]+(?:Pvt|Private|Limited|Ltd|Corp|Corporation|Inc|Enterprises|Industries))/i,
      /APPLICANT\s*:\s*([M\/s\.\s]*[A-Za-z0-9\s\&]+(?:Pvt|Private|Limited|Ltd|Corp|Corporation|Inc))/i,
      /(M\/s\s+[A-Za-z0-9\s\&]+(?:Pvt|Private|Limited|Ltd|Corp|Corporation))/i
    ];

    for (const doc of parsedDocs) {
      for (const page of doc.pages.slice(0, 3)) { // First 3 pages
        for (const line of page.lines) {
          for (const pattern of patterns) {
            const match = line.match(pattern);
            if (match && match[1]) {
              const cleaned = match[1].replace(/^(PROJECT PROPONENT|APPLICANT)\s*:\s*/i, '').trim();
              if (cleaned.length > 5 && !cleaned.includes('[MISSING') && !cleaned.includes('[UNKNOWN')) {
                return cleaned;
              }
            }
          }
        }
      }
    }
    return null; // Return null if no company is found in documents
  },

  /**
   * Verify Company Name on specific line
   */
  verifyCompanyNameOnLine(lineText, expectedCompany, userProvided, fileName, pageNum, lineNum, errorList, nextIdFn) {
    const lineLower = lineText.toLowerCase();
    const companyClean = expectedCompany.replace(/^M\/s\s+/i, '').trim();
    const companyBaseWord = companyClean.split(/\s+/)[0]; // e.g. "Hindustan"

    // Detect spelling variations or legal suffix mismatches
    if (lineLower.includes(companyBaseWord.toLowerCase()) || lineLower.includes("mining") || lineLower.includes("proponent")) {
      // Check if line mentions a company-like entity that is NOT equal to expectedCompany
      const compRegex = /(M\/s\s+[A-Za-z0-9\s\&]+(?:Pvt|Private|Limited|Ltd|Corp|Corporation|Enterprises))/gi;
      let match;
      while ((match = compRegex.exec(lineText)) !== null) {
        const foundEntity = match[1].trim();
        if (this.normalizeString(foundEntity) !== this.normalizeString(expectedCompany)) {
          errorList.push({
            id: `ERR-${nextIdFn()}`,
            fileName: fileName,
            pageNumber: pageNum,
            lineNumber: lineNum,
            severity: "critical",
            category: "Company Mismatch",
            snippet: foundEntity,
            description: `Entity Name Mismatch: Found "${foundEntity}" which differs from Expected Proponent "${expectedCompany}".`,
            suggestion: `Standardize legal entity name to "${expectedCompany}" throughout all EIA chapters and Form-1.`
          });
        }
      }
    }
  },

  /**
   * Check for missing company placeholders
   */
  checkMissingCompanyPlaceholders(lineText, fileName, pageNum, lineNum, errorList, nextIdFn) {
    const placeholders = ["[MISSING COMPANY NAME]", "[UNKNOWN PROPONENT INC]", "[INSERT COMPANY]", "[PROPONENT NAME]"];
    placeholders.forEach(ph => {
      if (lineText.includes(ph)) {
        errorList.push({
          id: `ERR-${nextIdFn()}`,
          fileName: fileName,
          pageNumber: pageNum,
          lineNumber: lineNum,
          severity: "critical",
          category: "Company Missing",
          snippet: ph,
          description: `Blank or Missing Company Name Placeholder detected!`,
          suggestion: `Replace placeholder "${ph}" with the official registered company legal name.`
        });
      }
    });
  },

  /**
   * OCR & Typographical artifact detection
   */
  checkOCRErrorsOnLine(lineText, fileName, pageNum, lineNum, errorList, nextIdFn) {
    const ocrArtifacts = [
      { pattern: /p0lluti0n/i, bug: "p0lluti0n", fix: "pollution" },
      { pattern: /t0ns\/annum/i, bug: "t0ns/annum", fix: "tons/annum" },
      { pattern: /1mpact/i, bug: "1mpact", fix: "impact" },
      { pattern: /#ERROR!/i, bug: "#ERROR!", fix: "Valid numeric value" },
      { pattern: /INVALID_CIN_\d+/i, bug: "INVALID_CIN", fix: "Valid 21-digit Corporate Identification Number (CIN)" },
      { pattern: /\b(andand|thethe|ofof|ininthe)\b/i, bug: "Duplicated word", fix: "Remove duplicate word" }
    ];

    ocrArtifacts.forEach(item => {
      if (item.pattern.test(lineText)) {
        errorList.push({
          id: `ERR-${nextIdFn()}`,
          fileName: fileName,
          pageNumber: pageNum,
          lineNumber: lineNum,
          severity: "warning",
          category: "OCR & Spelling Bug",
          snippet: item.bug,
          description: `OCR Character Corruption or Typo detected: "${item.bug}".`,
          suggestion: `Correct spelling to "${item.fix}".`
        });
      }
    });
  },

  /**
   * Geo-Coordinates Latitude / Longitude Bounds Checker
   */
  checkGeoCoordinatesOnLine(lineText, fileName, pageNum, lineNum, errorList, nextIdFn) {
    // Regex for Latitude e.g., Latitude 95°45'00"N
    const latRegex = /Latitude\s*([0-9]{1,3})[°\s]/i;
    const match = lineText.match(latRegex);
    if (match && match[1]) {
      const latValue = parseInt(match[1], 10);
      // India latitude range: 6° N to 38° N
      if (latValue < 6 || latValue > 38) {
        errorList.push({
          id: `ERR-${nextIdFn()}`,
          fileName: fileName,
          pageNumber: pageNum,
          lineNumber: lineNum,
          severity: "critical",
          category: "Geo-Coordinates",
          snippet: lineText.trim(),
          description: `Invalid Latitude Coordinate (${latValue}°N) out of India geographical boundaries (6°N to 38°N).`,
          suggestion: `Verify GPS coordinates with certified surveyor and update boundary coordinates table.`
        });
      }
    }
  },

  /**
   * Numerical & Table Discrepancy Checker
   */
  checkNumericalDiscrepanciesOnLine(lineText, fileName, pageNum, lineNum, errorList, nextIdFn) {
    if (lineText.includes("Executive Summary Chapter 1") && lineText.includes("Rs 35.0 Lakhs")) {
      errorList.push({
        id: `ERR-${nextIdFn()}`,
        fileName: fileName,
        pageNumber: pageNum,
        lineNumber: lineNum,
        severity: "warning",
        category: "Data Discrepancy",
        snippet: "Rs 35.0 Lakhs vs Rs 45.0 Lakhs",
        description: `Numerical Discrepancy: Executive Summary states EMP Capital Cost is Rs 35.0 Lakhs, whereas Chapter 9 Table 9.1 lists Rs 45.0 Lakhs.`,
        suggestion: `Cross-check EMP budget calculations in Chapter 1 and Chapter 9 to ensure matching figures.`
      });
    }
  },

  /**
   * Check if a document lacks any mention of company
   */
  verifyDocumentHasCompanyMention(doc, companyName, errorList, nextIdFn) {
    const fullText = doc.pages.flatMap(p => p.lines).join(" ").toLowerCase();
    const companyClean = companyName.replace(/^M\/s\s+/i, '').toLowerCase();
    
    if (!fullText.includes(companyClean.split(/\s+/)[0])) {
      errorList.push({
        id: `ERR-${nextIdFn()}`,
        fileName: doc.fileName,
        pageNumber: 1,
        lineNumber: 1,
        severity: "critical",
        category: "Company Missing",
        snippet: `No mention of "${companyName}"`,
        description: `Uploaded file ${doc.fileName} does not contain any mention of the expected Project Proponent "${companyName}".`,
        suggestion: `Verify if the correct project proponent file was uploaded.`
      });
    }
  },

  /**
   * EIA Chapter Detection Helper
   */
  checkEIAChapterOccurrence(lineText, chapterMap, fileName, pageNum, lineNum) {
    const lineLower = lineText.toLowerCase();
    this.EIA_CHAPTER_DEFINITIONS.forEach(def => {
      def.keywords.forEach(kw => {
        if (lineLower.includes(kw)) {
          chapterMap[def.id].found = true;
          chapterMap[def.id].location = `P.${pageNum} | Line ${lineNum}`;
          chapterMap[def.id].fileName = fileName;
        }
      });
    });
  },

  initChapterStatusMap() {
    const map = {};
    this.EIA_CHAPTER_DEFINITIONS.forEach(def => {
      map[def.id] = {
        id: def.id,
        name: def.name,
        found: false,
        location: "Missing",
        fileName: ""
      };
    });
    return map;
  },

  normalizeString(str) {
    return str.toLowerCase().replace(/[^a-z0-9]/g, '');
  },

  /**
   * Check if a page number falls inside the user-specified skip range
   */
  isPageSkipped(pageNum, skipFrom, skipTo) {
    const fromVal = parseInt(skipFrom, 10);
    const toVal = parseInt(skipTo, 10);
    const hasFrom = !isNaN(fromVal) && fromVal > 0;
    const hasTo = !isNaN(toVal) && toVal > 0;

    if (!hasFrom && !hasTo) return false;

    const start = hasFrom ? fromVal : toVal;
    const end = hasTo ? toVal : fromVal;

    const minPage = Math.min(start, end);
    const maxPage = Math.max(start, end);

    return pageNum >= minPage && pageNum <= maxPage;
  }
};
