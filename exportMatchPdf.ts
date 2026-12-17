import { jsPDF } from 'jspdf';
import { getLiveStats,
  formatClockMs,
  formatElapsedClockMs,
  getEffectiveTeamNames,
  getSessionCompletionStatus,
  getSessionRemainingMsForReport,
} from '../engine/matchEngine';
import { getRoleLabel, getTeamLabel, getTranslations } from '../i18n/translations';
import type { DebateMatchState, MatchEvent, SessionCompletionStatus } from '../types/debate';

function formatStatusLabel(status: SessionCompletionStatus, language: DebateMatchState['language']): string {
  const t = getTranslations(language);
  switch (status) {
    case 'DILEWATI':
      return t.statusDilewati;
    case 'MENGGUNAKAN_WAKTU_TAMBAHAN':
      return t.statusUsingOvertime;
    case 'DIHABISKAN':
      return t.statusDihabiskan;
    default:
      return t.statusSelesaiNormal;
  }
}

export function exportMatchPdf(state: DebateMatchState, events: MatchEvent[]): void {
  const t = getTranslations(state.language);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 16;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 14) {
      doc.addPage();
      y = 16;
    }
  };

  const drawRule = () => {
    doc.setDrawColor(210, 210, 215);
    doc.setLineWidth(0.25);
    doc.line(margin, y, pageWidth - margin, y);
    y += 4;
  };

  const teamNames = getEffectiveTeamNames(state);
  const proLabel = teamNames.pro ? `${getTeamLabel('PRO', state.language)} (${teamNames.pro})` : getTeamLabel('PRO', state.language);
  const kontraLabel = teamNames.kontra
    ? `${getTeamLabel('KONTRA', state.language)} (${teamNames.kontra})`
    : getTeamLabel('KONTRA', state.language);

  const totalPois = state.sessions.reduce((acc, s) => acc + s.poiCount, 0);
  const totalOvertimeMs = state.sessions.reduce((acc, s) => acc + s.overtimeUsedMs, 0);
  const totalActualMs = state.sessions.reduce((acc, s) => acc + s.actualElapsedMs, 0);

  const proSessions = state.sessions.filter((s) => s.team === 'PRO');
  const kontraSessions = state.sessions.filter((s) => s.team === 'KONTRA');

  const sumTeamStats = (list: typeof state.sessions) => {
    const actualMs = list.reduce((a, s) => a + s.actualElapsedMs, 0);
    const remainingMs = list.reduce((a, s) => a + getSessionRemainingMsForReport(s), 0);
    const pois = list.reduce((a, s) => a + s.poiCount, 0);
    const overtimeMs = list.reduce((a, s) => a + s.overtimeUsedMs, 0);
    return { actualMs, remainingMs, pois, overtimeMs };
  };

  const proStats = sumTeamStats(proSessions);
  const kontraStats = sumTeamStats(kontraSessions);

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(20, 20, 24);
  doc.text('THE DEBATE TIMEKEEPER', margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(80, 80, 90);
  doc.text(`${t.summaryTitle} · ${new Date().toLocaleString()}`, margin, y);
  y += 6;

  doc.setFontSize(9);
  doc.setTextColor(40, 40, 48);
  const motionModeLabel =
    state.config.motionType === 'impromptu' ? t.impromptuMotionTitle : t.preparedMotionTitle;
  doc.text(
    `${t.summaryLanguage}: ${state.language === 'id' ? t.langIndonesian : t.langEnglish}   |   ${t.summaryModeLabel}: ${motionModeLabel}`,
    margin,
    y
  );
  y += 5;

  doc.setFont('helvetica', 'bold');
  doc.text(`${proLabel}   vs   ${kontraLabel}`, margin, y);
  y += 5;

  if (state.config.motionTextEnabled && state.config.motionText.trim().length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const motionLines = doc.splitTextToSize(`Mosi: ${state.config.motionText.trim()}`, contentWidth);
    ensureSpace(motionLines.length * 4.2 + 4);
    doc.text(motionLines, margin, y);
    y += motionLines.length * 4.2 + 2;
  }

  drawRule();

  // Section 1: Match Statistics
  ensureSpace(22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(20, 20, 24);
  doc.text(t.summarySectionStats, margin, y);
  y += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const live = getLiveStats(state);
  const statsParts = [
    `${t.sessionCounter}: ${state.sessions.length}`,
    `${t.summaryTotalSpeechTime}: ${formatElapsedClockMs(totalActualMs)}`,
    `${t.summaryTotalPois}: ${totalPois}`,
  ];
  if (totalOvertimeMs > 0) {
    statsParts.push(`${t.summaryTotalOvertime}: ${formatElapsedClockMs(totalOvertimeMs)}`);
  }
  doc.text(statsParts.join('   |   '), margin, y);
  y += 5;
  doc.text(
    [
      `${t.statsSessionsDone}: ${live.completedSessions}`,
      `${t.statsSessionsSkipped}: ${live.skippedSessions}`,
      `${t.statsSessionsRemaining}: ${live.remainingSessions}`,
      `${t.statsPoiPro}: ${live.poiReceivedPro}`,
      `${t.statsPoiKontra}: ${live.poiReceivedKontra}`,
    ].join('   |   '),
    margin,
    y
  );
  y += 7;

  // Section 2: Team Comparison
  ensureSpace(24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(t.summarySectionTeamCompare, margin, y);
  y += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const renderTeamLine = (label: string, stats: ReturnType<typeof sumTeamStats>) => {
    const parts = [
      `${label}:`,
      `${t.summaryColActual} ${formatElapsedClockMs(stats.actualMs)}`,
      `${t.summaryColRemaining} ${formatClockMs(stats.remainingMs)}`,
      `${t.summaryColPois} ${stats.pois}`,
    ];
    if (totalOvertimeMs > 0) {
      parts.push(`${t.summaryColOvertime} ${formatElapsedClockMs(stats.overtimeMs)}`);
    }
    const lines = doc.splitTextToSize(parts.join('  ·  '), contentWidth);
    ensureSpace(lines.length * 4.5 + 2);
    doc.text(lines, margin, y);
    y += lines.length * 4.5 + 1.5;
  };
  renderTeamLine(proLabel, proStats);
  renderTeamLine(kontraLabel, kontraStats);
  y += 2;
  drawRule();

  // Section 3: Session Breakdown Table
  ensureSpace(24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(t.summarySectionDetails, margin, y);
  y += 6;

  const showOvertimeCol = totalOvertimeMs > 0;
  const colX = showOvertimeCol
    ? { session: margin, team: margin + 52, init: margin + 80, actual: margin + 100, rem: margin + 122, poi: margin + 144, ot: margin + 157, status: margin + 174 }
    : { session: margin, team: margin + 56, init: margin + 88, actual: margin + 108, rem: margin + 130, poi: margin + 154, ot: 0, status: margin + 168 };

  const printTableHeader = () => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(90, 90, 100);
    doc.text(t.summaryColSession, colX.session, y);
    doc.text(t.summaryColTeam, colX.team, y);
    doc.text(t.summaryColInitial, colX.init, y);
    doc.text(t.summaryColActual, colX.actual, y);
    doc.text(t.summaryColRemaining, colX.rem, y);
    doc.text('POI', colX.poi, y);
    if (showOvertimeCol) {
      doc.text('OT', colX.ot, y);
    }
    doc.text(t.summaryColStatus, colX.status, y);
    y += 4;
    drawRule();
  };

  printTableHeader();

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  for (const s of state.sessions) {
    ensureSpace(8);
    if (y === 16) {
      printTableHeader();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
    }
    const sessionTitle = `${String(s.index + 1).padStart(2, '0')} · ${getRoleLabel(s.role, state.language)}`;
    const teamTag =
      s.team === 'PRO'
        ? teamNames.pro
          ? `PRO (${teamNames.pro})`
          : 'PRO'
        : teamNames.kontra
        ? `KONTRA (${teamNames.kontra})`
        : 'KONTRA';
    const remMs = getSessionRemainingMsForReport(s);
    const remStr = s.role === 'INTRO' ? '-' : remMs <= 0 ? t.summaryExhausted : formatClockMs(remMs);
    const statusStr = formatStatusLabel(getSessionCompletionStatus(s), state.language);

    doc.setTextColor(25, 25, 30);
    doc.text(doc.splitTextToSize(sessionTitle, 50)[0] ?? sessionTitle, colX.session, y);
    doc.text(doc.splitTextToSize(teamTag, 26)[0] ?? teamTag, colX.team, y);
    doc.text(s.role === 'INTRO' ? '∞' : formatClockMs(s.initialDurationMs), colX.init, y);
    doc.text(formatElapsedClockMs(s.actualElapsedMs), colX.actual, y);
    doc.text(remStr, colX.rem, y);
    doc.text(String(s.poiCount), colX.poi, y);
    if (showOvertimeCol) {
      doc.text(formatElapsedClockMs(s.overtimeUsedMs), colX.ot, y);
    }
    doc.text(doc.splitTextToSize(statusStr, pageWidth - margin - colX.status)[0] ?? statusStr, colX.status, y);
    y += 5.5;
  }

  // Section 4: Chronological Activity Log
  if (events.length > 0) {
    y += 3;
    drawRule();
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(20, 20, 24);
    doc.text(t.activityHistory, margin, y);
    y += 5.5;

    const sortedEvents = [...events].sort((a, b) => a.timestampMs - b.timestampMs);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(55, 55, 65);
    for (const evt of sortedEvents) {
      const timeStr = new Date(evt.timestampMs).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      const lineText = `[${timeStr}] (${evt.source}) ${evt.message}`;
      const wrapped = doc.splitTextToSize(lineText, contentWidth);
      ensureSpace(wrapped.length * 4 + 1.5);
      doc.text(wrapped, margin, y);
      y += wrapped.length * 4 + 1.2;
    }
  }

  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(
    2,
    '0'
  )}`;
  // Detik + potongan ID sesi mencegah laporan sebelumnya tertimpa.
  const secs = String(now.getSeconds()).padStart(2, '0');
  const sid = state.sessionId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6);
  doc.save(`debate-timekeeper-report-${stamp}${secs}${sid ? `-${sid}` : ''}.pdf`);
}
