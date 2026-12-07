import { AccountingState, FiscalPeriod, Transaction } from '../types/accounting';
import {
  computeAccountingSummary,
  computeClientBalances,
  formatMoney,
  getAreaForTransaction,
} from './calculations';
import { TRANSACTION_TYPE_REGISTRY } from './registry';

export function buildWhatsAppSummaryText(
  state: AccountingState,
  periodTransactions: Transaction[],
  activePeriod?: FiscalPeriod
): string {
  const s = computeAccountingSummary(periodTransactions, activePeriod);
  const pendingItems = periodTransactions.filter((t) => t.status === 'pending');
  const today = new Date().toISOString().slice(0, 10);
  const currency = state.settings.currencySymbol || '';
  const fmt = (n: number) => `${formatMoney(n)}${currency ? ` ${currency}` : ''}`;

  const lines = [
    `*ملخص ${state.settings.entityName} (${today})*`,
    activePeriod ? `الفترة المحاسبية: ${activePeriod.name}` : '',
    s.openingBalance > 0 ? `• رصيد افتتاحي مرحّل: *${fmt(s.openingBalance)}*` : '',
    `• إجمالي قبض العملاء (دائن): *${fmt(s.totalCredit)}*`,
    `• سندات قبض معلّقة للصندوق الرئيسي (${pendingItems.length} سند): *${fmt(s.pendingCredit)}*`,
    `• المصروفات الميدانية من العهدة: *${fmt(s.totalExpense)}*`,
    `• المورّد / المسوّى للصندوق الرئيسي: *${fmt(s.totalHqSettle)}*`,
    `• صافي العهدة المتبقية: *${fmt(s.cashInCustody)}*`,
  ].filter(Boolean);

  const clientBalances = computeClientBalances(
    state.clients,
    periodTransactions,
    state.settings.defaultArea
  ).filter((c) => c.net > 0);

  if (clientBalances.length > 0) {
    lines.push('');
    lines.push('*أرصدة العملاء الدائنين:*');
    clientBalances.forEach((c) => {
      lines.push(`  - ${c.name}: *${fmt(c.net)}* (دائن)`);
    });
  }

  if (pendingItems.length > 0) {
    lines.push('');
    lines.push('*تفاصيل السندات المعلّقة:*');
    pendingItems.slice(0, 20).forEach((t) => {
      const refPart = t.ref ? ` [${t.ref}]` : '';
      lines.push(`  - ${t.clientName}${refPart}: *${fmt(t.amount)}* (${t.date})`);
    });
  }

  return lines.join('\n');
}

export function downloadTransactionsCSV(
  transactions: Transaction[],
  state: AccountingState,
  filenamePrefix = 'accounting-ledger'
): void {
  const header = [
    'الرقم',
    'التاريخ',
    'النوع',
    'العميل_او_البند',
    'الخط_او_المنطقة',
    'القناة',
    'المرجع',
    'المبلغ',
    'الحالة',
    'الملاحظات',
  ];

  const csvEscape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  const lines = [
    header.map(csvEscape).join(','),
    ...transactions.map((t, idx) =>
      [
        idx + 1,
        t.date,
        TRANSACTION_TYPE_REGISTRY[t.type]?.shortLabel || t.type,
        t.clientName,
        getAreaForTransaction(t, state.clients, state.settings.areas, state.settings.defaultArea),
        t.channel || '',
        t.ref || '',
        Number(t.amount) || 0,
        t.status === 'pending' ? 'معلّق' : 'مسوّى',
        t.notes || '',
      ]
        .map(csvEscape)
        .join(',')
    ),
  ];

  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`);
}

export function downloadStateJSON(state: AccountingState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  triggerBlobDownload(blob, `rafeeq-accounting-backup-v${state.schemaVersion}-${new Date().toISOString().slice(0, 10)}.json`);
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
