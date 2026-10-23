import pptxgen from 'pptxgenjs';
import * as docx from 'docx';
import { jsPDF } from 'jspdf';

// ── Download Blob Helper ──
export function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ── Download Text/HTML File ──
export function downloadTextFile(content, fileName, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  downloadBlob(blob, fileName);
}

// ── Export Slides to Microsoft PowerPoint (.pptx) ──
export async function exportToPptx(slides, presentationTitle = 'EducoLink Presentation', theme = 'indigo') {
  const pptx = new pptxgen();
  pptx.layout = 'LAYOUT_16x9';
  pptx.title = presentationTitle;

  const themeColors = {
    indigo: { bg: '1E1B4B', card: '312E81', text: 'FFFFFF', sub: 'C7D2FE', accent: '818CF8' },
    dark: { bg: '0F172A', card: '1E293B', text: 'FFFFFF', sub: '94A3B8', accent: '38BDF8' },
    emerald: { bg: '064E3B', card: '065F46', text: 'FFFFFF', sub: 'A7F3D0', accent: '34D399' },
    sunset: { bg: '451A03', card: '78350F', text: 'FFFFFF', sub: 'FDE68A', accent: 'F59E0B' },
    crimson: { bg: '4C0519', card: '881337', text: 'FFFFFF', sub: 'FECDD3', accent: 'FB7185' },
    minimal: { bg: 'F8FAFC', card: 'FFFFFF', text: '0F172A', sub: '475569', accent: '4338CA' },
    cyberpunk: { bg: '111827', card: '1E1B4B', text: 'FFFFFF', sub: 'A5F3FC', accent: '06B6D4' },
    purple: { bg: '2E1065', card: '581C87', text: 'FFFFFF', sub: 'E9D5FF', accent: 'A855F7' }
  };
  const colors = themeColors[theme] || themeColors.indigo;

  slides.forEach((slideData, idx) => {
    const slide = pptx.addSlide();
    slide.background = { color: colors.bg };

    // Header branding
    slide.addText(`EducoLink Slides • ${presentationTitle}`, {
      x: 0.8,
      y: 0.4,
      w: 8.4,
      h: 0.3,
      fontSize: 10,
      color: colors.accent,
      bold: true,
      textTransform: 'uppercase'
    });

    slide.addText(`Slide ${idx + 1} of ${slides.length}`, {
      x: 10.5,
      y: 0.4,
      w: 2.0,
      h: 0.3,
      fontSize: 10,
      color: colors.sub,
      align: 'right'
    });

    // Title
    slide.addText(slideData.title || `Slide ${idx + 1}`, {
      x: 0.8,
      y: 0.8,
      w: 11.5,
      h: 1.0,
      fontSize: 26,
      bold: true,
      color: colors.text
    });

    // Subtitle
    if (slideData.subtitle) {
      slide.addText(slideData.subtitle, {
        x: 0.8,
        y: 1.8,
        w: 11.5,
        h: 0.5,
        fontSize: 14,
        color: colors.sub
      });
    }

    // Two-column layout if present
    if (slideData.layout === 'two_column' && slideData.columnLeft && slideData.columnRight) {
      slide.addShape(pptx.ShapeType.rect, {
        x: 0.8,
        y: 2.5,
        w: 5.5,
        h: 3.8,
        fill: { color: colors.card, transparency: 20 },
        line: { color: colors.accent, width: 1 }
      });
      slide.addText(slideData.columnLeft.title || 'Perspective A', {
        x: 1.0,
        y: 2.7,
        w: 5.1,
        h: 0.4,
        fontSize: 16,
        bold: true,
        color: colors.accent
      });
      slide.addText(slideData.columnLeft.points ? slideData.columnLeft.points.map((p) => ({ text: p, options: { bullet: true, fontSize: 13, color: colors.text, breakLine: true } })) : [], {
        x: 1.0,
        y: 3.2,
        w: 5.1,
        h: 2.9
      });

      slide.addShape(pptx.ShapeType.rect, {
        x: 6.8,
        y: 2.5,
        w: 5.5,
        h: 3.8,
        fill: { color: colors.card, transparency: 20 },
        line: { color: colors.accent, width: 1 }
      });
      slide.addText(slideData.columnRight.title || 'Perspective B', {
        x: 7.0,
        y: 2.7,
        w: 5.1,
        h: 0.4,
        fontSize: 16,
        bold: true,
        color: colors.accent
      });
      slide.addText(slideData.columnRight.points ? slideData.columnRight.points.map((p) => ({ text: p, options: { bullet: true, fontSize: 13, color: colors.text, breakLine: true } })) : [], {
        x: 7.0,
        y: 3.2,
        w: 5.1,
        h: 2.9
      });
    } else if (slideData.layout === 'metrics' && slideData.metrics && slideData.metrics.length > 0) {
      // Metric layout
      const cardW = 11.5 / Math.min(3, slideData.metrics.length);
      slideData.metrics.slice(0, 3).forEach((m, mIdx) => {
        const xPos = 0.8 + mIdx * cardW;
        slide.addShape(pptx.ShapeType.rect, {
          x: xPos,
          y: 2.6,
          w: cardW - 0.3,
          h: 3.2,
          fill: { color: colors.card, transparency: 20 },
          line: { color: colors.accent, width: 1 }
        });
        slide.addText(m.value || '100%', {
          x: xPos + 0.2,
          y: 2.9,
          w: cardW - 0.7,
          h: 0.9,
          fontSize: 32,
          bold: true,
          color: colors.accent,
          align: 'center'
        });
        slide.addText(m.label || 'Metric', {
          x: xPos + 0.2,
          y: 3.9,
          w: cardW - 0.7,
          h: 0.5,
          fontSize: 15,
          bold: true,
          color: colors.text,
          align: 'center'
        });
        slide.addText(m.description || '', {
          x: xPos + 0.2,
          y: 4.4,
          w: cardW - 0.7,
          h: 1.1,
          fontSize: 11,
          color: colors.sub,
          align: 'center'
        });
      });
    } else {
      // Standard Bullets layout or Image-split layout
      const hasImage = Boolean(slideData.image);
      const textWidth = hasImage ? 5.8 : 11.0;

      if (slideData.bullets && slideData.bullets.length > 0) {
        const bulletObjects = slideData.bullets.map((b) => ({
          text: b,
          options: {
            bullet: { type: 'bullet', code: '25CF' },
            fontSize: hasImage ? 13 : 15,
            color: colors.text,
            breakLine: true,
            paraSpaceAfter: 12
          }
        }));

        slide.addText(bulletObjects, {
          x: 0.8,
          y: 2.4,
          w: textWidth,
          h: 3.8
        });
      }

      // Add custom texts if added by user
      if (slideData.customTexts && slideData.customTexts.length > 0) {
        slideData.customTexts.forEach((ct, ctIdx) => {
          const yPos = 4.8 + ctIdx * 0.7;
          if (yPos < 6.8) {
            slide.addText(ct.content || '', {
              x: 0.8,
              y: yPos,
              w: textWidth,
              h: 0.6,
              fontSize: 11,
              italic: ct.style === 'quote',
              color: colors.sub
            });
          }
        });
      }

      // Add image if present (handles both remote URLs and local Base64 data uploads)
      if (hasImage) {
        try {
          const isBase64 = typeof slideData.image === 'string' && slideData.image.startsWith('data:');
          slide.addImage({
            ...(isBase64 ? { data: slideData.image } : { path: slideData.image }),
            x: 6.8,
            y: 2.3,
            w: 5.5,
            h: 3.8,
            rounding: true
          });
        } catch (imgErr) {
          console.warn('Could not embed slide image in PPTX:', imgErr);
        }
      }
    }

    // Speaker notes
    if (slideData.notes) {
      slide.addNotes(slideData.notes);
    }
  });

  const sanitized = presentationTitle.replace(/[^a-zA-Z0-9_-]/g, '_');
  await pptx.writeFile({ fileName: `${sanitized}_${Date.now()}.pptx` });
}

// ── Export Word Document (.docx) ──
export async function exportToDocx(docData) {
  const { title, author, date, sections = [], body = '' } = docData;

  const children = [];

  // Main Title
  children.push(
    new docx.Paragraph({
      text: title || 'EducoLink Document',
      heading: docx.HeadingLevel.TITLE,
      alignment: docx.AlignmentType.CENTER,
      spacing: { after: 200 }
    })
  );

  // Subtitle / Author Info
  children.push(
    new docx.Paragraph({
      children: [
        new docx.TextRun({ text: `Author: ${author || 'EducoLink Scholar'}`, italics: true, color: '64748B' }),
        new docx.TextRun({ text: `  |  Date: ${date || new Date().toLocaleDateString()}`, italics: true, color: '64748B' })
      ],
      alignment: docx.AlignmentType.CENTER,
      spacing: { after: 400 }
    })
  );

  // Divider
  children.push(
    new docx.Paragraph({
      border: {
        bottom: { color: 'CBD5E1', space: 1, value: 'single', size: 6 }
      },
      spacing: { after: 300 }
    })
  );

  // If structured sections exist
  if (sections && sections.length > 0) {
    sections.forEach((sec) => {
      children.push(
        new docx.Paragraph({
          text: sec.heading,
          heading: docx.HeadingLevel.HEADING_1,
          spacing: { before: 240, after: 120 }
        })
      );
      if (Array.isArray(sec.paragraphs)) {
        sec.paragraphs.forEach((p) => {
          children.push(
            new docx.Paragraph({
              text: p,
              spacing: { after: 160 },
              alignment: docx.AlignmentType.JUSTIFIED
            })
          );
        });
      } else if (typeof sec.content === 'string') {
        sec.content.split('\n\n').forEach((p) => {
          if (p.trim()) {
            children.push(
              new docx.Paragraph({
                text: p.trim(),
                spacing: { after: 160 }
              })
            );
          }
        });
      }
    });
  } else if (body) {
    // Split plain body text by paragraphs
    const paragraphs = body.split('\n');
    paragraphs.forEach((p) => {
      const trimmed = p.trim();
      if (!trimmed) {
        children.push(new docx.Paragraph({ spacing: { after: 100 } }));
      } else if (trimmed.startsWith('# ')) {
        children.push(
          new docx.Paragraph({
            text: trimmed.replace(/^#\s*/, ''),
            heading: docx.HeadingLevel.HEADING_1,
            spacing: { before: 240, after: 120 }
          })
        );
      } else if (trimmed.startsWith('## ')) {
        children.push(
          new docx.Paragraph({
            text: trimmed.replace(/^##\s*/, ''),
            heading: docx.HeadingLevel.HEADING_2,
            spacing: { before: 200, after: 100 }
          })
        );
      } else if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
        children.push(
          new docx.Paragraph({
            text: trimmed.replace(/^[-•]\s*/, ''),
            bullet: { level: 0 },
            spacing: { after: 100 }
          })
        );
      } else {
        children.push(
          new docx.Paragraph({
            text: trimmed,
            spacing: { after: 140 },
            alignment: docx.AlignmentType.JUSTIFIED
          })
        );
      }
    });
  }

  const doc = new docx.Document({
    creator: author || 'EducoLink',
    title: title || 'EducoLink Document',
    description: 'Generated by EducoLink Productivity Suite',
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1440, // 1 inch
              right: 1440,
              bottom: 1440,
              left: 1440
            }
          }
        },
        children
      }
    ]
  });

  const blob = await docx.Packer.toBlob(doc);
  const fileName = `${(title || 'Document').replace(/[^a-zA-Z0-9_-]/g, '_')}_${Date.now()}.docx`;
  downloadBlob(blob, fileName);
}
