import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CurrencyCode, DateFormatOption, MonthKey } from '../types/finance';
import { CURRENCY_META } from '../domain/validation';
import { formatDateByPreference } from './format';
import { MonthlyStatementData } from './statement';

type RGB = [number, number, number];

// Calm, bank-statement palette aligned with Clearflow branding
const PALETTE: Record<string, RGB> = {
  brand: [0, 55, 176], // #0037B0 cobalt accent
  ink: [20, 22, 31], // primary text
  inkSecondary: [71, 75, 92], // body/subtitle text
  inkMuted: [120, 124, 140], // captions & labels
  ruleLight: [226, 228, 238], // subtle horizontal dividers
  ruleStrong: [188, 192, 210], // totals/header dividers
  surfaceTint: [246, 247, 252], // soft summary panel
  rowAlt: [250, 251, 254], // ultra-subtle zebra stripe
  success: [0, 108, 78], // income / on-track text
  danger: [186, 26, 26], // over-budget / deficit text
  warning: [155, 69, 0], // near-limit text
  white: [255, 255, 255],
};

/**
 * Normalize typography and remove characters unsupported by standard PDF
 * Helvetica (WinAnsi/Latin-1) so PDF viewers never render broken glyphs.
 */
function cleanText(value: string): string {
  return value
    .replace(/₹/g, 'INR ')
    .replace(/€/g, 'EUR ')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022|\u00B7/g, '|')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\xA1-\xFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatNumber(value: number, currency: CurrencyCode, decimals = 2): string {
  const meta = CURRENCY_META[currency] ?? CURRENCY_META.INR;
  return Math.abs(value).toLocaleString(meta.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatMoneyWithCode(value: number, currency: CurrencyCode, decimals = 2): string {
  const sign = value < 0 ? '-' : '';
  return `${sign}${currency} ${formatNumber(value, currency, decimals)}`;
}

function formatStatementDate(isoDate: string, dateFormat: DateFormatOption): string {
  return cleanText(formatDateByPreference(isoDate, dateFormat));
}

function getPeriodRange(monthKey: MonthKey): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr) || new Date().getFullYear();
  const monthIdx = (Number(mStr) || new Date().getMonth() + 1) - 1;
  const start = new Date(year, monthIdx, 1);
  const end = new Date(year, monthIdx + 1, 0);
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
  return `${fmt(start)} - ${fmt(end)}`;
}

function getLastTableY(doc: jsPDF, fallbackY: number): number {
  const extended = doc as jsPDF & { lastAutoTable?: { finalY: number } };
  return extended.lastAutoTable?.finalY ?? fallbackY;
}

function statusLabel(status: 'on_track' | 'near_limit' | 'over_budget' | 'unbudgeted'): string {
  switch (status) {
    case 'over_budget':
      return 'Over budget';
    case 'near_limit':
      return 'Near limit';
    case 'unbudgeted':
      return 'No budget';
    case 'on_track':
    default:
      return 'On track';
  }
}

function triggerPdfDownload(doc: jsPDF, filename: string): void {
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadStatementPdf(
  statement: MonthlyStatementData,
  sortOrder: 'newest' | 'oldest' = 'newest',
  dateFormat: DateFormatOption = 'DD/MM/YYYY'
): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  const bottomSafeY = pageHeight - 18;
  const currency = statement.currency;

  let y = margin;
  let sectionNo = 1;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomSafeY) {
      doc.addPage();
      y = margin + 4;
    }
  };

  const drawSectionHeading = (title: string, subtitle?: string) => {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...PALETTE.ink);
    doc.text(`${sectionNo}. ${title}`, margin, y);
    sectionNo += 1;

    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(...PALETTE.inkMuted);
      doc.text(subtitle, pageWidth - margin, y, { align: 'right' });
    }

    y += 2;
    doc.setDrawColor(...PALETTE.ink);
    doc.setLineWidth(0.35);
    doc.line(margin, y, pageWidth - margin, y);
    y += 4;
  };

  // =========================================================================
  // MASTHEAD
  // =========================================================================
  // Top thin brand accent bar
  doc.setFillColor(...PALETTE.brand);
  doc.rect(0, 0, pageWidth, 2.2, 'F');
  y = 14;

  // Left: Brand + Statement Title + Period
  doc.setFillColor(...PALETTE.brand);
  doc.roundedRect(margin, y, 7.5, 7.5, 1.5, 1.5, 'F');
  doc.setDrawColor(...PALETTE.white);
  doc.setLineWidth(0.45);
  doc.roundedRect(margin + 1.5, y + 2, 4.5, 3.5, 0.6, 0.6, 'S');
  doc.setFillColor(...PALETTE.white);
  doc.circle(margin + 4.7, y + 3.75, 0.4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(...PALETTE.ink);
  doc.text('Clearflow', margin + 10, y + 5.3);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.setTextColor(...PALETTE.ink);
  doc.text('Monthly Statement', margin, y + 16.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...PALETTE.inkSecondary);
  doc.text(
    `${cleanText(statement.monthLabel)}   |   ${getPeriodRange(statement.monthKey)}`,
    margin,
    y + 22
  );

  // Right: Prepared For / Metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...PALETTE.inkMuted);
  doc.text('PREPARED FOR', pageWidth - margin, y + 1.8, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...PALETTE.ink);
  doc.text(cleanText(statement.accountName), pageWidth - margin, y + 6.2, { align: 'right' });

  let metaY = y + 10.2;
  if (statement.accountEmail) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...PALETTE.inkSecondary);
    doc.text(cleanText(statement.accountEmail), pageWidth - margin, metaY, { align: 'right' });
    metaY += 4.2;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...PALETTE.inkMuted);
  doc.text(`Issued: ${cleanText(statement.generatedAt)}`, pageWidth - margin, metaY + 1.8, {
    align: 'right',
  });
  doc.text(`Currency: ${currency}`, pageWidth - margin, metaY + 5.6, { align: 'right' });

  y = Math.max(y + 27.5, metaY + 10);
  doc.setDrawColor(...PALETTE.ruleLight);
  doc.setLineWidth(0.35);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  // =========================================================================
  // EMPTY MONTH STATE
  // =========================================================================
  if (statement.totalCount === 0 && statement.categoryRows.length === 0) {
    doc.setFillColor(...PALETTE.surfaceTint);
    doc.roundedRect(margin, y, contentWidth, 30, 2, 2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...PALETTE.ink);
    doc.text(`No activity recorded for ${cleanText(statement.monthLabel)}`, pageWidth / 2, y + 12.5, {
      align: 'center',
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...PALETTE.inkSecondary);
    doc.text(
      'There were no income entries, expenses, or category budgets during this statement period.',
      pageWidth / 2,
      y + 19,
      { align: 'center' }
    );
  } else {
    // =======================================================================
    // SECTION 1: ACCOUNT SUMMARY
    // =======================================================================
    drawSectionHeading('Account Summary', `All amounts in ${currency}`);

    const summaryHeight = 25;
    doc.setFillColor(...PALETTE.surfaceTint);
    doc.roundedRect(margin, y, contentWidth, summaryHeight, 1.8, 1.8, 'F');

    const colW = contentWidth / 3;
    const summaryCols: Array<{
      label: string;
      value: string;
      note: string;
      color: RGB;
    }> = [
      {
        label: 'TOTAL INCOME',
        value: formatMoneyWithCode(statement.totalIncome, currency),
        note: `${statement.incomeCount} ${statement.incomeCount === 1 ? 'deposit' : 'deposits'} received`,
        color: PALETTE.success,
      },
      {
        label: 'TOTAL EXPENSES',
        value: formatMoneyWithCode(statement.totalExpenses, currency),
        note: `${statement.expenseCount} ${statement.expenseCount === 1 ? 'expense' : 'expenses'} recorded`,
        color: PALETTE.ink,
      },
      {
        label: 'NET BALANCE (SAVED)',
        value: formatMoneyWithCode(statement.netSavings, currency),
        note:
          statement.totalIncome > 0
            ? `${statement.savingsRatePct.toFixed(1)}% of income saved`
            : 'Income minus expenses',
        color: statement.netSavings < 0 ? PALETTE.danger : PALETTE.brand,
      },
    ];

    summaryCols.forEach((col, i) => {
      const x = margin + i * colW;
      if (i > 0) {
        doc.setDrawColor(...PALETTE.ruleLight);
        doc.setLineWidth(0.3);
        doc.line(x, y + 4.5, x, y + summaryHeight - 4.5);
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(...PALETTE.inkMuted);
      doc.text(col.label, x + 5, y + 7);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(col.value.length > 15 ? 11 : 12.8);
      doc.setTextColor(...col.color);
      doc.text(col.value, x + 5, y + 14.5, { maxWidth: colW - 10 });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(...PALETTE.inkSecondary);
      doc.text(col.note, x + 5, y + 20, { maxWidth: colW - 10 });
    });

    y += summaryHeight + 4;

    // Quiet single-line key figures below the summary panel
    const quickStats: string[] = [
      `Avg. daily spend: ${formatMoneyWithCode(statement.avgDailySpend, currency)}`,
    ];
    if (statement.totalBudgetLimit > 0) {
      quickStats.push(
        `Budget used: ${statement.budgetUsedPct.toFixed(0)}% of ${formatMoneyWithCode(
          statement.totalBudgetLimit,
          currency,
          0
        )}`
      );
    }
    if (statement.topCategory) {
      quickStats.push(`Top category: ${cleanText(statement.topCategory.name)}`);
    }
    if (statement.largestExpense) {
      quickStats.push(
        `Largest expense: ${cleanText(statement.largestExpense.merchant)} (${formatMoneyWithCode(
          statement.largestExpense.amount,
          currency
        )})`
      );
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...PALETTE.inkSecondary);
    const wrappedStats = doc.splitTextToSize(quickStats.join('   |   '), contentWidth);
    doc.text(wrappedStats, margin, y + 2.5);
    y += wrappedStats.length * 4 + 3;

    // Minimal inline income goal bar (only when user has a monthly goal set)
    if (statement.monthlyIncomeGoal && statement.monthlyIncomeGoal > 0) {
      const pct = Math.min(
        100,
        Math.round((statement.totalIncome / statement.monthlyIncomeGoal) * 100)
      );
      ensureSpace(12);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...PALETTE.inkSecondary);
      doc.text('Monthly Income Goal', margin, y + 2.5);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...PALETTE.success);
      doc.text(
        `${formatMoneyWithCode(statement.totalIncome, currency, 0)} of ${formatMoneyWithCode(
          statement.monthlyIncomeGoal,
          currency,
          0
        )} (${pct}%)`,
        pageWidth - margin,
        y + 2.5,
        { align: 'right' }
      );

      doc.setFillColor(...PALETTE.ruleLight);
      doc.roundedRect(margin, y + 4.3, contentWidth, 1.8, 0.9, 0.9, 'F');
      if (pct > 0) {
        doc.setFillColor(...PALETTE.success);
        doc.roundedRect(margin, y + 4.3, Math.max(2, (contentWidth * pct) / 100), 1.8, 0.9, 0.9, 'F');
      }
      y += 10;
    }

    y += 4;

    // =======================================================================
    // SECTION 2: CATEGORY BUDGETS (only if present)
    // =======================================================================
    if (statement.categoryRows.length > 0) {
      drawSectionHeading('Spending by Category', `${statement.categoryRows.length} categories`);

      const totalSpentCats = statement.categoryRows.reduce((s, r) => s + r.spent, 0);
      const totalLimitCats = statement.categoryRows.reduce((s, r) => s + r.limit, 0);
      const totalRemainingCats = totalLimitCats - totalSpentCats;

      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin, top: 18, bottom: 18 },
        head: [['Category', `Spent (${currency})`, `Budget (${currency})`, `Remaining`, 'Status']],
        body: statement.categoryRows.map((cat) => {
          const detail = `${cat.count} ${cat.count === 1 ? 'entry' : 'entries'} | ${cat.shareOfSpendPct.toFixed(0)}% of spend`;
          const remainingText =
            cat.limit > 0
              ? `${cat.remaining < 0 ? '-' : ''}${formatNumber(cat.remaining, currency)}`
              : '-';
          return [
            `${cleanText(cat.name)}\n${detail}`,
            formatNumber(cat.spent, currency),
            cat.limit > 0 ? formatNumber(cat.limit, currency) : '-',
            remainingText,
            statusLabel(cat.status),
          ];
        }),
        foot: [
          [
            'Total',
            formatNumber(totalSpentCats, currency),
            totalLimitCats > 0 ? formatNumber(totalLimitCats, currency) : '-',
            totalLimitCats > 0
              ? `${totalRemainingCats < 0 ? '-' : ''}${formatNumber(totalRemainingCats, currency)}`
              : '-',
            '',
          ],
        ],
        showFoot: 'lastPage',
        theme: 'plain',
        styles: {
          font: 'helvetica',
          fontSize: 8.3,
          textColor: PALETTE.ink,
          cellPadding: { top: 2.8, right: 2.5, bottom: 2.8, left: 2.5 },
          valign: 'middle',
        },
        headStyles: {
          textColor: PALETTE.inkMuted,
          fontStyle: 'bold',
          fontSize: 7.4,
          cellPadding: { top: 2.2, right: 2.5, bottom: 2.4, left: 2.5 },
          lineWidth: { bottom: 0.3 },
          lineColor: PALETTE.ruleStrong,
        },
        bodyStyles: {
          lineWidth: { bottom: 0.15 },
          lineColor: PALETTE.ruleLight,
        },
        footStyles: {
          textColor: PALETTE.ink,
          fontStyle: 'bold',
          fontSize: 8.3,
          fillColor: PALETTE.surfaceTint,
          lineWidth: { top: 0.3, bottom: 0.3 },
          lineColor: PALETTE.ruleStrong,
        },
        columnStyles: {
          0: { cellWidth: 'auto' },
          1: { halign: 'right', cellWidth: 28, fontStyle: 'bold' },
          2: { halign: 'right', cellWidth: 28, textColor: PALETTE.inkSecondary },
          3: { halign: 'right', cellWidth: 28 },
          4: { halign: 'right', cellWidth: 24, fontStyle: 'bold' },
        },
        didParseCell: (data) => {
          if (data.section === 'head' && data.column.index >= 1) {
            data.cell.styles.halign = 'right';
          }
          if (data.section === 'foot' && data.column.index >= 1) {
            data.cell.styles.halign = 'right';
          }
          if (data.section === 'body') {
            const cat = statement.categoryRows[data.row.index];
            if (data.column.index === 0) {
              data.cell.styles.textColor = PALETTE.ink;
            }
            if (data.column.index === 3 && cat && cat.limit > 0) {
              data.cell.styles.textColor = cat.remaining < 0 ? PALETTE.danger : PALETTE.inkSecondary;
            }
            if (data.column.index === 4 && cat) {
              if (cat.status === 'over_budget') data.cell.styles.textColor = PALETTE.danger;
              else if (cat.status === 'near_limit') data.cell.styles.textColor = PALETTE.warning;
              else if (cat.status === 'unbudgeted') data.cell.styles.textColor = PALETTE.inkMuted;
              else data.cell.styles.textColor = PALETTE.success;
            }
          }
          if (data.section === 'foot' && data.column.index === 3 && totalLimitCats > 0) {
            data.cell.styles.textColor =
              totalRemainingCats < 0 ? PALETTE.danger : PALETTE.ink;
          }
        },
      });

      y = getLastTableY(doc, y) + 9;
    }

    // =======================================================================
    // SECTION 3: INCOME SOURCES (only if present)
    // =======================================================================
    if (statement.incomeRows.length > 0) {
      drawSectionHeading('Income by Source', `${statement.incomeRows.length} ${statement.incomeRows.length === 1 ? 'source' : 'sources'}`);

      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin, top: 18, bottom: 18 },
        head: [['Source', 'Deposits', 'Share', `Amount (${currency})`]],
        body: statement.incomeRows.map((inc) => [
          cleanText(inc.label),
          String(inc.count),
          `${inc.sharePct.toFixed(1)}%`,
          formatNumber(inc.amount, currency),
        ]),
        foot: [
          [
            'Total Income',
            String(statement.incomeCount),
            '100.0%',
            formatNumber(statement.totalIncome, currency),
          ],
        ],
        showFoot: 'lastPage',
        theme: 'plain',
        styles: {
          font: 'helvetica',
          fontSize: 8.3,
          textColor: PALETTE.ink,
          cellPadding: { top: 2.6, right: 2.5, bottom: 2.6, left: 2.5 },
        },
        headStyles: {
          textColor: PALETTE.inkMuted,
          fontStyle: 'bold',
          fontSize: 7.4,
          lineWidth: { bottom: 0.3 },
          lineColor: PALETTE.ruleStrong,
        },
        bodyStyles: {
          lineWidth: { bottom: 0.15 },
          lineColor: PALETTE.ruleLight,
        },
        footStyles: {
          textColor: PALETTE.ink,
          fontStyle: 'bold',
          fontSize: 8.3,
          fillColor: PALETTE.surfaceTint,
          lineWidth: { top: 0.3, bottom: 0.3 },
          lineColor: PALETTE.ruleStrong,
        },
        columnStyles: {
          0: { cellWidth: 'auto' },
          1: { halign: 'right', cellWidth: 22, textColor: PALETTE.inkSecondary },
          2: { halign: 'right', cellWidth: 24, textColor: PALETTE.inkSecondary },
          3: { halign: 'right', cellWidth: 34, textColor: PALETTE.success, fontStyle: 'bold' },
        },
        didParseCell: (data) => {
          if (data.section === 'head' && data.column.index >= 1) {
            data.cell.styles.halign = 'right';
          }
          if (data.section === 'foot' && data.column.index >= 1) {
            data.cell.styles.halign = 'right';
          }
          if (data.section === 'foot' && data.column.index === 3) {
            data.cell.styles.textColor = PALETTE.success;
          }
        },
      });

      y = getLastTableY(doc, y) + 9;
    }

    // =======================================================================
    // SECTION 4: TRANSACTION HISTORY (Bank-Statement Debit / Credit Ledger)
    // =======================================================================
    const sorted = [...statement.transactions].sort((a, b) => {
      const dateCmp =
        sortOrder === 'newest' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      const aTime = a.createdAtMs ?? Number.MAX_SAFE_INTEGER;
      const bTime = b.createdAtMs ?? Number.MAX_SAFE_INTEGER;
      return sortOrder === 'newest' ? bTime - aTime : aTime - bTime;
    });

    drawSectionHeading(
      'Transaction History',
      `${sorted.length} ${sorted.length === 1 ? 'entry' : 'entries'} (${
        sortOrder === 'newest' ? 'newest first' : 'oldest first'
      })`
    );

    if (sorted.length === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.6);
      doc.setTextColor(...PALETTE.inkSecondary);
      doc.text(
        `No transactions were recorded in ${cleanText(statement.monthLabel)}.`,
        margin,
        y + 3
      );
      y += 10;
    } else {
      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin, top: 18, bottom: 18 },
        head: [
          ['Date', 'Description', 'Category', `Money Out (${currency})`, `Money In (${currency})`],
        ],
        body: sorted.map((tx) => {
          const desc = tx.note
            ? `${cleanText(tx.merchant)}\n${cleanText(tx.note)}`
            : cleanText(tx.merchant);
          return [
            formatStatementDate(tx.date, dateFormat),
            desc,
            cleanText(tx.categoryLabel),
            tx.type === 'expense' ? formatNumber(tx.amount, currency) : '-',
            tx.type === 'income' ? formatNumber(tx.amount, currency) : '-',
          ];
        }),
        foot: [
          [
            '',
            'Period Totals',
            '',
            formatNumber(statement.totalExpenses, currency),
            formatNumber(statement.totalIncome, currency),
          ],
        ],
        showFoot: 'lastPage',
        theme: 'plain',
        styles: {
          font: 'helvetica',
          fontSize: 8.1,
          textColor: PALETTE.ink,
          cellPadding: { top: 2.5, right: 2.2, bottom: 2.5, left: 2.2 },
          overflow: 'linebreak',
          valign: 'top',
        },
        headStyles: {
          textColor: PALETTE.inkMuted,
          fontStyle: 'bold',
          fontSize: 7.3,
          fillColor: PALETTE.white,
          lineWidth: { bottom: 0.3 },
          lineColor: PALETTE.ruleStrong,
        },
        bodyStyles: {
          lineWidth: { bottom: 0.12 },
          lineColor: PALETTE.ruleLight,
        },
        alternateRowStyles: {
          fillColor: PALETTE.rowAlt,
        },
        footStyles: {
          fillColor: PALETTE.surfaceTint,
          textColor: PALETTE.ink,
          fontStyle: 'bold',
          fontSize: 8.2,
          lineWidth: { top: 0.3, bottom: 0.3 },
          lineColor: PALETTE.ruleStrong,
        },
        columnStyles: {
          0: { cellWidth: 24, textColor: PALETTE.inkSecondary },
          1: { cellWidth: 'auto' },
          2: { cellWidth: 32, textColor: PALETTE.inkSecondary },
          3: { halign: 'right', cellWidth: 28 },
          4: { halign: 'right', cellWidth: 28 },
        },
        didParseCell: (data) => {
          if (data.section === 'head' && data.column.index >= 3) {
            data.cell.styles.halign = 'right';
          }
          if (data.section === 'foot' && data.column.index >= 3) {
            data.cell.styles.halign = 'right';
          }
          if (data.section === 'body') {
            const tx = sorted[data.row.index];
            if (data.column.index === 3) {
              data.cell.styles.textColor =
                tx?.type === 'expense' ? PALETTE.ink : PALETTE.inkMuted;
              data.cell.styles.fontStyle = tx?.type === 'expense' ? 'bold' : 'normal';
            }
            if (data.column.index === 4) {
              data.cell.styles.textColor =
                tx?.type === 'income' ? PALETTE.success : PALETTE.inkMuted;
              data.cell.styles.fontStyle = tx?.type === 'income' ? 'bold' : 'normal';
            }
          }
          if (data.section === 'foot' && data.column.index === 4) {
            data.cell.styles.textColor = PALETTE.success;
          }
        },
      });

      y = getLastTableY(doc, y) + 4;

      // Clear Net Balance Closing Strip
      ensureSpace(12);
      const netBarColor = statement.netSavings < 0 ? PALETTE.danger : PALETTE.brand;
      doc.setFillColor(...PALETTE.white);
      doc.setDrawColor(...netBarColor);
      doc.setLineWidth(0.35);
      doc.line(margin, y, pageWidth - margin, y);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(...PALETTE.ink);
      doc.text('Net Balance (Money In minus Money Out)', margin, y + 6);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...netBarColor);
      doc.text(formatMoneyWithCode(statement.netSavings, currency), pageWidth - margin, y + 6, {
        align: 'right',
      });
    }
  }

  // =========================================================================
  // RUNNING HEADER (page 2+) & FOOTER (every page)
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);

    if (p > 1) {
      doc.setFillColor(...PALETTE.brand);
      doc.rect(0, 0, pageWidth, 1.5, 'F');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...PALETTE.inkMuted);
      doc.text(
        `Clearflow  |  Monthly Statement  |  ${cleanText(statement.monthLabel)}`,
        margin,
        10
      );
      doc.text(cleanText(statement.accountName), pageWidth - margin, 10, { align: 'right' });
      doc.setDrawColor(...PALETTE.ruleLight);
      doc.setLineWidth(0.2);
      doc.line(margin, 12, pageWidth - margin, 12);
    }

    doc.setDrawColor(...PALETTE.ruleLight);
    doc.setLineWidth(0.25);
    doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...PALETTE.inkMuted);
    doc.text(
      `Clearflow Personal Finance Statement  |  ${cleanText(statement.monthLabel)}`,
      margin,
      pageHeight - 8.5
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 8.5, {
      align: 'right',
    });
  }

  const safeMonth = statement.monthKey.replace(/[^0-9-]/g, '');
  const filename = `clearflow-statement-${safeMonth || 'monthly'}.pdf`;
  triggerPdfDownload(doc, filename);
  return filename;
}
