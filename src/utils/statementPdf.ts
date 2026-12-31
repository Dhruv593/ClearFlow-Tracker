import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CurrencyCode, DateFormatOption, MonthKey, PaymentMethod } from '../types/finance';
import { CURRENCY_META, PAYMENT_METHOD_META } from '../domain/validation';
import { formatDateByPreference } from './format';
import { MonthlyStatementData } from './statement';

type RGB = [number, number, number];

// Clean, minimal bank-statement palette
const PALETTE: Record<string, RGB> = {
  accent: [0, 55, 176], // #0037B0 Clearflow cobalt underline & mark
  ink: [24, 28, 38], // primary dark text
  inkSecondary: [71, 82, 98], // body & metadata text
  inkMuted: [110, 120, 136], // captions & secondary labels
  rowTint: [245, 247, 250], // clean alternating light row fill
  ruleLight: [220, 225, 234], // subtle dashed & footer rules
  success: [4, 120, 87], // calm emerald for deposits
  danger: [185, 28, 28], // negative net balance
  white: [255, 255, 255],
};

const PAGE_MARGIN = 18;
const CONTENT_WIDTH = 210 - PAGE_MARGIN * 2; // 174mm on A4 portrait
const TABLE_TOP_MARGIN = 19;
const TABLE_BOTTOM_MARGIN = 18;

/**
 * Normalize text and strip characters unsupported by standard PDF Helvetica
 * (WinAnsi/Latin-1) so PDF viewers never display broken glyphs.
 */
function cleanText(value: string): string {
  return value
    .replace(/₹/g, 'INR ')
    .replace(/€/g, 'EUR ')
    .replace(/£/g, 'GBP ')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022|\u00B7/g, ', ')
    .replace(/\u2026/g, '...')
    .replace(/[\u00A0\u202F]/g, ' ')
    .replace(/[^\x20-\x7E\xA1-\xFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatNumber(value: number, currency: CurrencyCode, decimals = 2): string {
  const meta = CURRENCY_META[currency] ?? CURRENCY_META.INR;
  return cleanText(
    Math.abs(value).toLocaleString(meta.locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  );
}

function formatMoney(value: number, currency: CurrencyCode, decimals = 2): string {
  const sign = value < 0 ? '-' : '';
  return `${sign}${currency} ${formatNumber(value, currency, decimals)}`;
}

function formatStatementDate(isoDate: string, dateFormat: DateFormatOption): string {
  return cleanText(formatDateByPreference(isoDate, dateFormat));
}

function formatPaymentMethod(method?: PaymentMethod): string {
  if (!method) return '';
  return cleanText(PAYMENT_METHOD_META[method]?.label ?? method.toUpperCase());
}

function getPeriodRange(monthKey: MonthKey): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr) || new Date().getFullYear();
  const monthIdx = (Number(mStr) || new Date().getMonth() + 1) - 1;
  const start = new Date(year, monthIdx, 1);
  const end = new Date(year, monthIdx + 1, 0);
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  return `${fmt(start)} - ${fmt(end)}`;
}

function getLastTableY(doc: jsPDF, fallbackY: number): number {
  const extended = doc as jsPDF & { lastAutoTable?: { finalY: number } };
  return extended.lastAutoTable?.finalY ?? fallbackY;
}

function truncateToWidth(doc: jsPDF, text: string, maxWidthMm: number): string {
  const safe = cleanText(text);
  if (!safe || doc.getTextWidth(safe) <= maxWidthMm) return safe;
  let result = safe;
  while (result.length > 1 && doc.getTextWidth(`${result}...`) > maxWidthMm) {
    result = result.slice(0, -1).trimEnd();
  }
  return `${result}...`;
}

const LOGO_URL = '/assets/aistudio/clearflow_icon_only_2x_dcf1dc1e.png';

interface LoadedLogo {
  dataUrl: string;
  aspectRatio: number;
}

let cachedLogoPromise: Promise<LoadedLogo | null> | null = null;

function loadLogo(): Promise<LoadedLogo | null> {
  if (cachedLogoPromise) return cachedLogoPromise;
  cachedLogoPromise = new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const w = img.naturalWidth || 128;
          const h = img.naturalHeight || 128;
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          resolve({
            dataUrl: canvas.toDataURL('image/png'),
            aspectRatio: w / h,
          });
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => {
        cachedLogoPromise = null;
        resolve(null);
      };
      img.src = LOGO_URL;
    } catch {
      cachedLogoPromise = null;
      resolve(null);
    }
  });
  return cachedLogoPromise;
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

export async function downloadStatementPdf(
  statement: MonthlyStatementData,
  sortOrder: 'newest' | 'oldest' = 'newest',
  dateFormat: DateFormatOption = 'DD/MM/YYYY'
): Promise<string> {
  const logo = await loadLogo();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const bottomSafeY = pageHeight - TABLE_BOTTOM_MARGIN;
  const currency = statement.currency;

  let y = 20;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomSafeY) {
      doc.addPage();
      y = TABLE_TOP_MARGIN;
    }
  };

  // Clean section heading with simple accent underline (matches reference layout)
  const drawSectionHeading = (title: string, rightNote?: string, minFollowSpace = 24) => {
    ensureSpace(minFollowSpace);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...PALETTE.ink);
    doc.text(title, PAGE_MARGIN, y);

    if (rightNote) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...PALETTE.inkMuted);
      doc.text(rightNote, pageWidth - PAGE_MARGIN, y, { align: 'right' });
    }

    y += 3;
    doc.setDrawColor(...PALETTE.accent);
    doc.setLineWidth(0.55);
    doc.line(PAGE_MARGIN, y, pageWidth - PAGE_MARGIN, y);
    y += 6.5;
  };

  // =========================================================================
  // HEADER (Clean open two-column layout)
  // =========================================================================
  const topY = 18;

  // Left: Clearflow icon-only logo + title, then statement date & period covered
  const logoH = 9.5;
  let titleOffsetX = 0;
  if (logo) {
    const logoW = logoH * logo.aspectRatio;
    doc.addImage(logo.dataUrl, 'PNG', PAGE_MARGIN, topY, logoW, logoH);
    titleOffsetX = logoW + 3.2;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(...PALETTE.inkSecondary);
  doc.text('Clearflow Statement', PAGE_MARGIN + titleOffsetX, topY + 6.4);

  let leftY = topY + 17;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(...PALETTE.ink);
  doc.text('Statement Date:', PAGE_MARGIN, leftY);
  const dateLabelW = doc.getTextWidth('Statement Date:');
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...PALETTE.inkSecondary);
  doc.text(cleanText(statement.generatedAt), PAGE_MARGIN + dateLabelW + 2, leftY);

  leftY += 6;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...PALETTE.ink);
  doc.text('Period covered:', PAGE_MARGIN, leftY);
  const periodLabelW = doc.getTextWidth('Period covered:');
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...PALETTE.inkSecondary);
  doc.text(getPeriodRange(statement.monthKey), PAGE_MARGIN + periodLabelW + 2, leftY);

  // Right: Account details (cleanly right-aligned)
  const rightEdge = pageWidth - PAGE_MARGIN;
  const rightMaxW = 72;
  let rightY = topY + 3.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.8);
  doc.setTextColor(...PALETTE.ink);
  doc.text(truncateToWidth(doc, statement.accountName, rightMaxW), rightEdge, rightY, {
    align: 'right',
  });
  rightY += 5.2;

  if (statement.accountEmail) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...PALETTE.inkSecondary);
    doc.text(truncateToWidth(doc, statement.accountEmail, rightMaxW), rightEdge, rightY, {
      align: 'right',
    });
    rightY += 5.2;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(...PALETTE.inkSecondary);
  doc.text(cleanText(statement.monthLabel), rightEdge, rightY, { align: 'right' });
  rightY += 6.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...PALETTE.ink);
  doc.text('CURRENCY:', rightEdge, rightY, { align: 'right' });
  rightY += 4.2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...PALETTE.inkSecondary);
  doc.text(currency, rightEdge, rightY, { align: 'right' });

  y = Math.max(leftY, rightY) + 12;

  // =========================================================================
  // EMPTY MONTH STATE
  // =========================================================================
  if (statement.totalCount === 0 && statement.categoryRows.length === 0) {
    doc.setFillColor(...PALETTE.rowTint);
    doc.roundedRect(PAGE_MARGIN, y, CONTENT_WIDTH, 28, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...PALETTE.ink);
    doc.text(
      `No activity recorded for ${cleanText(statement.monthLabel)}`,
      pageWidth / 2,
      y + 12,
      { align: 'center' }
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...PALETTE.inkSecondary);
    doc.text(
      'No income entries or expenses were recorded during this statement period.',
      pageWidth / 2,
      y + 18.5,
      { align: 'center' }
    );
  } else {
    // =======================================================================
    // SECTION 1: ACCOUNT SUMMARY (Simple clean ledger rows)
    // =======================================================================
    drawSectionHeading('Account Summary', undefined, 40);

    const drawSummaryRow = (
      label: string,
      value: string,
      options: { bold?: boolean; uppercase?: boolean; valueColor?: RGB; note?: string } = {}
    ) => {
      doc.setFont('helvetica', options.bold ? 'bold' : 'normal');
      doc.setFontSize(options.uppercase ? 7.8 : 9.4);
      doc.setTextColor(...(options.bold ? PALETTE.ink : PALETTE.inkSecondary));
      const labelText = options.uppercase ? label.toUpperCase() : label;
      doc.text(labelText, PAGE_MARGIN, y);

      if (options.note) {
        const lw = doc.getTextWidth(labelText);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(...PALETTE.inkMuted);
        doc.text(options.note, PAGE_MARGIN + lw + 3, y);
      }

      doc.setFont('helvetica', options.bold ? 'bold' : 'normal');
      doc.setFontSize(options.bold ? 9.8 : 9.4);
      doc.setTextColor(...(options.valueColor ?? (options.bold ? PALETTE.ink : PALETTE.inkSecondary)));
      doc.text(value, pageWidth - PAGE_MARGIN, y, { align: 'right' });
    };

    const depositLabel = `${statement.incomeCount} ${
      statement.incomeCount === 1 ? 'deposit' : 'deposits'
    }`;
    const expenseLabel = `${statement.expenseCount} ${
      statement.expenseCount === 1 ? 'expense' : 'expenses'
    }`;

    drawSummaryRow('Total money in:', formatMoney(statement.totalIncome, currency), {
      note: `(${depositLabel})`,
    });
    y += 7;

    drawSummaryRow('Total money out:', formatMoney(statement.totalExpenses, currency), {
      note: `(${expenseLabel})`,
    });
    y += 5.5;

    // Subtle dashed horizontal rule before Net Balance (mirrors reference)
    doc.setDrawColor(...PALETTE.ruleLight);
    doc.setLineWidth(0.3);
    doc.setLineDashPattern([1.2, 1.2], 0);
    doc.line(PAGE_MARGIN, y, pageWidth - PAGE_MARGIN, y);
    doc.setLineDashPattern([], 0);
    y += 6.5;

    const netColor: RGB = statement.netSavings < 0 ? PALETTE.danger : PALETTE.ink;
    drawSummaryRow(
      `Net Balance (${cleanText(statement.monthLabel)}):`,
      formatMoney(statement.netSavings, currency),
      { bold: true, uppercase: true, valueColor: netColor }
    );
    y += 6.5;

    // Quiet secondary note line (avg daily spend & top category only — no budget used)
    const metaParts: string[] = [
      `Average daily spend: ${formatMoney(statement.avgDailySpend, currency)}`,
    ];
    if (statement.topCategory) {
      metaParts.push(`Top category: ${cleanText(statement.topCategory.name)}`);
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.9);
    doc.setTextColor(...PALETTE.inkMuted);
    doc.text(metaParts.join('   |   '), PAGE_MARGIN, y);

    y += 12;

    // =======================================================================
    // SECTION 2: TRANSACTIONS (Simple classic bank ledger)
    // =======================================================================
    drawSectionHeading(
      'Transactions',
      `${statement.transactions.length} ${
        statement.transactions.length === 1 ? 'entry' : 'entries'
      } (${sortOrder === 'newest' ? 'newest first' : 'oldest first'})`,
      34
    );

    // Compute exact chronological running balance for the period
    const chronological = [...statement.transactions].sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      const aTime = a.createdAtMs ?? Number.MAX_SAFE_INTEGER;
      const bTime = b.createdAtMs ?? Number.MAX_SAFE_INTEGER;
      return aTime - bTime;
    });

    const runningBalanceById = new Map<string, number>();
    let running = 0;
    for (const tx of chronological) {
      running = Math.round((running + (tx.type === 'income' ? tx.amount : -tx.amount)) * 100) / 100;
      runningBalanceById.set(tx.id, running);
    }

    const ordered = sortOrder === 'newest' ? [...chronological].reverse() : chronological;

    if (ordered.length === 0) {
      doc.setFillColor(...PALETTE.rowTint);
      doc.roundedRect(PAGE_MARGIN, y, CONTENT_WIDTH, 16, 1.5, 1.5, 'F');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(...PALETTE.inkSecondary);
      doc.text(
        `No transactions were recorded in ${cleanText(statement.monthLabel)}.`,
        pageWidth / 2,
        y + 9.5,
        { align: 'center' }
      );
      y += 22;
    } else {
      // Pre-wrap description lines (merchant + optional quiet note/payment method)
      const descColW = 55;
      const descInnerW = descColW - 4.4;
      const preparedDesc = ordered.map((tx) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.4);
        const merchantLines = doc.splitTextToSize(cleanText(tx.merchant), descInnerW) as string[];

        const subParts: string[] = [];
        const methodLabel = formatPaymentMethod(tx.paymentMethod);
        if (methodLabel) subParts.push(methodLabel);
        if (tx.note && cleanText(tx.note)) subParts.push(cleanText(tx.note));
        const subText = subParts.join(' - ');

        let subLines: string[] = [];
        if (subText) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(6.9);
          subLines = doc.splitTextToSize(subText, descInnerW) as string[];
        }

        const textHeight =
          merchantLines.length * 3.7 + (subLines.length > 0 ? 0.9 + subLines.length * 3.0 : 0);
        const minRowHeight = Math.max(9.2, textHeight + 4.8);
        return { merchantLines, subLines, textHeight, minRowHeight };
      });

      autoTable(doc, {
        startY: y,
        margin: {
          left: PAGE_MARGIN,
          right: PAGE_MARGIN,
          top: TABLE_TOP_MARGIN,
          bottom: TABLE_BOTTOM_MARGIN,
        },
        head: [['DATE', 'DESCRIPTION', 'CATEGORY', 'WITHDRAW', 'DEPOSIT', 'BALANCE']],
        body: ordered.map((tx) => {
          const bal = runningBalanceById.get(tx.id) ?? 0;
          return [
            formatStatementDate(tx.date, dateFormat),
            '', // rendered cleanly with dual sizes in didDrawCell
            cleanText(tx.categoryLabel),
            tx.type === 'expense' ? `-${formatNumber(tx.amount, currency)}` : '',
            tx.type === 'income' ? `+${formatNumber(tx.amount, currency)}` : '',
            `${bal < 0 ? '-' : ''}${formatNumber(bal, currency)}`,
          ];
        }),
        showFoot: false,
        theme: 'plain',
        styles: {
          font: 'helvetica',
          fontSize: 8.2,
          textColor: PALETTE.inkSecondary,
          cellPadding: { top: 3.1, right: 2.2, bottom: 3.1, left: 2.2 },
          overflow: 'linebreak',
          valign: 'middle',
        },
        headStyles: {
          fillColor: PALETTE.white,
          textColor: PALETTE.ink,
          fontStyle: 'bold',
          fontSize: 6.9,
          cellPadding: { top: 1.5, right: 2.2, bottom: 3.2, left: 2.2 },
        },
        bodyStyles: {
          fillColor: PALETTE.rowTint,
        },
        alternateRowStyles: {
          fillColor: PALETTE.white,
        },
        columnStyles: {
          0: { cellWidth: 21, textColor: PALETTE.inkSecondary, fontSize: 7.9 },
          1: { cellWidth: descColW },
          2: { cellWidth: 25, textColor: PALETTE.inkMuted, fontSize: 7.8 },
          3: { cellWidth: 24, halign: 'right', textColor: PALETTE.ink },
          4: { cellWidth: 24, halign: 'right', textColor: PALETTE.success },
          5: { cellWidth: 25, halign: 'right', textColor: PALETTE.ink },
        },
        didParseCell: (data) => {
          if (data.section === 'head' && data.column.index >= 3) {
            data.cell.styles.halign = 'right';
          }
          if (data.section === 'body') {
            if (data.column.index === 1) {
              const desc = preparedDesc[data.row.index];
              if (desc) data.cell.styles.minCellHeight = desc.minRowHeight;
            }
            if (data.column.index === 5) {
              const tx = ordered[data.row.index];
              const bal = tx ? runningBalanceById.get(tx.id) ?? 0 : 0;
              if (bal < 0) {
                data.cell.styles.textColor = PALETTE.danger;
              }
            }
          }
        },
        didDrawCell: (data) => {
          if (data.section !== 'body' || data.column.index !== 1) return;
          const desc = preparedDesc[data.row.index];
          if (!desc) return;

          const startX = data.cell.x + 2.2;
          let cursorY = data.cell.y + (data.cell.height - desc.textHeight) / 2 + 2.8;

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8.4);
          doc.setTextColor(...PALETTE.ink);
          for (const line of desc.merchantLines) {
            doc.text(line, startX, cursorY);
            cursorY += 3.7;
          }

          if (desc.subLines.length > 0) {
            cursorY += 0.35;
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(6.9);
            doc.setTextColor(...PALETTE.inkMuted);
            for (const line of desc.subLines) {
              doc.text(line, startX, cursorY);
              cursorY += 3.0;
            }
          }
        },
      });

      y = getLastTableY(doc, y) + 4;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(...PALETTE.inkMuted);
      doc.text(`All transaction amounts are in ${currency}.`, pageWidth - PAGE_MARGIN, y, {
        align: 'right',
      });
      y += 10;
    }

    // =======================================================================
    // SECTION 3: SPENDING BY CATEGORY (Simple summary table, no bars/budgets)
    // =======================================================================
    const spentCategories = statement.categoryRows.filter((cat) => cat.spent > 0);
    if (spentCategories.length > 0) {
      drawSectionHeading('Spending by Category', `Amounts in ${currency}`, 30);

      const totalSpentCats = spentCategories.reduce((s, r) => s + r.spent, 0);

      autoTable(doc, {
        startY: y,
        margin: {
          left: PAGE_MARGIN,
          right: PAGE_MARGIN,
          top: TABLE_TOP_MARGIN,
          bottom: TABLE_BOTTOM_MARGIN,
        },
        head: [['CATEGORY', 'ENTRIES', 'SHARE', 'AMOUNT']],
        body: spentCategories.map((cat) => [
          cleanText(cat.name),
          String(cat.count),
          `${cat.shareOfSpendPct.toFixed(0)}%`,
          formatNumber(cat.spent, currency),
        ]),
        foot: [
          [
            'Total Expenses',
            String(statement.expenseCount),
            '100%',
            formatMoney(totalSpentCats, currency),
          ],
        ],
        showFoot: 'lastPage',
        theme: 'plain',
        styles: {
          font: 'helvetica',
          fontSize: 8.4,
          textColor: PALETTE.inkSecondary,
          cellPadding: { top: 2.8, right: 2.2, bottom: 2.8, left: 2.2 },
          valign: 'middle',
        },
        headStyles: {
          fillColor: PALETTE.white,
          textColor: PALETTE.ink,
          fontStyle: 'bold',
          fontSize: 6.9,
          cellPadding: { top: 1.5, right: 2.2, bottom: 3, left: 2.2 },
        },
        bodyStyles: {
          fillColor: PALETTE.rowTint,
        },
        alternateRowStyles: {
          fillColor: PALETTE.white,
        },
        footStyles: {
          fillColor: PALETTE.white,
          textColor: PALETTE.ink,
          fontStyle: 'bold',
          fontSize: 8.6,
          lineWidth: { top: 0.3 },
          lineColor: PALETTE.ruleLight,
          cellPadding: { top: 3.4, right: 2.2, bottom: 2, left: 2.2 },
        },
        columnStyles: {
          0: { cellWidth: 'auto', textColor: PALETTE.ink },
          1: { cellWidth: 24, halign: 'right' },
          2: { cellWidth: 24, halign: 'right' },
          3: { cellWidth: 38, halign: 'right', textColor: PALETTE.ink },
        },
        didParseCell: (data) => {
          if ((data.section === 'head' || data.section === 'foot') && data.column.index >= 1) {
            data.cell.styles.halign = 'right';
          }
        },
      });

      y = getLastTableY(doc, y) + 10;
    }

    // =======================================================================
    // SECTION 4: INCOME BY SOURCE (Simple table, only if income exists)
    // =======================================================================
    if (statement.incomeRows.length > 0) {
      drawSectionHeading('Income by Source', `Amounts in ${currency}`, 30);

      autoTable(doc, {
        startY: y,
        margin: {
          left: PAGE_MARGIN,
          right: PAGE_MARGIN,
          top: TABLE_TOP_MARGIN,
          bottom: TABLE_BOTTOM_MARGIN,
        },
        head: [['SOURCE', 'DEPOSITS', 'SHARE', 'AMOUNT']],
        body: statement.incomeRows.map((inc) => [
          cleanText(inc.label),
          String(inc.count),
          `${inc.sharePct.toFixed(0)}%`,
          formatNumber(inc.amount, currency),
        ]),
        foot: [
          [
            'Total Income',
            String(statement.incomeCount),
            '100%',
            formatMoney(statement.totalIncome, currency),
          ],
        ],
        showFoot: 'lastPage',
        theme: 'plain',
        styles: {
          font: 'helvetica',
          fontSize: 8.4,
          textColor: PALETTE.inkSecondary,
          cellPadding: { top: 2.8, right: 2.2, bottom: 2.8, left: 2.2 },
          valign: 'middle',
        },
        headStyles: {
          fillColor: PALETTE.white,
          textColor: PALETTE.ink,
          fontStyle: 'bold',
          fontSize: 6.9,
          cellPadding: { top: 1.5, right: 2.2, bottom: 3, left: 2.2 },
        },
        bodyStyles: {
          fillColor: PALETTE.rowTint,
        },
        alternateRowStyles: {
          fillColor: PALETTE.white,
        },
        footStyles: {
          fillColor: PALETTE.white,
          textColor: PALETTE.ink,
          fontStyle: 'bold',
          fontSize: 8.6,
          lineWidth: { top: 0.3 },
          lineColor: PALETTE.ruleLight,
          cellPadding: { top: 3.4, right: 2.2, bottom: 2, left: 2.2 },
        },
        columnStyles: {
          0: { cellWidth: 'auto', textColor: PALETTE.ink },
          1: { cellWidth: 24, halign: 'right' },
          2: { cellWidth: 24, halign: 'right' },
          3: { cellWidth: 38, halign: 'right', textColor: PALETTE.success },
        },
        didParseCell: (data) => {
          if ((data.section === 'head' || data.section === 'foot') && data.column.index >= 1) {
            data.cell.styles.halign = 'right';
          }
          if (data.section === 'foot' && data.column.index === 3) {
            data.cell.styles.textColor = PALETTE.success;
          }
        },
      });
    }
  }

  // =========================================================================
  // SUBTLE RUNNING HEADER (page 2+) & FOOTER (every page)
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);

    if (p > 1) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.6);
      doc.setTextColor(...PALETTE.ink);
      doc.text('Clearflow Statement', PAGE_MARGIN, 11);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...PALETTE.inkMuted);
      doc.text(cleanText(statement.monthLabel), pageWidth - PAGE_MARGIN, 11, { align: 'right' });

      doc.setDrawColor(...PALETTE.ruleLight);
      doc.setLineWidth(0.25);
      doc.line(PAGE_MARGIN, 13.5, pageWidth - PAGE_MARGIN, 13.5);
    }

    doc.setDrawColor(...PALETTE.ruleLight);
    doc.setLineWidth(0.25);
    doc.line(PAGE_MARGIN, pageHeight - 13, pageWidth - PAGE_MARGIN, pageHeight - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...PALETTE.inkMuted);
    doc.text(
      `Clearflow Monthly Statement - ${cleanText(statement.monthLabel)}`,
      PAGE_MARGIN,
      pageHeight - 8.5
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - PAGE_MARGIN, pageHeight - 8.5, {
      align: 'right',
    });
  }

  const safeMonth = statement.monthKey.replace(/[^0-9-]/g, '');
  const filename = `clearflow-statement-${safeMonth || 'monthly'}.pdf`;
  triggerPdfDownload(doc, filename);
  return filename;
}
