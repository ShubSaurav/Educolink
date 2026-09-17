import { jsPDF } from 'jspdf';

/**
 * Generate a styled PDF document from Alex Smartboard notes
 * @param {string} markdown - The markdown content from the smartboard
 * @param {object} meta - Optional metadata (title, classLevel, date)
 * @returns {jsPDF} - Configured jsPDF instance
 */
export function generateSmartboardPDF(markdown, meta = {}) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;
  let y = 38;

  const title = meta.title || 'Alex Lecture Notes';
  const classLevel = meta.classLevel || 'All Classes & Subjects';
  const dateStr = meta.date || new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const checkPageBreak = (neededHeight = 24) => {
    if (y + neededHeight > pageHeight - 50) {
      doc.addPage();
      y = 42;
      return true;
    }
    return false;
  };

  // ── 1. BRAND TOP BANNER ──────────────────────────────
  doc.setFillColor(87, 77, 179); // EducoLink Brand Indigo (#574db3)
  doc.rect(0, 0, pageWidth, 56, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('EDUCOLINK • AI SMARTBOARD LECTURE NOTES', margin, 28);

  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(220, 226, 255);
  doc.text('Professor Alex Interactive Voice Classroom', margin, 43);

  // ── 2. METADATA SUMMARY CARD ────────────────────────
  y = 74;
  doc.setFillColor(243, 247, 251); // Light Clay Surface (#f3f7fb)
  doc.setDrawColor(218, 226, 237);
  doc.roundedRect(margin, y, contentWidth, 42, 6, 6, 'FD');

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text(`Subject / Class:`, margin + 12, y + 18);
  doc.setFont('Helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`${classLevel}`, margin + 95, y + 18);

  doc.setFont('Helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text(`Date & Time:`, margin + 12, y + 32);
  doc.setFont('Helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`${dateStr}`, margin + 95, y + 32);

  // Green Verified Badge in Metadata Card
  doc.setFillColor(16, 185, 129); // Emerald
  doc.roundedRect(pageWidth - margin - 128, y + 12, 116, 18, 9, 9, 'F');
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('Verified Smartboard', pageWidth - margin - 118, y + 24);

  y += 56;

  // ── 3. PARSE & RENDER MARKDOWN CONTENT ──────────────
  const rawLines = (markdown || '').split('\n');
  let inCodeBlock = false;
  let codeBuffer = [];

  for (let i = 0; i < rawLines.length; i++) {
    const rawLine = rawLines[i];
    const trimmed = rawLine.trim();

    // Code Block Toggle
    if (trimmed.startsWith('```')) {
      if (inCodeBlock) {
        // Render accumulated code
        const codeText = codeBuffer.join('\n');
        doc.setFont('Courier', 'normal');
        doc.setFontSize(8.5);
        const codeLines = doc.splitTextToSize(codeText, contentWidth - 24);
        const blockHeight = codeLines.length * 12 + 16;

        checkPageBreak(blockHeight);
        doc.setFillColor(30, 41, 59); // Dark slate
        doc.roundedRect(margin, y, contentWidth, blockHeight, 4, 4, 'F');
        doc.setTextColor(241, 245, 249);

        let codeY = y + 14;
        codeLines.forEach((cline) => {
          doc.text(cline, margin + 12, codeY);
          codeY += 12;
        });

        y += blockHeight + 10;
        codeBuffer = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
        codeBuffer = [];
      }
      continue;
    }

    if (inCodeBlock) {
      codeBuffer.push(rawLine);
      continue;
    }

    if (!trimmed) {
      y += 6;
      continue;
    }

    // Heading 1 (# ...)
    if (trimmed.startsWith('# ')) {
      const text = trimmed.replace(/^#\s+/, '').replace(/\*\*/g, '');
      checkPageBreak(28);
      y += 8;
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(30, 41, 59);
      doc.text(text, margin, y);
      y += 18;
      continue;
    }

    // Heading 2 (## ...)
    if (trimmed.startsWith('## ')) {
      const text = trimmed.replace(/^##\s+/, '').replace(/\*\*/g, '');
      checkPageBreak(24);
      y += 6;
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(5, 150, 105); // Emerald
      doc.text(text, margin, y);
      y += 16;
      continue;
    }

    // Heading 3 (### ...)
    if (trimmed.startsWith('### ')) {
      const text = trimmed.replace(/^###\s+/, '').replace(/\*\*/g, '');
      checkPageBreak(20);
      y += 4;
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(87, 77, 179); // Indigo
      doc.text(text, margin, y);
      y += 14;
      continue;
    }

    // Blockquote / Tip (> ...)
    if (trimmed.startsWith('>')) {
      const text = trimmed.replace(/^>\s*/, '').replace(/\*\*/g, '');
      doc.setFont('Helvetica', 'italic');
      doc.setFontSize(9.5);
      const splitLines = doc.splitTextToSize(text, contentWidth - 28);
      const quoteHeight = splitLines.length * 13 + 12;

      checkPageBreak(quoteHeight);
      doc.setFillColor(241, 245, 249);
      doc.setDrawColor(87, 77, 179);
      doc.roundedRect(margin, y, contentWidth, quoteHeight, 3, 3, 'F');
      doc.setLineWidth(2.5);
      doc.line(margin, y, margin, y + quoteHeight);

      doc.setTextColor(51, 65, 85);
      let qY = y + 13;
      splitLines.forEach((qLine) => {
        doc.text(qLine, margin + 14, qY);
        qY += 13;
      });

      y += quoteHeight + 8;
      continue;
    }

    // Bullet Point (- or * or •)
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || trimmed.startsWith('• ')) {
      const text = trimmed.replace(/^[-*•]\s+/, '').replace(/\*\*/g, '');
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(9.5);
      const splitLines = doc.splitTextToSize(text, contentWidth - 20);

      checkPageBreak(splitLines.length * 13 + 4);
      doc.setFillColor(87, 77, 179);
      doc.circle(margin + 6, y + 4, 2, 'F'); // Clean bullet dot

      doc.setTextColor(51, 65, 85);
      let bY = y + 6;
      splitLines.forEach((bLine, bIdx) => {
        doc.text(bLine, margin + 16, bY);
        bY += 13;
      });

      y += splitLines.length * 13 + 4;
      continue;
    }

    // Regular Paragraph
    const cleanPara = trimmed.replace(/\*\*/g, '');
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    const paraLines = doc.splitTextToSize(cleanPara, contentWidth);

    checkPageBreak(paraLines.length * 13 + 4);
    let pY = y + 6;
    paraLines.forEach((pLine) => {
      doc.text(pLine, margin, pY);
      pY += 13;
    });

    y += paraLines.length * 13 + 6;
  }

  // ── 4. FOOTERS ON ALL PAGES ─────────────────────────
  const totalPages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.75);
    doc.line(margin, pageHeight - 34, pageWidth - margin, pageHeight - 34);

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text('Generated via EducoLink AI Smartboard • Professor Alex Interactive Classroom', margin, pageHeight - 22);

    doc.setFont('Helvetica', 'bold');
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin - 48, pageHeight - 22);
  }

  return doc;
}
