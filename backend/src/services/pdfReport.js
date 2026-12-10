const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');

function sanitizePdfText(text) {
  return String(text ?? '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/[^\x20-\x7E]/g, '')
    .trim();
}

function wrapText(text, font, fontSize, maxWidth) {
  const clean = sanitizePdfText(text);
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
        let chunk = '';
        for (const ch of word) {
          if (font.widthOfTextAtSize(chunk + ch, fontSize) <= maxWidth) {
            chunk += ch;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function formatScoreValue(val) {
  if (val === null || val === undefined || val === 'Not assessed') {
    return 'Not assessed';
  }
  return `${val}/10`;
}

/**
 * Generate a valid PDF buffer from saved interview report data (no AI API call).
 */
async function generateInterviewReportPdf({ interview, report, candidateName }) {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const ensureSpace = (neededHeight) => {
    if (y - neededHeight < margin) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };

  const drawTextLines = (text, { font = fontRegular, size = 10, color = rgb(0.15, 0.15, 0.2), indent = 0, lineGap = 4 } = {}) => {
    const lines = wrapText(text, font, size, maxWidth - indent);
    for (const line of lines) {
      ensureSpace(size + lineGap);
      page.drawText(line, { x: margin + indent, y, size, font, color });
      y -= size + lineGap;
    }
  };

  const drawHeading = (title) => {
    y -= 6;
    ensureSpace(24);
    page.drawText(sanitizePdfText(title), {
      x: margin,
      y,
      size: 13,
      font: fontBold,
      color: rgb(0.1, 0.25, 0.55)
    });
    y -= 16;
  };

  // Header
  drawTextLines('AI Technical Interview - Performance Report', {
    font: fontBold,
    size: 18,
    color: rgb(0.08, 0.14, 0.28),
    lineGap: 6
  });

  const metaParts = [
    candidateName ? `Candidate: ${candidateName}` : null,
    `Type: ${interview.type || 'COMPLETE'}`,
    `Difficulty: ${interview.difficulty || 'INTERMEDIATE'}`,
    `Date: ${new Date(interview.completedAt || interview.createdAt || Date.now()).toLocaleDateString()}`,
    report.usedMockFallback ? 'Evaluator: Mock AI Fallback' : `Evaluator: ${report.provider || 'AI'}`
  ].filter(Boolean);
  drawTextLines(metaParts.join('  |  '), { size: 9.5, color: rgb(0.35, 0.38, 0.45), lineGap: 8 });

  // Score Summary
  drawHeading('Score Summary');
  const overallText = report.overallScore !== null && report.overallScore !== undefined
    ? `${report.overallScore}/10`
    : 'Not assessed';
  drawTextLines(
    `Overall Score: ${overallText}   (Asked: ${report.questionsAsked ?? 0}, Answered: ${report.questionsAnswered ?? report.answeredCount ?? 0}, Evaluated: ${report.questionsEvaluated ?? report.answeredCount ?? 0}, Skipped: ${report.skippedCount ?? 0})`,
    { font: fontBold, size: 10.5 }
  );

  const cats = report.categoryScores || {};
  const catEntries = Object.entries(cats).map(([k, v]) => `${k}: ${formatScoreValue(v)}`);
  if (catEntries.length > 0) {
    drawTextLines(catEntries.join('  |  '), { size: 9.5, lineGap: 6 });
  }

  if (report.summary) {
    drawHeading('Executive Summary');
    drawTextLines(report.summary, { size: 10 });
  }

  const drawBulletSection = (heading, items) => {
    if (!Array.isArray(items) || items.length === 0) return;
    drawHeading(heading);
    for (const item of items) {
      drawTextLines(`- ${item}`, { size: 9.5, indent: 8 });
    }
  };

  drawBulletSection('Strengths', report.strengths);
  drawBulletSection('Weaknesses & Improvement Areas', report.weaknesses);
  drawBulletSection('Topics to Revise', report.revisionTopics);
  drawBulletSection('Recommended Practice', report.recommendedPractice || report.recommendations);

  if (Array.isArray(report.learningRoadmap) && report.learningRoadmap.length > 0) {
    drawHeading('Learning Roadmap');
    for (const step of report.learningRoadmap) {
      drawTextLines(`- ${step.phase || 'Phase'}: ${step.focus || ''} - ${step.actions || ''}`, { size: 9.5, indent: 8 });
    }
  }

  // Speaking Confidence Analysis (kept completely separate from technical scores)
  if (report.speakingConfidence) {
    const sc = report.speakingConfidence;
    const m = sc.metrics || {};
    drawHeading('Speaking Confidence Analysis');
    drawTextLines(`Status: ${sc.status || 'Not Assessed'}`, { font: fontBold, size: 10 });

    if (sc.status === 'Assessed') {
      drawTextLines(`Overall Speaking Confidence Score: ${sc.overallScore !== null && sc.overallScore !== undefined ? `${sc.overallScore}/10` : 'N/A'}`, { font: fontBold, size: 10 });
      drawTextLines(
        `Speaking Pace: ${m.averageWpm ? `${m.averageWpm} WPM` : 'N/A'} | Filler Words: ${m.totalFillerCount ?? 0} | Long Pauses: ${m.totalLongPauses ?? 0}`,
        { size: 9.5, indent: 8 }
      );
      if (sc.subScores) {
        drawTextLines(
          `Sub-Scores - Pace: ${formatScoreValue(sc.subScores.speakingPace)} | Hesitation/Pauses: ${formatScoreValue(sc.subScores.hesitationAndPauses)} | Fillers: ${formatScoreValue(sc.subScores.fillerWordUsage)} | Continuity: ${formatScoreValue(sc.subScores.speechContinuity)} | Verbal Certainty: ${formatScoreValue(sc.subScores.verbalCertainty)}`,
          { size: 9.5, indent: 8 }
        );
      }
    }

    drawBulletSection('Score Influences & Delivery Observations', [
      ...(sc.scoreInfluences || []),
      ...(sc.deliveryObservations || [])
    ]);
    drawBulletSection('What You Did Well (Delivery)', sc.strengths);
    drawBulletSection('Delivery Areas to Improve', sc.areasToImprove);
    drawBulletSection('Practical Speaking Exercises', sc.speakingExercises);
  }

  // Individual Question Evaluations
  const itemList = Array.isArray(report.questionEvaluations) ? report.questionEvaluations : [];
  if (itemList.length > 0) {
    drawHeading('Question-by-Question Breakdown');
    itemList.forEach((item, idx) => {
      ensureSpace(45);
      const ev = item.evaluation || {};
      const scoreTag = item.skipped
        ? 'Skipped (Not Scored)'
        : (ev.isUnknown
          ? 'Unknown / Gap (0/10)'
          : (ev.totalScore != null ? `Score: ${ev.totalScore}/10` : 'Pending'));

      drawTextLines(`Q${idx + 1}: ${item.question} [${scoreTag}]`, { font: fontBold, size: 10, lineGap: 3 });
      drawTextLines(`Your Answer: ${item.skipped ? 'Skipped' : (item.answer || 'No answer recorded')}`, { size: 9, indent: 8 });

      const correctPts = ev.correctPoints || ev.correctConcepts || [];
      if (!item.skipped && correctPts.length > 0) {
        drawTextLines(`Correct points: ${correctPts.join('; ')}`, { size: 9, indent: 8 });
      }
      if (!item.skipped && Array.isArray(ev.missingConcepts) && ev.missingConcepts.length > 0) {
        drawTextLines(`Missing / incorrect concepts: ${ev.missingConcepts.join('; ')}`, { size: 9, indent: 8 });
      }
      if (!item.skipped && Array.isArray(ev.expectedConcepts) && ev.expectedConcepts.length > 0) {
        drawTextLines(`Expected concepts: ${ev.expectedConcepts.join('; ')}`, { size: 9, indent: 8 });
      }
      if (ev.idealAnswer || ev.sampleAnswer) {
        drawTextLines(`Ideal answer: ${ev.idealAnswer || ev.sampleAnswer}`, { size: 9, indent: 8 });
      }
      if (!item.skipped && (ev.improvementSuggestion || ev.improvements?.[0])) {
        drawTextLines(`Improvement suggestion: ${ev.improvementSuggestion || ev.improvements[0]}`, { size: 9, indent: 8, lineGap: 6 });
      }
      y -= 4;
    });
  }

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}

module.exports = { generateInterviewReportPdf };
