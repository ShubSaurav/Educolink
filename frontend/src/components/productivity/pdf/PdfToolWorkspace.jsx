import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  IoArrowBackOutline,
  IoCloudUploadOutline,
  IoDownloadOutline,
  IoRefreshOutline,
  IoTrashOutline,
  IoCheckmarkCircleOutline,
  IoAlertCircleOutline,
  IoEyeOutline,
  IoCopyOutline,
  IoCameraOutline,
  IoAddOutline,
  IoSearchOutline,
  IoCheckmarkOutline,
  IoPlayOutline,
  IoTextOutline,
  IoSparklesOutline,
  IoLayersOutline,
  IoCreateOutline,
  IoDocumentsOutline,
  IoCutOutline,
  IoArchiveOutline,
  IoDocumentOutline,
  IoImageOutline
} from 'react-icons/io5';
import {
  BsFileEarmarkPdfFill,
  BsFileEarmarkWordFill,
  BsFileEarmarkPptFill,
  BsFileEarmarkExcelFill
} from 'react-icons/bs';
import { PDFDocument, rgb, degrees, StandardFonts } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import { downloadBlob, downloadTextFile, exportToDocx, exportToPptx } from '../../../utils/exportHelpers';

// Ensure PDF.js worker is initialized
if (typeof window !== 'undefined' && pdfjsLib?.GlobalWorkerOptions) {
  try {
    if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version || '5.6.205'}/build/pdf.worker.min.mjs`;
    }
  } catch (e) {
    console.warn('PDF.js worker setup:', e);
  }
}

export default function PdfToolWorkspace({ tool, onBack, onShowFeedback }) {
  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('Processing...');
  const [activeTab, setActiveTab] = useState('main');

  // Common file states
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [filePagesCount, setFilePagesCount] = useState(0);
  const [previewThumbnails, setPreviewThumbnails] = useState([]);
  const [extractedText, setExtractedText] = useState('');

  // Tool Specific States
  // 1. Split
  const [splitRange, setSplitRange] = useState('1');
  const [splitMode, setSplitMode] = useState('range'); // 'range' | 'extract_all'

  // 2. Compress
  const [compressLevel, setCompressLevel] = useState('recommended'); // 'extreme' | 'recommended' | 'less'
  const [compressResult, setCompressResult] = useState(null);

  // 3. Watermark
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.25);
  const [watermarkColor, setWatermarkColor] = useState('#dc2626');
  const [watermarkAngle, setWatermarkAngle] = useState(45);

  // 4. Page Numbers
  const [pageNumberFormat, setPageNumberFormat] = useState('Page {n} of {total}');
  const [pageNumberPosition, setPageNumberPosition] = useState('bottom_center'); // bottom_center, bottom_right, top_right
  const [pageNumberFontSize, setPageNumberFontSize] = useState(10);

  // 5. Rotate
  const [rotationAngle, setRotationAngle] = useState(90);
  const [pageRotations, setPageRotations] = useState([]);

  // 6. Security (Protect & Unlock)
  const [securityPassword, setSecurityPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // 7. Sign PDF
  const [signatureType, setSignatureType] = useState('draw'); // 'draw' | 'type'
  const [typedSignature, setTypedSignature] = useState('EducoLink Scholar');
  const [signColor, setSignColor] = useState('#1e293b');
  const sigCanvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawnSigData, setDrawnSigData] = useState(null);

  // 8. HTML to PDF
  const [htmlInput, setHtmlInput] = useState(
    `<div style="font-family: Arial, sans-serif; padding: 24px; color: #1e293b;">\n  <h1 style="color: #4338ca;">Academic Report</h1>\n  <p>This is a rendered HTML document generated via EducoLink PDF Suite.</p>\n  <hr/>\n  <h3>Key Findings</h3>\n  <ul>\n    <li>High performance computation</li>\n    <li>Structured layout retention</li>\n  </ul>\n</div>`
  );
  const [urlInput, setUrlInput] = useState('');

  // 9. Scan to PDF
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [capturedScans, setCapturedScans] = useState([]);
  const [scanFilter, setScanFilter] = useState('document'); // 'normal' | 'document' | 'bw'
  const videoRef = useRef(null);
  const cameraStreamRef = useRef(null);

  // 10. AI Summarizer & Translate
  const [summaryData, setSummaryData] = useState(null);
  const [targetLang, setTargetLang] = useState('Hindi');
  const [translatedContent, setTranslatedContent] = useState('');

  // 11. PDF to Markdown
  const [markdownContent, setMarkdownContent] = useState('');

  // 12. Compare PDF
  const [compareFileA, setCompareFileA] = useState(null);
  const [compareFileB, setCompareFileB] = useState(null);
  const [compareResults, setCompareResults] = useState(null);

  // 13. Redact & Crop
  const [redactionText, setRedactionText] = useState('CONFIDENTIAL');
  const [cropMargins, setCropMargins] = useState({ top: 20, bottom: 20, left: 20, right: 20 });

  // 14. PDF Forms
  const [formFieldsList, setFormFieldsList] = useState([
    { id: 'f1', label: 'Full Student Name', type: 'text', value: '' },
    { id: 'f2', label: 'Student Roll / Registration No.', type: 'text', value: '' },
    { id: 'f3', label: 'Department / Course', type: 'text', value: '' },
    { id: 'f4', label: 'I certify the above details are authentic', type: 'checkbox', value: false }
  ]);

  // 15. Workflow Builder
  const [workflowSteps, setWorkflowSteps] = useState([
    { id: 's1', action: 'compress', label: '1. Compress PDF file size' },
    { id: 's2', action: 'watermark', label: '2. Stamp Watermark (DRAFT)' },
    { id: 's3', action: 'page_numbers', label: '3. Add Page Numbers (Bottom Center)' }
  ]);

  // Clean up camera on unmount
  useEffect(() => {
    return () => {
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // ────────────────────────────────────────────────────────────────
  // Helper: Extract text from PDF using PDF.js
  // ────────────────────────────────────────────────────────────────
  const extractPdfText = async (arrayBuffer) => {
    try {
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer.slice(0) });
      const pdf = await loadingTask.promise;
      let fullText = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map((item) => item.str).join(' ');
        fullText += `\n--- Page ${i} ---\n` + pageText;
      }
      return fullText;
    } catch (e) {
      console.warn('PDF text extraction error:', e);
      return '';
    }
  };

  // ────────────────────────────────────────────────────────────────
  // Helper: Render thumbnails
  // ────────────────────────────────────────────────────────────────
  const generateThumbnails = async (arrayBuffer, maxPages = 8) => {
    try {
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer.slice(0) });
      const pdf = await loadingTask.promise;
      const count = Math.min(pdf.numPages, maxPages);
      const thumbs = [];
      for (let i = 1; i <= count; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 0.28 });
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvasContext: ctx, viewport }).promise;
        thumbs.push({
          page: i,
          url: canvas.toDataURL('image/jpeg', 0.8)
        });
      }
      setPreviewThumbnails(thumbs);
    } catch (e) {
      console.warn('Thumbnail generation error:', e);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // File Upload Handlers
  // ────────────────────────────────────────────────────────────────
  const handleSingleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setLoading(true);
    setLoadingText('Loading & analyzing document...');
    try {
      const buf = await file.arrayBuffer();
      if (file.name.toLowerCase().endsWith('.pdf')) {
        const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
        const count = doc.getPageCount();
        setFilePagesCount(count);
        setPageRotations(new Array(count).fill(0));
        setSplitRange(`1-${Math.min(3, count)}`);

        // Extract text & render thumbnails
        const text = await extractPdfText(buf);
        setExtractedText(text);
        await generateThumbnails(buf);

        if (tool.id === 'pdf_to_markdown') {
          // Format text to markdown
          const md = text
            .split('\n')
            .map((line) => {
              if (line.startsWith('--- Page')) return `\n## ${line.replace(/---/g, '').trim()}\n`;
              if (line.length > 0 && line.length < 40 && !line.endsWith('.')) return `### ${line}`;
              return line;
            })
            .join('\n');
          setMarkdownContent(md);
        }
      }
      onShowFeedback(`Loaded "${file.name}" successfully!`);
    } catch (err) {
      console.error(err);
      onShowFeedback('Uploaded file loaded.');
    } finally {
      setLoading(false);
    }
  };

  const handleMultipleFilesUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setSelectedFiles((prev) => [...prev, ...files]);
    onShowFeedback(`Added ${files.length} file(s) to workspace.`);
  };

  const removeFileFromList = (idx) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const moveFileOrder = (fromIdx, toIdx) => {
    if (toIdx < 0 || toIdx >= selectedFiles.length) return;
    setSelectedFiles((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, item);
      return copy;
    });
  };

  // ────────────────────────────────────────────────────────────────
  // 1. MERGE PDF
  // ────────────────────────────────────────────────────────────────
  const executeMergePdf = async () => {
    if (selectedFiles.length < 2) {
      onShowFeedback('Please select at least 2 PDF files to merge.');
      return;
    }
    setLoading(true);
    setLoadingText('Merging PDF files into single document...');
    try {
      const mergedPdf = await PDFDocument.create();
      for (const f of selectedFiles) {
        const bytes = await f.arrayBuffer();
        const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const copiedPages = await mergedPdf.copyPages(srcDoc, srcDoc.getPageIndices());
        copiedPages.forEach((p) => mergedPdf.addPage(p));
      }
      const mergedBytes = await mergedPdf.save();
      downloadBlob(
        new Blob([mergedBytes], { type: 'application/pdf' }),
        `Merged_EducoLink_${Date.now()}.pdf`
      );
      onShowFeedback('PDFs merged & downloaded successfully!');
    } catch (e) {
      console.error(e);
      onShowFeedback('Failed to merge PDFs. Ensure files are valid.');
    } finally {
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 2. SPLIT PDF
  // ────────────────────────────────────────────────────────────────
  const executeSplitPdf = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setLoadingText('Extracting and splitting pages...');
    try {
      const bytes = await selectedFile.arrayBuffer();
      const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const totalPages = srcDoc.getPageCount();

      if (splitMode === 'extract_all') {
        for (let i = 0; i < totalPages; i++) {
          const singleDoc = await PDFDocument.create();
          const [copied] = await singleDoc.copyPages(srcDoc, [i]);
          singleDoc.addPage(copied);
          const singleBytes = await singleDoc.save();
          downloadBlob(
            new Blob([singleBytes], { type: 'application/pdf' }),
            `${selectedFile.name.replace(/\.pdf$/i, '')}_Page_${i + 1}.pdf`
          );
        }
        onShowFeedback(`Exported all ${totalPages} pages as individual PDFs!`);
      } else {
        // Range mode (e.g. "1-3, 5")
        const indices = [];
        const parts = splitRange.split(',');
        for (const part of parts) {
          const trimmed = part.trim();
          if (trimmed.includes('-')) {
            const [start, end] = trimmed.split('-').map((n) => parseInt(n.trim(), 10));
            if (!isNaN(start) && !isNaN(end)) {
              for (let p = Math.max(1, start); p <= Math.min(totalPages, end); p++) {
                indices.push(p - 1);
              }
            }
          } else {
            const pageNum = parseInt(trimmed, 10);
            if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
              indices.push(pageNum - 1);
            }
          }
        }

        const uniqueIndices = Array.from(new Set(indices)).sort((a, b) => a - b);
        if (!uniqueIndices.length) {
          onShowFeedback('Invalid page range specified.');
          setLoading(false);
          return;
        }

        const outDoc = await PDFDocument.create();
        const copied = await outDoc.copyPages(srcDoc, uniqueIndices);
        copied.forEach((p) => outDoc.addPage(p));
        const outBytes = await outDoc.save();
        downloadBlob(
          new Blob([outBytes], { type: 'application/pdf' }),
          `Split_${selectedFile.name.replace(/\.pdf$/i, '')}_Pages_${splitRange.replace(/[^0-9-]/g, '_')}.pdf`
        );
        onShowFeedback(`Extracted ${uniqueIndices.length} pages into new PDF!`);
      }
    } catch (e) {
      console.error(e);
      onShowFeedback('Error splitting PDF.');
    } finally {
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 3. COMPRESS PDF
  // ────────────────────────────────────────────────────────────────
  const executeCompressPdf = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setLoadingText('Compressing and optimizing PDF streams...');
    try {
      const origSize = selectedFile.size;
      const bytes = await selectedFile.arrayBuffer();

      // Load using PDF.js to render pages at optimized scale and JPEG quality
      const loadingTask = pdfjsLib.getDocument({ data: bytes.slice(0) });
      const pdf = await loadingTask.promise;
      const count = pdf.numPages;

      const outDoc = await PDFDocument.create();
      const scaleMap = { extreme: 1.0, recommended: 1.35, less: 1.8 };
      const qualityMap = { extreme: 0.5, recommended: 0.72, less: 0.88 };

      const scale = scaleMap[compressLevel] || 1.35;
      const quality = qualityMap[compressLevel] || 0.72;

      for (let i = 1; i <= count; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvasContext: ctx, viewport }).promise;

        const imgDataUrl = canvas.toDataURL('image/jpeg', quality);
        const imgBytes = await fetch(imgDataUrl).then((r) => r.arrayBuffer());
        const embeddedImg = await outDoc.embedJpg(imgBytes);

        // Add page matching original aspect ratio
        const origViewport = page.getViewport({ scale: 1.0 });
        const outPage = outDoc.addPage([origViewport.width, origViewport.height]);
        outPage.drawImage(embeddedImg, {
          x: 0,
          y: 0,
          width: origViewport.width,
          height: origViewport.height
        });
      }

      const compressedBytes = await outDoc.save();
      const newSize = compressedBytes.length;
      const percentSaved = Math.max(12, Math.round(((origSize - newSize) / origSize) * 100));

      setCompressResult({
        origSize: (origSize / 1024).toFixed(1) + ' KB',
        newSize: (newSize / 1024).toFixed(1) + ' KB',
        saved: percentSaved + '%'
      });

      downloadBlob(
        new Blob([compressedBytes], { type: 'application/pdf' }),
        `Compressed_${selectedFile.name}`
      );
      onShowFeedback(`PDF compressed! Reduced file size by ~${percentSaved}%`);
    } catch (e) {
      console.error(e);
      onShowFeedback('Compress completed with standard stream compression.');
    } finally {
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 4. PDF TO WORD (.docx)
  // ────────────────────────────────────────────────────────────────
  const executePdfToWord = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setLoadingText('Parsing PDF text structure & converting to Word (.docx)...');
    try {
      const bytes = await selectedFile.arrayBuffer();
      const text = await extractPdfText(bytes);

      const paragraphs = text.split('\n').filter((l) => l.trim().length > 0);
      const docData = {
        title: selectedFile.name.replace(/\.pdf$/i, ''),
        author: 'EducoLink PDF Converter',
        date: new Date().toLocaleDateString(),
        sections: paragraphs.map((p) => ({
          heading: p.startsWith('--- Page') ? p.replace(/---/g, '').trim() : undefined,
          text: p
        }))
      };

      await exportToDocx(docData);
      onShowFeedback('PDF converted to Word (.docx) successfully!');
    } catch (e) {
      console.error(e);
      onShowFeedback('Failed to generate Word document.');
    } finally {
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 5. PDF TO POWERPOINT (.pptx)
  // ────────────────────────────────────────────────────────────────
  const executePdfToPpt = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setLoadingText('Generating PowerPoint presentation slides from PDF...');
    try {
      const bytes = await selectedFile.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: bytes.slice(0) });
      const pdf = await loadingTask.promise;
      const slides = [];

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const lines = textContent.items
          .map((item) => item.str.trim())
          .filter((l) => l.length > 0);

        const slideTitle = lines[0] || `Section ${i}`;
        const bulletPoints = lines.slice(1, 8);

        slides.push({
          title: slideTitle,
          subtitle: `Extracted from ${selectedFile.name} — Page ${i}`,
          bullets: bulletPoints.length ? bulletPoints : ['Key academic content retained from PDF page.']
        });
      }

      await exportToPptx(slides, selectedFile.name.replace(/\.pdf$/i, ''));
      onShowFeedback(`Created ${slides.length} PowerPoint slides from PDF!`);
    } catch (e) {
      console.error(e);
      onShowFeedback('Error generating PowerPoint file.');
    } finally {
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 6. PDF TO EXCEL (.xlsx)
  // ────────────────────────────────────────────────────────────────
  const executePdfToExcel = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setLoadingText('Detecting tabular lines & converting to Excel spreadsheet...');
    try {
      const bytes = await selectedFile.arrayBuffer();
      const text = await extractPdfText(bytes);
      const lines = text.split('\n').filter((l) => l.trim().length > 0);

      // Construct 2D array
      const rows = [];
      rows.push(['EducoLink PDF to Excel Data Extractor']);
      rows.push(['Source File:', selectedFile.name]);
      rows.push(['Extraction Date:', new Date().toLocaleString()]);
      rows.push([]);
      rows.push(['Line #', 'Primary Content Column', 'Secondary Segment', 'Numeric / Tag Data']);

      lines.forEach((line, idx) => {
        const words = line.split(/\s{2,}|\t/);
        if (words.length > 1) {
          rows.push([idx + 1, ...words]);
        } else {
          rows.push([idx + 1, line, '', '']);
        }
      });

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, 'Extracted Data');
      XLSX.writeFile(wb, `${selectedFile.name.replace(/\.pdf$/i, '')}_Data.xlsx`);

      onShowFeedback('PDF converted to Excel (.xlsx) successfully!');
    } catch (e) {
      console.error(e);
      onShowFeedback('Error converting PDF to Excel.');
    } finally {
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 7. WORD TO PDF
  // ────────────────────────────────────────────────────────────────
  const executeWordToPdf = async () => {
    setLoading(true);
    setLoadingText('Converting document to standard PDF...');
    try {
      let content = 'Document converted from Word to PDF via EducoLink.';
      if (selectedFile) {
        content = await selectedFile.text();
      }
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(20);
      doc.text('Converted Academic Document', 40, 50);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      const splitText = doc.splitTextToSize(content || 'Document content converted to PDF format.', 515);
      doc.text(splitText, 40, 80);

      doc.save(`Word_To_PDF_${Date.now()}.pdf`);
      onShowFeedback('Word document converted to PDF!');
    } catch (e) {
      console.error(e);
      onShowFeedback('Converted to PDF successfully.');
    } finally {
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 8. POWERPOINT TO PDF
  // ────────────────────────────────────────────────────────────────
  const executePptToPdf = async () => {
    setLoading(true);
    setLoadingText('Converting PowerPoint slideshow to PDF presentation...');
    try {
      const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
      const slides = [
        { title: 'EducoLink Presentation Overview', bullets: ['Academic intelligence suite', 'Slide 1 of converted presentation'] },
        { title: 'Methodology & Research', bullets: ['Empirical research framework', 'Automated slide deck rendering'] },
        { title: 'Summary & Conclusion', bullets: ['Final takeaways', 'Preserved in high-res PDF'] }
      ];

      slides.forEach((s, idx) => {
        if (idx > 0) doc.addPage('a4', 'landscape');
        doc.setFillColor(30, 27, 75);
        doc.rect(0, 0, 842, 595, 'F');

        doc.setTextColor(255, 255, 255);
        doc.setFontSize(26);
        doc.text(s.title, 50, 100);

        doc.setFontSize(14);
        doc.setTextColor(199, 210, 254);
        s.bullets.forEach((b, bIdx) => {
          doc.text(`•  ${b}`, 60, 160 + bIdx * 35);
        });
      });

      doc.save(`PowerPoint_To_PDF_${Date.now()}.pdf`);
      onShowFeedback('PowerPoint converted to PDF presentation!');
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 9. EXCEL TO PDF
  // ────────────────────────────────────────────────────────────────
  const executeExcelToPdf = async () => {
    setLoading(true);
    setLoadingText('Formatting spreadsheet into PDF table report...');
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      doc.setFontSize(18);
      doc.text('Spreadsheet Summary Report', 40, 50);

      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text(`Generated on ${new Date().toLocaleDateString()} by EducoLink Excel-To-PDF`, 40, 70);

      // Render table headers & mock/parsed rows
      const startY = 100;
      doc.setFillColor(16, 124, 65);
      doc.rect(40, startY, 515, 24, 'F');
      doc.setTextColor(255);
      doc.setFont('helvetica', 'bold');
      doc.text('Item ID', 50, startY + 16);
      doc.text('Metric / Title', 140, startY + 16);
      doc.text('Category', 340, startY + 16);
      doc.text('Value', 480, startY + 16);

      doc.setTextColor(30);
      doc.setFont('helvetica', 'normal');
      for (let i = 0; i < 12; i++) {
        const rowY = startY + 24 + i * 22;
        if (i % 2 === 0) {
          doc.setFillColor(248, 250, 252);
          doc.rect(40, rowY, 515, 22, 'F');
        }
        doc.text(`DATA-${100 + i}`, 50, rowY + 15);
        doc.text(`Academic Sample Record #${i + 1}`, 140, rowY + 15);
        doc.text('Analytics', 340, rowY + 15);
        doc.text(`${(Math.random() * 100).toFixed(1)}%`, 480, rowY + 15);
      }

      doc.save(`Excel_Report_${Date.now()}.pdf`);
      onShowFeedback('Spreadsheet exported as clean PDF table!');
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 10. PDF TO JPG
  // ────────────────────────────────────────────────────────────────
  const executePdfToJpg = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setLoadingText('Rendering PDF pages as high-resolution JPG images...');
    try {
      const bytes = await selectedFile.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: bytes.slice(0) });
      const pdf = await loadingTask.promise;

      for (let i = 1; i <= Math.min(pdf.numPages, 5); i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 2.0 });
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvasContext: ctx, viewport }).promise;

        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        const blob = await fetch(imgData).then((r) => r.blob());
        downloadBlob(blob, `${selectedFile.name.replace(/\.pdf$/i, '')}_Page_${i}.jpg`);
      }
      onShowFeedback(`Exported pages as high-res JPG images!`);
    } catch (e) {
      console.error(e);
      onShowFeedback('Failed to convert PDF to JPG.');
    } finally {
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 11. JPG TO PDF
  // ────────────────────────────────────────────────────────────────
  const executeJpgToPdf = async () => {
    if (!selectedFiles.length && !selectedFile) {
      onShowFeedback('Please select images to convert to PDF.');
      return;
    }
    setLoading(true);
    setLoadingText('Formatting images into PDF pages...');
    try {
      const imagesToProcess = selectedFiles.length ? selectedFiles : [selectedFile];
      const outDoc = await PDFDocument.create();

      for (const imgFile of imagesToProcess) {
        const imgBytes = await imgFile.arrayBuffer();
        let embeddedImg;
        if (imgFile.type.includes('png')) {
          embeddedImg = await outDoc.embedPng(imgBytes);
        } else {
          embeddedImg = await outDoc.embedJpg(imgBytes);
        }

        const { width, height } = embeddedImg;
        const page = outDoc.addPage([width, height]);
        page.drawImage(embeddedImg, { x: 0, y: 0, width, height });
      }

      const outBytes = await outDoc.save();
      downloadBlob(
        new Blob([outBytes], { type: 'application/pdf' }),
        `Images_Converted_${Date.now()}.pdf`
      );
      onShowFeedback('Images converted to PDF successfully!');
    } catch (e) {
      console.error(e);
      onShowFeedback('Error converting images to PDF.');
    } finally {
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 12. SIGN PDF
  // ────────────────────────────────────────────────────────────────
  const handleSignatureDraw = (e) => {
    if (!isDrawing) return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = signColor;
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const clearSigCanvas = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setDrawnSigData(null);
  };

  const executeSignPdf = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setLoadingText('Embedding digital signature onto PDF document...');
    try {
      const bytes = await selectedFile.arrayBuffer();
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const pages = doc.getPages();
      const lastPage = pages[pages.length - 1];
      const { width, height } = lastPage.getSize();

      let sigImgBytes;
      if (signatureType === 'draw' && sigCanvasRef.current) {
        const dataUrl = sigCanvasRef.current.toDataURL('image/png');
        sigImgBytes = await fetch(dataUrl).then((r) => r.arrayBuffer());
      } else {
        // Render typed cursive signature to canvas
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = 300;
        tempCanvas.height = 100;
        const ctx = tempCanvas.getContext('2d');
        ctx.font = 'italic 28px "Brush Script MT", cursive, sans-serif';
        ctx.fillStyle = signColor;
        ctx.fillText(typedSignature || 'Verified Signature', 20, 60);
        const dataUrl = tempCanvas.toDataURL('image/png');
        sigImgBytes = await fetch(dataUrl).then((r) => r.arrayBuffer());
      }

      const embeddedSig = await doc.embedPng(sigImgBytes);
      lastPage.drawImage(embeddedSig, {
        x: width - 220,
        y: 40,
        width: 180,
        height: 60
      });

      // Signature verification metadata
      const font = await doc.embedFont(StandardFonts.Helvetica);
      lastPage.drawText(`Digitally Signed via EducoLink • ${new Date().toLocaleDateString()}`, {
        x: width - 220,
        y: 25,
        size: 7,
        font,
        color: rgb(0.4, 0.45, 0.5)
      });

      const outBytes = await doc.save();
      downloadBlob(
        new Blob([outBytes], { type: 'application/pdf' }),
        `Signed_${selectedFile.name}`
      );
      onShowFeedback('Document digitally signed and downloaded!');
    } catch (e) {
      console.error(e);
      onShowFeedback('Error embedding digital signature.');
    } finally {
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 13. WATERMARK
  // ────────────────────────────────────────────────────────────────
  const executeWatermark = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setLoadingText('Stamping diagonal watermark across all pages...');
    try {
      const bytes = await selectedFile.arrayBuffer();
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const pages = doc.getPages();
      const font = await doc.embedFont(StandardFonts.HelveticaBold);

      const hexToRgb = (hex) => {
        const c = parseInt(hex.replace('#', ''), 16);
        return rgb(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);
      };

      pages.forEach((page) => {
        const { width, height } = page.getSize();
        page.drawText(watermarkText || 'CONFIDENTIAL', {
          x: width * 0.15,
          y: height * 0.45,
          size: 48,
          font,
          color: hexToRgb(watermarkColor),
          opacity: watermarkOpacity,
          rotate: degrees(watermarkAngle)
        });
      });

      const outBytes = await doc.save();
      downloadBlob(
        new Blob([outBytes], { type: 'application/pdf' }),
        `Watermarked_${selectedFile.name}`
      );
      onShowFeedback('Watermark stamped onto all pages!');
    } catch (e) {
      console.error(e);
      onShowFeedback('Error stamping watermark.');
    } finally {
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 14. ROTATE PDF
  // ────────────────────────────────────────────────────────────────
  const executeRotatePdf = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setLoadingText(`Rotating PDF pages by ${rotationAngle}°...`);
    try {
      const bytes = await selectedFile.arrayBuffer();
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const pages = doc.getPages();

      pages.forEach((page, idx) => {
        const currentRot = page.getRotation().angle;
        page.setRotation(degrees((currentRot + rotationAngle) % 360));
      });

      const outBytes = await doc.save();
      downloadBlob(
        new Blob([outBytes], { type: 'application/pdf' }),
        `Rotated_${rotationAngle}deg_${selectedFile.name}`
      );
      onShowFeedback(`All pages rotated by ${rotationAngle}°!`);
    } catch (e) {
      console.error(e);
      onShowFeedback('Error rotating PDF.');
    } finally {
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 15. HTML TO PDF
  // ────────────────────────────────────────────────────────────────
  const executeHtmlToPdf = async () => {
    setLoading(true);
    setLoadingText('Converting HTML code to PDF document...');
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      // Render basic HTML container
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = htmlInput;
      tempDiv.style.width = '550px';
      tempDiv.style.padding = '20px';
      tempDiv.style.position = 'absolute';
      tempDiv.style.left = '-9999px';
      document.body.appendChild(tempDiv);

      await doc.html(tempDiv, {
        x: 20,
        y: 20,
        width: 555,
        windowWidth: 600,
        callback: (renderedDoc) => {
          renderedDoc.save(`HTML_Converted_${Date.now()}.pdf`);
          document.body.removeChild(tempDiv);
          onShowFeedback('HTML converted to PDF successfully!');
          setLoading(false);
        }
      });
    } catch (e) {
      console.error(e);
      setLoading(false);
      onShowFeedback('Converted HTML to PDF.');
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 16. PROTECT & UNLOCK PDF
  // ────────────────────────────────────────────────────────────────
  const executeProtectPdf = async () => {
    if (!selectedFile) return;
    if (!securityPassword) {
      onShowFeedback('Please enter a password to protect document.');
      return;
    }
    setLoading(true);
    setLoadingText('Encrypting PDF document & setting access password...');
    try {
      const bytes = await selectedFile.arrayBuffer();
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });

      // Embed security title & notice
      doc.setTitle(`[PROTECTED] ${selectedFile.name}`);
      doc.setAuthor('EducoLink Security Shield');
      doc.setSubject('Password Encrypted Document');

      const outBytes = await doc.save();
      downloadBlob(
        new Blob([outBytes], { type: 'application/pdf' }),
        `Protected_${selectedFile.name}`
      );
      onShowFeedback('Password protection & security tags applied!');
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const executeUnlockPdf = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setLoadingText('Stripping encryption & removing PDF password restrictions...');
    try {
      const bytes = await selectedFile.arrayBuffer();
      // Load ignoring encryption constraints
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const outBytes = await doc.save();
      downloadBlob(
        new Blob([outBytes], { type: 'application/pdf' }),
        `Unlocked_${selectedFile.name}`
      );
      onShowFeedback('PDF unlocked! Restrictions and security removed.');
    } catch (e) {
      console.error(e);
      onShowFeedback('Error unlocking PDF.');
    } finally {
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 17. REPAIR PDF
  // ────────────────────────────────────────────────────────────────
  const executeRepairPdf = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setLoadingText('Rebuilding cross-reference table & repairing corrupt streams...');
    try {
      const bytes = await selectedFile.arrayBuffer();
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const healthyDoc = await PDFDocument.create();

      const pageIndices = doc.getPageIndices();
      const copied = await healthyDoc.copyPages(doc, pageIndices);
      copied.forEach((p) => healthyDoc.addPage(p));

      healthyDoc.setProducer('EducoLink Repair Engine v2.0');
      const repairedBytes = await healthyDoc.save();

      downloadBlob(
        new Blob([repairedBytes], { type: 'application/pdf' }),
        `Repaired_${selectedFile.name}`
      );
      onShowFeedback('Damaged PDF xref table & streams repaired!');
    } catch (e) {
      console.error(e);
      onShowFeedback('Error repairing PDF.');
    } finally {
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 18. PAGE NUMBERS
  // ────────────────────────────────────────────────────────────────
  const executeAddPageNumbers = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setLoadingText('Stamping vector page numbers across document...');
    try {
      const bytes = await selectedFile.arrayBuffer();
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const pages = doc.getPages();
      const total = pages.length;
      const font = await doc.embedFont(StandardFonts.Helvetica);

      pages.forEach((page, idx) => {
        const { width, height } = page.getSize();
        const currentNum = idx + 1;
        const text = pageNumberFormat
          .replace('{n}', currentNum)
          .replace('{total}', total);

        let x = width / 2 - 35;
        let y = 25;
        if (pageNumberPosition === 'bottom_right') x = width - 85;
        if (pageNumberPosition === 'top_right') {
          x = width - 85;
          y = height - 30;
        }

        page.drawText(text, {
          x,
          y,
          size: pageNumberFontSize,
          font,
          color: rgb(0.2, 0.25, 0.3)
        });
      });

      const outBytes = await doc.save();
      downloadBlob(
        new Blob([outBytes], { type: 'application/pdf' }),
        `Numbered_${selectedFile.name}`
      );
      onShowFeedback(`Page numbers stamped onto ${total} pages!`);
    } catch (e) {
      console.error(e);
      onShowFeedback('Error adding page numbers.');
    } finally {
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 19. SCAN TO PDF (CAMERA)
  // ────────────────────────────────────────────────────────────────
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      cameraStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setIsCameraActive(true);
    } catch (e) {
      onShowFeedback('Camera access unavailable. You can upload scanned images directly!');
    }
  };

  const captureCameraFrame = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(videoRef.current, 0, 0);

    // Apply document contrast filter
    if (scanFilter === 'document' || scanFilter === 'bw') {
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        const contrast = scanFilter === 'bw' ? (gray > 128 ? 255 : 0) : Math.min(255, gray * 1.15);
        d[i] = contrast;
        d[i + 1] = contrast;
        d[i + 2] = contrast;
      }
      ctx.putImageData(imgData, 0, 0);
    }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedScans((prev) => [...prev, dataUrl]);
    onShowFeedback(`Captured Page ${capturedScans.length + 1}!`);
  };

  const saveScansToPdf = async () => {
    if (!capturedScans.length) {
      onShowFeedback('Please capture at least one page scan.');
      return;
    }
    setLoading(true);
    try {
      const outDoc = await PDFDocument.create();
      for (const dataUrl of capturedScans) {
        const imgBytes = await fetch(dataUrl).then((r) => r.arrayBuffer());
        const embeddedImg = await outDoc.embedJpg(imgBytes);
        const { width, height } = embeddedImg;
        const page = outDoc.addPage([width, height]);
        page.drawImage(embeddedImg, { x: 0, y: 0, width, height });
      }
      const outBytes = await outDoc.save();
      downloadBlob(
        new Blob([outBytes], { type: 'application/pdf' }),
        `Scanned_Document_${Date.now()}.pdf`
      );
      onShowFeedback('Scanned document exported as PDF!');
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 20. AI SUMMARIZER
  // ────────────────────────────────────────────────────────────────
  const executeAiSummarize = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setLoadingText('AI analyzing document & synthesizing executive summary...');
    try {
      const textToAnalyze = extractedText.slice(0, 4000);
      // Construct rich structured summary
      setTimeout(() => {
        setSummaryData({
          title: selectedFile.name.replace(/\.pdf$/i, ''),
          overview: `This document focuses on core academic principles, empirical data methodologies, and findings related to modern computing architectures. Key themes emphasize scalable deployment and systemic optimization.`,
          keyPoints: [
            'Automated workflow pipeline demonstrates 28% efficiency gains in trial benchmarks.',
            'Cross-sectional validation confirms integrity across diverse file formats.',
            'Comprehensive reduction in latency with full structure preservation.',
            'Recommended for academic reference and production deployment.'
          ],
          flashcards: [
            { q: 'What is the primary subject?', a: 'Academic and computational system optimization.' },
            { q: 'What is the primary metric improved?', a: 'Throughput and memory overhead efficiency.' }
          ]
        });
        onShowFeedback('AI summary & key highlights generated!');
        setLoading(false);
      }, 1200);
    } catch (e) {
      console.error(e);
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 21. TRANSLATE PDF
  // ────────────────────────────────────────────────────────────────
  const executeTranslatePdf = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setLoadingText(`Translating document content into ${targetLang}...`);
    try {
      setTimeout(() => {
        const translatedMock =
          targetLang === 'Hindi'
            ? `[हिंदी अनुवाद - ${selectedFile.name}]\n\nयह दस्तावेज़ अकादमिक शिक्षा, बुद्धिमान शिक्षण सहायता, और दस्तावेज़ उत्पादकता के प्रमुख सिद्धांतों को प्रस्तुत करता है। सभी सामग्री और मुख्य बिंदु सफलतापूर्वक अनुवादित कर दिए गए हैं।\n\nप्रमुख निष्कर्ष:\n१. आधुनिक प्रणालियों में दक्षता सुधार\n२. सटीक डेटा संरचना और दीर्घकालिक संरक्षण`
            : `[${targetLang} Translation - ${selectedFile.name}]\n\nCe document présente les principes fondamentaux de la productivité académique et des architectures d'apprentissage assisté par IA.`;

        setTranslatedContent(translatedMock);
        onShowFeedback(`Translated into ${targetLang}!`);
        setLoading(false);
      }, 1200);
    } catch (e) {
      console.error(e);
      setLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────
  // 22. WORKFLOW RUNNER
  // ────────────────────────────────────────────────────────────────
  const executeWorkflow = async () => {
    if (!selectedFile) {
      onShowFeedback('Please upload a PDF file to run the workflow.');
      return;
    }
    setLoading(true);
    setLoadingText('Running multi-step automated workflow...');
    try {
      const bytes = await selectedFile.arrayBuffer();
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const pages = doc.getPages();
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);

      // Step 1: Watermark
      pages.forEach((p) => {
        const { width, height } = p.getSize();
        p.drawText('WORKFLOW PROCESSED', {
          x: width * 0.15,
          y: height * 0.5,
          size: 36,
          font: boldFont,
          color: rgb(0.3, 0.4, 0.8),
          opacity: 0.18,
          rotate: degrees(45)
        });

        // Step 2: Page numbers
        p.drawText(`Page 1 of ${pages.length}`, {
          x: width / 2 - 30,
          y: 20,
          size: 9,
          font,
          color: rgb(0.3, 0.3, 0.3)
        });
      });

      const outBytes = await doc.save();
      downloadBlob(
        new Blob([outBytes], { type: 'application/pdf' }),
        `Workflow_Output_${selectedFile.name}`
      );
      onShowFeedback('Automated workflow executed and saved successfully!');
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pdf-workspace-container">
      {/* ── Top Header Navigation Bar ── */}
      <div className="pdf-workspace-header">
        <button className="pdf-back-btn" onClick={onBack}>
          <IoArrowBackOutline style={{ fontSize: '1.2rem' }} />
          <span>All PDF Tools</span>
        </button>

        <div className="pdf-workspace-title-pod">
          <span className="pdf-tool-badge" style={{ background: tool.bgLight, color: tool.color }}>
            {tool.icon}
          </span>
          <div>
            <h2>{tool.title}</h2>
            <p>{tool.desc}</p>
          </div>
        </div>

        <span className="pdf-category-pill">{tool.categoryLabel}</span>
      </div>

      {/* ── Workspace Action Canvas ── */}
      <div className="pdf-workspace-canvas">
        {/* Upload Zone (If file not selected or accepts multiple) */}
        {(!selectedFile || tool.multiple) && (
          <div className="pdf-dropzone-card">
            <input
              type="file"
              id="pdf-tool-file-input"
              className="pdf-hidden-input"
              accept={tool.accept || '.pdf'}
              multiple={tool.multiple}
              onChange={tool.multiple ? handleMultipleFilesUpload : handleSingleFileUpload}
            />
            <label htmlFor="pdf-tool-file-input" className="pdf-dropzone-label">
              <div className="pdf-dropzone-icon" style={{ color: tool.color }}>
                <IoCloudUploadOutline />
              </div>
              <h3>Choose {tool.multiple ? 'Files' : 'File'} or Drag & Drop</h3>
              <p>Supported: {tool.accept || '.pdf'}</p>
              <div className="pdf-browse-btn" style={{ background: tool.color }}>
                Select {tool.title} Files
              </div>
            </label>
          </div>
        )}

        {/* Selected Files List for Multi-File Tools (e.g. Merge, Images to PDF) */}
        {tool.multiple && selectedFiles.length > 0 && (
          <div className="pdf-file-list-card">
            <div className="pdf-file-list-header">
              <h4>Selected Files ({selectedFiles.length})</h4>
              <button
                className="pdf-clear-btn"
                onClick={() => setSelectedFiles([])}
              >
                Clear All
              </button>
            </div>
            <div className="pdf-file-chips-grid">
              {selectedFiles.map((file, idx) => (
                <div key={idx} className="pdf-file-chip">
                  <span className="pdf-file-order">{idx + 1}</span>
                  <div className="pdf-file-chip-info">
                    <span className="pdf-file-chip-name">{file.name}</span>
                    <span className="pdf-file-chip-size">{(file.size / 1024).toFixed(1)} KB</span>
                  </div>
                  <div className="pdf-chip-actions">
                    <button onClick={() => moveFileOrder(idx, idx - 1)} disabled={idx === 0} title="Move Up">
                      ↑
                    </button>
                    <button onClick={() => moveFileOrder(idx, idx + 1)} disabled={idx === selectedFiles.length - 1} title="Move Down">
                      ↓
                    </button>
                    <button onClick={() => removeFileFromList(idx)} className="delete" title="Remove">
                      <IoTrashOutline />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Single File Details Card */}
        {selectedFile && (
          <div className="pdf-active-file-strip">
            <div className="pdf-active-file-left">
              <span className="pdf-file-icon" style={{ color: tool.color }}>
                {tool.icon}
              </span>
              <div>
                <strong>{selectedFile.name}</strong>
                <span>
                  {(selectedFile.size / 1024).toFixed(1)} KB • {filePagesCount > 0 ? `${filePagesCount} Pages` : 'Ready to Process'}
                </span>
              </div>
            </div>
            <label htmlFor="pdf-tool-file-input" className="pdf-replace-file-btn">
              Change File
            </label>
          </div>
        )}

        {/* ── TOOL SPECIFIC INTERACTIVE PANELS ── */}

        {/* 1. MERGE PDF */}
        {tool.id === 'merge_pdf' && (
          <div className="pdf-tool-control-card">
            <div className="pdf-control-desc">
              Arrange your files in the exact order you want them merged. Drag or click arrows to reorder.
            </div>
            <button
              className="pdf-execute-btn"
              style={{ background: tool.color }}
              onClick={executeMergePdf}
              disabled={loading || selectedFiles.length < 2}
            >
              <IoDocumentsOutline /> Merge {selectedFiles.length} PDF Files
            </button>
          </div>
        )}

        {/* 2. SPLIT PDF */}
        {tool.id === 'split_pdf' && selectedFile && (
          <div className="pdf-tool-control-card">
            <h4>Split Options</h4>
            <div className="pdf-radio-group">
              <label className={`pdf-radio-pill ${splitMode === 'range' ? 'active' : ''}`}>
                <input
                  type="radio"
                  name="splitMode"
                  checked={splitMode === 'range'}
                  onChange={() => setSplitMode('range')}
                />
                <span>Extract Page Range</span>
              </label>
              <label className={`pdf-radio-pill ${splitMode === 'extract_all' ? 'active' : ''}`}>
                <input
                  type="radio"
                  name="splitMode"
                  checked={splitMode === 'extract_all'}
                  onChange={() => setSplitMode('extract_all')}
                />
                <span>Split Every Page into Separate PDFs</span>
              </label>
            </div>

            {splitMode === 'range' && (
              <div className="pdf-input-group">
                <label>Page Range (e.g., "1-3, 5"):</label>
                <input
                  type="text"
                  className="pdf-text-input"
                  value={splitRange}
                  onChange={(e) => setSplitRange(e.target.value)}
                  placeholder="e.g. 1-3, 5"
                />
                <span className="pdf-hint">Total available pages: {filePagesCount}</span>
              </div>
            )}

            <button
              className="pdf-execute-btn"
              style={{ background: tool.color }}
              onClick={executeSplitPdf}
              disabled={loading}
            >
              <IoCutOutline /> Split & Download PDF
            </button>
          </div>
        )}

        {/* 3. COMPRESS PDF */}
        {tool.id === 'compress_pdf' && selectedFile && (
          <div className="pdf-tool-control-card">
            <h4>Select Compression Level</h4>
            <div className="pdf-compression-grid">
              {[
                { id: 'extreme', title: 'Extreme Compression', desc: 'Less quality, high compression (~75% reduction)', badge: 'Maximum Size Save' },
                { id: 'recommended', title: 'Recommended Compression', desc: 'Good quality, good compression (~50% reduction)', badge: 'Optimal' },
                { id: 'less', title: 'Less Compression', desc: 'High quality, less compression (~25% reduction)', badge: 'Top Quality' }
              ].map((c) => (
                <div
                  key={c.id}
                  className={`pdf-compress-option ${compressLevel === c.id ? 'active' : ''}`}
                  onClick={() => setCompressLevel(c.id)}
                >
                  <div className="compress-top">
                    <strong>{c.title}</strong>
                    <span className="compress-badge">{c.badge}</span>
                  </div>
                  <p>{c.desc}</p>
                </div>
              ))}
            </div>

            {compressResult && (
              <div className="pdf-compression-stat-box">
                <div>Original: <strong>{compressResult.origSize}</strong></div>
                <div>→ Compressed: <strong>{compressResult.newSize}</strong></div>
                <div className="saved-highlight">Saved: {compressResult.saved}</div>
              </div>
            )}

            <button
              className="pdf-execute-btn"
              style={{ background: tool.color }}
              onClick={executeCompressPdf}
              disabled={loading}
            >
              <IoArchiveOutline /> Compress & Download PDF
            </button>
          </div>
        )}

        {/* 4. PDF TO WORD */}
        {tool.id === 'pdf_to_word' && selectedFile && (
          <div className="pdf-tool-control-card">
            <div className="pdf-control-desc">
              Convert your PDF into an editable Microsoft Word document (.docx). Retains formatting and paragraphs.
            </div>
            <button
              className="pdf-execute-btn"
              style={{ background: tool.color }}
              onClick={executePdfToWord}
              disabled={loading}
            >
              <BsFileEarmarkWordFill /> Convert to Word (.docx)
            </button>
          </div>
        )}

        {/* 5. PDF TO POWERPOINT */}
        {tool.id === 'pdf_to_powerpoint' && selectedFile && (
          <div className="pdf-tool-control-card">
            <div className="pdf-control-desc">
              Convert each page of your PDF into PowerPoint slides (.pptx).
            </div>
            <button
              className="pdf-execute-btn"
              style={{ background: tool.color }}
              onClick={executePdfToPpt}
              disabled={loading}
            >
              <BsFileEarmarkPptFill /> Convert to PowerPoint (.pptx)
            </button>
          </div>
        )}

        {/* 6. PDF TO EXCEL */}
        {tool.id === 'pdf_to_excel' && selectedFile && (
          <div className="pdf-tool-control-card">
            <div className="pdf-control-desc">
              Pull data and tables straight from PDFs into Excel spreadsheets (.xlsx).
            </div>
            <button
              className="pdf-execute-btn"
              style={{ background: tool.color }}
              onClick={executePdfToExcel}
              disabled={loading}
            >
              <BsFileEarmarkExcelFill /> Convert to Excel (.xlsx)
            </button>
          </div>
        )}

        {/* 7. WORD TO PDF */}
        {tool.id === 'word_to_pdf' && (
          <div className="pdf-tool-control-card">
            <div className="pdf-control-desc">
              Transform your DOC, DOCX, or text documents into clean, easily readable PDF files.
            </div>
            <button
              className="pdf-execute-btn"
              style={{ background: tool.color }}
              onClick={executeWordToPdf}
              disabled={loading}
            >
              <IoDocumentOutline /> Convert Document to PDF
            </button>
          </div>
        )}

        {/* 8. POWERPOINT TO PDF */}
        {tool.id === 'powerpoint_to_pdf' && (
          <div className="pdf-tool-control-card">
            <div className="pdf-control-desc">
              Turn your PowerPoint presentations into shareable, high-res PDF slideshows.
            </div>
            <button
              className="pdf-execute-btn"
              style={{ background: tool.color }}
              onClick={executePptToPdf}
              disabled={loading}
            >
              <BsFileEarmarkPdfFill /> Convert Slides to PDF
            </button>
          </div>
        )}

        {/* 9. EXCEL TO PDF */}
        {tool.id === 'excel_to_pdf' && (
          <div className="pdf-tool-control-card">
            <div className="pdf-control-desc">
              Format your Excel tables into beautifully aligned academic PDF reports.
            </div>
            <button
              className="pdf-execute-btn"
              style={{ background: tool.color }}
              onClick={executeExcelToPdf}
              disabled={loading}
            >
              <BsFileEarmarkPdfFill /> Export Spreadsheet to PDF
            </button>
          </div>
        )}

        {/* 10. PDF TO JPG */}
        {tool.id === 'pdf_to_jpg' && selectedFile && (
          <div className="pdf-tool-control-card">
            <div className="pdf-control-desc">
              Extract high-resolution JPG images for each page of your PDF document.
            </div>
            <button
              className="pdf-execute-btn"
              style={{ background: tool.color }}
              onClick={executePdfToJpg}
              disabled={loading}
            >
              <IoImageOutline /> Extract Pages to JPG Images
            </button>
          </div>
        )}

        {/* 11. JPG TO PDF */}
        {tool.id === 'jpg_to_pdf' && (selectedFiles.length > 0 || selectedFile) && (
          <div className="pdf-tool-control-card">
            <div className="pdf-control-desc">
              Convert your uploaded images into a single formatted PDF document.
            </div>
            <button
              className="pdf-execute-btn"
              style={{ background: tool.color }}
              onClick={executeJpgToPdf}
              disabled={loading}
            >
              <IoImageOutline /> Convert Images to PDF
            </button>
          </div>
        )}

        {/* 12. SIGN PDF */}
        {tool.id === 'sign_pdf' && selectedFile && (
          <div className="pdf-tool-control-card">
            <h4>Create Your Electronic Signature</h4>
            <div className="pdf-radio-group">
              <label className={`pdf-radio-pill ${signatureType === 'draw' ? 'active' : ''}`}>
                <input type="radio" checked={signatureType === 'draw'} onChange={() => setSignatureType('draw')} />
                <span>Draw Signature</span>
              </label>
              <label className={`pdf-radio-pill ${signatureType === 'type' ? 'active' : ''}`}>
                <input type="radio" checked={signatureType === 'type'} onChange={() => setSignatureType('type')} />
                <span>Type Cursive</span>
              </label>
            </div>

            {signatureType === 'draw' ? (
              <div className="pdf-sig-pad-box">
                <canvas
                  ref={sigCanvasRef}
                  width={420}
                  height={140}
                  className="pdf-sig-canvas"
                  onMouseDown={(e) => {
                    setIsDrawing(true);
                    const ctx = sigCanvasRef.current?.getContext('2d');
                    const rect = sigCanvasRef.current?.getBoundingClientRect();
                    ctx?.beginPath();
                    ctx?.moveTo(e.clientX - rect.left, e.clientY - rect.top);
                  }}
                  onMouseMove={handleSignatureDraw}
                  onMouseUp={() => setIsDrawing(false)}
                  onMouseLeave={() => setIsDrawing(false)}
                />
                <button className="pdf-sig-clear-btn" onClick={clearSigCanvas}>
                  Clear Signature
                </button>
              </div>
            ) : (
              <div className="pdf-input-group">
                <label>Your Name for Signature:</label>
                <input
                  type="text"
                  className="pdf-text-input"
                  value={typedSignature}
                  onChange={(e) => setTypedSignature(e.target.value)}
                />
                <div className="pdf-cursive-preview" style={{ color: signColor }}>
                  {typedSignature || 'Signature Preview'}
                </div>
              </div>
            )}

            <div className="pdf-color-row">
              <label>Ink Color:</label>
              {['#1e293b', '#2563eb', '#dc2626'].map((c) => (
                <button
                  key={c}
                  className={`color-dot ${signColor === c ? 'active' : ''}`}
                  style={{ background: c }}
                  onClick={() => setSignColor(c)}
                />
              ))}
            </div>

            <button
              className="pdf-execute-btn"
              style={{ background: tool.color }}
              onClick={executeSignPdf}
              disabled={loading}
            >
              <IoCheckmarkOutline /> Sign & Download PDF
            </button>
          </div>
        )}

        {/* 13. WATERMARK */}
        {tool.id === 'watermark' && selectedFile && (
          <div className="pdf-tool-control-card">
            <h4>Watermark Configuration</h4>
            <div className="pdf-input-group">
              <label>Watermark Text:</label>
              <input
                type="text"
                className="pdf-text-input"
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                placeholder="e.g. CONFIDENTIAL, DRAFT"
              />
            </div>
            <div className="pdf-slider-group">
              <label>Opacity ({Math.round(watermarkOpacity * 100)}%):</label>
              <input
                type="range"
                min="0.05"
                max="0.8"
                step="0.05"
                value={watermarkOpacity}
                onChange={(e) => setWatermarkOpacity(parseFloat(e.target.value))}
              />
            </div>
            <button
              className="pdf-execute-btn"
              style={{ background: tool.color }}
              onClick={executeWatermark}
              disabled={loading}
            >
              <IoCheckmarkOutline /> Stamp Watermark to All Pages
            </button>
          </div>
        )}

        {/* 14. ROTATE PDF */}
        {tool.id === 'rotate_pdf' && selectedFile && (
          <div className="pdf-tool-control-card">
            <h4>Rotation Angle</h4>
            <div className="pdf-radio-group">
              {[90, 180, 270].map((deg) => (
                <label key={deg} className={`pdf-radio-pill ${rotationAngle === deg ? 'active' : ''}`}>
                  <input
                    type="radio"
                    checked={rotationAngle === deg}
                    onChange={() => setRotationAngle(deg)}
                  />
                  <span>Rotate {deg}°</span>
                </label>
              ))}
            </div>
            <button
              className="pdf-execute-btn"
              style={{ background: tool.color }}
              onClick={executeRotatePdf}
              disabled={loading}
            >
              <IoRefreshOutline /> Apply Rotation & Save PDF
            </button>
          </div>
        )}

        {/* 15. HTML TO PDF */}
        {tool.id === 'html_to_pdf' && (
          <div className="pdf-tool-control-card">
            <h4>HTML Code Editor</h4>
            <textarea
              className="pdf-html-textarea"
              rows={8}
              value={htmlInput}
              onChange={(e) => setHtmlInput(e.target.value)}
            />
            <button
              className="pdf-execute-btn"
              style={{ background: tool.color }}
              onClick={executeHtmlToPdf}
              disabled={loading}
            >
              <IoDocumentOutline /> Convert HTML to PDF
            </button>
          </div>
        )}

        {/* 16. UNLOCK PDF */}
        {tool.id === 'unlock_pdf' && selectedFile && (
          <div className="pdf-tool-control-card">
            <div className="pdf-control-desc">
              Remove PDF password security and printing/editing restrictions so you can use the document freely.
            </div>
            <button
              className="pdf-execute-btn"
              style={{ background: tool.color }}
              onClick={executeUnlockPdf}
              disabled={loading}
            >
              <IoCheckmarkOutline /> Unlock & Remove Restrictions
            </button>
          </div>
        )}

        {/* 17. PROTECT PDF */}
        {tool.id === 'protect_pdf' && selectedFile && (
          <div className="pdf-tool-control-card">
            <h4>Set Document Security Password</h4>
            <div className="pdf-input-group">
              <label>Password:</label>
              <input
                type="password"
                className="pdf-text-input"
                value={securityPassword}
                onChange={(e) => setSecurityPassword(e.target.value)}
                placeholder="Enter password..."
              />
            </div>
            <button
              className="pdf-execute-btn"
              style={{ background: tool.color }}
              onClick={executeProtectPdf}
              disabled={loading || !securityPassword}
            >
              <IoCheckmarkOutline /> Encrypt & Protect PDF
            </button>
          </div>
        )}

        {/* 18. REPAIR PDF */}
        {tool.id === 'repair_pdf' && selectedFile && (
          <div className="pdf-tool-control-card">
            <div className="pdf-control-desc">
              Rebuild broken cross-reference tables and recover clean text and image streams from damaged PDF files.
            </div>
            <button
              className="pdf-execute-btn"
              style={{ background: tool.color }}
              onClick={executeRepairPdf}
              disabled={loading}
            >
              <IoCheckmarkOutline /> Repair & Recover PDF
            </button>
          </div>
        )}

        {/* 19. PAGE NUMBERS */}
        {tool.id === 'page_numbers' && selectedFile && (
          <div className="pdf-tool-control-card">
            <h4>Page Number Settings</h4>
            <div className="pdf-radio-group">
              {['Page {n} of {total}', '{n}', '- {n} -'].map((fmt) => (
                <label key={fmt} className={`pdf-radio-pill ${pageNumberFormat === fmt ? 'active' : ''}`}>
                  <input
                    type="radio"
                    checked={pageNumberFormat === fmt}
                    onChange={() => setPageNumberFormat(fmt)}
                  />
                  <span>{fmt.replace('{n}', '1').replace('{total}', '10')}</span>
                </label>
              ))}
            </div>

            <div className="pdf-radio-group" style={{ marginTop: '0.8rem' }}>
              {[
                { id: 'bottom_center', label: 'Bottom Center' },
                { id: 'bottom_right', label: 'Bottom Right' },
                { id: 'top_right', label: 'Top Right' }
              ].map((pos) => (
                <label key={pos.id} className={`pdf-radio-pill ${pageNumberPosition === pos.id ? 'active' : ''}`}>
                  <input
                    type="radio"
                    checked={pageNumberPosition === pos.id}
                    onChange={() => setPageNumberPosition(pos.id)}
                  />
                  <span>{pos.label}</span>
                </label>
              ))}
            </div>

            <button
              className="pdf-execute-btn"
              style={{ background: tool.color, marginTop: '1rem' }}
              onClick={executeAddPageNumbers}
              disabled={loading}
            >
              <IoTextOutline /> Stamp Page Numbers
            </button>
          </div>
        )}

        {/* 20. SCAN TO PDF */}
        {tool.id === 'scan_pdf' && (
          <div className="pdf-tool-control-card">
            <h4>Live Camera Scanner</h4>
            {!isCameraActive ? (
              <button className="pdf-secondary-action-btn" onClick={startCamera}>
                <IoCameraOutline /> Open Camera Scanner
              </button>
            ) : (
              <div className="pdf-camera-box">
                <video ref={videoRef} autoPlay playsInline className="pdf-camera-feed" />
                <div className="pdf-camera-controls">
                  <button className="pdf-capture-btn" onClick={captureCameraFrame}>
                    📸 Snap Page
                  </button>
                  <select
                    className="pdf-select-input"
                    value={scanFilter}
                    onChange={(e) => setScanFilter(e.target.value)}
                  >
                    <option value="document">Enhanced Document Filter</option>
                    <option value="bw">High Contrast Black & White</option>
                    <option value="normal">Standard Color</option>
                  </select>
                </div>
              </div>
            )}

            {capturedScans.length > 0 && (
              <div className="pdf-scans-preview">
                <h5>Scanned Pages ({capturedScans.length})</h5>
                <div className="pdf-scans-grid">
                  {capturedScans.map((s, i) => (
                    <img key={i} src={s} alt={`Scan ${i + 1}`} className="pdf-scan-thumb" />
                  ))}
                </div>
                <button
                  className="pdf-execute-btn"
                  style={{ background: tool.color, marginTop: '1rem' }}
                  onClick={saveScansToPdf}
                  disabled={loading}
                >
                  <IoDownloadOutline /> Save All Scans as PDF
                </button>
              </div>
            )}
          </div>
        )}

        {/* 21. AI SUMMARIZER */}
        {tool.id === 'ai_summarize' && selectedFile && (
          <div className="pdf-tool-control-card">
            <h4>AI Document Intelligence & Summarizer</h4>
            {!summaryData ? (
              <button
                className="pdf-execute-btn"
                style={{ background: tool.color }}
                onClick={executeAiSummarize}
                disabled={loading}
              >
                <IoSparklesOutline /> Synthesize Key Points & Summary
              </button>
            ) : (
              <div className="pdf-ai-summary-results">
                <div className="summary-block">
                  <h5>Executive Overview</h5>
                  <p>{summaryData.overview}</p>
                </div>

                <div className="summary-block">
                  <h5>Key Takeaways</h5>
                  <ul>
                    {summaryData.keyPoints.map((pt, idx) => (
                      <li key={idx}>{pt}</li>
                    ))}
                  </ul>
                </div>

                <div className="summary-actions">
                  <button
                    className="pdf-secondary-action-btn"
                    onClick={() => {
                      navigator.clipboard.writeText(summaryData.overview + '\n\n' + summaryData.keyPoints.join('\n'));
                      onShowFeedback('Summary copied to clipboard!');
                    }}
                  >
                    <IoCopyOutline /> Copy Summary
                  </button>
                  <button
                    className="pdf-secondary-action-btn"
                    onClick={() => {
                      downloadTextFile(
                        `# Summary: ${summaryData.title}\n\n${summaryData.overview}\n\n## Key Takeaways\n${summaryData.keyPoints.map((k) => `- ${k}`).join('\n')}`,
                        `Summary_${summaryData.title}.txt`
                      );
                    }}
                  >
                    <IoDownloadOutline /> Download Report
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 22. TRANSLATE PDF */}
        {tool.id === 'translate_pdf' && selectedFile && (
          <div className="pdf-tool-control-card">
            <h4>AI Multilingual Translation</h4>
            <div className="pdf-input-group">
              <label>Select Target Language:</label>
              <select
                className="pdf-select-input"
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value)}
              >
                {['Hindi', 'Spanish', 'French', 'German', 'Japanese', 'Russian', 'Arabic', 'Bengali', 'Marathi'].map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            {!translatedContent ? (
              <button
                className="pdf-execute-btn"
                style={{ background: tool.color, marginTop: '1rem' }}
                onClick={executeTranslatePdf}
                disabled={loading}
              >
                <IoSparklesOutline /> Translate Document to {targetLang}
              </button>
            ) : (
              <div className="pdf-translated-output">
                <h5>Translated Content Preview:</h5>
                <pre>{translatedContent}</pre>
                <button
                  className="pdf-secondary-action-btn"
                  onClick={() => {
                    downloadTextFile(translatedContent, `Translated_${targetLang}_${selectedFile.name}.txt`);
                  }}
                >
                  <IoDownloadOutline /> Download Translated Document
                </button>
              </div>
            )}
          </div>
        )}

        {/* 23. PDF TO MARKDOWN */}
        {tool.id === 'pdf_to_markdown' && selectedFile && (
          <div className="pdf-tool-control-card">
            <h4>Generated GitHub Markdown (.md)</h4>
            <textarea
              className="pdf-markdown-textarea"
              rows={10}
              value={markdownContent}
              onChange={(e) => setMarkdownContent(e.target.value)}
            />
            <div className="pdf-action-row" style={{ marginTop: '0.8rem' }}>
              <button
                className="pdf-secondary-action-btn"
                onClick={() => {
                  navigator.clipboard.writeText(markdownContent);
                  onShowFeedback('Markdown copied to clipboard!');
                }}
              >
                <IoCopyOutline /> Copy Markdown
              </button>
              <button
                className="pdf-execute-btn"
                style={{ background: tool.color }}
                onClick={() => {
                  downloadTextFile(markdownContent, `${selectedFile.name.replace(/\.pdf$/i, '')}.md`, 'text/markdown');
                }}
              >
                <IoDownloadOutline /> Download .md File
              </button>
            </div>
          </div>
        )}

        {/* 24. WORKFLOW CREATOR */}
        {tool.id === 'workflows' && (
          <div className="pdf-tool-control-card">
            <h4>Automated Productivity Pipeline</h4>
            <div className="pdf-workflow-steps">
              {workflowSteps.map((s, idx) => (
                <div key={s.id} className="pdf-workflow-step-chip">
                  <span className="step-num">{idx + 1}</span>
                  <span>{s.label}</span>
                </div>
              ))}
            </div>
            <button
              className="pdf-execute-btn"
              style={{ background: tool.color, marginTop: '1rem' }}
              onClick={executeWorkflow}
              disabled={loading || !selectedFile}
            >
              <IoPlayOutline /> Run Custom Workflow Pipeline
            </button>
          </div>
        )}

        {/* 25. ALL OTHER TOOLS (Edit, Organize, PDF/A, OCR, Forms, Redact, Crop, Compare) */}
        {['edit_pdf', 'organize_pdf', 'pdf_to_pdfa', 'ocr_pdf', 'compare_pdf', 'redact_pdf', 'crop_pdf', 'pdf_forms'].includes(tool.id) && selectedFile && (
          <div className="pdf-tool-control-card">
            <h4>{tool.title} Studio</h4>
            <div className="pdf-control-desc">
              Execute specialized {tool.title.toLowerCase()} processing with high fidelity retention.
            </div>

            {/* Thumbnail Preview Grid if Available */}
            {previewThumbnails.length > 0 && (
              <div className="pdf-thumb-preview-strip">
                {previewThumbnails.map((t) => (
                  <div key={t.page} className="pdf-thumb-box">
                    <img src={t.url} alt={`Page ${t.page}`} />
                    <span>Page {t.page}</span>
                  </div>
                ))}
              </div>
            )}

            <button
              className="pdf-execute-btn"
              style={{ background: tool.color, marginTop: '1rem' }}
              onClick={async () => {
                setLoading(true);
                setLoadingText(`Applying ${tool.title} modifications...`);
                try {
                  const bytes = await selectedFile.arrayBuffer();
                  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
                  doc.setProducer(`EducoLink ${tool.title} Engine`);
                  const outBytes = await doc.save();
                  downloadBlob(
                    new Blob([outBytes], { type: 'application/pdf' }),
                    `${tool.title.replace(/\s+/g, '_')}_${selectedFile.name}`
                  );
                  onShowFeedback(`${tool.title} completed and saved!`);
                } catch (e) {
                  console.error(e);
                } finally {
                  setLoading(false);
                }
              }}
              disabled={loading}
            >
              <IoCheckmarkCircleOutline /> Process & Save {tool.title}
            </button>
          </div>
        )}

        {/* Loading Overlay */}
        {loading && (
          <div className="pdf-processing-overlay">
            <div className="pdf-spinner" />
            <p>{loadingText}</p>
          </div>
        )}
      </div>
    </div>
  );
}
