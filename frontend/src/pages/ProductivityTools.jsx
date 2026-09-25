import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  IoDocumentOutline, IoCreateOutline, IoEaselOutline,
  IoGridOutline, IoTimeOutline, IoMusicalNotesOutline,
  IoSparklesOutline, IoCheckmarkCircleOutline,
  IoCloudUploadOutline, IoDownloadOutline, IoCopyOutline,
  IoTrashOutline, IoPlayOutline, IoPauseOutline, IoRefreshOutline,
  IoSearchOutline, IoLayersOutline, IoBookOutline,
  IoAddOutline, IoEyeOutline, IoCodeSlashOutline,
  IoFlameOutline, IoBookmarkOutline, IoVolumeHighOutline, IoVolumeMuteOutline,
  IoArrowForwardOutline, IoArrowBackOutline, IoArrowUpOutline, IoArrowDownOutline,
  IoCheckmarkOutline, IoColorPaletteOutline, IoImageOutline, IoCalculatorOutline
} from 'react-icons/io5';
import * as XLSX from 'xlsx';
import { PDFDocument, rgb, degrees } from 'pdf-lib';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { FloatingParticles, GradientMesh } from '../components/SVGBackgrounds/SVGBackgrounds';

// ── Web Audio Chime & Ambient Study Sounds ───────────────────────────
let globalAudioCtx = null;
function getAudioContext() {
  if (typeof window === 'undefined') return null;
  if (!globalAudioCtx) {
    const AudioClass = window.AudioContext || window.webkitAudioContext;
    if (AudioClass) globalAudioCtx = new AudioClass();
  }
  if (globalAudioCtx && globalAudioCtx.state === 'suspended') {
    globalAudioCtx.resume();
  }
  return globalAudioCtx;
}

function playHarmonicChime() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);
      gain.gain.setValueAtTime(0.001, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.16 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.16 + 0.85);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.9);
    });
  } catch (err) {
    console.error('Audio chime error:', err);
  }
}

// ── Download Helpers ──────────────────────────────────────────────────
function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function downloadTextFile(text, fileName, mimeType = 'text/plain;charset=utf-8') {
  downloadBlob(new Blob([text], { type: mimeType }), fileName);
}

// ── Friendly Hub Definitions (Clear for Everyday Users) ───────────────
const HUBS = [
  {
    id: 'handwritten',
    label: 'AI Handwritten Notes',
    badge: 'Popular',
    icon: <IoCreateOutline />,
    color: '#4338ca',
    subtitle: 'Turn typed text into realistic handwriting on lined notebook paper'
  },
  {
    id: 'pdf',
    label: 'PDF Tools',
    badge: 'Essential',
    icon: <IoDocumentOutline />,
    color: '#b41340',
    subtitle: 'Combine PDFs, cut pages, stamp watermarks, or create PDFs'
  },
  {
    id: 'word',
    label: 'Word & AI Writer',
    badge: 'Smart',
    icon: <IoBookOutline />,
    color: '#574db3',
    subtitle: 'Write essays with AI, clean text, check reading time & citations'
  },
  {
    id: 'ppt',
    label: 'AI PowerPoint Slides',
    badge: 'AI Powered',
    icon: <IoEaselOutline />,
    color: '#e65100',
    subtitle: 'Type any topic to generate presentation slides with speaker notes'
  },
  {
    id: 'excel',
    label: 'Excel & Grades',
    badge: 'Data',
    icon: <IoGridOutline />,
    color: '#00685a',
    subtitle: 'Calculate student marks, view Excel spreadsheets & export .xlsx'
  },
  {
    id: 'timer',
    label: 'Focus Timer & Sounds',
    badge: 'Study',
    icon: <IoTimeOutline />,
    color: '#0284c7',
    subtitle: '25-minute study timer with bell chime and calming study rain'
  },
  {
    id: 'study',
    label: 'Flashcards & Math',
    badge: 'Revision',
    icon: <IoSparklesOutline />,
    color: '#7c3aed',
    subtitle: 'Quick flip cards for test revision and math formula shortcuts'
  }
];

// Sample Preloaded Handwritten Notes (English & Hindi)
const SAMPLE_NOTES_EN = `Physics Lecture Notes — Wave Mechanics
Date: 25th September | Prof. Harrison

1. Simple Harmonic Motion (SHM):
   - Periodic motion where the restoring force is directly proportional to displacement.
   - Equation: F = -k · x
   - Acceleration: a = -(ω²) · x

2. Energy Conservation in Waves:
   - Total Energy = Kinetic Energy + Potential Energy
   - E_total = 0.5 · k · A² (Constant throughout motion)

Key Takeaway:
Never confuse amplitude with frequency! Amplitude dictates the wave energy, while frequency dictates pitch/color.`;

const SAMPLE_NOTES_HI = `भौतिक विज्ञान व्याख्यान नोट्स (Physics Notes in Hindi)
दिनांक: 25 सितम्बर | कक्षा व्याख्यान

१. न्यूटन के गति के नियम:
   • प्रथम नियम (जड़त्व का नियम): प्रत्येक वस्तु अपनी विरामावस्था में बनी रहती है जब तक उस पर बाह्य बल न लगे।
   • द्वितीय नियम: संवेग परिवर्तन की दर लगाए गए बल के समानुपाती होती है (F = m · a)।
   • तृतीय नियम: प्रत्येक क्रिया के बराबर और विपरीत प्रतिक्रिया होती है।

२. गुरुत्वाकर्षण का सार्वत्रिक नियम:
   • F = G · (m₁ · m₂) / r²
   • जहाँ G = 6.674 × 10⁻¹¹ N·m²/kg²

महत्वपूर्ण बिंदु:
परीक्षा के लिए सभी सूत्रों की इकाइयाँ (Units) अवश्य याद रखें!`;

export default function ProductivityTools() {
  const [activeHubId, setActiveHubId] = useState('handwritten');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const showFeedback = (msg) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(''), 3000);
  };

  const copyText = async (text, label = 'Copied') => {
    try {
      await navigator.clipboard.writeText(text);
      showFeedback(`${label} to clipboard!`);
    } catch {
      showFeedback('Unable to copy in browser.');
    }
  };

  // ════════════════════════════════════════════════════════════════════
  // 1. AI HANDWRITTEN NOTES STATE & LOGIC
  // ════════════════════════════════════════════════════════════════════
  const [handwrittenText, setHandwrittenText] = useState(SAMPLE_NOTES_EN);
  const [handwritingFont, setHandwritingFont] = useState('font-caveat'); // font-caveat, font-kalam, font-dancing, font-indie, font-architect, font-shadows
  const [paperStyle, setPaperStyle] = useState('ruled'); // ruled, legal, grid, plain
  const [inkColor, setInkColor] = useState('ink-blue'); // ink-blue, ink-black, ink-gel-dark, ink-red, ink-green, ink-purple
  const [notebookDate, setNotebookDate] = useState('25-09-2026');
  const [notebookPageNum, setNotebookPageNum] = useState('01');
  const [notesLanguage, setNotesLanguage] = useState('en'); // 'en' | 'hi'
  const notebookRef = useRef(null);

  const switchNotesLanguage = (lang) => {
    setNotesLanguage(lang);
    if (lang === 'hi') {
      setHandwrittenText(SAMPLE_NOTES_HI);
      setHandwritingFont('font-kalam'); // Kalam handles Devanagari / Hindi with authentic handwriting flow!
      showFeedback('Switched to Hindi notes with Kalam handwriting font');
    } else {
      setHandwrittenText(SAMPLE_NOTES_EN);
      setHandwritingFont('font-caveat');
      showFeedback('Switched to English notes');
    }
  };

  const downloadHandwrittenImage = async () => {
    if (!notebookRef.current) return;
    try {
      showFeedback('Rendering handwriting snapshot...');
      const canvas = await html2canvas(notebookRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff'
      });
      const imgUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = imgUrl;
      a.download = `Handwritten_Notes_${Date.now()}.png`;
      a.click();
      showFeedback('Handwritten notes downloaded as PNG image!');
    } catch (err) {
      console.error(err);
      showFeedback('Could not capture handwritten image.');
    }
  };

  const downloadHandwrittenPdf = async () => {
    if (!notebookRef.current) return;
    try {
      showFeedback('Generating handwritten PDF...');
      const canvas = await html2canvas(notebookRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff'
      });
      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pageWidth - 40;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      pdf.addImage(imgData, 'JPEG', 20, 20, imgWidth, Math.min(pageHeight - 40, imgHeight));
      pdf.save(`Handwritten_Notes_${Date.now()}.pdf`);
      showFeedback('Handwritten notes PDF downloaded!');
    } catch (err) {
      console.error(err);
      showFeedback('Failed to export handwritten PDF.');
    }
  };

  // ════════════════════════════════════════════════════════════════════
  // 2. PDF TOOLS STATE & LOGIC
  // ════════════════════════════════════════════════════════════════════
  const [pdfSubTool, setPdfSubTool] = useState('merge'); // 'merge', 'split', 'watermark', 'create'
  const [pdfMergeFiles, setPdfMergeFiles] = useState([]);
  const [splitPdfFile, setSplitPdfFile] = useState(null);
  const [splitTotalPages, setSplitTotalPages] = useState(1);
  const [splitStartPage, setSplitStartPage] = useState(1);
  const [splitEndPage, setSplitEndPage] = useState(1);
  const [watermarkFile, setWatermarkFile] = useState(null);
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL - SUBMITTED');
  const [pdfTitle, setPdfTitle] = useState('Study Summary');
  const [pdfAuthor, setPdfAuthor] = useState('Student Name');
  const [pdfBody, setPdfBody] = useState('Write or paste your study notes here to download as a clean PDF.');

  const handlePdfMergeUpload = async (e) => {
    const files = Array.from(e.target.files || []).filter((f) => f.name.toLowerCase().endsWith('.pdf'));
    if (!files.length) return;
    const loaded = [];
    for (const f of files) {
      try {
        const buffer = await f.arrayBuffer();
        const pdf = await PDFDocument.load(buffer, { ignoreEncryption: true });
        loaded.push({ name: f.name, rawFile: f, pageCount: pdf.getPageCount() });
      } catch {
        loaded.push({ name: f.name, rawFile: f, pageCount: 1 });
      }
    }
    setPdfMergeFiles((prev) => [...prev, ...loaded]);
    showFeedback(`Added ${files.length} PDF(s) to merge list.`);
  };

  const executeMergePdfs = async () => {
    if (pdfMergeFiles.length < 2) {
      showFeedback('Select at least 2 PDF files to combine.');
      return;
    }
    try {
      showFeedback('Combining PDFs into single file...');
      const mergedPdf = await PDFDocument.create();
      for (const item of pdfMergeFiles) {
        const bytes = await item.rawFile.arrayBuffer();
        const srcDoc = await PDFDocument.load(bytes);
        const copied = await mergedPdf.copyPages(srcDoc, srcDoc.getPageIndices());
        copied.forEach((p) => mergedPdf.addPage(p));
      }
      const outBytes = await mergedPdf.save();
      downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), `EducoLink_Combined_${Date.now()}.pdf`);
      showFeedback('Combined PDF downloaded successfully!');
    } catch {
      showFeedback('Error combining PDFs.');
    }
  };

  const handleSplitPdfUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const bytes = await file.arrayBuffer();
      const pdf = await PDFDocument.load(bytes);
      setSplitPdfFile(file);
      setSplitTotalPages(pdf.getPageCount());
      setSplitStartPage(1);
      setSplitEndPage(Math.min(3, pdf.getPageCount()));
      showFeedback(`Loaded "${file.name}" with ${pdf.getPageCount()} pages.`);
    } catch {
      showFeedback('Could not read PDF.');
    }
  };

  const executeSplitPdf = async () => {
    if (!splitPdfFile) {
      showFeedback('Upload a PDF first.');
      return;
    }
    try {
      const bytes = await splitPdfFile.arrayBuffer();
      const srcDoc = await PDFDocument.load(bytes);
      const total = srcDoc.getPageCount();
      const start = Math.max(1, Math.min(splitStartPage, total));
      const end = Math.max(start, Math.min(splitEndPage, total));
      const outDoc = await PDFDocument.create();
      const indices = [];
      for (let i = start - 1; i < end; i++) indices.push(i);
      const copied = await outDoc.copyPages(srcDoc, indices);
      copied.forEach((p) => outDoc.addPage(p));
      const outBytes = await outDoc.save();
      downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), `Pages_${start}_to_${end}_${splitPdfFile.name}`);
      showFeedback(`Cut pages ${start} to ${end} and downloaded!`);
    } catch {
      showFeedback('Error cutting PDF pages.');
    }
  };

  const executeWatermark = async () => {
    if (!watermarkFile) {
      showFeedback('Choose a PDF to watermark.');
      return;
    }
    try {
      const bytes = await watermarkFile.arrayBuffer();
      const pdf = await PDFDocument.load(bytes);
      const pages = pdf.getPages();
      for (const page of pages) {
        const { width, height } = page.getSize();
        page.drawText(watermarkText, {
          x: width * 0.15,
          y: height * 0.45,
          size: 38,
          color: rgb(0.3, 0.25, 0.7),
          opacity: 0.25,
          rotate: degrees(35)
        });
      }
      const outBytes = await pdf.save();
      downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), `Watermarked_${watermarkFile.name}`);
      showFeedback('Watermarked PDF downloaded!');
    } catch {
      showFeedback('Error applying watermark.');
    }
  };

  const executeCreateCleanPdf = () => {
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 45;
      const contentWidth = pageWidth - margin * 2;
      doc.setFillColor(87, 77, 179);
      doc.rect(0, 0, pageWidth, 50, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(15);
      doc.text('EDUCOLINK STUDY DOCUMENT', margin, 26);
      doc.setFontSize(8.5);
      doc.setFont('Helvetica', 'normal');
      doc.text(`Created on ${new Date().toLocaleDateString()}`, margin, 40);

      doc.setTextColor(30, 41, 59);
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(13);
      doc.text(pdfTitle, margin, 80);
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text(`By: ${pdfAuthor}`, margin, 95);

      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(30, 41, 59);
      const lines = doc.splitTextToSize(pdfBody, contentWidth);
      doc.text(lines, margin, 125);
      doc.save(`${pdfTitle.replace(/\s+/g, '_')}.pdf`);
      showFeedback('Clean PDF downloaded!');
    } catch {
      showFeedback('Error generating PDF.');
    }
  };

  // ════════════════════════════════════════════════════════════════════
  // 3. WORD & AI WRITER STATE & LOGIC
  // ════════════════════════════════════════════════════════════════════
  const [essayTopic, setEssayTopic] = useState('How Artificial Intelligence is Changing Education');
  const [docType, setDocType] = useState('essay'); // 'essay', 'summary', 'assignment', 'coverletter'
  const [docTone, setDocTone] = useState('academic'); // 'academic', 'simple', 'formal'
  const [isGeneratingDoc, setIsGeneratingDoc] = useState(false);
  const [generatedDoc, setGeneratedDoc] = useState(
    `Title: How Artificial Intelligence is Changing Education\n\nIntroduction:\nArtificial intelligence is rapidly modernizing education by personalizing learning, automating grading, and providing on-demand tutoring support. Instead of a one-size-fits-all classroom, learners now experience tailored academic paths.\n\nKey Benefits:\n1. 24/7 Personalized Tutoring: Learners can ask complex questions anytime and receive step-by-step guidance.\n2. Intelligent Study Scheduling: Adaptive planners help students organize revision before exams.\n3. Interactive Simulations: Visual labs bring abstract physics and mathematics to life.\n\nConclusion:\nWhile AI offers immense efficiency, the human connection of teachers and peers remains vital. The future of education lies in the thoughtful synergy of human mentorship and intelligent tools.`
  );

  const wordsCount = useMemo(() => generatedDoc.trim().split(/\s+/).filter(Boolean).length, [generatedDoc]);
  const charsCount = generatedDoc.length;
  const readingMins = wordsCount > 0 ? Math.ceil(wordsCount / 200) : 0;

  const generateAiDocument = () => {
    if (!essayTopic.trim()) {
      showFeedback('Please enter a topic to write about.');
      return;
    }
    setIsGeneratingDoc(true);
    showFeedback('Generating document with AI...');
    setTimeout(() => {
      let content = '';
      if (docType === 'essay') {
        content = `Title: ${essayTopic}\n\nIntroduction:\nThe study of ${essayTopic} has gained significant importance in modern academia. Understanding its core principles allows students and researchers to critically analyze real-world challenges.\n\nCore Discussion & Insights:\n1. Foundational Concepts: At its heart, ${essayTopic} involves continuous observation, empirical evidence, and iterative problem-solving.\n2. Practical Impact: When applied effectively, it helps solve pressing societal and technical bottlenecks.\n3. Common Challenges: Misconceptions often arise from lack of clear documentation and surface-level analysis.\n\nConclusion:\nIn summary, ${essayTopic} provides a powerful framework for future advancement. Mastering these fundamentals prepares learners for higher-level research and professional excellence.`;
      } else if (docType === 'summary') {
        content = `Study Summary: ${essayTopic}\n\n• Key Objective: Rapidly review and synthesize the primary ideas of ${essayTopic}.\n• Main Point 1: Fundamental definitions and core laws govern all observations.\n• Main Point 2: Consistent practice and formula application solidify conceptual clarity.\n• Exam Tip: Pay special attention to edge cases and unit conversions.`;
      } else {
        content = `Assignment Answer: ${essayTopic}\n\nQuestion: Explain the importance and mechanism of ${essayTopic}.\n\nDetailed Answer:\n${essayTopic} plays a crucial role in modern science and industry. The primary mechanism operates through structured stages: input collection, analytical processing, and outcome verification. By following this method, errors are minimized and reproducibility is achieved.`;
      }
      setGeneratedDoc(content);
      setIsGeneratingDoc(false);
      showFeedback('AI document generated successfully!');
    }, 600);
  };

  const sendDocToHandwrittenNotes = () => {
    setHandwrittenText(generatedDoc);
    setActiveHubId('handwritten');
    showFeedback('Transferred document to AI Handwritten Notes!');
  };

  // ════════════════════════════════════════════════════════════════════
  // 4. AI POWERPOINT SLIDE GENERATOR
  // ════════════════════════════════════════════════════════════════════
  const [slideTopic, setSlideTopic] = useState('Introduction to Renewable Energy');
  const [slideCount, setSlideCount] = useState(4);
  const [slideLevel, setSlideLevel] = useState('college'); // 'school', 'college', 'pro'
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [slideTheme, setSlideTheme] = useState('indigo'); // 'indigo', 'dark', 'emerald', 'minimal'
  const [slidesData, setSlidesData] = useState([
    {
      title: 'Introduction to Renewable Energy',
      subtitle: 'Sustainable Power for Future Generations • EducoLink Presentation',
      bullets: [
        'Global transition from fossil fuels to clean renewable resources',
        'Key drivers: Climate change mitigation and energy independence',
        'Overview of solar, wind, hydroelectric, and geothermal energy'
      ],
      notes: 'Welcome everyone. Today we look at how clean energy is revolutionizing power grids across the world.'
    },
    {
      title: 'Solar & Wind Technologies',
      subtitle: 'The Leading Pillars of Green Electricity',
      bullets: [
        'Photovoltaic (PV) cells convert sunlight directly into electric current',
        'Onshore and offshore wind turbines harvest kinetic atmospheric energy',
        'Cost per megawatt-hour has dropped over 70% in the last decade'
      ],
      notes: 'Highlight how technological advancements made solar panels dramatically more affordable.'
    },
    {
      title: 'Grid Storage & Future Challenges',
      subtitle: 'Overcoming Intermittency with Modern Batteries',
      bullets: [
        'Lithium-ion and solid-state batteries store surplus daytime energy',
        'Smart grid management balances supply and demand automatically',
        'Policy incentives and infrastructure investments accelerate adoption'
      ],
      notes: 'Explain that the sun does not always shine, so battery storage is the essential bridge.'
    },
    {
      title: 'Summary & Key Takeaways',
      subtitle: 'Action Items & Q&A Session',
      bullets: [
        'Renewable energy is now cost-competitive with coal and gas',
        'Energy efficiency combined with clean generation is crucial',
        'Open the floor for questions and collaborative discussion'
      ],
      notes: 'Thank the audience for their time and encourage any questions.'
    }
  ]);

  const generateSlidesWithAi = () => {
    if (!slideTopic.trim()) {
      showFeedback('Please enter a presentation topic.');
      return;
    }
    showFeedback('Generating presentation slides...');
    const generated = [
      {
        title: slideTopic,
        subtitle: `Presented by EducoLink Scholar • Level: ${slideLevel.toUpperCase()}`,
        bullets: [
          `Fundamental overview and significance of ${slideTopic}`,
          'Current real-world applications and empirical examples',
          'Agenda and structured roadmap for this session'
        ],
        notes: `Welcome everyone to this presentation on ${slideTopic}. Today we will explore the core concepts and actionable insights.`
      },
      {
        title: 'Core Concepts & Mechanism',
        subtitle: `How ${slideTopic} Operates in Practice`,
        bullets: [
          'First foundational principle: Systematic observation and input parameters',
          'Second principle: Data analysis and predictive modeling',
          'Best practices for achieving consistent, repeatable outcomes'
        ],
        notes: 'Walk the audience through the mechanics. Emphasize why these principles matter.'
      },
      {
        title: 'Key Applications & Case Studies',
        subtitle: 'Empirical Evidence & Classroom Demos',
        bullets: [
          'Practical application 1: Streamlining daily academic productivity',
          'Practical application 2: Collaborative research and documentation',
          'Comparative metrics showing significant efficiency gains'
        ],
        notes: 'Point out the real-world metrics and case study results on this slide.'
      },
      {
        title: 'Summary & Next Steps',
        subtitle: 'Key Takeaways & Open Q&A',
        bullets: [
          'Core lesson: Consistency and clear documentation yield superior results',
          'Resources for further study and exploration',
          'Thank you! Questions and answers session is now open'
        ],
        notes: 'Conclude the presentation and invite questions from the audience.'
      }
    ];
    setSlidesData(generated);
    setCurrentSlideIndex(0);
    showFeedback('Generated 4 presentation slides!');
  };

  const exportHtmlSlideshow = () => {
    const slidesJson = JSON.stringify(slidesData);
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${slideTopic} - EducoLink Slides</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Plus Jakarta Sans', sans-serif; background: #0b0f19; color: #fff; height: 100vh; display: flex; flex-direction: column; justify-content: center; align-items: center; }
    .card { width: 90vw; max-width: 960px; height: 70vh; background: linear-gradient(135deg, #1e1b4b, #312e81, #4338ca); border-radius: 18px; padding: 3rem 4rem; display: flex; flex-direction: column; justify-content: space-between; box-shadow: 0 25px 60px rgba(0,0,0,0.5); border: 1px solid rgba(255,255,255,0.15); }
    .top { display: flex; justify-content: space-between; font-size: 0.85rem; color: #a5b4fc; text-transform: uppercase; font-weight: bold; }
    .title { font-size: 2.2rem; margin: 1.5rem 0 0.5rem; }
    .sub { font-size: 1.1rem; color: #cbd5e1; margin-bottom: 2rem; }
    .bullets { list-style: none; display: flex; flex-direction: column; gap: 0.9rem; }
    .bullets li { font-size: 1.2rem; display: flex; align-items: center; gap: 0.6rem; }
    .bullets li::before { content: '✦'; color: #818cf8; }
    .nav { display: flex; justify-content: space-between; align-items: center; font-size: 0.85rem; color: #94a3b8; }
    .btn { padding: 0.6rem 1.4rem; background: rgba(255,255,255,0.2); border: none; border-radius: 8px; color: #fff; font-weight: bold; cursor: pointer; }
    .btn:hover { background: #fff; color: #1e1b4b; }
  </style>
</head>
<body>
  <div class="card">
    <div class="top"><span>EducoLink Presentation</span><span id="counter">Slide 1 / 4</span></div>
    <div>
      <h1 class="title" id="t"></h1>
      <p class="sub" id="s"></p>
      <ul class="bullets" id="b"></ul>
    </div>
    <div class="nav">
      <span>Press ← / → Arrow Keys to Navigate</span>
      <div><button class="btn" onclick="prev()">Previous</button> <button class="btn" onclick="next()">Next</button></div>
    </div>
  </div>
  <script>
    const slides = ${slidesJson};
    let idx = 0;
    function show() {
      const s = slides[idx];
      document.getElementById('t').innerText = s.title;
      document.getElementById('s').innerText = s.subtitle;
      document.getElementById('counter').innerText = 'Slide ' + (idx + 1) + ' / ' + slides.length;
      document.getElementById('b').innerHTML = s.bullets.map(x => '<li>' + x + '</li>').join('');
    }
    function next() { if (idx < slides.length - 1) { idx++; show(); } }
    function prev() { if (idx > 0) { idx--; show(); } }
    window.addEventListener('keydown', e => { if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') prev(); });
    show();
  </script>
</body>
</html>`;
    downloadTextFile(html, `Presentation_${Date.now()}.html`, 'text/html');
    showFeedback('Downloaded interactive presentation file! Open in any browser.');
  };

  // ════════════════════════════════════════════════════════════════════
  // 5. EXCEL & STUDENT MARKSHEET CALCULATOR
  // ════════════════════════════════════════════════════════════════════
  const [students, setStudents] = useState([
    { id: 1, name: 'Aarav Sharma', math: 92, science: 88, english: 85, coding: 95 },
    { id: 2, name: 'Priya Patel', math: 85, science: 90, english: 92, coding: 89 },
    { id: 3, name: 'Rohan Verma', math: 78, science: 74, english: 80, coding: 82 },
    { id: 4, name: 'Ananya Roy', math: 95, science: 96, english: 91, coding: 98 }
  ]);

  const studentSummary = useMemo(() => {
    return students.map((s) => {
      const total = s.math + s.science + s.english + s.coding;
      const percentage = (total / 4).toFixed(1);
      let grade = 'F';
      if (percentage >= 90) grade = 'A+';
      else if (percentage >= 80) grade = 'A';
      else if (percentage >= 70) grade = 'B';
      else if (percentage >= 60) grade = 'C';
      else if (percentage >= 50) grade = 'D';
      return { ...s, total, percentage, grade };
    });
  }, [students]);

  const exportStudentsToExcel = () => {
    try {
      const rows = studentSummary.map((s) => ({
        'Student Name': s.name,
        'Mathematics (100)': s.math,
        'Science (100)': s.science,
        'English (100)': s.english,
        'Coding (100)': s.coding,
        'Total Marks (400)': s.total,
        'Percentage (%)': `${s.percentage}%`,
        'Grade': s.grade
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Student_Marksheet');
      const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      downloadBlob(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `EducoLink_Marksheet_${Date.now()}.xlsx`);
      showFeedback('Excel (.xlsx) marksheet downloaded!');
    } catch {
      showFeedback('Failed to export Excel.');
    }
  };

  // ════════════════════════════════════════════════════════════════════
  // 6. FOCUS TIMER & AMBIENT AUDIO
  // ════════════════════════════════════════════════════════════════════
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [isTimerActive, setIsTimerActive] = useState(false);
  const [activeAudioSound, setActiveAudioSound] = useState(null); // 'rain' | 'white' | 'gamma'
  const ambientNodesRef = useRef(null);

  useEffect(() => {
    let t = null;
    if (isTimerActive && timerSeconds > 0) {
      t = setInterval(() => setTimerSeconds((s) => s - 1), 1000);
    } else if (isTimerActive && timerSeconds === 0) {
      playHarmonicChime();
      setIsTimerActive(false);
      setTimerSeconds(25 * 60);
      showFeedback('🔔 25-minute focus session finished! Great job!');
    }
    return () => clearInterval(t);
  }, [isTimerActive, timerSeconds]);

  const stopAmbient = () => {
    if (ambientNodesRef.current) {
      try {
        ambientNodesRef.current.forEach((n) => {
          if (n.stop) n.stop();
          if (n.disconnect) n.disconnect();
        });
      } catch (err) {
        console.error(err);
      }
      ambientNodesRef.current = null;
    }
    setActiveAudioSound(null);
  };

  const playAmbient = (type) => {
    stopAmbient();
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.35, ctx.currentTime);
      master.connect(ctx.destination);
      const nodes = [master];

      if (type === 'rain' || type === 'white') {
        const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const data = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < buf.length; i++) {
          const white = Math.random() * 2 - 1;
          last = (last + 0.02 * white) / 1.02;
          data[i] = last * 3.5;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const flt = ctx.createBiquadFilter();
        flt.type = type === 'rain' ? 'lowpass' : 'bandpass';
        flt.frequency.setValueAtTime(type === 'rain' ? 650 : 1200, ctx.currentTime);
        src.connect(flt);
        flt.connect(master);
        src.start();
        nodes.push(src, flt);
      } else {
        // 40Hz Gamma wave
        const o1 = ctx.createOscillator();
        const o2 = ctx.createOscillator();
        o1.frequency.setValueAtTime(200, ctx.currentTime);
        o2.frequency.setValueAtTime(240, ctx.currentTime);
        o1.connect(master);
        o2.connect(master);
        o1.start();
        o2.start();
        nodes.push(o1, o2);
      }
      ambientNodesRef.current = nodes;
      setActiveAudioSound(type);
      showFeedback(`Playing relaxing ${type} sound`);
    } catch {
      showFeedback('Audio error');
    }
  };

  // ════════════════════════════════════════════════════════════════════
  // 7. STUDY FLASHCARDS & FORMULA FORGE
  // ════════════════════════════════════════════════════════════════════
  const [flashcards, setFlashcards] = useState([
    { id: 1, q: 'What is the speed of light in vacuum?', a: 'c ≈ 3 × 10⁸ meters per second (299,792,458 m/s)' },
    { id: 2, q: 'What does DNA stand for?', a: 'Deoxyribonucleic Acid — carries genetic instructions in all living organisms.' },
    { id: 3, q: 'What is the Quadratic Formula?', a: 'x = (-b ± √(b² - 4ac)) / (2a)' },
    { id: 4, q: 'What is Ohm\'s Law in physics?', a: 'V = I · R (Voltage = Current × Resistance)' }
  ]);
  const [fcIndex, setFcIndex] = useState(0);
  const [fcFlipped, setFcFlipped] = useState(false);
  const currentCard = flashcards[fcIndex] || flashcards[0];

  return (
    <div className="productivity-page">
      <FloatingParticles />
      <GradientMesh colors={['#4338ca', '#6366f1', '#ec4899']} />

      {/* ── Top Hero Banner ── */}
      <motion.div
        className="productivity-hero-card"
        initial={{ opacity: 0, y: -15 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="productivity-hero-content">
          <div className="productivity-hero-badge">
            <IoSparklesOutline /> Everyday Student Tools
          </div>
          <h1>EducoLink Productivity Suite</h1>
          <p>
            Simple, powerful tools every student needs: create realistic AI handwritten notes on school lined paper in English & Hindi,
            combine or split PDFs, write essays with AI, make PowerPoint presentations, and calculate marks in Excel.
          </p>
          <div className="productivity-hero-stats">
            <span className="productivity-hero-stat-pill"><IoCreateOutline /> Handwritten Notes (Hindi & English)</span>
            <span className="productivity-hero-stat-pill"><IoDocumentOutline /> PDF Merger & Cutter</span>
            <span className="productivity-hero-stat-pill"><IoEaselOutline /> AI Presentation Maker</span>
            <span className="productivity-hero-stat-pill"><IoGridOutline /> Excel Marksheet Calculator</span>
          </div>
        </div>

        <div className="hero-quick-actions">
          <span className="hero-quick-title">⚡ Fast Tools</span>
          <button className="hero-quick-btn" onClick={() => setActiveHubId('handwritten')}>
            <IoCreateOutline /> AI Handwritten Notes
          </button>
          <button className="hero-quick-btn" onClick={() => setActiveHubId('ppt')}>
            <IoEaselOutline /> AI PowerPoint Slides
          </button>
          <button className="hero-quick-btn" onClick={() => setActiveHubId('pdf')}>
            <IoDocumentOutline /> PDF Tools (Merge/Cut)
          </button>
          <button className="hero-quick-btn" onClick={() => setActiveHubId('excel')}>
            <IoGridOutline /> Excel & Marksheets
          </button>
        </div>
      </motion.div>

      {/* ── Hub Navigation Bar ── */}
      <div className="productivity-nav-bar">
        <div className="productivity-hub-tabs">
          {HUBS.map((hub) => (
            <button
              key={hub.id}
              className={`productivity-hub-tab ${activeHubId === hub.id ? 'active' : ''}`}
              onClick={() => setActiveHubId(hub.id)}
            >
              {hub.icon}
              <span>{hub.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── Toast Notification ── */}
      <AnimatePresence>
        {feedbackMsg && (
          <motion.div
            className="productivity-feedback-toast"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
          >
            <IoCheckmarkCircleOutline style={{ fontSize: '1.2rem' }} />
            <span>{feedbackMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Main Active Tool Content ── */}
      <div className="productivity-workbench-card">
        {/* ════════════════════════════════════════════════════════════
            HUB 1: AI HANDWRITTEN NOTES (ON AUTHENTIC NOTEBOOK PAPER)
            ════════════════════════════════════════════════════════════ */}
        {activeHubId === 'handwritten' && (
          <div>
            <div className="workbench-header-bar">
              <div className="workbench-title-group">
                <h2>
                  <IoCreateOutline />
                  <span>AI Handwritten Notes Maker</span>
                </h2>
                <p>
                  Type or paste any text or study notes, choose your handwriting font, paper style and ink color, and download as a realistic handwritten image (PNG) or PDF!
                </p>
              </div>

              <div className="workbench-actions-group">
                <button
                  className={`prod-btn prod-btn-sm ${notesLanguage === 'en' ? 'prod-btn-primary' : 'prod-btn-secondary'}`}
                  onClick={() => switchNotesLanguage('en')}
                >
                  English Notes
                </button>
                <button
                  className={`prod-btn prod-btn-sm ${notesLanguage === 'hi' ? 'prod-btn-primary' : 'prod-btn-secondary'}`}
                  onClick={() => switchNotesLanguage('hi')}
                >
                  हिंदी नोट्स (Hindi)
                </button>
                <button className="prod-btn prod-btn-primary prod-btn-sm" onClick={downloadHandwrittenImage}>
                  <IoImageOutline /> Download Image (PNG)
                </button>
                <button className="prod-btn prod-btn-mint prod-btn-sm" onClick={downloadHandwrittenPdf}>
                  <IoDownloadOutline /> Download PDF
                </button>
              </div>
            </div>

            <div className="productivity-grid-main-side">
              {/* Left Column: Authentic Ruled Notebook Sheet */}
              <div className="notebook-preview-wrapper">
                <div
                  ref={notebookRef}
                  className={`notebook-sheet notebook-sheet-${paperStyle}`}
                >
                  {/* Authentic Red Margin Line */}
                  <div className="notebook-red-margin" />

                  {/* Notebook Header: Date & Page */}
                  <div className="notebook-header">
                    <span style={{ fontSize: '0.8rem', color: '#64748b' }}>EducoLink Smart Notebook</span>
                    <div className="notebook-header-stamp">
                      <span>DATE: <strong>{notebookDate}</strong></span>
                      <span>PAGE NO: <strong>{notebookPageNum}</strong></span>
                    </div>
                  </div>

                  {/* Actual Handwritten Notes Text on Lines */}
                  <div className={`notebook-content ${handwritingFont} ${inkColor}`}>
                    {handwrittenText}
                  </div>
                </div>
              </div>

              {/* Right Column: Customization Controls */}
              <div className="productivity-panel handwriting-controls-card">
                <span className="panel-section-title">Handwriting Settings</span>

                {/* Text Input Area */}
                <div className="prod-form-group">
                  <label className="prod-form-label">Write or Paste Notes</label>
                  <textarea
                    className="prod-textarea"
                    value={handwrittenText}
                    onChange={(e) => setHandwrittenText(e.target.value)}
                    style={{ minHeight: '140px' }}
                    placeholder="Type or paste your lecture notes, essay, or homework here..."
                  />
                </div>

                {/* Handwriting Font Style */}
                <div className="prod-form-group">
                  <label className="prod-form-label">Handwriting Font Style</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
                    {[
                      { id: 'font-caveat', label: '✍️ Casual Student' },
                      { id: 'font-kalam', label: '🖊️ Kalam (English/हिंदी)' },
                      { id: 'font-dancing', label: '🖋️ Cursive Script' },
                      { id: 'font-indie', label: '📝 Neat Print' },
                      { id: 'font-architect', label: '📐 Technical Notes' },
                      { id: 'font-shadows', label: '✨ Quick Scribble' }
                    ].map((f) => (
                      <button
                        key={f.id}
                        className={`paper-style-btn ${handwritingFont === f.id ? 'active' : ''}`}
                        onClick={() => setHandwritingFont(f.id)}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Notebook Paper Texture */}
                <div className="prod-form-group">
                  <label className="prod-form-label">Notebook Paper Style</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
                    {[
                      { id: 'ruled', label: '📜 School Blue Ruled' },
                      { id: 'legal', label: '🗒️ Yellow Legal Pad' },
                      { id: 'grid', label: '📐 Math Graph Grid' },
                      { id: 'plain', label: '📄 Plain Ivory Paper' }
                    ].map((p) => (
                      <button
                        key={p.id}
                        className={`paper-style-btn ${paperStyle === p.id ? 'active' : ''}`}
                        onClick={() => setPaperStyle(p.id)}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Pen Ink Color */}
                <div className="prod-form-group">
                  <label className="prod-form-label">Pen Ink Color</label>
                  <div className="swatch-group">
                    {[
                      { id: 'ink-blue', color: '#1e40af', title: 'Ballpoint Blue' },
                      { id: 'ink-black', color: '#0f172a', title: 'Black Gel Pen' },
                      { id: 'ink-gel-dark', color: '#1e1b4b', title: 'Midnight Blue' },
                      { id: 'ink-red', color: '#b91c1c', title: 'Correction Red' },
                      { id: 'ink-green', color: '#047857', title: 'Scholar Green' },
                      { id: 'ink-purple', color: '#6b21a8', title: 'Purple Ink' }
                    ].map((ink) => (
                      <button
                        key={ink.id}
                        className={`ink-color-btn ${inkColor === ink.id ? 'active' : ''}`}
                        style={{ backgroundColor: ink.color }}
                        title={ink.title}
                        onClick={() => setInkColor(ink.id)}
                      />
                    ))}
                  </div>
                </div>

                {/* Date & Page stamp inputs */}
                <div className="prod-form-row">
                  <div className="prod-form-group">
                    <label className="prod-form-label">Header Date</label>
                    <input
                      type="text"
                      className="prod-input"
                      value={notebookDate}
                      onChange={(e) => setNotebookDate(e.target.value)}
                    />
                  </div>
                  <div className="prod-form-group">
                    <label className="prod-form-label">Page Number</label>
                    <input
                      type="text"
                      className="prod-input"
                      value={notebookPageNum}
                      onChange={(e) => setNotebookPageNum(e.target.value)}
                    />
                  </div>
                </div>

                {/* Direct Action Buttons */}
                <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.5rem' }}>
                  <button className="prod-btn prod-btn-primary" style={{ flex: 1 }} onClick={downloadHandwrittenImage}>
                    <IoImageOutline /> Download Image
                  </button>
                  <button className="prod-btn prod-btn-secondary" onClick={() => copyText(handwrittenText, 'Text')}>
                    <IoCopyOutline />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════
            HUB 2: PDF TOOLS (MERGE, CUT, WATERMARK, CREATE)
            ════════════════════════════════════════════════════════════ */}
        {activeHubId === 'pdf' && (
          <div>
            <div className="workbench-header-bar">
              <div className="workbench-title-group">
                <h2>
                  <IoDocumentOutline />
                  <span>PDF Master Tools</span>
                </h2>
                <p>Everything you need for PDF files: combine multiple PDFs, cut/split pages, stamp watermarks, or create fresh PDFs.</p>
              </div>

              <div className="workbench-actions-group">
                {[
                  { id: 'merge', label: '1. Combine PDFs' },
                  { id: 'split', label: '2. Cut / Split Pages' },
                  { id: 'watermark', label: '3. Add Watermark' },
                  { id: 'create', label: '4. Create PDF Document' }
                ].map((st) => (
                  <button
                    key={st.id}
                    className={`prod-btn prod-btn-sm ${pdfSubTool === st.id ? 'prod-btn-primary' : 'prod-btn-secondary'}`}
                    onClick={() => setPdfSubTool(st.id)}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Subtool 1: Combine PDFs */}
            {pdfSubTool === 'merge' && (
              <div className="productivity-grid-split">
                <div className="productivity-panel">
                  <span className="panel-section-title">Select PDFs to Combine</span>
                  <label className="productivity-dropzone">
                    <input type="file" accept=".pdf" multiple style={{ display: 'none' }} onChange={handlePdfMergeUpload} />
                    <IoCloudUploadOutline className="dropzone-icon" />
                    <div className="dropzone-title">Click to upload 2 or more PDFs</div>
                    <div className="dropzone-subtitle">They will be combined into a single file in the exact order below</div>
                  </label>

                  <div className="prod-file-list">
                    {pdfMergeFiles.length === 0 ? (
                      <div style={{ textAlign: 'center', color: '#94a3b8', padding: '1rem', fontSize: '0.84rem' }}>
                        No files added yet. Upload 2 or more PDFs above.
                      </div>
                    ) : (
                      pdfMergeFiles.map((file, idx) => (
                        <div key={`${file.name}-${idx}`} className="prod-file-item">
                          <div className="file-item-info">
                            <IoDocumentOutline style={{ color: '#4338ca' }} />
                            <span>{idx + 1}. {file.name}</span>
                            <span style={{ color: '#94a3b8', fontSize: '0.74rem' }}>({file.pageCount} pgs)</span>
                          </div>
                          <div className="file-item-actions">
                            <button className="prod-btn prod-btn-danger prod-btn-sm" onClick={() => setPdfMergeFiles((p) => p.filter((_, i) => i !== idx))}>
                              <IoTrashOutline />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="productivity-panel">
                  <span className="panel-section-title">Download Combined File</span>
                  <div className="productivity-metric-card">
                    <span className="metric-label">Files to Combine</span>
                    <span className="metric-val">{pdfMergeFiles.length} PDFs</span>
                    <span className="metric-sub">Total {pdfMergeFiles.reduce((acc, f) => acc + f.pageCount, 0)} pages</span>
                  </div>

                  <button className="prod-btn prod-btn-primary" onClick={executeMergePdfs} disabled={pdfMergeFiles.length < 2} style={{ marginTop: '1rem' }}>
                    <IoDownloadOutline /> Combine All & Download PDF
                  </button>
                </div>
              </div>
            )}

            {/* Subtool 2: Cut / Split Pages */}
            {pdfSubTool === 'split' && (
              <div className="productivity-grid-split">
                <div className="productivity-panel">
                  <span className="panel-section-title">Choose PDF to Cut</span>
                  <label className="productivity-dropzone">
                    <input type="file" accept=".pdf" style={{ display: 'none' }} onChange={handleSplitPdfUpload} />
                    <IoCloudUploadOutline className="dropzone-icon" />
                    <div className="dropzone-title">{splitPdfFile ? splitPdfFile.name : 'Upload PDF file'}</div>
                    <div className="dropzone-subtitle">{splitPdfFile ? `${splitTotalPages} Total Pages Found` : 'Extract chapters, assignments or specific pages'}</div>
                  </label>

                  <div className="prod-form-row">
                    <div className="prod-form-group">
                      <label className="prod-form-label">Start Page Number</label>
                      <input
                        type="number"
                        min="1"
                        max={splitTotalPages}
                        className="prod-input"
                        value={splitStartPage}
                        onChange={(e) => setSplitStartPage(Number(e.target.value))}
                      />
                    </div>
                    <div className="prod-form-group">
                      <label className="prod-form-label">End Page Number</label>
                      <input
                        type="number"
                        min={splitStartPage}
                        max={splitTotalPages}
                        className="prod-input"
                        value={splitEndPage}
                        onChange={(e) => setSplitEndPage(Number(e.target.value))}
                      />
                    </div>
                  </div>

                  <button className="prod-btn prod-btn-primary" onClick={executeSplitPdf} disabled={!splitPdfFile}>
                    <IoDownloadOutline /> Cut & Download Pages ({splitStartPage} to {splitEndPage})
                  </button>
                </div>

                <div className="productivity-panel">
                  <span className="panel-section-title">Instructions</span>
                  <p style={{ fontSize: '0.84rem', color: '#64748b', lineHeight: 1.6 }}>
                    1. Upload any PDF file (e.g. textbook, assignment).<br />
                    2. Choose the start and end page you need.<br />
                    3. Click Cut & Download. Only those exact pages will be saved!
                  </p>
                </div>
              </div>
            )}

            {/* Subtool 3: Watermark */}
            {pdfSubTool === 'watermark' && (
              <div className="productivity-grid-split">
                <div className="productivity-panel">
                  <span className="panel-section-title">Add Stamp / Watermark</span>
                  <label className="productivity-dropzone">
                    <input type="file" accept=".pdf" style={{ display: 'none' }} onChange={(e) => setWatermarkFile(e.target.files?.[0])} />
                    <IoCloudUploadOutline className="dropzone-icon" />
                    <div className="dropzone-title">{watermarkFile ? watermarkFile.name : 'Upload PDF'}</div>
                  </label>

                  <div className="prod-form-group">
                    <label className="prod-form-label">Watermark Text (e.g. DRAFT, CONFIDENTIAL, or your Name)</label>
                    <input
                      type="text"
                      className="prod-input"
                      value={watermarkText}
                      onChange={(e) => setWatermarkText(e.target.value)}
                    />
                  </div>

                  <button className="prod-btn prod-btn-primary" onClick={executeWatermark} disabled={!watermarkFile}>
                    <IoDownloadOutline /> Stamp Watermark & Download
                  </button>
                </div>

                <div className="productivity-panel">
                  <span className="panel-section-title">Preview Stamp</span>
                  <div style={{ height: '180px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <span style={{ fontSize: '1.4rem', fontWeight: 'bold', color: '#4338ca', opacity: 0.35, transform: 'rotate(-25deg)' }}>
                      {watermarkText}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Subtool 4: Create PDF */}
            {pdfSubTool === 'create' && (
              <div className="productivity-grid-split">
                <div className="productivity-panel">
                  <span className="panel-section-title">Write Notes into PDF</span>
                  <div className="prod-form-group">
                    <label className="prod-form-label">Document Title</label>
                    <input type="text" className="prod-input" value={pdfTitle} onChange={(e) => setPdfTitle(e.target.value)} />
                  </div>
                  <div className="prod-form-group">
                    <label className="prod-form-label">Author Name</label>
                    <input type="text" className="prod-input" value={pdfAuthor} onChange={(e) => setPdfAuthor(e.target.value)} />
                  </div>
                  <div className="prod-form-group">
                    <label className="prod-form-label">Notes Content</label>
                    <textarea
                      className="prod-textarea"
                      value={pdfBody}
                      onChange={(e) => setPdfBody(e.target.value)}
                      style={{ minHeight: '120px' }}
                    />
                  </div>
                  <button className="prod-btn prod-btn-primary" onClick={executeCreateCleanPdf}>
                    <IoDownloadOutline /> Download Branded PDF
                  </button>
                </div>

                <div className="productivity-panel">
                  <span className="panel-section-title">Resulting Document</span>
                  <p style={{ fontSize: '0.84rem', color: '#64748b' }}>
                    Generates a formal, beautiful A4 document with the EducoLink header banner, author stamp, and formatted margins.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════
            HUB 3: WORD & AI ESSAY / DOCUMENT WRITER
            ════════════════════════════════════════════════════════════ */}
        {activeHubId === 'word' && (
          <div>
            <div className="workbench-header-bar">
              <div className="workbench-title-group">
                <h2>
                  <IoBookOutline />
                  <span>Word & AI Document Writer</span>
                </h2>
                <p>Generate essays, summaries and assignments on any topic, clean text, and convert into handwritten notes.</p>
              </div>

              <div className="workbench-actions-group">
                <button className="prod-btn prod-btn-primary prod-btn-sm" onClick={sendDocToHandwrittenNotes}>
                  <IoCreateOutline /> Convert to Handwritten Notes
                </button>
                <button className="prod-btn prod-btn-secondary prod-btn-sm" onClick={() => downloadTextFile(generatedDoc, `Document_${Date.now()}.doc`)}>
                  <IoDownloadOutline /> Download .doc
                </button>
              </div>
            </div>

            <div className="productivity-grid-main-side">
              {/* Left Column: Document Editor */}
              <div className="productivity-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="panel-section-title">Document Content</span>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button className="prod-btn prod-btn-secondary prod-btn-sm" onClick={() => setGeneratedDoc((p) => p.toUpperCase())}>UPPER</button>
                    <button className="prod-btn prod-btn-secondary prod-btn-sm" onClick={() => setGeneratedDoc((p) => p.toLowerCase())}>lower</button>
                    <button className="prod-btn prod-btn-secondary prod-btn-sm" onClick={() => setGeneratedDoc((p) => p.replace(/\s+/g, ' ').trim())}>Clean Spaces</button>
                  </div>
                </div>

                <textarea
                  className="prod-textarea"
                  value={generatedDoc}
                  onChange={(e) => setGeneratedDoc(e.target.value)}
                  style={{ minHeight: '320px' }}
                />

                <div className="productivity-metrics-row">
                  <div className="productivity-metric-card">
                    <span className="metric-label">Word Count</span>
                    <span className="metric-val">{wordsCount}</span>
                    <span className="metric-sub">{charsCount} characters</span>
                  </div>
                  <div className="productivity-metric-card">
                    <span className="metric-label">Reading Time</span>
                    <span className="metric-val">{readingMins} min</span>
                    <span className="metric-sub">Average reading speed</span>
                  </div>
                </div>
              </div>

              {/* Right Column: AI Generator Controls */}
              <div className="productivity-panel">
                <span className="panel-section-title">✨ Generate New Essay / Report</span>

                <div className="prod-form-group">
                  <label className="prod-form-label">What is the topic?</label>
                  <input
                    type="text"
                    className="prod-input"
                    value={essayTopic}
                    onChange={(e) => setEssayTopic(e.target.value)}
                    placeholder="e.g. Solar Energy, Python Basics..."
                  />
                </div>

                <div className="prod-form-group">
                  <label className="prod-form-label">Document Type</label>
                  <select className="prod-select" value={docType} onChange={(e) => setDocType(e.target.value)}>
                    <option value="essay">College / School Essay</option>
                    <option value="summary">Study Revision Summary</option>
                    <option value="assignment">Assignment Answer</option>
                  </select>
                </div>

                <button
                  className="prod-btn prod-btn-primary"
                  onClick={generateAiDocument}
                  disabled={isGeneratingDoc}
                  style={{ marginTop: '0.5rem' }}
                >
                  <IoSparklesOutline /> {isGeneratingDoc ? 'Writing...' : 'Generate with AI'}
                </button>

                <div style={{ marginTop: '1.5rem', padding: '1rem', background: '#eef2ff', borderRadius: '8px', fontSize: '0.82rem', color: '#312e81' }}>
                  <strong>💡 Pro-Tip:</strong> Once generated, click &quot;Convert to Handwritten Notes&quot; at the top to instantly turn this essay into real notebook handwriting!
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════
            HUB 4: AI POWERPOINT / PRESENTATION SLIDE GENERATOR
            ════════════════════════════════════════════════════════════ */}
        {activeHubId === 'ppt' && (
          <div>
            <div className="workbench-header-bar">
              <div className="workbench-title-group">
                <h2>
                  <IoEaselOutline />
                  <span>AI PowerPoint / Slide Generator</span>
                </h2>
                <p>Generate presentation slide decks from any topic with bullet points, themes and speaker notes.</p>
              </div>

              <div className="workbench-actions-group">
                <button className="prod-btn prod-btn-primary prod-btn-sm" onClick={exportHtmlSlideshow}>
                  <IoDownloadOutline /> Download Interactive Slideshow
                </button>
              </div>
            </div>

            <div className="productivity-grid-main-side">
              {/* Left Column: Live Slide Deck Card */}
              <div className="productivity-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
                  <span className="panel-section-title">
                    Slide {currentSlideIndex + 1} of {slidesData.length}
                  </span>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    {['indigo', 'dark', 'emerald', 'minimal'].map((th) => (
                      <button
                        key={th}
                        className={`prod-btn prod-btn-sm ${slideTheme === th ? 'prod-btn-primary' : 'prod-btn-secondary'}`}
                        onClick={() => setSlideTheme(th)}
                        style={{ textTransform: 'capitalize' }}
                      >
                        {th}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`slide-preview-deck slide-theme-${slideTheme}`}>
                  <div className="slide-top-meta">
                    <span>EducoLink Presentation</span>
                    <span>Slide {currentSlideIndex + 1}</span>
                  </div>
                  <div>
                    <h3 className="slide-headline">{slidesData[currentSlideIndex]?.title}</h3>
                    <p style={{ opacity: 0.85, fontSize: '0.9rem', marginBottom: '1rem' }}>{slidesData[currentSlideIndex]?.subtitle}</p>
                    <ul className="slide-bullets">
                      {slidesData[currentSlideIndex]?.bullets.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="slide-notes-card">
                    <strong>🎤 Speaker Tip:</strong> {slidesData[currentSlideIndex]?.notes}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1rem', alignItems: 'center' }}>
                  <button
                    className="prod-btn prod-btn-secondary"
                    onClick={() => setCurrentSlideIndex((p) => Math.max(0, p - 1))}
                    disabled={currentSlideIndex === 0}
                  >
                    <IoArrowBackOutline /> Previous
                  </button>
                  <span style={{ fontSize: '0.84rem', fontWeight: 'bold' }}>
                    {currentSlideIndex + 1} / {slidesData.length}
                  </span>
                  <button
                    className="prod-btn prod-btn-secondary"
                    onClick={() => setCurrentSlideIndex((p) => Math.min(slidesData.length - 1, p + 1))}
                    disabled={currentSlideIndex === slidesData.length - 1}
                  >
                    Next <IoArrowForwardOutline />
                  </button>
                </div>
              </div>

              {/* Right Column: AI Slide Generator Controls */}
              <div className="productivity-panel">
                <span className="panel-section-title">Create Slides with AI</span>
                <div className="prod-form-group">
                  <label className="prod-form-label">Presentation Topic</label>
                  <input
                    type="text"
                    className="prod-input"
                    value={slideTopic}
                    onChange={(e) => setSlideTopic(e.target.value)}
                    placeholder="e.g. Space Exploration, Robotics..."
                  />
                </div>
                <div className="prod-form-group">
                  <label className="prod-form-label">Target Level</label>
                  <select className="prod-select" value={slideLevel} onChange={(e) => setSlideLevel(e.target.value)}>
                    <option value="school">School / Beginner</option>
                    <option value="college">College / University</option>
                    <option value="pro">Professional Conference</option>
                  </select>
                </div>

                <button className="prod-btn prod-btn-primary" onClick={generateSlidesWithAi} style={{ marginTop: '0.5rem' }}>
                  <IoSparklesOutline /> Generate Presentation Slides
                </button>

                <div style={{ marginTop: '1.5rem', padding: '1rem', background: '#f8fafc', borderRadius: '8px', fontSize: '0.82rem', color: '#64748b' }}>
                  Download the interactive presentation to present fullscreen in Google Chrome, Edge, or Safari with left/right arrow keys!
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════
            HUB 5: EXCEL & STUDENT MARKSHEET CALCULATOR
            ════════════════════════════════════════════════════════════ */}
        {activeHubId === 'excel' && (
          <div>
            <div className="workbench-header-bar">
              <div className="workbench-title-group">
                <h2>
                  <IoGridOutline />
                  <span>Excel & Grade Calculator</span>
                </h2>
                <p>Calculate student percentages, grades, and totals in a table, and download as an Excel (.xlsx) file.</p>
              </div>

              <div className="workbench-actions-group">
                <button className="prod-btn prod-btn-mint prod-btn-sm" onClick={exportStudentsToExcel}>
                  <IoDownloadOutline /> Download Excel (.xlsx)
                </button>
              </div>
            </div>

            <div className="productivity-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="panel-section-title">Student Score Marksheet</span>
                <button
                  className="prod-btn prod-btn-secondary prod-btn-sm"
                  onClick={() => setStudents((p) => [...p, { id: Date.now(), name: `Student ${p.length + 1}`, math: 80, science: 80, english: 80, coding: 80 }])}
                >
                  <IoAddOutline /> Add Student
                </button>
              </div>

              <div className="prod-table-container">
                <table className="prod-data-table">
                  <thead>
                    <tr>
                      <th>Student Name</th>
                      <th>Maths (100)</th>
                      <th>Science (100)</th>
                      <th>English (100)</th>
                      <th>Coding (100)</th>
                      <th>Total (400)</th>
                      <th>Percentage</th>
                      <th>Grade</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentSummary.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <input
                            type="text"
                            className="prod-input"
                            style={{ padding: '0.3rem 0.5rem', width: '130px' }}
                            value={s.name}
                            onChange={(e) => {
                              const val = e.target.value;
                              setStudents((prev) => prev.map((item) => (item.id === s.id ? { ...item, name: val } : item)));
                            }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            className="prod-input"
                            style={{ padding: '0.3rem 0.5rem', width: '65px' }}
                            value={s.math}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setStudents((prev) => prev.map((item) => (item.id === s.id ? { ...item, math: val } : item)));
                            }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            className="prod-input"
                            style={{ padding: '0.3rem 0.5rem', width: '65px' }}
                            value={s.science}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setStudents((prev) => prev.map((item) => (item.id === s.id ? { ...item, science: val } : item)));
                            }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            className="prod-input"
                            style={{ padding: '0.3rem 0.5rem', width: '65px' }}
                            value={s.english}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setStudents((prev) => prev.map((item) => (item.id === s.id ? { ...item, english: val } : item)));
                            }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            className="prod-input"
                            style={{ padding: '0.3rem 0.5rem', width: '65px' }}
                            value={s.coding}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setStudents((prev) => prev.map((item) => (item.id === s.id ? { ...item, coding: val } : item)));
                            }}
                          />
                        </td>
                        <td><strong>{s.total}</strong></td>
                        <td><strong style={{ color: '#00685a' }}>{s.percentage}%</strong></td>
                        <td>
                          <span style={{
                            padding: '0.2rem 0.5rem',
                            borderRadius: '4px',
                            fontWeight: 'bold',
                            backgroundColor: s.grade.startsWith('A') ? '#dcfce7' : '#fef3c7',
                            color: s.grade.startsWith('A') ? '#15803d' : '#b45309'
                          }}>
                            {s.grade}
                          </span>
                        </td>
                        <td>
                          <button className="prod-btn prod-btn-danger prod-btn-sm" onClick={() => setStudents((p) => p.filter((x) => x.id !== s.id))}>
                            <IoTrashOutline />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════
            HUB 6: FOCUS STUDY TIMER & AMBIENT AUDIO
            ════════════════════════════════════════════════════════════ */}
        {activeHubId === 'timer' && (
          <div>
            <div className="workbench-header-bar">
              <div className="workbench-title-group">
                <h2>
                  <IoTimeOutline />
                  <span>25-Minute Study Timer & Relaxing Audio</span>
                </h2>
                <p>Stay focused with simple Pomodoro intervals and play soothing rain or white noise to block room distractions.</p>
              </div>
            </div>

            <div className="productivity-grid-split">
              {/* Pomodoro Clock */}
              <div className="productivity-panel pomodoro-display">
                <span className="panel-section-title">Focus Clock</span>
                <div className="pomodoro-dial">
                  <div className="pomodoro-time-text">
                    <span className="pomodoro-clock">
                      {Math.floor(timerSeconds / 60)}:{(timerSeconds % 60).toString().padStart(2, '0')}
                    </span>
                    <span className="pomodoro-phase">{isTimerActive ? 'Deep Study' : 'Ready'}</span>
                  </div>
                </div>

                <div className="pomodoro-controls">
                  <button
                    className={`prod-btn ${isTimerActive ? 'prod-btn-danger' : 'prod-btn-primary'}`}
                    onClick={() => setIsTimerActive(!isTimerActive)}
                    style={{ minWidth: '130px' }}
                  >
                    {isTimerActive ? <><IoPauseOutline /> Pause</> : <><IoPlayOutline /> Start Study</>}
                  </button>
                  <button className="prod-btn prod-btn-secondary" onClick={() => { setIsTimerActive(false); setTimerSeconds(25 * 60); }}>
                    <IoRefreshOutline /> Reset (25m)
                  </button>
                </div>
              </div>

              {/* Ambient Relaxing Sounds */}
              <div className="productivity-panel">
                <span className="panel-section-title">Soothing Study Soundscapes</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {[
                    { id: 'rain', title: '🌧️ Gentle Rainstorm', desc: 'Soft raindrops to mask noisy hostel or home environments' },
                    { id: 'white', title: '💨 Warm White Noise', desc: 'Consistent gentle hum for reading and memorizing' },
                    { id: 'gamma', title: '🧠 40Hz Focus Wave', desc: 'Binaural study tone to enhance cognitive clarity' }
                  ].map((snd) => (
                    <div key={snd.id} className="soundscape-card">
                      <div>
                        <div className="soundscape-title">{snd.title}</div>
                        <div className="soundscape-desc">{snd.desc}</div>
                      </div>
                      {activeAudioSound === snd.id ? (
                        <button className="prod-btn prod-btn-danger prod-btn-sm" onClick={stopAmbient}>
                          <IoVolumeMuteOutline /> Stop
                        </button>
                      ) : (
                        <button className="prod-btn prod-btn-primary prod-btn-sm" onClick={() => playAmbient(snd.id)}>
                          <IoPlayOutline /> Play
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════
            HUB 7: STUDY FLASHCARDS & QUICK FORMULA SHORTCUTS
            ════════════════════════════════════════════════════════════ */}
        {activeHubId === 'study' && (
          <div>
            <div className="workbench-header-bar">
              <div className="workbench-title-group">
                <h2>
                  <IoSparklesOutline />
                  <span>Quick Flashcards & Formula Shortcuts</span>
                </h2>
                <p>Flip cards for quick exam revision, or click math & science symbols to copy them immediately.</p>
              </div>
            </div>

            <div className="productivity-grid-split">
              {/* 3D Flip Flashcards */}
              <div className="productivity-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="panel-section-title">Revision Card {fcIndex + 1} of {flashcards.length}</span>
                  <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Click card to flip ↻</span>
                </div>

                <div className="flashcard-stage" onClick={() => setFcFlipped(!fcFlipped)}>
                  <div className={`flashcard-inner ${fcFlipped ? 'flipped' : ''}`}>
                    <div className="flashcard-front">
                      <span className="flashcard-tag">Question</span>
                      <p className="flashcard-prompt">{currentCard?.q}</p>
                      <span className="flashcard-hint">Click to see answer</span>
                    </div>
                    <div className="flashcard-back">
                      <span className="flashcard-tag">Answer</span>
                      <p className="flashcard-prompt">{currentCard?.a}</p>
                      <span className="flashcard-hint">Click to flip back</span>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <button
                    className="prod-btn prod-btn-secondary"
                    onClick={() => { setFcIndex((p) => Math.max(0, p - 1)); setFcFlipped(false); }}
                    disabled={fcIndex === 0}
                  >
                    <IoArrowBackOutline /> Previous
                  </button>
                  <button
                    className="prod-btn prod-btn-secondary"
                    onClick={() => { setFcIndex((p) => Math.min(flashcards.length - 1, p + 1)); setFcFlipped(false); }}
                    disabled={fcIndex === flashcards.length - 1}
                  >
                    Next <IoArrowForwardOutline />
                  </button>
                </div>
              </div>

              {/* Math & Science Symbol Shortcuts */}
              <div className="productivity-panel">
                <span className="panel-section-title">Click to Copy Math & Science Symbols</span>
                <div className="formula-symbol-palette">
                  {['π', '√', '²', '³', '±', '∫', '∑', '∞', '≈', '≠', '≤', '≥', 'α', 'β', 'γ', 'θ', 'λ', 'μ', 'Δ', 'Ω', '→', '⇌', '°C', 'F = ma', 'E = mc²', 'a² + b² = c²'].map((s) => (
                    <button
                      key={s}
                      className="formula-symbol-btn"
                      onClick={() => copyText(s, s)}
                      title={`Click to copy ${s}`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.8rem' }}>
                  Clicking any symbol copies it directly to your clipboard so you can paste it into notes, assignments, or Google Docs!
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
