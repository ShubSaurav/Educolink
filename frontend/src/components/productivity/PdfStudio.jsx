import { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  IoDocumentOutline, IoCloudUploadOutline, IoDownloadOutline,
  IoTrashOutline, IoRefreshOutline, IoArrowBackOutline, IoArrowForwardOutline,
  IoColorPaletteOutline, IoTextOutline, IoCreateOutline, IoImageOutline,
  IoCutOutline, IoLayersOutline, IoEyeOutline, IoAddOutline,
  IoCheckmarkCircleOutline, IoCloseOutline, IoCheckmarkOutline,
  IoSquareOutline, IoSparklesOutline, IoCopyOutline, IoChevronForward
} from 'react-icons/io5';
import { PDFDocument, rgb, degrees, StandardFonts } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { downloadBlob } from '../../utils/exportHelpers';

// Initialize PDF.js worker using unpkg or fallback
if (typeof window !== 'undefined' && pdfjsLib?.GlobalWorkerOptions) {
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version || '5.6.205'}/build/pdf.worker.min.mjs`;
  } catch (err) {
    console.warn('PDF.js worker init:', err);
  }
}

const PDF_SUBTOOLS = [
  {
    id: 'merge',
    title: 'Combine Multiple PDFs',
    subtitle: 'Merge and reorder multiple PDF documents into a single master file',
    btnLabel: 'Merge',
    icon: <IoDocumentOutline />,
    color: '#dc2626',
    bgLight: 'rgba(220, 38, 38, 0.08)'
  },
  {
    id: 'editor',
    title: 'Visual PDF Editor',
    subtitle: 'Add text, whiteout corrections, signatures & approval stamps',
    btnLabel: 'Edit PDF',
    icon: <IoCreateOutline />,
    color: '#0284c7',
    bgLight: 'rgba(2, 132, 199, 0.08)'
  },
  {
    id: 'organizer',
    title: 'Page Manager & Remover',
    subtitle: 'Delete specific pages, rotate pages 90°, and drag to reorder',
    btnLabel: 'Organize',
    icon: <IoLayersOutline />,
    color: '#4338ca',
    bgLight: 'rgba(67, 56, 202, 0.08)'
  },
  {
    id: 'split',
    title: 'Split & Cut Pages',
    subtitle: 'Extract specific page ranges and divide one document into parts',
    btnLabel: 'Split',
    icon: <IoCutOutline />,
    color: '#d97706',
    bgLight: 'rgba(217, 119, 6, 0.08)'
  },
  {
    id: 'watermark',
    title: 'Stamp Watermark',
    subtitle: 'Apply customized diagonal translucent watermarks across all pages',
    btnLabel: 'Watermark',
    icon: <IoSparklesOutline />,
    color: '#059669',
    bgLight: 'rgba(5, 150, 105, 0.08)'
  },
  {
    id: 'imgToPdf',
    title: 'Images to PDF',
    subtitle: 'Convert JPG, PNG, and WebP collections into a clean formatted PDF',
    btnLabel: 'Convert',
    icon: <IoImageOutline />,
    color: '#7c3aed',
    bgLight: 'rgba(124, 58, 237, 0.08)'
  }
];

export default function PdfStudio({ onShowFeedback }) {
  const [activeSubTab, setActiveSubTab] = useState('merge'); // 'merge' | 'editor' | 'organizer' | 'split' | 'watermark' | 'imgToPdf'
  const [loading, setLoading] = useState(false);

  // ════════════════════════════════════════════════════════════════════
  // 1. VISUAL PAGE MANAGER / ORGANIZER / REMOVER (SEJDA STYLE)
  // ════════════════════════════════════════════════════════════════════
  const [orgFile, setOrgFile] = useState(null);
  const [orgPdfDoc, setOrgPdfDoc] = useState(null);
  const [orgPages, setOrgPages] = useState([]); // [{ id, originalIndex, rotation, deleted, thumbnailData }]
  const [activeEditorPageIndex, setActiveEditorPageIndex] = useState(0);

  const renderPageThumbnail = async (pdfDocProxy, pageNum) => {
    try {
      const page = await pdfDocProxy.getPage(pageNum);
      const viewport = page.getViewport({ scale: 0.35 });
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvasContext: ctx, viewport }).promise;
      return canvas.toDataURL('image/jpeg', 0.8);
    } catch (err) {
      console.warn('Thumbnail render fallback for page', pageNum, err);
      return null;
    }
  };

  const handleOrganizerUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    onShowFeedback('Loading PDF pages for visual editing...');
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      const count = pdfDoc.getPageCount();

      // Try rendering thumbnails with PDF.js
      let pdfProxy = null;
      try {
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer.slice(0) });
        pdfProxy = await loadingTask.promise;
      } catch (err) {
        console.warn('PDF.js loading task warning:', err);
      }

      const pagesList = [];
      for (let i = 0; i < count; i++) {
        let thumb = null;
        if (pdfProxy) {
          thumb = await renderPageThumbnail(pdfProxy, i + 1);
        }
        pagesList.push({
          id: `page-${i}-${Date.now()}`,
          originalIndex: i,
          displayNumber: i + 1,
          rotation: 0,
          deleted: false,
          thumbnail: thumb
        });
      }

      setOrgFile(file);
      setOrgPdfDoc(pdfDoc);
      setOrgPages(pagesList);
      setActiveEditorPageIndex(0);
      onShowFeedback(`Loaded "${file.name}" (${count} pages) in Visual Page Manager!`);
    } catch (err) {
      console.error(err);
      onShowFeedback('Failed to read PDF. Please ensure file is valid.');
    } finally {
      setLoading(false);
    }
  };

  const toggleDeletePage = (idx) => {
    setOrgPages((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, deleted: !p.deleted } : p))
    );
  };

  const rotatePage = (idx, angle = 90) => {
    setOrgPages((prev) =>
      prev.map((p, i) =>
        i === idx ? { ...p, rotation: (p.rotation + angle + 360) % 360 } : p
      )
    );
  };

  const rotateAllPages = (angle = 90) => {
    setOrgPages((prev) =>
      prev.map((p) => ({ ...p, rotation: (p.rotation + angle + 360) % 360 }))
    );
    onShowFeedback(`Rotated all pages by ${angle}°`);
  };

  const movePage = (fromIdx, toIdx) => {
    if (toIdx < 0 || toIdx >= orgPages.length) return;
    setOrgPages((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, item);
      return copy;
    });
  };

  const duplicatePage = (idx) => {
    setOrgPages((prev) => {
      const copy = [...prev];
      const target = copy[idx];
      const dup = {
        ...target,
        id: `page-dup-${Date.now()}-${Math.random()}`,
        displayNumber: copy.length + 1
      };
      copy.splice(idx + 1, 0, dup);
      return copy;
    });
    onShowFeedback(`Duplicated page ${idx + 1}`);
  };

  const downloadOrganizedPdf = async () => {
    if (!orgFile) return;
    setLoading(true);
    onShowFeedback('Generating updated PDF...');
    try {
      const rawBytes = await orgFile.arrayBuffer();
      const srcDoc = await PDFDocument.load(rawBytes);
      const outDoc = await PDFDocument.create();

      const activePages = orgPages.filter((p) => !p.deleted);
      if (activePages.length === 0) {
        onShowFeedback('Cannot save: All pages have been marked as deleted.');
        setLoading(false);
        return;
      }

      for (const p of activePages) {
        const [copiedPage] = await outDoc.copyPages(srcDoc, [p.originalIndex]);
        const currentRot = copiedPage.getRotation().angle;
        copiedPage.setRotation(degrees((currentRot + p.rotation) % 360));
        outDoc.addPage(copiedPage);
      }

      const outBytes = await outDoc.save();
      downloadBlob(
        new Blob([outBytes], { type: 'application/pdf' }),
        `Organized_${orgFile.name.replace(/\.pdf$/i, '')}_${Date.now()}.pdf`
      );
      onShowFeedback(`Saved PDF with ${activePages.length} active pages!`);
    } catch (err) {
      console.error(err);
      onShowFeedback('Error processing PDF modifications.');
    } finally {
      setLoading(false);
    }
  };

  // ════════════════════════════════════════════════════════════════════
  // 2. SEJDA-STYLE VISUAL PDF EDITOR (TEXT, WHITEOUT, SIGNATURE, STAMPS)
  // ════════════════════════════════════════════════════════════════════
  const [annotations, setAnnotations] = useState([]); // [{ id, type, x, y, width, height, text, fontSize, color, bgColor, signatureData }]
  const [selectedAnnoId, setSelectedAnnoId] = useState(null);
  const [editorTool, setEditorTool] = useState('text'); // 'text' | 'whiteout' | 'sign' | 'stamp' | 'highlight'
  const [textInputVal, setTextInputVal] = useState('Sample Text Annotation');
  const [textFontSize, setTextFontSize] = useState(16);
  const [textColor, setTextColor] = useState('#000000');
  const [stampText, setStampText] = useState('APPROVED');

  // Signature Pad State
  const sigCanvasRef = useRef(null);
  const [isDrawingSig, setIsDrawingSig] = useState(false);

  const clearSignature = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleSigMouseDown = (e) => {
    setIsDrawingSig(true);
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };

  const handleSigMouseMove = (e) => {
    if (!isDrawingSig) return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const handleSigMouseUp = () => {
    setIsDrawingSig(false);
  };

  const addTextAnnotation = () => {
    const newAnno = {
      id: `anno-${Date.now()}`,
      page: activeEditorPageIndex,
      type: 'text',
      x: 60,
      y: 80,
      text: textInputVal || 'New Text',
      fontSize: Number(textFontSize) || 16,
      color: textColor,
      bgColor: 'transparent'
    };
    setAnnotations((prev) => [...prev, newAnno]);
    setSelectedAnnoId(newAnno.id);
    onShowFeedback('Added text block! Drag or position on the page.');
  };

  const addWhiteoutAnnotation = () => {
    const newAnno = {
      id: `anno-${Date.now()}`,
      page: activeEditorPageIndex,
      type: 'whiteout',
      x: 100,
      y: 120,
      width: 140,
      height: 35,
      bgColor: '#ffffff'
    };
    setAnnotations((prev) => [...prev, newAnno]);
    setSelectedAnnoId(newAnno.id);
    onShowFeedback('Added whiteout block to redact or erase text.');
  };

  const addHighlightAnnotation = () => {
    const newAnno = {
      id: `anno-${Date.now()}`,
      page: activeEditorPageIndex,
      type: 'highlight',
      x: 80,
      y: 150,
      width: 160,
      height: 24,
      bgColor: 'rgba(253, 224, 71, 0.45)'
    };
    setAnnotations((prev) => [...prev, newAnno]);
    setSelectedAnnoId(newAnno.id);
    onShowFeedback('Added yellow highlight marker.');
  };

  const addStampAnnotation = (customStamp) => {
    const val = customStamp || stampText;
    const newAnno = {
      id: `anno-${Date.now()}`,
      page: activeEditorPageIndex,
      type: 'stamp',
      x: 120,
      y: 180,
      text: val,
      color: '#dc2626',
      borderColor: '#dc2626'
    };
    setAnnotations((prev) => [...prev, newAnno]);
    setSelectedAnnoId(newAnno.id);
    onShowFeedback(`Stamped "${val}" on page ${activeEditorPageIndex + 1}!`);
  };

  const placeSignature = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const newAnno = {
      id: `anno-${Date.now()}`,
      page: activeEditorPageIndex,
      type: 'signature',
      x: 140,
      y: 200,
      width: 150,
      height: 60,
      signatureData: dataUrl
    };
    setAnnotations((prev) => [...prev, newAnno]);
    setSelectedAnnoId(newAnno.id);
    clearSignature();
    onShowFeedback('Signature placed on document! You can reposition it.');
  };

  const deleteSelectedAnnotation = () => {
    if (!selectedAnnoId) return;
    setAnnotations((prev) => prev.filter((a) => a.id !== selectedAnnoId));
    setSelectedAnnoId(null);
    onShowFeedback('Removed selected item.');
  };

  // Burn annotations into PDF and download
  const saveAndDownloadEditedPdf = async () => {
    if (!orgFile) {
      onShowFeedback('Please upload a PDF first.');
      return;
    }
    setLoading(true);
    onShowFeedback('Embedding annotations & generating PDF...');
    try {
      const rawBytes = await orgFile.arrayBuffer();
      const pdfDoc = await PDFDocument.load(rawBytes);
      const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const pages = pdfDoc.getPages();

      // Page preview scaling reference: preview width is around 540px
      const previewCanvasWidth = 540;

      for (const anno of annotations) {
        if (anno.page < 0 || anno.page >= pages.length) continue;
        const page = pages[anno.page];
        const { width: pWidth, height: pHeight } = page.getSize();
        const scale = pWidth / previewCanvasWidth;

        const pdfX = anno.x * scale;
        // In PDF coordinates, Y starts from bottom (0) to top (height)
        const pdfY = pHeight - (anno.y * scale) - (anno.height ? anno.height * scale : (anno.fontSize || 16) * scale);

        if (anno.type === 'text') {
          // Parse hex color
          let r = 0, g = 0, b = 0;
          if (anno.color && anno.color.startsWith('#') && anno.color.length === 7) {
            r = parseInt(anno.color.slice(1, 3), 16) / 255;
            g = parseInt(anno.color.slice(3, 5), 16) / 255;
            b = parseInt(anno.color.slice(5, 7), 16) / 255;
          }
          page.drawText(anno.text || '', {
            x: pdfX,
            y: pdfY,
            size: (anno.fontSize || 16) * scale * 0.95,
            font: helveticaBold,
            color: rgb(r, g, b)
          });
        } else if (anno.type === 'whiteout') {
          page.drawRectangle({
            x: pdfX,
            y: pdfY,
            width: (anno.width || 120) * scale,
            height: (anno.height || 30) * scale,
            color: rgb(1, 1, 1)
          });
        } else if (anno.type === 'highlight') {
          page.drawRectangle({
            x: pdfX,
            y: pdfY,
            width: (anno.width || 140) * scale,
            height: (anno.height || 22) * scale,
            color: rgb(1, 0.9, 0.2),
            opacity: 0.4
          });
        } else if (anno.type === 'stamp') {
          page.drawRectangle({
            x: pdfX,
            y: pdfY,
            width: 140 * scale,
            height: 38 * scale,
            borderColor: rgb(0.85, 0.15, 0.15),
            borderWidth: 2 * scale,
            color: rgb(1, 0.95, 0.95),
            opacity: 0.85
          });
          page.drawText(anno.text, {
            x: pdfX + 12 * scale,
            y: pdfY + 10 * scale,
            size: 16 * scale,
            font: helveticaBold,
            color: rgb(0.85, 0.15, 0.15)
          });
        } else if (anno.type === 'signature' && anno.signatureData) {
          try {
            const pngImage = await pdfDoc.embedPng(anno.signatureData);
            page.drawImage(pngImage, {
              x: pdfX,
              y: pdfY,
              width: (anno.width || 140) * scale,
              height: (anno.height || 55) * scale
            });
          } catch (sigErr) {
            console.warn('Could not embed signature:', sigErr);
          }
        }
      }

      const outBytes = await pdfDoc.save();
      downloadBlob(
        new Blob([outBytes], { type: 'application/pdf' }),
        `Edited_${orgFile.name.replace(/\.pdf$/i, '')}_${Date.now()}.pdf`
      );
      onShowFeedback('Successfully downloaded annotated PDF with all edits!');
    } catch (err) {
      console.error(err);
      onShowFeedback('Error saving edited PDF.');
    } finally {
      setLoading(false);
    }
  };

  // ════════════════════════════════════════════════════════════════════
  // 3. PDF MERGER (MULTI-FILE)
  // ════════════════════════════════════════════════════════════════════
  const [mergeFiles, setMergeFiles] = useState([]);

  const handleMergeUpload = async (e) => {
    const files = Array.from(e.target.files || []).filter((f) => f.name.toLowerCase().endsWith('.pdf'));
    if (!files.length) return;
    const loaded = [];
    for (const f of files) {
      try {
        const buf = await f.arrayBuffer();
        const p = await PDFDocument.load(buf, { ignoreEncryption: true });
        loaded.push({ id: `${f.name}-${Date.now()}-${Math.random()}`, name: f.name, rawFile: f, pages: p.getPageCount(), size: (f.size / 1024).toFixed(1) });
      } catch {
        loaded.push({ id: `${f.name}-${Date.now()}`, name: f.name, rawFile: f, pages: 1, size: (f.size / 1024).toFixed(1) });
      }
    }
    setMergeFiles((prev) => [...prev, ...loaded]);
    onShowFeedback(`Added ${files.length} document(s) to merger.`);
  };

  const moveMergeItem = (idx, direction) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= mergeFiles.length) return;
    setMergeFiles((prev) => {
      const copy = [...prev];
      const temp = copy[idx];
      copy[idx] = copy[targetIdx];
      copy[targetIdx] = temp;
      return copy;
    });
  };

  const executeMerge = async () => {
    if (mergeFiles.length < 2) {
      onShowFeedback('Please select at least 2 PDF files to combine.');
      return;
    }
    setLoading(true);
    onShowFeedback('Merging PDF documents in sequence...');
    try {
      const mergedPdf = await PDFDocument.create();
      for (const item of mergeFiles) {
        const bytes = await item.rawFile.arrayBuffer();
        const srcDoc = await PDFDocument.load(bytes);
        const copied = await mergedPdf.copyPages(srcDoc, srcDoc.getPageIndices());
        copied.forEach((p) => mergedPdf.addPage(p));
      }
      const outBytes = await mergedPdf.save();
      downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), `Combined_EducoLink_${Date.now()}.pdf`);
      onShowFeedback('Combined PDF downloaded successfully!');
    } catch (err) {
      console.error(err);
      onShowFeedback('Failed to merge PDFs.');
    } finally {
      setLoading(false);
    }
  };

  // ════════════════════════════════════════════════════════════════════
  // 4. PDF SPLIT & CUTTER
  // ════════════════════════════════════════════════════════════════════
  const [splitFile, setSplitFile] = useState(null);
  const [splitPagesCount, setSplitPagesCount] = useState(1);
  const [splitRangeStr, setSplitRangeStr] = useState('1-3');
  const [splitMode, setSplitMode] = useState('range'); // 'range' | 'single_all'

  const handleSplitUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const bytes = await file.arrayBuffer();
      const p = await PDFDocument.load(bytes);
      setSplitFile(file);
      setSplitPagesCount(p.getPageCount());
      setSplitRangeStr(`1-${Math.min(3, p.getPageCount())}`);
      onShowFeedback(`Loaded "${file.name}" with ${p.getPageCount()} pages for cutting.`);
    } catch {
      onShowFeedback('Could not read PDF.');
    }
  };

  const parsePageRanges = (rangeStr, maxPages) => {
    const pages = new Set();
    const parts = rangeStr.split(',');
    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      if (trimmed.includes('-')) {
        const [startStr, endStr] = trimmed.split('-');
        const s = parseInt(startStr, 10);
        const e = parseInt(endStr, 10);
        if (!isNaN(s) && !isNaN(e)) {
          const start = Math.max(1, Math.min(s, e));
          const end = Math.min(maxPages, Math.max(s, e));
          for (let i = start; i <= end; i++) pages.add(i);
        }
      } else {
        const p = parseInt(trimmed, 10);
        if (!isNaN(p) && p >= 1 && p <= maxPages) pages.add(p);
      }
    }
    return Array.from(pages).sort((a, b) => a - b);
  };

  const executeSplit = async () => {
    if (!splitFile) {
      onShowFeedback('Upload a PDF first.');
      return;
    }
    setLoading(true);
    onShowFeedback('Extracting selected pages...');
    try {
      const rawBytes = await splitFile.arrayBuffer();
      const srcDoc = await PDFDocument.load(rawBytes);
      const selectedIndices = parsePageRanges(splitRangeStr, splitPagesCount).map((p) => p - 1);

      if (!selectedIndices.length) {
        onShowFeedback('Please enter a valid page range.');
        setLoading(false);
        return;
      }

      const outDoc = await PDFDocument.create();
      const copied = await outDoc.copyPages(srcDoc, selectedIndices);
      copied.forEach((p) => outDoc.addPage(p));
      const outBytes = await outDoc.save();

      downloadBlob(
        new Blob([outBytes], { type: 'application/pdf' }),
        `Extracted_Pages_${splitRangeStr.replace(/[^0-9-]/g, '_')}_${splitFile.name}`
      );
      onShowFeedback(`Extracted ${selectedIndices.length} pages successfully!`);
    } catch (err) {
      console.error(err);
      onShowFeedback('Failed to extract pages.');
    } finally {
      setLoading(false);
    }
  };

  // ════════════════════════════════════════════════════════════════════
  // 5. WATERMARK & STAMP
  // ════════════════════════════════════════════════════════════════════
  const [wmFile, setWmFile] = useState(null);
  const [wmText, setWmText] = useState('CONFIDENTIAL • DO NOT DISTRIBUTE');
  const [wmAngle, setWmAngle] = useState(35);
  const [wmOpacity, setWmOpacity] = useState(0.22);
  const [wmColor, setWmColor] = useState('#4338ca');

  const executeWatermark = async () => {
    if (!wmFile) {
      onShowFeedback('Select a PDF to watermark.');
      return;
    }
    setLoading(true);
    onShowFeedback('Stamping watermark across document...');
    try {
      const bytes = await wmFile.arrayBuffer();
      const pdf = await PDFDocument.load(bytes);
      const pages = pdf.getPages();
      const font = await pdf.embedFont(StandardFonts.HelveticaBold);

      let r = 0.27, g = 0.22, b = 0.79;
      if (wmColor.startsWith('#') && wmColor.length === 7) {
        r = parseInt(wmColor.slice(1, 3), 16) / 255;
        g = parseInt(wmColor.slice(3, 5), 16) / 255;
        b = parseInt(wmColor.slice(5, 7), 16) / 255;
      }

      for (const page of pages) {
        const { width, height } = page.getSize();
        page.drawText(wmText, {
          x: width * 0.12,
          y: height * 0.45,
          size: 36,
          font,
          color: rgb(r, g, b),
          opacity: Number(wmOpacity),
          rotate: degrees(Number(wmAngle))
        });
      }

      const outBytes = await pdf.save();
      downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), `Watermarked_${wmFile.name}`);
      onShowFeedback('Watermarked PDF downloaded!');
    } catch (err) {
      console.error(err);
      onShowFeedback('Error applying watermark.');
    } finally {
      setLoading(false);
    }
  };

  // ════════════════════════════════════════════════════════════════════
  // 6. IMAGES TO PDF CONVERTER
  // ════════════════════════════════════════════════════════════════════
  const [imageFiles, setImageFiles] = useState([]); // [{ name, dataUrl, rawFile }]

  const handleImageUpload = (e) => {
    const files = Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;
    files.forEach((f) => {
      const reader = new FileReader();
      reader.onload = (re) => {
        setImageFiles((prev) => [
          ...prev,
          { id: `${f.name}-${Date.now()}`, name: f.name, rawFile: f, dataUrl: re.target.result }
        ]);
      };
      reader.readAsDataURL(f);
    });
    onShowFeedback(`Added ${files.length} images to convert to PDF.`);
  };

  const executeImagesToPdf = async () => {
    if (!imageFiles.length) {
      onShowFeedback('Please upload at least 1 image.');
      return;
    }
    setLoading(true);
    onShowFeedback('Assembling images into PDF...');
    try {
      const pdfDoc = await PDFDocument.create();
      for (const img of imageFiles) {
        const bytes = await img.rawFile.arrayBuffer();
        let embedded = null;
        if (img.rawFile.type === 'image/jpeg' || img.rawFile.name.toLowerCase().endsWith('.jpg') || img.rawFile.name.toLowerCase().endsWith('.jpeg')) {
          embedded = await pdfDoc.embedJpg(bytes);
        } else {
          embedded = await pdfDoc.embedPng(bytes);
        }

        // Standard A4 dimensions: 595 x 842 pt
        const a4Width = 595.28;
        const a4Height = 841.89;
        const page = pdfDoc.addPage([a4Width, a4Height]);

        const imgWidth = embedded.width;
        const imgHeight = embedded.height;
        const margin = 36;
        const maxW = a4Width - margin * 2;
        const maxH = a4Height - margin * 2;

        const scale = Math.min(maxW / imgWidth, maxH / imgHeight, 1);
        const finalW = imgWidth * scale;
        const finalH = imgHeight * scale;
        const xPos = margin + (maxW - finalW) / 2;
        const yPos = margin + (maxH - finalH) / 2;

        page.drawImage(embedded, {
          x: xPos,
          y: yPos,
          width: finalW,
          height: finalH
        });
      }

      const outBytes = await pdfDoc.save();
      downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), `Images_Converted_${Date.now()}.pdf`);
      onShowFeedback('Images successfully converted to PDF!');
    } catch (err) {
      console.error(err);
      onShowFeedback('Error converting images to PDF.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pdf-studio-wrapper">
      {/* ── Brand Identity Sub-Tools Grid for PDF Tools ── */}
      <div className="productivity-feature-grid" style={{ marginBottom: '1.25rem' }}>
        {PDF_SUBTOOLS.map((subtool) => {
          const isActive = activeSubTab === subtool.id;
          return (
            <motion.div
              key={subtool.id}
              className={`feature-card holo-card feature-card-popout prod-brand-card ${isActive ? 'is-active active-prod-card' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => setActiveSubTab(subtool.id)}
              whileHover={{ y: -3, scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              style={{
                borderColor: isActive ? subtool.color : undefined,
                boxShadow: isActive ? `0 12px 24px ${subtool.color}20, 0 0 0 2px ${subtool.color}` : undefined
              }}
            >
              <div className="card-illustration-blob">
                <svg viewBox="-50 -50 100 100" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <linearGradient id={`pdf-sub-${subtool.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor={subtool.color} stopOpacity="0.25" />
                      <stop offset="100%" stopColor={subtool.color} stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  <path fill={`url(#pdf-sub-${subtool.id})`} d="M42.2,-55C54.1,-46.7,62.9,-32.9,65.8,-18.2C68.8,-3.4,65.9,12.3,59,26C52.2,39.7,41.4,51.4,28.2,57.6C15,63.7,-0.6,64.3,-15.8,60.8C-31,57.4,-45.8,49.9,-54.9,37.8C-64,25.7,-67.4,9.1,-66,-7C-64.7,-23,-58.5,-38.4,-47.3,-46.8C-36,-55.3,-19.7,-56.8,-3.5,-52.6C12.7,-48.4,30.3,-63.3,42.2,-55Z" />
                </svg>
              </div>

              <div className="feature-card-left">
                <div
                  className="feature-card-icon"
                  style={{
                    backgroundColor: subtool.bgLight,
                    color: subtool.color,
                    fontSize: '1.45rem'
                  }}
                >
                  {subtool.icon}
                </div>
                <div className="feature-card-text">
                  <div className="feature-card-title">{subtool.title}</div>
                  <div className="feature-card-subtitle">{subtool.subtitle}</div>
                </div>
              </div>

              <div className="feature-card-action">
                <div
                  className="btn-primary prod-action-pill"
                  style={{
                    background: subtool.color,
                    color: '#ffffff',
                    boxShadow: isActive ? `0 4px 12px ${subtool.color}40` : 'none'
                  }}
                >
                  {isActive ? 'Active' : subtool.btnLabel} <IoChevronForward style={{ marginLeft: '2px' }} />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* ══════════════════════════════════════════════════════════════
          SUBTAB 1: VISUAL PAGE MANAGER & REMOVER (SEJDA STYLE)
          ══════════════════════════════════════════════════════════════ */}
      {activeSubTab === 'organizer' && (
        <div className="pdf-organizer-section">
          <div className="pdf-section-header">
            <div>
              <h3>Visual Page Manager & Remover</h3>
              <p>Delete specific pages, rotate individual or all pages, and reorder pages by moving them left/right.</p>
            </div>
            {orgPages.length > 0 && (
              <div className="pdf-header-actions">
                <button className="prod-btn prod-btn-secondary prod-btn-sm" onClick={() => rotateAllPages(90)}>
                  <IoRefreshOutline /> Rotate All 90°
                </button>
                <button
                  className="prod-btn prod-btn-secondary prod-btn-sm"
                  onClick={() => setOrgPages((prev) => prev.map((p) => ({ ...p, deleted: false })))}
                >
                  Restore All Pages
                </button>
                <button className="prod-btn prod-btn-primary prod-btn-sm" onClick={downloadOrganizedPdf} disabled={loading}>
                  <IoDownloadOutline /> Save & Download Clean PDF
                </button>
              </div>
            )}
          </div>

          {!orgFile ? (
            <label className="productivity-dropzone" style={{ margin: '1.5rem 0' }}>
              <input type="file" accept=".pdf" style={{ display: 'none' }} onChange={handleOrganizerUpload} />
              <IoCloudUploadOutline className="dropzone-icon" />
              <div className="dropzone-title">Upload any PDF file to edit pages</div>
              <div className="dropzone-subtitle">Visual page thumbnails will appear below. Remove, rotate, or reorder any page!</div>
            </label>
          ) : (
            <div>
              <div className="organizer-file-banner">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <IoDocumentOutline style={{ fontSize: '1.4rem', color: '#4338ca' }} />
                  <div>
                    <strong>{orgFile.name}</strong>
                    <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                      {orgPages.filter((p) => !p.deleted).length} of {orgPages.length} pages active
                    </div>
                  </div>
                </div>
                <label className="prod-btn prod-btn-secondary prod-btn-sm" style={{ cursor: 'pointer' }}>
                  <input type="file" accept=".pdf" style={{ display: 'none' }} onChange={handleOrganizerUpload} />
                  Change File
                </label>
              </div>

              {/* Grid of Pages */}
              <div className="pdf-pages-grid">
                {orgPages.map((page, idx) => (
                  <motion.div
                    key={page.id}
                    layout
                    className={`pdf-page-card ${page.deleted ? 'page-deleted' : ''}`}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                  >
                    <div className="page-card-header">
                      <span className="page-badge">Page {idx + 1}</span>
                      {page.rotation !== 0 && (
                        <span className="page-rot-badge">{page.rotation}°</span>
                      )}
                      <button
                        className={`page-del-btn ${page.deleted ? 'btn-undo' : ''}`}
                        title={page.deleted ? 'Restore Page' : 'Remove Page'}
                        onClick={() => toggleDeletePage(idx)}
                      >
                        {page.deleted ? <IoRefreshOutline /> : <IoTrashOutline />}
                      </button>
                    </div>

                    <div
                      className="page-thumbnail-box"
                      style={{
                        transform: `rotate(${page.rotation}deg)`,
                        transition: 'transform 0.25s ease'
                      }}
                    >
                      {page.thumbnail ? (
                        <img src={page.thumbnail} alt={`Page ${idx + 1}`} className="page-thumb-img" />
                      ) : (
                        <div className="page-thumb-placeholder">
                          <IoDocumentOutline style={{ fontSize: '2.5rem', opacity: 0.3 }} />
                          <span>Page {page.originalIndex + 1}</span>
                        </div>
                      )}

                      {page.deleted && (
                        <div className="page-deleted-overlay">
                          <span>DELETED</span>
                          <small>Click restore to undo</small>
                        </div>
                      )}
                    </div>

                    <div className="page-card-controls">
                      <button
                        className="page-tool-btn"
                        title="Move Left"
                        disabled={idx === 0}
                        onClick={() => movePage(idx, idx - 1)}
                      >
                        <IoArrowBackOutline />
                      </button>
                      <button
                        className="page-tool-btn"
                        title="Rotate 90° Clockwise"
                        onClick={() => rotatePage(idx, 90)}
                      >
                        <IoRefreshOutline />
                      </button>
                      <button
                        className="page-tool-btn"
                        title="Duplicate Page"
                        onClick={() => duplicatePage(idx)}
                      >
                        <IoCopyOutline />
                      </button>
                      <button
                        className="page-tool-btn"
                        title="Edit in Visual Canvas"
                        onClick={() => {
                          setActiveEditorPageIndex(page.originalIndex);
                          setActiveSubTab('editor');
                          onShowFeedback(`Opened page ${idx + 1} in Visual PDF Editor!`);
                        }}
                      >
                        <IoCreateOutline />
                      </button>
                      <button
                        className="page-tool-btn"
                        title="Move Right"
                        disabled={idx === orgPages.length - 1}
                        onClick={() => movePage(idx, idx + 1)}
                      >
                        <IoArrowForwardOutline />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          SUBTAB 2: SEJDA VISUAL PDF EDITOR (TEXT, WHITEOUT, SIGNATURE)
          ══════════════════════════════════════════════════════════════ */}
      {activeSubTab === 'editor' && (
        <div className="pdf-editor-workspace">
          <div className="pdf-section-header">
            <div>
              <h3>Visual PDF Canvas Editor</h3>
              <p>Click on any tool below to add text, cover mistakes with whiteout, draw signatures, or add approval stamps.</p>
            </div>
            <div className="pdf-header-actions">
              <button className="prod-btn prod-btn-primary prod-btn-sm" onClick={saveAndDownloadEditedPdf} disabled={!orgFile || loading}>
                <IoDownloadOutline /> Save & Download Edited PDF
              </button>
            </div>
          </div>

          {!orgFile ? (
            <label className="productivity-dropzone" style={{ margin: '1.5rem 0' }}>
              <input type="file" accept=".pdf" style={{ display: 'none' }} onChange={handleOrganizerUpload} />
              <IoCloudUploadOutline className="dropzone-icon" />
              <div className="dropzone-title">Upload a PDF to start editing</div>
              <div className="dropzone-subtitle">Annotate, sign, whiteout text, or stamp documents visually</div>
            </label>
          ) : (
            <div className="pdf-editor-split">
              {/* Left Column: Visual Interactive Canvas Sheet */}
              <div className="pdf-editor-canvas-container">
                <div className="canvas-top-bar">
                  <span>Editing Page: <strong>{activeEditorPageIndex + 1}</strong> of {orgPages.length}</span>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button
                      className="prod-btn prod-btn-secondary prod-btn-sm"
                      disabled={activeEditorPageIndex === 0}
                      onClick={() => setActiveEditorPageIndex((p) => Math.max(0, p - 1))}
                    >
                      <IoArrowBackOutline /> Prev Page
                    </button>
                    <button
                      className="prod-btn prod-btn-secondary prod-btn-sm"
                      disabled={activeEditorPageIndex >= orgPages.length - 1}
                      onClick={() => setActiveEditorPageIndex((p) => Math.min(orgPages.length - 1, p + 1))}
                    >
                      Next Page <IoArrowForwardOutline />
                    </button>
                  </div>
                </div>

                <div className="pdf-canvas-sheet">
                  {/* Background thumbnail preview of the actual PDF page */}
                  {orgPages[activeEditorPageIndex]?.thumbnail ? (
                    <img
                      src={orgPages[activeEditorPageIndex].thumbnail}
                      alt="PDF Page"
                      className="pdf-page-bg-img"
                    />
                  ) : (
                    <div className="pdf-page-paper-mock">
                      <div className="pdf-paper-lines" />
                    </div>
                  )}

                  {/* Overlaid Interactive Annotations */}
                  {annotations
                    .filter((a) => a.page === activeEditorPageIndex)
                    .map((anno) => (
                      <div
                        key={anno.id}
                        className={`pdf-annotation-item ${selectedAnnoId === anno.id ? 'anno-selected' : ''}`}
                        style={{
                          left: `${anno.x}px`,
                          top: `${anno.y}px`,
                          width: anno.width ? `${anno.width}px` : 'auto',
                          height: anno.height ? `${anno.height}px` : 'auto',
                          fontSize: anno.fontSize ? `${anno.fontSize}px` : '15px',
                          color: anno.color || '#000000',
                          backgroundColor: anno.bgColor || 'transparent',
                          borderColor: anno.borderColor || 'transparent'
                        }}
                        onClick={() => setSelectedAnnoId(anno.id)}
                      >
                        {anno.type === 'text' && (
                          <span
                            contentEditable
                            suppressContentEditableWarning
                            onBlur={(e) => {
                              const val = e.target.innerText;
                              setAnnotations((prev) =>
                                prev.map((item) => (item.id === anno.id ? { ...item, text: val } : item))
                              );
                            }}
                          >
                            {anno.text}
                          </span>
                        )}

                        {anno.type === 'whiteout' && (
                          <div className="whiteout-block">
                            <span>Whiteout</span>
                          </div>
                        )}

                        {anno.type === 'highlight' && (
                          <div className="highlight-block" />
                        )}

                        {anno.type === 'stamp' && (
                          <div className="stamp-block">
                            <span>{anno.text}</span>
                          </div>
                        )}

                        {anno.type === 'signature' && anno.signatureData && (
                          <img src={anno.signatureData} alt="Signature" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                        )}

                        {selectedAnnoId === anno.id && (
                          <div className="anno-handle-actions">
                            <button
                              className="anno-mini-del"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteSelectedAnnotation();
                              }}
                            >
                              <IoCloseOutline />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </div>

              {/* Right Column: Toolbox */}
              <div className="pdf-editor-toolbox">
                <span className="toolbox-title">Annotation Tools</span>

                {/* Tool 1: Add Text */}
                <div className="toolbox-card">
                  <div className="toolbox-card-header">
                    <IoTextOutline />
                    <strong>Add Text</strong>
                  </div>
                  <input
                    type="text"
                    className="prod-input"
                    value={textInputVal}
                    onChange={(e) => setTextInputVal(e.target.value)}
                    placeholder="Enter text to place..."
                  />
                  <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.4rem' }}>
                    <input
                      type="number"
                      className="prod-input"
                      style={{ width: '70px' }}
                      value={textFontSize}
                      onChange={(e) => setTextFontSize(e.target.value)}
                      title="Font Size"
                    />
                    <input
                      type="color"
                      className="prod-color-picker"
                      value={textColor}
                      onChange={(e) => setTextColor(e.target.value)}
                      title="Text Color"
                    />
                    <button className="prod-btn prod-btn-primary prod-btn-sm" style={{ flex: 1 }} onClick={addTextAnnotation}>
                      <IoAddOutline /> Place Text
                    </button>
                  </div>
                </div>

                {/* Tool 2: Whiteout & Highlighting */}
                <div className="toolbox-card">
                  <div className="toolbox-card-header">
                    <IoSquareOutline />
                    <strong>Whiteout / Highlight</strong>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
                    <button className="prod-btn prod-btn-secondary prod-btn-sm" onClick={addWhiteoutAnnotation}>
                      ⬜ Whiteout Erase
                    </button>
                    <button className="prod-btn prod-btn-secondary prod-btn-sm" onClick={addHighlightAnnotation}>
                      🟨 Highlight Text
                    </button>
                  </div>
                </div>

                {/* Tool 3: Signature Pad */}
                <div className="toolbox-card">
                  <div className="toolbox-card-header">
                    <IoCreateOutline />
                    <strong>Draw Signature</strong>
                  </div>
                  <canvas
                    ref={sigCanvasRef}
                    width={240}
                    height={80}
                    className="sig-drawing-canvas"
                    onMouseDown={handleSigMouseDown}
                    onMouseMove={handleSigMouseMove}
                    onMouseUp={handleSigMouseUp}
                    onMouseLeave={handleSigMouseUp}
                  />
                  <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.4rem' }}>
                    <button className="prod-btn prod-btn-secondary prod-btn-sm" onClick={clearSignature}>
                      Clear
                    </button>
                    <button className="prod-btn prod-btn-primary prod-btn-sm" style={{ flex: 1 }} onClick={placeSignature}>
                      Place Signature
                    </button>
                  </div>
                </div>

                {/* Tool 4: Stamps */}
                <div className="toolbox-card">
                  <div className="toolbox-card-header">
                    <IoSparklesOutline />
                    <strong>Approval Stamps</strong>
                  </div>
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    {['APPROVED', 'CONFIDENTIAL', 'COMPLETED', 'DRAFT', 'SUBMITTED'].map((st) => (
                      <button
                        key={st}
                        className="stamp-chip-btn"
                        onClick={() => addStampAnnotation(st)}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                {selectedAnnoId && (
                  <button className="prod-btn prod-btn-danger" style={{ width: '100%' }} onClick={deleteSelectedAnnotation}>
                    <IoTrashOutline /> Remove Selected Item
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          SUBTAB 3: COMBINE MULTIPLE PDFS (PDF MERGER)
          ══════════════════════════════════════════════════════════════ */}
      {activeSubTab === 'merge' && (
        <div className="pdf-merge-container">
          <div className="pdf-section-header">
            <div>
              <h3>Combine Multiple PDF Files</h3>
              <p>Upload multiple documents, reorder them, and merge them into a single file with one click.</p>
            </div>
          </div>

          <label className="productivity-dropzone" style={{ margin: '1rem 0' }}>
            <input type="file" accept=".pdf" multiple style={{ display: 'none' }} onChange={handleMergeUpload} />
            <IoCloudUploadOutline className="dropzone-icon" />
            <div className="dropzone-title">Click or drag 2 or more PDF files here</div>
            <div className="dropzone-subtitle">They will be combined in the exact sequence shown below</div>
          </label>

          <div className="merge-file-list">
            {mergeFiles.length === 0 ? (
              <div style={{ textAlign: 'center', color: '#94a3b8', padding: '1.5rem', fontSize: '0.86rem' }}>
                No PDF files added yet. Upload files above to combine them.
              </div>
            ) : (
              mergeFiles.map((item, idx) => (
                <div key={item.id} className="merge-file-card">
                  <div className="merge-card-info">
                    <span className="merge-index-badge">{idx + 1}</span>
                    <IoDocumentOutline style={{ color: '#4338ca', fontSize: '1.2rem' }} />
                    <div style={{ overflow: 'hidden' }}>
                      <div className="merge-file-title">{item.name}</div>
                      <div className="merge-file-meta">{item.pages} pages • {item.size} KB</div>
                    </div>
                  </div>
                  <div className="merge-card-actions">
                    <button
                      className="page-tool-btn"
                      disabled={idx === 0}
                      onClick={() => moveMergeItem(idx, -1)}
                      title="Move Up"
                    >
                      ▲
                    </button>
                    <button
                      className="page-tool-btn"
                      disabled={idx === mergeFiles.length - 1}
                      onClick={() => moveMergeItem(idx, 1)}
                      title="Move Down"
                    >
                      ▼
                    </button>
                    <button
                      className="prod-btn prod-btn-danger prod-btn-sm"
                      onClick={() => setMergeFiles((prev) => prev.filter((_, i) => i !== idx))}
                      title="Remove"
                    >
                      <IoTrashOutline />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {mergeFiles.length > 0 && (
            <div className="merge-summary-banner">
              <div>
                <strong>Total {mergeFiles.length} files</strong> ({mergeFiles.reduce((acc, f) => acc + f.pages, 0)} pages total)
              </div>
              <button
                className="prod-btn prod-btn-primary"
                onClick={executeMerge}
                disabled={mergeFiles.length < 2 || loading}
              >
                <IoDownloadOutline /> Combine All & Download PDF
              </button>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          SUBTAB 4: SPLIT & CUT PAGES
          ══════════════════════════════════════════════════════════════ */}
      {activeSubTab === 'split' && (
        <div className="pdf-split-container">
          <div className="pdf-section-header">
            <div>
              <h3>PDF Page Cutter & Extractor</h3>
              <p>Extract specific chapters, assignments, or page intervals from any PDF file.</p>
            </div>
          </div>

          <div className="productivity-grid-split">
            <div className="productivity-panel">
              <span className="panel-section-title">Upload & Select Range</span>
              <label className="productivity-dropzone">
                <input type="file" accept=".pdf" style={{ display: 'none' }} onChange={handleSplitUpload} />
                <IoCloudUploadOutline className="dropzone-icon" />
                <div className="dropzone-title">{splitFile ? splitFile.name : 'Upload PDF Document'}</div>
                <div className="dropzone-subtitle">
                  {splitFile ? `${splitPagesCount} Total Pages Found` : 'Extract chapters, assignments, or specific pages'}
                </div>
              </label>

              <div className="prod-form-group" style={{ marginTop: '1rem' }}>
                <label className="prod-form-label">Page Ranges to Extract</label>
                <input
                  type="text"
                  className="prod-input"
                  value={splitRangeStr}
                  onChange={(e) => setSplitRangeStr(e.target.value)}
                  placeholder="e.g. 1-3, 5, 8-10"
                />
                <small style={{ color: '#64748b', fontSize: '0.76rem', marginTop: '0.2rem', display: 'block' }}>
                  Example: &quot;1-4&quot; cuts the first 4 pages. &quot;2, 5, 7-9&quot; extracts specific individual pages and ranges.
                </small>
              </div>

              <button
                className="prod-btn prod-btn-primary"
                onClick={executeSplit}
                disabled={!splitFile || loading}
                style={{ marginTop: '0.5rem' }}
              >
                <IoCutOutline /> Extract & Download Selected Pages
              </button>
            </div>

            <div className="productivity-panel">
              <span className="panel-section-title">Extracted Pages Summary</span>
              {splitFile ? (
                <div>
                  <div className="productivity-metric-card" style={{ marginBottom: '1rem' }}>
                    <span className="metric-label">Document Total</span>
                    <span className="metric-val">{splitPagesCount} Pages</span>
                    <span className="metric-sub">Pages matching formula: {parsePageRanges(splitRangeStr, splitPagesCount).length}</span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {parsePageRanges(splitRangeStr, splitPagesCount).map((p) => (
                      <span key={p} className="stamp-chip-btn" style={{ background: '#e0e7ff', color: '#3730a3', borderColor: '#c7d2fe' }}>
                        Page {p}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <p style={{ color: '#94a3b8', fontSize: '0.84rem' }}>
                  Upload a PDF file to preview which pages will be cut and extracted.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          SUBTAB 5: WATERMARK & SECURITY STAMP
          ══════════════════════════════════════════════════════════════ */}
      {activeSubTab === 'watermark' && (
        <div className="pdf-watermark-container">
          <div className="pdf-section-header">
            <div>
              <h3>Watermark & Confidentiality Stamp</h3>
              <p>Add anti-plagiarism diagonal watermarks, draft notices, or author stamps to every page.</p>
            </div>
          </div>

          <div className="productivity-grid-split">
            <div className="productivity-panel">
              <span className="panel-section-title">Watermark Settings</span>
              <label className="productivity-dropzone">
                <input type="file" accept=".pdf" style={{ display: 'none' }} onChange={(e) => setWmFile(e.target.files?.[0])} />
                <IoCloudUploadOutline className="dropzone-icon" />
                <div className="dropzone-title">{wmFile ? wmFile.name : 'Upload PDF Document'}</div>
              </label>

              <div className="prod-form-group" style={{ marginTop: '1rem' }}>
                <label className="prod-form-label">Watermark Text</label>
                <input
                  type="text"
                  className="prod-input"
                  value={wmText}
                  onChange={(e) => setWmText(e.target.value)}
                />
              </div>

              <div className="prod-form-row">
                <div className="prod-form-group">
                  <label className="prod-form-label">Opacity ({Math.round(wmOpacity * 100)}%)</label>
                  <input
                    type="range"
                    min="0.05"
                    max="0.8"
                    step="0.05"
                    className="prod-range"
                    value={wmOpacity}
                    onChange={(e) => setWmOpacity(e.target.value)}
                  />
                </div>
                <div className="prod-form-group">
                  <label className="prod-form-label">Angle ({wmAngle}°)</label>
                  <input
                    type="range"
                    min="-90"
                    max="90"
                    step="5"
                    className="prod-range"
                    value={wmAngle}
                    onChange={(e) => setWmAngle(e.target.value)}
                  />
                </div>
              </div>

              <button className="prod-btn prod-btn-primary" onClick={executeWatermark} disabled={!wmFile || loading}>
                <IoDownloadOutline /> Stamp Watermark & Download PDF
              </button>
            </div>

            <div className="productivity-panel">
              <span className="panel-section-title">Live Watermark Preview</span>
              <div className="watermark-live-card">
                <div
                  className="watermark-text-preview"
                  style={{
                    transform: `rotate(${wmAngle}deg)`,
                    opacity: wmOpacity,
                    color: wmColor
                  }}
                >
                  {wmText}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          SUBTAB 6: IMAGES TO PDF CONVERTER
          ══════════════════════════════════════════════════════════════ */}
      {activeSubTab === 'imgToPdf' && (
        <div className="pdf-images-container">
          <div className="pdf-section-header">
            <div>
              <h3>Images to PDF Converter</h3>
              <p>Upload JPG, PNG, or WebP photos or scans and combine them into a single clean PDF document.</p>
            </div>
            {imageFiles.length > 0 && (
              <button className="prod-btn prod-btn-primary prod-btn-sm" onClick={executeImagesToPdf} disabled={loading}>
                <IoDownloadOutline /> Convert {imageFiles.length} Images to PDF
              </button>
            )}
          </div>

          <label className="productivity-dropzone" style={{ margin: '1rem 0' }}>
            <input type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={handleImageUpload} />
            <IoCloudUploadOutline className="dropzone-icon" />
            <div className="dropzone-title">Upload JPG, PNG or WebP images</div>
            <div className="dropzone-subtitle">Each image will become a clean full-page in the resulting PDF</div>
          </label>

          <div className="images-preview-grid">
            {imageFiles.map((img, idx) => (
              <div key={img.id} className="image-convert-card">
                <img src={img.dataUrl} alt={img.name} className="image-convert-thumb" />
                <div className="image-convert-footer">
                  <span style={{ fontSize: '0.78rem', color: '#1e293b', fontWeight: 'bold', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {idx + 1}. {img.name}
                  </span>
                  <button
                    className="page-tool-btn"
                    onClick={() => setImageFiles((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <IoTrashOutline />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
