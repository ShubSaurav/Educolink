import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  IoSearchOutline,
  IoSparklesOutline,
  IoCloseOutline,
  IoChevronForwardOutline,
  IoAppsOutline
} from 'react-icons/io5';
import { PDF_CATEGORIES, PDF_TOOLS_LIST } from './pdf/pdfToolsData';
import PdfToolWorkspace from './pdf/PdfToolWorkspace';

export default function PdfStudio({ onShowFeedback }) {
  const [selectedToolId, setSelectedToolId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');

  // Filter tools based on category & search query
  const filteredTools = useMemo(() => {
    return PDF_TOOLS_LIST.filter((tool) => {
      const matchesCategory = activeCategory === 'all' || tool.category === activeCategory;
      const matchesSearch =
        searchQuery.trim() === '' ||
        tool.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tool.desc.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tool.categoryLabel.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, searchQuery]);

  const activeTool = useMemo(() => {
    return PDF_TOOLS_LIST.find((t) => t.id === selectedToolId) || null;
  }, [selectedToolId]);

  return (
    <div className="pdf-studio-suite">
      <AnimatePresence mode="wait">
        {!activeTool ? (
          /* ── 1. MAIN CATALOG VIEW: ALL 32 PDF TOOLS (iLovePDF Style) ── */
          <motion.div
            key="catalog-view"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="pdf-catalog-container"
          >
            {/* Hero Banner Header */}
            <div className="pdf-catalog-hero">
              <div className="pdf-catalog-hero-text">
                <div className="pdf-catalog-badge">
                  <IoSparklesOutline /> Complete PDF Power Suite
                </div>
                <h2>Every tool you need to work with PDFs in one place</h2>
                <p>
                  Every tool you need to use PDFs, at your fingertips. All are 100% free and easy to use! Merge,
                  split, compress, convert, rotate, unlock, watermark PDFs, and run AI workflows with just a few clicks.
                </p>
              </div>

              {/* Search Bar */}
              <div className="pdf-search-bar-wrap">
                <IoSearchOutline className="pdf-search-icon" />
                <input
                  type="text"
                  placeholder="Search all 32 PDF tools (e.g. merge, compress, word, sign, ocr, translate)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pdf-search-input"
                />
                {searchQuery && (
                  <button className="pdf-clear-search-btn" onClick={() => setSearchQuery('')}>
                    <IoCloseOutline />
                  </button>
                )}
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="pdf-category-nav-bar">
              {PDF_CATEGORIES.map((cat) => {
                const count =
                  cat.id === 'all'
                    ? PDF_TOOLS_LIST.length
                    : PDF_TOOLS_LIST.filter((t) => t.category === cat.id).length;
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    className={`pdf-category-pill-btn ${isActive ? 'active' : ''}`}
                    onClick={() => setActiveCategory(cat.id)}
                  >
                    <span>{cat.label}</span>
                    <span className="pdf-cat-count">{count}</span>
                  </button>
                );
              })}
            </div>

            {/* Results Counter if searching */}
            {searchQuery && (
              <div className="pdf-search-meta">
                Found {filteredTools.length} tools matching "<strong>{searchQuery}</strong>"
              </div>
            )}

            {/* 32 Tools Grid */}
            <div className="pdf-tools-grid">
              {filteredTools.map((tool) => (
                <motion.div
                  key={tool.id}
                  className="pdf-tool-card"
                  onClick={() => setSelectedToolId(tool.id)}
                  whileHover={{ y: -5, scale: 1.015 }}
                  whileTap={{ scale: 0.985 }}
                  transition={{ duration: 0.18 }}
                >
                  {/* Badge (POPULAR / NEW!) */}
                  {tool.badge && (
                    <span
                      className={`pdf-tool-badge-pill ${tool.badge === 'NEW!' ? 'badge-new' : 'badge-popular'}`}
                    >
                      {tool.badge}
                    </span>
                  )}

                  {/* Icon */}
                  <div
                    className="pdf-tool-icon-squircle"
                    style={{ background: tool.bgLight, color: tool.color }}
                  >
                    {tool.icon}
                  </div>

                  {/* Text Details */}
                  <div className="pdf-tool-card-body">
                    <h3 className="pdf-tool-title">{tool.title}</h3>
                    <p className="pdf-tool-desc">{tool.desc}</p>
                  </div>

                  {/* Hover Open Cue */}
                  <div className="pdf-tool-hover-cue" style={{ color: tool.color }}>
                    <span>Open Tool</span>
                    <IoChevronForwardOutline />
                  </div>
                </motion.div>
              ))}
            </div>

            {filteredTools.length === 0 && (
              <div className="pdf-no-results">
                <IoAppsOutline style={{ fontSize: '2.5rem', color: '#94a3b8' }} />
                <h3>No PDF tools found</h3>
                <p>Try searching with another keyword or select "All Tools".</p>
                <button
                  className="pdf-reset-filter-btn"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveCategory('all');
                  }}
                >
                  Reset Filters
                </button>
              </div>
            )}
          </motion.div>
        ) : (
          /* ── 2. DEDICATED TOOL WORKSPACE VIEW: REAL WORKING ENGINE ── */
          <motion.div
            key="workspace-view"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.2 }}
          >
            <PdfToolWorkspace
              tool={activeTool}
              onBack={() => setSelectedToolId(null)}
              onShowFeedback={onShowFeedback}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
