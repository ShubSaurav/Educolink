import { useState, useMemo } from 'react';
import {
  IoGridOutline, IoDownloadOutline, IoAddOutline,
  IoTrashOutline, IoStatsChartOutline, IoSearchOutline,
  IoCheckmarkCircleOutline, IoLayersOutline
} from 'react-icons/io5';
import * as XLSX from 'xlsx';
import { downloadBlob } from '../../utils/exportHelpers';

export default function ExcelStudio({ onShowFeedback }) {
  const [excelSubTab, setExcelSubTab] = useState('sheet'); // 'sheet' | 'merger'
  const [students, setStudents] = useState([
    { id: 1, name: 'Aarav Sharma', math: 94, science: 91, english: 88, coding: 96 },
    { id: 2, name: 'Priya Patel', math: 88, science: 92, english: 94, coding: 90 },
    { id: 3, name: 'Rohan Verma', math: 79, science: 76, english: 82, coding: 85 },
    { id: 4, name: 'Ananya Roy', math: 98, science: 97, english: 93, coding: 99 },
    { id: 5, name: 'Vikram Mehta', math: 84, science: 81, english: 86, coding: 88 },
    { id: 6, name: 'Ishita Sen', math: 91, science: 89, english: 95, coding: 92 }
  ]);

  // Supplemental Roster for Merger
  const [supplementalRoster, setSupplementalRoster] = useState([
    { id: 'supp-1', name: 'Tanvi Joshi (Transfer)', math: 89, science: 93, english: 90, coding: 94 },
    { id: 'supp-2', name: 'Kabir Singhania (Exchange)', math: 95, science: 88, english: 85, coding: 92 }
  ]);

  const [searchFilter, setSearchFilter] = useState('');

  const studentSummary = useMemo(() => {
    return students.map((s) => {
      const total = s.math + s.science + s.english + s.coding;
      const percentage = Number((total / 4).toFixed(1));
      let grade = 'F';
      if (percentage >= 90) grade = 'A+';
      else if (percentage >= 80) grade = 'A';
      else if (percentage >= 70) grade = 'B';
      else if (percentage >= 60) grade = 'C';
      else if (percentage >= 50) grade = 'D';
      return { ...s, total, percentage, grade };
    });
  }, [students]);

  const filteredStudents = useMemo(() => {
    if (!searchFilter.trim()) return studentSummary;
    return studentSummary.filter((s) =>
      s.name.toLowerCase().includes(searchFilter.toLowerCase())
    );
  }, [studentSummary, searchFilter]);

  // Overall Class Analytics
  const classStats = useMemo(() => {
    if (studentSummary.length === 0) return { avg: 0, highest: 0, passRate: 0 };
    const avg = (
      studentSummary.reduce((acc, s) => acc + s.percentage, 0) / studentSummary.length
    ).toFixed(1);
    const highest = Math.max(...studentSummary.map((s) => s.total));
    const passCount = studentSummary.filter((s) => s.percentage >= 50).length;
    const passRate = ((passCount / studentSummary.length) * 100).toFixed(0);
    return { avg, highest, passRate };
  }, [studentSummary]);

  const addStudent = () => {
    const newStudent = {
      id: Date.now(),
      name: `Student ${students.length + 1}`,
      math: 85,
      science: 85,
      english: 85,
      coding: 85
    };
    setStudents((prev) => [...prev, newStudent]);
    onShowFeedback('Added new student row to marksheet!');
  };

  const removeStudent = (id) => {
    setStudents((prev) => prev.filter((s) => s.id !== id));
    onShowFeedback('Removed student.');
  };

  const updateStudentScore = (id, subject, val) => {
    const num = Math.max(0, Math.min(100, Number(val) || 0));
    setStudents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [subject]: num } : s))
    );
  };

  const updateStudentName = (id, name) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, name } : s))
    );
  };

  const mergeSupplementalRoster = () => {
    if (supplementalRoster.length === 0) {
      onShowFeedback('Supplemental roster is empty.');
      return;
    }
    setStudents((prev) => [...prev, ...supplementalRoster]);
    setSupplementalRoster([]);
    setExcelSubTab('sheet');
    onShowFeedback('Successfully merged supplemental student roster into main marksheet!');
  };

  const exportToExcel = () => {
    try {
      const rows = studentSummary.map((s, idx) => ({
        'Roll No.': idx + 1,
        'Student Name': s.name,
        'Mathematics (100)': s.math,
        'Science (100)': s.science,
        'English (100)': s.english,
        'Coding (100)': s.coding,
        'Total Marks (400)': s.total,
        'Percentage (%)': `${s.percentage}%`,
        'Final Grade': s.grade
      }));

      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Academic_Marksheet');
      const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      downloadBlob(
        new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
        `EducoLink_Marksheet_${Date.now()}.xlsx`
      );
      onShowFeedback('Microsoft Excel (.xlsx) file downloaded successfully!');
    } catch (err) {
      console.error(err);
      onShowFeedback('Failed to generate Excel file.');
    }
  };

  return (
    <div className="excel-studio-container">
      {/* ── Sub Navigation Tabs (Inside Excel Sub-Module) ── */}
      <div className="pdf-subtabs-bar">
        {[
          { id: 'sheet', label: '1. Marksheet & Grade Spreadsheet', icon: <IoGridOutline /> },
          { id: 'merger', label: `2. Merge & Combine Rosters (${supplementalRoster.length})`, icon: <IoLayersOutline /> }
        ].map((tab) => (
          <button
            key={tab.id}
            className={`pdf-subtab-btn ${excelSubTab === tab.id ? 'active' : ''}`}
            onClick={() => setExcelSubTab(tab.id)}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {excelSubTab === 'sheet' && (
        <div>
          {/* Top Header Bar */}
          <div className="workbench-header-bar" style={{ marginTop: '0.8rem' }}>
            <div className="workbench-title-group">
              <h2>
                <IoGridOutline style={{ color: '#00685a' }} />
                <span>Excel & Grade Calculator</span>
              </h2>
              <p>Real-time spreadsheet marksheet calculator with automatic totals, percentages, letter grading, and direct .xlsx export.</p>
            </div>

            <div className="workbench-actions-group">
              <button className="prod-btn prod-btn-secondary prod-btn-sm" onClick={addStudent}>
                <IoAddOutline /> Add Student Row
              </button>
              <button className="prod-btn prod-btn-mint prod-btn-sm" onClick={exportToExcel}>
                <IoDownloadOutline /> Download Excel (.xlsx)
              </button>
            </div>
          </div>

          {/* Class Performance KPI Row */}
          <div className="excel-metrics-row">
            <div className="productivity-metric-card">
              <span className="metric-label">Total Enrolled</span>
              <span className="metric-val">{students.length} Students</span>
              <span className="metric-sub">Active cohort</span>
            </div>
            <div className="productivity-metric-card">
              <span className="metric-label">Class Average</span>
              <span className="metric-val" style={{ color: '#00685a' }}>{classStats.avg}%</span>
              <span className="metric-sub">Across all 4 subjects</span>
            </div>
            <div className="productivity-metric-card">
              <span className="metric-label">Top Score</span>
              <span className="metric-val" style={{ color: '#4338ca' }}>{classStats.highest} / 400</span>
              <span className="metric-sub">Highest class marks</span>
            </div>
            <div className="productivity-metric-card">
              <span className="metric-label">Pass Percentage</span>
              <span className="metric-val" style={{ color: '#16a34a' }}>{classStats.passRate}%</span>
              <span className="metric-sub">Passing threshold (≥ 50%)</span>
            </div>
          </div>

          {/* Search & Table Container */}
          <div className="productivity-panel" style={{ marginTop: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.8rem' }}>
              <span className="panel-section-title" style={{ margin: 0 }}>Editable Student Roster</span>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#f8fafc', padding: '0.35rem 0.75rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <IoSearchOutline style={{ color: '#64748b' }} />
                <input
                  type="text"
                  placeholder="Search student name..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '0.85rem' }}
                />
              </div>
            </div>

            <div className="prod-table-container">
              <table className="prod-data-table">
                <thead>
                  <tr>
                    <th style={{ width: '40px' }}>#</th>
                    <th>Student Name</th>
                    <th>Maths (100)</th>
                    <th>Science (100)</th>
                    <th>English (100)</th>
                    <th>Coding (100)</th>
                    <th>Total (400)</th>
                    <th>Percentage</th>
                    <th>Grade</th>
                    <th style={{ width: '60px' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((s, idx) => (
                    <tr key={s.id}>
                      <td style={{ color: '#94a3b8', fontSize: '0.82rem' }}>{idx + 1}</td>
                      <td>
                        <input
                          type="text"
                          className="prod-input prod-table-input"
                          style={{ width: '140px', fontWeight: '600' }}
                          value={s.name}
                          onChange={(e) => updateStudentName(s.id, e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          className="prod-input prod-table-input"
                          style={{ width: '65px' }}
                          value={s.math}
                          onChange={(e) => updateStudentScore(s.id, 'math', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          className="prod-input prod-table-input"
                          style={{ width: '65px' }}
                          value={s.science}
                          onChange={(e) => updateStudentScore(s.id, 'science', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          className="prod-input prod-table-input"
                          style={{ width: '65px' }}
                          value={s.english}
                          onChange={(e) => updateStudentScore(s.id, 'english', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          className="prod-input prod-table-input"
                          style={{ width: '65px' }}
                          value={s.coding}
                          onChange={(e) => updateStudentScore(s.id, 'coding', e.target.value)}
                        />
                      </td>
                      <td><strong>{s.total}</strong></td>
                      <td><strong style={{ color: '#00685a' }}>{s.percentage}%</strong></td>
                      <td>
                        <span
                          style={{
                            padding: '0.25rem 0.6rem',
                            borderRadius: '6px',
                            fontSize: '0.8rem',
                            fontWeight: 'bold',
                            backgroundColor: s.grade.startsWith('A') ? '#dcfce7' : s.grade === 'B' ? '#e0e7ff' : '#fef3c7',
                            color: s.grade.startsWith('A') ? '#15803d' : s.grade === 'B' ? '#3730a3' : '#b45309'
                          }}
                        >
                          {s.grade}
                        </span>
                      </td>
                      <td>
                        <button
                          className="prod-btn prod-btn-danger prod-btn-sm"
                          onClick={() => removeStudent(s.id)}
                          title="Remove Student"
                        >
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

      {/* ── Sub-Tool 2: Combine & Merge Rosters ── */}
      {excelSubTab === 'merger' && (
        <div className="excel-merger-section" style={{ marginTop: '0.8rem' }}>
          <div className="pdf-section-header">
            <div>
              <h3>Merge Student Rosters</h3>
              <p>Combine multiple section cohorts or transfer student records into the main marksheet.</p>
            </div>
            {supplementalRoster.length > 0 && (
              <button className="prod-btn prod-btn-primary prod-btn-sm" onClick={mergeSupplementalRoster}>
                <IoLayersOutline /> Merge All ({supplementalRoster.length}) into Main Marksheet
              </button>
            )}
          </div>

          <div className="productivity-panel" style={{ marginTop: '1rem' }}>
            <span className="panel-section-title">Pending Roster Queue ({supplementalRoster.length})</span>
            {supplementalRoster.length === 0 ? (
              <div style={{ textAlign: 'center', color: '#94a3b8', padding: '2rem' }}>
                All student rosters have been merged into the main marksheet!
              </div>
            ) : (
              <div className="prod-table-container">
                <table className="prod-data-table">
                  <thead>
                    <tr>
                      <th>Student Name</th>
                      <th>Maths</th>
                      <th>Science</th>
                      <th>English</th>
                      <th>Coding</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {supplementalRoster.map((s) => (
                      <tr key={s.id}>
                        <td><strong>{s.name}</strong></td>
                        <td>{s.math}</td>
                        <td>{s.science}</td>
                        <td>{s.english}</td>
                        <td>{s.coding}</td>
                        <td>
                          <button
                            className="prod-btn prod-btn-primary prod-btn-sm"
                            onClick={() => {
                              setStudents((prev) => [...prev, s]);
                              setSupplementalRoster((prev) => prev.filter((item) => item.id !== s.id));
                              onShowFeedback(`Merged ${s.name} into main roster!`);
                            }}
                          >
                            + Merge Now
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
