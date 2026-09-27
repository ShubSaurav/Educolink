import { useState, useRef } from 'react';
import {
  IoCreateOutline, IoDownloadOutline, IoCopyOutline,
  IoColorPaletteOutline, IoImageOutline, IoDocumentOutline,
  IoLanguageOutline, IoLayersOutline, IoAddOutline, IoTrashOutline,
  IoArrowBackOutline, IoArrowForwardOutline
} from 'react-icons/io5';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

const SAMPLE_NOTES_EN = `Physics Lecture Notes — Wave Mechanics
Date: 27th September | Prof. Harrison

1. Simple Harmonic Motion (SHM):
   - Periodic motion where the restoring force is directly proportional to displacement.
   - Restoring Force Equation: F = -k · x
   - Acceleration: a = -(ω²) · x

2. Energy Conservation in Waves:
   - Total Mechanical Energy = Kinetic Energy + Potential Energy
   - E_total = 0.5 · k · A² (Constant throughout motion)

3. Key Takeaway & Exam Warning:
   - Amplitude dictates total wave energy!
   - Frequency dictates pitch (sound) and color (light). Never confuse the two during numerical calculations!`;

const SAMPLE_NOTES_HI = `भौतिक विज्ञान व्याख्यान नोट्स (Physics Notes in Hindi)
दिनांक: २७ सितम्बर | कक्षा व्याख्यान

१. न्यूटन के गति के नियम:
   • प्रथम नियम (जड़त्व का नियम): प्रत्येक वस्तु अपनी विरामावस्था में बनी रहती है जब तक उस पर बाह्य बल न लगे।
   • द्वितीय नियम: संवेग परिवर्तन की दर लगाए गए बल के समानुपाती होती है (F = m · a)।
   • तृतीय नियम: प्रत्येक क्रिया के बराबर और विपरीत प्रतिक्रिया होती है।

२. गुरुत्वाकर्षण का सार्वत्रिक नियम:
   • F = G · (m₁ · m₂) / r²
   • जहाँ G = 6.674 × 10⁻¹¹ N·m²/kg²

महत्वपूर्ण बिंदु:
परीक्षा के लिए सभी सूत्रों की इकाइयाँ (Units) और विमीय सूत्र (Dimensional Formulae) अवश्य याद रखें!`;

export default function HandwrittenNotes({ onShowFeedback, initialText = '' }) {
  const [hwSubTab, setHwSubTab] = useState('canvas'); // 'canvas' | 'binder'
  const [handwrittenText, setHandwrittenText] = useState(initialText || SAMPLE_NOTES_EN);
  const [handwritingFont, setHandwritingFont] = useState('font-caveat');
  const [paperStyle, setPaperStyle] = useState('ruled'); // 'ruled' | 'legal' | 'grid' | 'plain'
  const [inkColor, setInkColor] = useState('ink-blue');
  const [notebookDate, setNotebookDate] = useState('27-09-2026');
  const [notebookPageNum, setNotebookPageNum] = useState('01');
  const [notesLanguage, setNotesLanguage] = useState('en');
  const [isExporting, setIsExporting] = useState(false);
  const notebookRef = useRef(null);

  // Multi-page Notebook Binder State
  const [notebookPages, setNotebookPages] = useState([
    {
      id: 'pg-1',
      pageNum: '01',
      date: '27-09-2026',
      title: 'Page 1: Wave Mechanics & SHM',
      text: SAMPLE_NOTES_EN
    },
    {
      id: 'pg-2',
      pageNum: '02',
      date: '27-09-2026',
      title: 'Page 2: Hindi Physics Formulae',
      text: SAMPLE_NOTES_HI
    }
  ]);

  const switchNotesLanguage = (lang) => {
    setNotesLanguage(lang);
    if (lang === 'hi') {
      setHandwrittenText(SAMPLE_NOTES_HI);
      setHandwritingFont('font-kalam');
      onShowFeedback('Switched to Hindi notes with Kalam handwriting font');
    } else {
      setHandwrittenText(SAMPLE_NOTES_EN);
      setHandwritingFont('font-caveat');
      onShowFeedback('Switched to English notes');
    }
  };

  const downloadHandwrittenImage = async () => {
    if (!notebookRef.current) return;
    setIsExporting(true);
    try {
      onShowFeedback('Rendering high-resolution handwriting image...');
      const canvas = await html2canvas(notebookRef.current, {
        scale: 2.5,
        useCORS: true,
        backgroundColor: '#ffffff'
      });
      const imgUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = imgUrl;
      a.download = `Handwritten_Notes_${Date.now()}.png`;
      a.click();
      onShowFeedback('Handwritten notes downloaded as PNG image!');
    } catch (err) {
      console.error(err);
      onShowFeedback('Could not capture handwritten image.');
    } finally {
      setIsExporting(false);
    }
  };

  const downloadHandwrittenPdf = async () => {
    if (!notebookRef.current) return;
    setIsExporting(true);
    try {
      onShowFeedback('Generating handwritten PDF document...');
      const canvas = await html2canvas(notebookRef.current, {
        scale: 2.5,
        useCORS: true,
        backgroundColor: '#ffffff'
      });
      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pageWidth - 48;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      pdf.addImage(imgData, 'JPEG', 24, 24, imgWidth, Math.min(pageHeight - 48, imgHeight));
      pdf.save(`Handwritten_Notes_${Date.now()}.pdf`);
      onShowFeedback('Handwritten notes PDF downloaded!');
    } catch (err) {
      console.error(err);
      onShowFeedback('Failed to export handwritten PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  // Multi-page Binder operations
  const saveCurrentToBinder = () => {
    const newPage = {
      id: `pg-${Date.now()}`,
      pageNum: String(notebookPages.length + 1).padStart(2, '0'),
      date: notebookDate,
      title: `Page ${notebookPages.length + 1}: ${handwrittenText.slice(0, 30)}...`,
      text: handwrittenText
    };
    setNotebookPages((prev) => [...prev, newPage]);
    onShowFeedback('Saved current notebook page to binder!');
  };

  const loadPageFromBinder = (page) => {
    setHandwrittenText(page.text);
    setNotebookDate(page.date);
    setNotebookPageNum(page.pageNum);
    setHwSubTab('canvas');
    onShowFeedback(`Loaded "${page.title}" into canvas editor!`);
  };

  const removePageFromBinder = (id) => {
    setNotebookPages((prev) => prev.filter((p) => p.id !== id));
    onShowFeedback('Removed page from notebook binder.');
  };

  return (
    <div className="handwriting-studio-container">
      {/* ── Sub Navigation Tabs ── */}
      <div className="pdf-subtabs-bar">
        {[
          { id: 'canvas', label: '1. Realistic Notebook Paper Canvas', icon: <IoCreateOutline /> },
          { id: 'binder', label: `2. Multi-Page Notebook Binder (${notebookPages.length} Pages)`, icon: <IoLayersOutline /> }
        ].map((tab) => (
          <button
            key={tab.id}
            className={`pdf-subtab-btn ${hwSubTab === tab.id ? 'active' : ''}`}
            onClick={() => setHwSubTab(tab.id)}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {hwSubTab === 'canvas' && (
        <div>
          {/* Top Header Bar */}
          <div className="workbench-header-bar" style={{ marginTop: '0.8rem' }}>
            <div className="workbench-title-group">
              <h2>
                <IoCreateOutline />
                <span>AI Handwritten Notes Maker</span>
              </h2>
              <p>Turn typed text into realistic handwriting on lined notebook paper, yellow legal pads, or math graph paper.</p>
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
              <button className="prod-btn prod-btn-secondary prod-btn-sm" onClick={saveCurrentToBinder}>
                <IoLayersOutline /> Save to Binder
              </button>
              <button className="prod-btn prod-btn-primary prod-btn-sm" onClick={downloadHandwrittenImage} disabled={isExporting}>
                <IoImageOutline /> Download Image (PNG)
              </button>
              <button className="prod-btn prod-btn-mint prod-btn-sm" onClick={downloadHandwrittenPdf} disabled={isExporting}>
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
                <div className="notebook-red-margin" />

                <div className="notebook-header">
                  <span style={{ fontSize: '0.8rem', color: '#64748b' }}>EducoLink Smart Notebook</span>
                  <div className="notebook-header-stamp">
                    <span>DATE: <strong>{notebookDate}</strong></span>
                    <span>PAGE NO: <strong>{notebookPageNum}</strong></span>
                  </div>
                </div>

                <div className={`notebook-content ${handwritingFont} ${inkColor}`}>
                  {handwrittenText}
                </div>
              </div>
            </div>

            {/* Right Column: Customization Controls */}
            <div className="productivity-panel handwriting-controls-card">
              <span className="panel-section-title">Handwriting Settings</span>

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

              <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.5rem' }}>
                <button className="prod-btn prod-btn-primary" style={{ flex: 1 }} onClick={downloadHandwrittenImage} disabled={isExporting}>
                  <IoImageOutline /> Download Image
                </button>
                <button className="prod-btn prod-btn-mint" onClick={downloadHandwrittenPdf} disabled={isExporting}>
                  <IoDownloadOutline /> PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Sub-Tool 2: Multi-Page Notebook Binder ── */}
      {hwSubTab === 'binder' && (
        <div className="notebook-binder-section" style={{ marginTop: '0.8rem' }}>
          <div className="pdf-section-header">
            <div>
              <h3>Multi-Page Notebook Binder & Page Merger</h3>
              <p>Bind multiple handwritten pages into a comprehensive notebook document.</p>
            </div>
            <button className="prod-btn prod-btn-primary prod-btn-sm" onClick={downloadHandwrittenPdf}>
              <IoDownloadOutline /> Export Bound Notebook PDF
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '1rem', marginTop: '1rem' }}>
            {notebookPages.map((pg, idx) => (
              <div key={pg.id} className="productivity-panel" style={{ background: '#f8fafc', padding: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                  <span className="page-badge">Page {pg.pageNum}</span>
                  <button
                    className="page-del-btn"
                    onClick={() => removePageFromBinder(pg.id)}
                    title="Remove Page"
                  >
                    <IoTrashOutline />
                  </button>
                </div>
                <h4 style={{ margin: '0.3rem 0', fontSize: '0.92rem', color: '#1e293b' }}>{pg.title}</h4>
                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '0.75rem', height: '140px', overflow: 'hidden', fontSize: '0.8rem', color: '#475569', lineHeight: 1.5, fontFamily: 'Caveat, cursive' }}>
                  {pg.text}
                </div>
                <button
                  className="prod-btn prod-btn-primary prod-btn-sm"
                  style={{ width: '100%', marginTop: '0.75rem' }}
                  onClick={() => loadPageFromBinder(pg)}
                >
                  <IoCreateOutline /> Edit on Paper Sheet
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
