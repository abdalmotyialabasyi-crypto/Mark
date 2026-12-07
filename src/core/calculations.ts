import { AccountingSummary, Client, FiscalPeriod, Transaction } from '../types/accounting';

export function formatMoney(amount: number): string {
  const num = Number(amount) || 0;
  return num.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function getAreaForTransaction(
  tx: Transaction,
  clients: Client[],
  knownAreas: string[],
  defaultArea = 'ميداني'
): string {
  if (tx.area && tx.area.trim()) return tx.area.trim();
  const matchedClient = clients.find((c) => c.name === tx.clientName);
  if (matchedClient?.area) return matchedClient.area;
  const hay = `${tx.clientName} ${tx.notes || ''}`;
  for (const area of knownAreas) {
    if (area !== defaultArea && hay.includes(area)) {
      return area;
    }
  }
  return defaultArea;
}

export function inferExpenseCategory(tx: Transaction): string {
  if (tx.category && tx.category.trim()) return tx.category.trim();
  const txt = `${tx.clientName} ${tx.notes || ''}`;
  if (txt.includes('حمالة')) return 'أجور حمالة';
  if (txt.includes('زيت') || txt.includes('صيانة') || txt.includes('قمشات')) return 'تغيير زيت وصيانة';
  if (txt.includes('مطابقة')) return 'مصاريف مطابقة';
  if (txt.includes('بنزين') || txt.includes('بترول')) return 'بنزين';
  if (txt.includes('نقل') || txt.includes('حوالة') || txt.includes('حوالات')) return 'نقل وحوالات';
  return 'أخرى';
}

export function computeAccountingSummary(
  transactions: Transaction[],
  period?: FiscalPeriod
): AccountingSummary {
  const openingBalance = Number(period?.openingCustodyBalance) || 0;
  let totalCredit = 0;
  let pendingCredit = 0;
  let settledCredit = 0;
  let totalDebit = 0;
  let totalExpense = 0;
  let totalHqSettle = 0;
  let pendingCount = 0;
  let expenseCount = 0;

  for (const t of transactions) {
    const amt = Number(t.amount) || 0;
    if (t.status === 'pending') pendingCount += 1;

    if (t.type === 'client_credit') {
      totalCredit += amt;
      if (t.status === 'pending') pendingCredit += amt;
      else settledCredit += amt;
    } else if (t.type === 'client_debit') {
      totalDebit += amt;
    } else if (t.type === 'expense') {
      totalExpense += amt;
      expenseCount += 1;
    } else if (t.type === 'hq_settle') {
      totalHqSettle += amt;
    }
  }

  const cashInCustody = openingBalance + totalCredit - totalExpense - totalHqSettle;
  const netClientBalance = totalCredit - totalDebit;

  return {
    openingBalance,
    totalCredit,
    pendingCredit,
    settledCredit,
    totalDebit,
    totalExpense,
    totalHqSettle,
    cashInCustody,
    netClientBalance,
    pendingCount,
    expenseCount,
    transactionCount: transactions.length,
  };
}

export interface ClientBalanceRow {
  name: string;
  area: string;
  phone?: string;
  credit: number;
  debit: number;
  pending: number;
  net: number;
  txCount: number;
}

export function computeClientBalances(
  clients: Client[],
  transactions: Transaction[],
  defaultArea = 'ميداني'
): ClientBalanceRow[] {
  const clientMap = new Map<string, { area: string; phone?: string }>();
  for (const c of clients) {
    clientMap.set(c.name, { area: c.area || defaultArea, phone: c.phone });
  }
  for (const t of transactions) {
    if ((t.type === 'client_credit' || t.type === 'client_debit') && !clientMap.has(t.clientName)) {
      clientMap.set(t.clientName, { area: t.area || defaultArea });
    }
  }

  const rows: ClientBalanceRow[] = [];
  for (const [name, meta] of clientMap.entries()) {
    const txs = transactions.filter(
      (t) => t.clientName === name && (t.type === 'client_credit' || t.type === 'client_debit')
    );
    let credit = 0;
    let debit = 0;
    let pending = 0;
    for (const t of txs) {
      const amt = Number(t.amount) || 0;
      if (t.type === 'client_credit') {
        credit += amt;
        if (t.status === 'pending') pending += amt;
      } else {
        debit += amt;
      }
    }
    rows.push({
      name,
      area: meta.area,
      phone: meta.phone,
      credit,
      debit,
      pending,
      net: credit - debit,
      txCount: txs.length,
    });
  }

  return rows.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
}

export interface BreakdownBucket {
  label: string;
  count: number;
  total: number;
  percentage: number;
}

export function computeExpenseBreakdowns(
  expenses: Transaction[],
  clients: Client[],
  knownAreas: string[],
  defaultArea = 'ميداني'
): { byCategory: BreakdownBucket[]; byArea: BreakdownBucket[]; grandTotal: number } {
  const grandTotal = expenses.reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
  const catMap = new Map<string, { count: number; total: number }>();
  const areaMap = new Map<string, { count: number; total: number }>();

  for (const tx of expenses) {
    const amt = Number(tx.amount) || 0;
    const cat = inferExpenseCategory(tx);
    const area = getAreaForTransaction(tx, clients, knownAreas, defaultArea);

    const prevCat = catMap.get(cat) || { count: 0, total: 0 };
    catMap.set(cat, { count: prevCat.count + 1, total: prevCat.total + amt });

    const prevArea = areaMap.get(area) || { count: 0, total: 0 };
    areaMap.set(area, { count: prevArea.count + 1, total: prevArea.total + amt });
  }

  const toBuckets = (m: Map<string, { count: number; total: number }>): BreakdownBucket[] =>
    Array.from(m.entries())
      .map(([label, val]) => ({
        label,
        count: val.count,
        total: val.total,
        percentage: grandTotal > 0 ? (val.total / grandTotal) * 100 : 0,
      }))
      .sort((a, b) => b.total - a.total);

  return {
    byCategory: toBuckets(catMap),
    byArea: toBuckets(areaMap),
    grandTotal,
  };
}
