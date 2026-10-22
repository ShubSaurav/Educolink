import React from 'react';
import {
  IoDocumentOutline,
  IoDocumentsOutline,
  IoCutOutline,
  IoArchiveOutline,
  IoCreateOutline,
  IoLayersOutline,
  IoImageOutline,
  IoLockClosedOutline,
  IoLockOpenOutline,
  IoShieldCheckmarkOutline,
  IoTextOutline,
  IoRefreshOutline,
  IoScanOutline,
  IoCameraOutline,
  IoSearchOutline,
  IoGitCompareOutline,
  IoSparklesOutline,
  IoLanguageOutline,
  IoLogoMarkdown,
  IoGitNetworkOutline,
  IoCheckboxOutline,
  IoConstructOutline,
  IoContractOutline,
  IoFingerPrintOutline,
  IoCropOutline,
  IoGlobeOutline,
  IoBookmarkOutline
} from 'react-icons/io5';
import {
  BsFileEarmarkPdfFill,
  BsFileEarmarkWordFill,
  BsFileEarmarkPptFill,
  BsFileEarmarkExcelFill,
  BsFiletypeJpg,
  BsFiletypeHtml,
  BsFiletypeDocx,
  BsFiletypePptx,
  BsFiletypeXlsx,
  BsFileEarmarkCodeFill
} from 'react-icons/bs';
import { FaSignature, FaHighlighter, FaFileSignature } from 'react-icons/fa6';

export const PDF_CATEGORIES = [
  { id: 'all', label: 'All Tools' },
  { id: 'organize', label: 'Organize PDF' },
  { id: 'optimize', label: 'Optimize PDF' },
  { id: 'convert_to', label: 'Convert to PDF' },
  { id: 'convert_from', label: 'Convert from PDF' },
  { id: 'edit', label: 'Edit PDF' },
  { id: 'security', label: 'PDF Security' },
  { id: 'ai', label: 'AI & Smart Tools' }
];

export const PDF_TOOLS_LIST = [
  // ── 1. Organize PDF ──
  {
    id: 'merge_pdf',
    title: 'Merge PDF',
    desc: 'Combine PDFs in the order you want with the easiest PDF merger available.',
    category: 'organize',
    categoryLabel: 'Organize PDF',
    icon: <IoDocumentsOutline />,
    color: '#e11d48',
    bgLight: 'rgba(225, 29, 72, 0.08)',
    badge: 'POPULAR',
    accept: '.pdf',
    multiple: true
  },
  {
    id: 'split_pdf',
    title: 'Split PDF',
    desc: 'Separate one page or a whole set for easy conversion into independent PDF files.',
    category: 'organize',
    categoryLabel: 'Organize PDF',
    icon: <IoCutOutline />,
    color: '#ea580c',
    bgLight: 'rgba(234, 88, 12, 0.08)',
    badge: 'POPULAR',
    accept: '.pdf',
    multiple: false
  },
  {
    id: 'organize_pdf',
    title: 'Organize PDF',
    desc: 'Sort pages of your PDF file however you like. Delete PDF pages or add PDF pages to your document at your convenience.',
    category: 'organize',
    categoryLabel: 'Organize PDF',
    icon: <IoLayersOutline />,
    color: '#4f46e5',
    bgLight: 'rgba(79, 70, 229, 0.08)',
    accept: '.pdf',
    multiple: false
  },
  {
    id: 'scan_pdf',
    title: 'Scan to PDF',
    desc: 'Capture document scans from your mobile device or webcam and send them instantly to your browser.',
    category: 'organize',
    categoryLabel: 'Organize PDF',
    icon: <IoScanOutline />,
    color: '#0284c7',
    bgLight: 'rgba(2, 132, 199, 0.08)',
    accept: 'image/*,.pdf',
    multiple: true
  },

  // ── 2. Optimize PDF ──
  {
    id: 'compress_pdf',
    title: 'Compress PDF',
    desc: 'Reduce file size while optimizing for maximal PDF quality.',
    category: 'optimize',
    categoryLabel: 'Optimize PDF',
    icon: <IoArchiveOutline />,
    color: '#16a34a',
    bgLight: 'rgba(22, 163, 74, 0.08)',
    badge: 'POPULAR',
    accept: '.pdf',
    multiple: false
  },
  {
    id: 'repair_pdf',
    title: 'Repair PDF',
    desc: 'Repair a damaged PDF and recover data from corrupt PDF. Fix PDF files with our Repair tool.',
    category: 'optimize',
    categoryLabel: 'Optimize PDF',
    icon: <IoConstructOutline />,
    color: '#ca8a04',
    bgLight: 'rgba(202, 138, 4, 0.08)',
    accept: '.pdf',
    multiple: false
  },
  {
    id: 'ocr_pdf',
    title: 'OCR PDF',
    desc: 'Easily convert scanned PDF into searchable and selectable documents.',
    category: 'optimize',
    categoryLabel: 'Optimize PDF',
    icon: <IoSearchOutline />,
    color: '#0d9488',
    bgLight: 'rgba(13, 148, 136, 0.08)',
    accept: '.pdf',
    multiple: false
  },

  // ── 3. Convert to PDF ──
  {
    id: 'jpg_to_pdf',
    title: 'JPG to PDF',
    desc: 'Convert JPG images to PDF in seconds. Easily adjust orientation and margins.',
    category: 'convert_to',
    categoryLabel: 'Convert to PDF',
    icon: <IoImageOutline />,
    color: '#e11d48',
    bgLight: 'rgba(225, 29, 72, 0.08)',
    accept: 'image/jpeg,image/png,image/webp,image/bmp',
    multiple: true
  },
  {
    id: 'word_to_pdf',
    title: 'Word to PDF',
    desc: 'Make DOC and DOCX files easy to read by converting them to PDF.',
    category: 'convert_to',
    categoryLabel: 'Convert to PDF',
    icon: <BsFileEarmarkWordFill />,
    color: '#185abd',
    bgLight: 'rgba(24, 90, 189, 0.08)',
    accept: '.doc,.docx,.txt',
    multiple: false
  },
  {
    id: 'powerpoint_to_pdf',
    title: 'PowerPoint to PDF',
    desc: 'Make PPT and PPTX slideshows easy to view by converting them to PDF.',
    category: 'convert_to',
    categoryLabel: 'Convert to PDF',
    icon: <BsFileEarmarkPptFill />,
    color: '#d24726',
    bgLight: 'rgba(210, 71, 38, 0.08)',
    accept: '.ppt,.pptx',
    multiple: false
  },
  {
    id: 'excel_to_pdf',
    title: 'Excel to PDF',
    desc: 'Make EXCEL spreadsheets easy to read by converting them to PDF.',
    category: 'convert_to',
    categoryLabel: 'Convert to PDF',
    icon: <BsFileEarmarkExcelFill />,
    color: '#107c41',
    bgLight: 'rgba(16, 124, 65, 0.08)',
    accept: '.xls,.xlsx,.csv',
    multiple: false
  },
  {
    id: 'html_to_pdf',
    title: 'HTML to PDF',
    desc: 'Convert webpages in HTML to PDF. Copy and paste the URL of the page you want and convert it to PDF with a click.',
    category: 'convert_to',
    categoryLabel: 'Convert to PDF',
    icon: <BsFiletypeHtml />,
    color: '#0891b2',
    bgLight: 'rgba(8, 145, 178, 0.08)',
    accept: '.html,.htm',
    multiple: false
  },

  // ── 4. Convert from PDF ──
  {
    id: 'pdf_to_word',
    title: 'PDF to Word',
    desc: 'Easily convert your PDF files into easy to edit DOC and DOCX documents. The converted WORD document is almost 100% accurate.',
    category: 'convert_from',
    categoryLabel: 'Convert from PDF',
    icon: <BsFiletypeDocx />,
    color: '#185abd',
    bgLight: 'rgba(24, 90, 189, 0.08)',
    badge: 'POPULAR',
    accept: '.pdf',
    multiple: false
  },
  {
    id: 'pdf_to_powerpoint',
    title: 'PDF to PowerPoint',
    desc: 'Turn your PDF files into easy to edit PPT and PPTX slideshows.',
    category: 'convert_from',
    categoryLabel: 'Convert from PDF',
    icon: <BsFiletypePptx />,
    color: '#d24726',
    bgLight: 'rgba(210, 71, 38, 0.08)',
    accept: '.pdf',
    multiple: false
  },
  {
    id: 'pdf_to_excel',
    title: 'PDF to Excel',
    desc: 'Pull data straight from PDFs into Excel spreadsheets in a few short seconds.',
    category: 'convert_from',
    categoryLabel: 'Convert from PDF',
    icon: <BsFiletypeXlsx />,
    color: '#107c41',
    bgLight: 'rgba(16, 124, 65, 0.08)',
    accept: '.pdf',
    multiple: false
  },
  {
    id: 'pdf_to_jpg',
    title: 'PDF to JPG',
    desc: 'Convert each PDF page into a JPG or extract all images contained in a PDF.',
    category: 'convert_from',
    categoryLabel: 'Convert from PDF',
    icon: <BsFiletypeJpg />,
    color: '#f59e0b',
    bgLight: 'rgba(245, 158, 11, 0.08)',
    accept: '.pdf',
    multiple: false
  },
  {
    id: 'pdf_to_pdfa',
    title: 'PDF to PDF/A',
    desc: 'Transform your PDF to PDF/A, the ISO-standardized version of PDF for long-term archiving. Your PDF will preserve formatting when accessed in the future.',
    category: 'convert_from',
    categoryLabel: 'Convert from PDF',
    icon: <IoBookmarkOutline />,
    color: '#6366f1',
    bgLight: 'rgba(99, 102, 241, 0.08)',
    accept: '.pdf',
    multiple: false
  },
  {
    id: 'pdf_to_markdown',
    title: 'PDF to Markdown',
    desc: 'Easily turn PDFs into Markdown files. Perfect for notes, docs, and LLMs. Headings, tables, lists, and links preserved automatically.',
    category: 'convert_from',
    categoryLabel: 'Convert from PDF',
    icon: <IoLogoMarkdown />,
    color: '#8b5cf6',
    bgLight: 'rgba(139, 92, 246, 0.08)',
    badge: 'NEW!',
    accept: '.pdf',
    multiple: false
  },

  // ── 5. Edit PDF ──
  {
    id: 'edit_pdf',
    title: 'Edit PDF',
    desc: 'Add text, images, shapes or freehand annotations to a PDF document. Edit the size, font, and color of the added content.',
    category: 'edit',
    categoryLabel: 'Edit PDF',
    icon: <IoCreateOutline />,
    color: '#0284c7',
    bgLight: 'rgba(2, 132, 199, 0.08)',
    badge: 'POPULAR',
    accept: '.pdf',
    multiple: false
  },
  {
    id: 'rotate_pdf',
    title: 'Rotate PDF',
    desc: 'Rotate your PDFs the way you need them. You can even rotate multiple PDFs at once!',
    category: 'edit',
    categoryLabel: 'Edit PDF',
    icon: <IoRefreshOutline />,
    color: '#059669',
    bgLight: 'rgba(5, 150, 105, 0.08)',
    accept: '.pdf',
    multiple: false
  },
  {
    id: 'page_numbers',
    title: 'Page numbers',
    desc: 'Add page numbers into PDFs with ease. Choose your positions, dimensions, typography.',
    category: 'edit',
    categoryLabel: 'Edit PDF',
    icon: <IoTextOutline />,
    color: '#6366f1',
    bgLight: 'rgba(99, 102, 241, 0.08)',
    accept: '.pdf',
    multiple: false
  },
  {
    id: 'watermark',
    title: 'Watermark',
    desc: 'Stamp an image or text over your PDF in seconds. Choose the typography, transparency and position.',
    category: 'edit',
    categoryLabel: 'Edit PDF',
    icon: <FaHighlighter />,
    color: '#d97706',
    bgLight: 'rgba(217, 119, 6, 0.08)',
    accept: '.pdf',
    multiple: false
  },
  {
    id: 'crop_pdf',
    title: 'Crop PDF',
    desc: 'Crop margins of PDF documents or select specific areas, then apply the changes to one page or the whole document.',
    category: 'edit',
    categoryLabel: 'Edit PDF',
    icon: <IoCropOutline />,
    color: '#7c3aed',
    bgLight: 'rgba(124, 58, 237, 0.08)',
    accept: '.pdf',
    multiple: false
  },
  {
    id: 'redact_pdf',
    title: 'Redact PDF',
    desc: 'Redact text and graphics to permanently remove sensitive information from a PDF.',
    category: 'edit',
    categoryLabel: 'Edit PDF',
    icon: <IoContractOutline />,
    color: '#be123c',
    bgLight: 'rgba(190, 18, 60, 0.08)',
    accept: '.pdf',
    multiple: false
  },

  // ── 6. PDF Security ──
  {
    id: 'unlock_pdf',
    title: 'Unlock PDF',
    desc: 'Remove PDF password security, giving you the freedom to use your PDFs as you want.',
    category: 'security',
    categoryLabel: 'PDF Security',
    icon: <IoLockOpenOutline />,
    color: '#059669',
    bgLight: 'rgba(5, 150, 105, 0.08)',
    accept: '.pdf',
    multiple: false
  },
  {
    id: 'protect_pdf',
    title: 'Protect PDF',
    desc: 'Protect PDF files with a password. Encrypt PDF documents to prevent unauthorized access.',
    category: 'security',
    categoryLabel: 'PDF Security',
    icon: <IoLockClosedOutline />,
    color: '#dc2626',
    bgLight: 'rgba(220, 38, 38, 0.08)',
    accept: '.pdf',
    multiple: false
  },
  {
    id: 'sign_pdf',
    title: 'Sign PDF',
    desc: 'Sign yourself or request electronic signatures from others.',
    category: 'security',
    categoryLabel: 'PDF Security',
    icon: <FaFileSignature />,
    color: '#2563eb',
    bgLight: 'rgba(37, 99, 235, 0.08)',
    badge: 'POPULAR',
    accept: '.pdf',
    multiple: false
  },

  // ── 7. AI & Smart Tools ──
  {
    id: 'pdf_forms',
    title: 'PDF Forms',
    desc: 'Detect form fields automatically, create interactive fillable PDFs, or fill PDF forms yourself. Add text fields, checkboxes, multiple choice fields, and lists.',
    category: 'ai',
    categoryLabel: 'AI & Smart Tools',
    icon: <IoCheckboxOutline />,
    color: '#0891b2',
    bgLight: 'rgba(8, 145, 178, 0.08)',
    badge: 'NEW!',
    accept: '.pdf',
    multiple: false
  },
  {
    id: 'ai_summarize',
    title: 'AI Summarizer',
    desc: 'Quickly generate concise summaries from articles, paragraphs, and essays, providing clear and precise key points in seconds.',
    category: 'ai',
    categoryLabel: 'AI & Smart Tools',
    icon: <IoSparklesOutline />,
    color: '#9333ea',
    bgLight: 'rgba(147, 51, 234, 0.08)',
    badge: 'NEW!',
    accept: '.pdf',
    multiple: false
  },
  {
    id: 'translate_pdf',
    title: 'Translate PDF',
    desc: 'Easily translate PDF files powered by AI. Keep fonts, layout, and formatting perfectly intact.',
    category: 'ai',
    categoryLabel: 'AI & Smart Tools',
    icon: <IoLanguageOutline />,
    color: '#3b82f6',
    bgLight: 'rgba(59, 130, 246, 0.08)',
    badge: 'NEW!',
    accept: '.pdf',
    multiple: false
  },
  {
    id: 'compare_pdf',
    title: 'Compare PDF',
    desc: 'Show a side-by-side document comparison and easily spot changes between different file versions.',
    category: 'ai',
    categoryLabel: 'AI & Smart Tools',
    icon: <IoGitCompareOutline />,
    color: '#ea580c',
    bgLight: 'rgba(234, 88, 12, 0.08)',
    accept: '.pdf',
    multiple: true
  },
  {
    id: 'workflows',
    title: 'Create a workflow',
    desc: 'Create custom workflows with your favorite tools, automate tasks, and reuse them anytime.',
    category: 'ai',
    categoryLabel: 'AI & Smart Tools',
    icon: <IoGitNetworkOutline />,
    color: '#db2777',
    bgLight: 'rgba(219, 39, 119, 0.08)',
    badge: 'NEW!',
    accept: '.pdf',
    multiple: false
  }
];
