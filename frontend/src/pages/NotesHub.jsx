import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  IoCloudUploadOutline,
  IoDocumentTextOutline,
  IoChevronForward,
  IoFolderOpenOutline,
  IoFolderOutline,
  IoRefreshOutline,
  IoOpenOutline,
  IoCheckmarkCircleOutline,
  IoWarningOutline,
  IoSparkles,
  IoSearchOutline,
  IoTrashOutline,
  IoEyeOutline,
  IoDownloadOutline,
  IoCloseOutline,
} from 'react-icons/io5';
import { FloatingParticles, GradientMesh, IllustrationBook3D } from '../components/SVGBackgrounds/SVGBackgrounds';
import { listUploadedFiles, uploadFile, deleteUploadedFile } from '../services/api';

const item = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } };

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 1) {
    return '0 B';
  }
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / (1024 ** i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export default function NotesHub() {
  const [dragging, setDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');
  const [files, setFiles] = useState([]);
  const [loadingFiles, setLoadingFiles] = useState(true);
  const [selectedFolder, setSelectedFolder] = useState('ALL'); // 'ALL' | 'AI Generated Notes' | 'My Uploads'
  const [searchQuery, setSearchQuery] = useState('');
  const [viewingFile, setViewingFile] = useState(null);
  const fileInputRef = useRef(null);

  const totalStorage = useMemo(
    () => files.reduce((sum, file) => sum + Number(file.size || 0), 0),
    [files],
  );

  const aiNotes = useMemo(
    () =>
      files.filter(
        (f) =>
          f.folder === 'AI Generated Notes' ||
          f.category === 'ai-note' ||
          String(f.name || '').toLowerCase().includes('alex') ||
          String(f.originalName || '').toLowerCase().includes('alex') ||
          String(f.name || '').toLowerCase().includes('ai-notes')
      ),
    [files],
  );

  const myUploads = useMemo(
    () =>
      files.filter(
        (f) =>
          f.folder !== 'AI Generated Notes' &&
          f.category !== 'ai-note' &&
          !String(f.name || '').toLowerCase().includes('alex') &&
          !String(f.originalName || '').toLowerCase().includes('alex') &&
          !String(f.name || '').toLowerCase().includes('ai-notes')
      ),
    [files],
  );

  const displayedFiles = useMemo(() => {
    let list = files;
    if (selectedFolder === 'AI Generated Notes') {
      list = aiNotes;
    } else if (selectedFolder === 'My Uploads') {
      list = myUploads;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (f) =>
          (f.title && f.title.toLowerCase().includes(q)) ||
          (f.originalName && f.originalName.toLowerCase().includes(q)) ||
          (f.name && f.name.toLowerCase().includes(q))
      );
    }
    return list;
  }, [files, selectedFolder, aiNotes, myUploads, searchQuery]);

  const showMessage = (text, type = 'success') => {
    setMessage(text);
    setMessageType(type);
    setTimeout(() => setMessage(''), 2500);
  };

  const refreshFiles = async () => {
    setLoadingFiles(true);
    try {
      const uploaded = await listUploadedFiles();
      setFiles(uploaded);
    } catch (error) {
      showMessage(error.message || 'Could not load files', 'error');
    } finally {
      setLoadingFiles(false);
    }
  };

  const handleDeleteFile = async (fileName, title) => {
    if (!window.confirm(`Are you sure you want to remove "${title || fileName}"?`)) {
      return;
    }
    try {
      await deleteUploadedFile(fileName);
      showMessage('File removed successfully');
      await refreshFiles();
    } catch (err) {
      showMessage(err.message || 'Failed to delete file', 'error');
    }
  };

  useEffect(() => {
    refreshFiles();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setViewingFile(null);
    };
    if (viewingFile) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewingFile]);

  const handleUpload = async (selectedFiles) => {
    const fileList = Array.from(selectedFiles || []).filter(Boolean);
    if (!fileList.length) {
      return;
    }

    setIsUploading(true);
    try {
      for (const file of fileList) {
        await uploadFile(file, 'My Uploads');
      }
      showMessage(`${fileList.length} file(s) uploaded successfully`);
      await refreshFiles();
    } catch (error) {
      showMessage(error.message || 'Upload failed', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDrop = async (event) => {
    event.preventDefault();
    setDragging(false);
    await handleUpload(event.dataTransfer?.files);
  };

  const handleBrowse = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="module-page">
      <FloatingParticles />
      <GradientMesh colors={['#00685a', '#00897b', '#93f4e0']} />
      
      <motion.div
        className="module-hero"
        style={{ background: 'linear-gradient(135deg, rgba(0,104,90,0.7), rgba(0,137,123,0.5), rgba(147,244,224,0.4))' }}
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="module-hero-illustration" style={{ position: 'absolute', top: '-40px', right: '40px', opacity: 0.12, width: '300px', height: '300px' }}>
          <IllustrationBook3D />
        </div>
        <div className="module-hero-content">
          <h1>Notes Hub</h1>
          <p>Real file uploads &amp; AI lecture notes saved directly from Professor Alex.</p>
        </div>
      </motion.div>

      <motion.div className="feature-grid" initial="hidden" animate="show">
        {/* Upload Card */}
        <motion.div className="feature-card" variants={item} style={{ gridColumn: 'span 2' }}>
          <div className="feature-card-header">
            <div className="feature-card-icon" style={{ background: 'var(--accent-notes)', color: '#00685a' }}>
              <IoCloudUploadOutline />
            </div>
            <div>
              <div className="feature-card-title">Upload Notes From This PC</div>
              <div className="feature-card-subtitle">Saved on real server storage. Accessible anytime.</div>
            </div>
          </div>
          <div
            className={`upload-dropzone ${dragging ? 'dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
          >
            <IoCloudUploadOutline className="upload-dropzone-icon" />
            <h3>Drop Your File Here</h3>
            <p>PDF, DOCX, TXT, PPT, XLS and more (max 25 MB)</p>
            <div className="feature-card-action">
              <button className="btn-primary" onClick={handleBrowse} disabled={isUploading}>
                {isUploading ? 'Uploading...' : 'Choose File From PC'}
              </button>
              <button className="btn-secondary" onClick={refreshFiles} disabled={loadingFiles}>
                <IoRefreshOutline /> Refresh
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="*/*"
              className="upload-hidden-input"
              onChange={(e) => handleUpload(e.target.files)}
            />
          </div>

          {message && (
            <div className={`upload-message ${messageType === 'error' ? 'error' : 'success'}`}>
              {messageType === 'error' ? <IoWarningOutline /> : <IoCheckmarkCircleOutline />} {message}
            </div>
          )}
        </motion.div>

        {/* Notes Folders & File Browser */}
        <motion.div className="feature-card" variants={item} style={{ gridColumn: 'span 2' }}>
          <div className="feature-card-header">
            <div className="feature-card-icon" style={{ background: 'var(--accent-notes)', color: '#00685a' }}>
              <IoFolderOpenOutline />
            </div>
            <div>
              <div className="feature-card-title">Notes &amp; Document Folders</div>
              <div className="feature-card-subtitle">
                {files.length} items • {formatBytes(totalStorage)} storage • {aiNotes.length} AI Notes
              </div>
            </div>
          </div>

          {/* Interactive Folder Cards Grid */}
          <div className="notes-folders-grid">
            <div
              className={`notes-folder-card ai-folder ${selectedFolder === 'AI Generated Notes' ? 'active' : ''}`}
              onClick={() => setSelectedFolder(selectedFolder === 'AI Generated Notes' ? 'ALL' : 'AI Generated Notes')}
              title="Folder containing lecture notes saved from Professor Alex & EducoAssist"
            >
              <div className="notes-folder-icon">
                <IoSparkles />
              </div>
              <div className="notes-folder-info">
                <h4>AI Generated Notes</h4>
                <p>{aiNotes.length} notes from Alex &amp; EducoAssist</p>
              </div>
            </div>

            <div
              className={`notes-folder-card ${selectedFolder === 'My Uploads' ? 'active' : ''}`}
              onClick={() => setSelectedFolder(selectedFolder === 'My Uploads' ? 'ALL' : 'My Uploads')}
              title="Folder containing manual uploads from PC"
            >
              <div className="notes-folder-icon">
                <IoCloudUploadOutline />
              </div>
              <div className="notes-folder-info">
                <h4>My PC Uploads</h4>
                <p>{myUploads.length} uploaded files</p>
              </div>
            </div>

            <div
              className={`notes-folder-card ${selectedFolder === 'ALL' ? 'active' : ''}`}
              onClick={() => setSelectedFolder('ALL')}
              title="View all files across all folders"
            >
              <div className="notes-folder-icon">
                <IoFolderOutline />
              </div>
              <div className="notes-folder-info">
                <h4>All Files</h4>
                <p>{files.length} total items</p>
              </div>
            </div>
          </div>

          {/* Filter Pills & Search */}
          <div className="notes-filter-bar">
            <div className="notes-pills-row">
              <button
                type="button"
                className={`notes-filter-pill ${selectedFolder === 'ALL' ? 'active' : ''}`}
                onClick={() => setSelectedFolder('ALL')}
              >
                All ({files.length})
              </button>
              <button
                type="button"
                className={`notes-filter-pill ai-pill ${selectedFolder === 'AI Generated Notes' ? 'active' : ''}`}
                onClick={() => setSelectedFolder('AI Generated Notes')}
              >
                ✨ AI Generated Notes ({aiNotes.length})
              </button>
              <button
                type="button"
                className={`notes-filter-pill ${selectedFolder === 'My Uploads' ? 'active' : ''}`}
                onClick={() => setSelectedFolder('My Uploads')}
              >
                📁 My Uploads ({myUploads.length})
              </button>
            </div>

            <input
              type="text"
              className="notes-search-input"
              placeholder="Search notes by title..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Uploaded File List */}
          <div className="uploaded-file-list">
            {loadingFiles && <div className="uploaded-empty">Loading notes &amp; documents...</div>}

            {!loadingFiles && displayedFiles.length === 0 && (
              <div className="uploaded-empty">
                {selectedFolder === 'AI Generated Notes'
                  ? 'No AI-generated notes saved yet. In Alex Classroom, click "Save to Notes" to store lecture notes here!'
                  : 'No files found matching the criteria.'}
              </div>
            )}

            {!loadingFiles &&
              displayedFiles.map((file) => {
                const isAi =
                  file.folder === 'AI Generated Notes' ||
                  file.category === 'ai-note' ||
                  String(file.name || '').toLowerCase().includes('alex') ||
                  String(file.originalName || '').toLowerCase().includes('alex') ||
                  String(file.name || '').toLowerCase().includes('ai-notes');

                return (
                  <div key={file.name} className="uploaded-file-item">
                    <div className="uploaded-file-main">
                      <IoDocumentTextOutline />
                      <div>
                        <div className="uploaded-file-name">{file.title || file.originalName || file.name}</div>
                        <div className="uploaded-file-meta">
                          {formatBytes(file.size)} • {new Date(file.uploadedAt).toLocaleString()}
                        </div>
                        <span className={`notes-tag-badge ${isAi ? 'ai' : 'upload'}`}>
                          {isAi ? '🤖 AI Generated Note' : '📁 Uploaded Document'}
                        </span>
                      </div>
                    </div>
                    <div className="uploaded-file-actions" style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn-primary"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.42rem 0.85rem',
                          fontSize: '0.82rem',
                          fontWeight: 600,
                          borderRadius: '8px',
                        }}
                        onClick={() => setViewingFile(file)}
                        title="View note in interactive previewer"
                      >
                        <IoEyeOutline /> View
                      </button>
                      <a
                        className="btn-secondary"
                        href={file.url}
                        download={file.originalName || file.name}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.42rem 0.8rem',
                          fontSize: '0.82rem',
                          borderRadius: '8px',
                        }}
                        title="Download file"
                      >
                        <IoDownloadOutline /> Download
                      </a>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.35)', padding: '0.42rem 0.65rem', borderRadius: '8px' }}
                        onClick={() => handleDeleteFile(file.name, file.title || file.originalName)}
                        title="Delete note"
                      >
                        <IoTrashOutline />
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </motion.div>
      </motion.div>

      {/* In-App Document & PDF Viewer Modal */}
      {viewingFile && (
        <div className="notes-viewer-backdrop" onClick={() => setViewingFile(null)}>
          <div className="notes-viewer-modal" onClick={(e) => e.stopPropagation()}>
            <div className="notes-viewer-header">
              <div className="notes-viewer-title-group">
                <div className="notes-viewer-icon">
                  {viewingFile.folder === 'AI Generated Notes' || viewingFile.category === 'ai-note' ? (
                    <IoSparkles />
                  ) : (
                    <IoDocumentTextOutline />
                  )}
                </div>
                <div>
                  <h3>{viewingFile.title || viewingFile.originalName || viewingFile.name}</h3>
                  <div className="notes-viewer-meta">
                    <span>{formatBytes(viewingFile.size)}</span>
                    <span>•</span>
                    <span>{new Date(viewingFile.uploadedAt).toLocaleString()}</span>
                    <span>•</span>
                    <span
                      className={`notes-tag-badge ${
                        viewingFile.folder === 'AI Generated Notes' || viewingFile.category === 'ai-note' ? 'ai' : 'upload'
                      }`}
                      style={{ marginTop: 0 }}
                    >
                      {viewingFile.folder === 'AI Generated Notes' || viewingFile.category === 'ai-note'
                        ? 'AI Generated Note'
                        : 'Uploaded Document'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="notes-viewer-actions">
                <a
                  href={viewingFile.url}
                  download={viewingFile.originalName || viewingFile.name}
                  className="btn-primary"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.45rem 0.95rem', fontSize: '0.82rem' }}
                >
                  <IoDownloadOutline /> Download
                </a>
                <a
                  href={viewingFile.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.45rem 0.85rem', fontSize: '0.82rem' }}
                >
                  <IoOpenOutline /> Open in Tab
                </a>
                <button
                  type="button"
                  className="notes-viewer-close-btn"
                  onClick={() => setViewingFile(null)}
                  title="Close viewer (Esc)"
                >
                  <IoCloseOutline />
                </button>
              </div>
            </div>

            <div className="notes-viewer-body">
              {viewingFile.name?.toLowerCase().endsWith('.pdf') ||
              viewingFile.originalName?.toLowerCase().endsWith('.pdf') ||
              viewingFile.category === 'ai-note' ? (
                <iframe
                  src={`${viewingFile.url}#toolbar=1&navpanes=0`}
                  title={viewingFile.title || viewingFile.name}
                  className="notes-viewer-iframe"
                />
              ) : /\.(jpe?g|png|webp|svg)$/i.test(viewingFile.name || '') ? (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    height: '100%',
                    padding: '1.5rem',
                    background: '#0f172a',
                  }}
                >
                  <img
                    src={viewingFile.url}
                    alt={viewingFile.title}
                    style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: '8px' }}
                  />
                </div>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '100%',
                    padding: '2rem',
                    color: '#ffffff',
                    textAlign: 'center',
                  }}
                >
                  <IoDocumentTextOutline style={{ fontSize: '3.5rem', color: '#34d399', marginBottom: '1rem' }} />
                  <h3 style={{ margin: '0 0 0.5rem 0' }}>{viewingFile.title || viewingFile.originalName}</h3>
                  <p style={{ color: '#94a3b8', maxWidth: '420px', margin: '0 0 1.5rem 0' }}>
                    This document type can be downloaded or opened directly in your browser.
                  </p>
                  <div style={{ display: 'flex', gap: '0.8rem' }}>
                    <a href={viewingFile.url} download={viewingFile.originalName || viewingFile.name} className="btn-primary">
                      <IoDownloadOutline /> Download File
                    </a>
                    <a href={viewingFile.url} target="_blank" rel="noreferrer" className="btn-secondary">
                      <IoOpenOutline /> Open in Browser
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
