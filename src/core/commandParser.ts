import { Client, TransactionType } from '../types/accounting';

export function normalizeArabicSearch(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ـ/g, '')
    .trim();
}

export interface ParsedQuickCommand {
  kind: 'transaction' | 'navigation' | 'action' | 'unknown';
  type?: TransactionType;
  amount?: number;
  area?: string;
  clientName?: string;
  isNewClient?: boolean;
  expenseCategory?: string;
  expenseDetail?: string;
  notes?: string;
  actionId?: string;
  message?: string;
}

export function parseQuickCommandInput(
  rawInput: string,
  clients: Client[],
  knownAreas: string[],
  defaultArea = 'ميداني'
): ParsedQuickCommand {
  const raw = rawInput.trim();
  if (!raw) {
    return { kind: 'unknown', message: 'اكتب أمراً أو كلمة بحث أولاً' };
  }

  const norm = normalizeArabicSearch(raw);
  const numMatch = raw.match(/([0-9]+(?:\.[0-9]+)?)/);

  if (!numMatch) {
    if (norm.includes('تسويه') && norm.includes('معلق')) {
      return { kind: 'action', actionId: 'settle_all' };
    }
    if (norm.includes('مصاريف') || norm.includes('مصروفات')) {
      return { kind: 'navigation', actionId: 'tab_expenses' };
    }
    if (norm.includes('عملاء') || norm.includes('ارصده')) {
      return { kind: 'navigation', actionId: 'tab_clients' };
    }
    if (norm.includes('مطابقه') || norm.includes('تسويه')) {
      return { kind: 'navigation', actionId: 'tab_reconciliation' };
    }
    if (norm.includes('اعدادات') || norm.includes('تطوير')) {
      return { kind: 'navigation', actionId: 'tab_settings' };
    }
    if (norm.includes('مراجعه') || norm.includes('مهملات')) {
      return { kind: 'navigation', actionId: 'tab_audit' };
    }
    if (norm.includes('طباعه') || norm.includes('تقرير')) {
      return { kind: 'action', actionId: 'print_active' };
    }
    if (norm.includes('حاسبه')) {
      return { kind: 'action', actionId: 'open_calc' };
    }
    if (norm.includes('csv')) {
      return { kind: 'action', actionId: 'export_csv' };
    }
    if (norm.includes('json')) {
      return { kind: 'action', actionId: 'export_json' };
    }
    return { kind: 'unknown', message: 'لم يتم التعرف على الأمر أو المبلغ' };
  }

  const amount = parseFloat(numMatch[1]);
  const isExpense =
    raw.startsWith('مصروف') ||
    norm.includes('بنزين') ||
    norm.includes('بترول') ||
    norm.includes('حماله') ||
    norm.includes('زيت') ||
    norm.includes('مطابقه');
  const isSettle = raw.startsWith('توريد') || norm.includes('صندوق');
  const isDebit = raw.startsWith('فاتوره') || norm.includes('مديونيه');

  let matchedArea = defaultArea;
  for (const area of knownAreas) {
    if (area !== defaultArea && raw.includes(area)) {
      matchedArea = area;
      break;
    }
  }

  let restText = raw
    .replace(numMatch[1], '')
    .replace(/^(مصروف|قبض|توريد|فاتورة|مديونية)\s*/i, '');
  if (matchedArea !== defaultArea) {
    restText = restText.replace(new RegExp(matchedArea, 'g'), '');
  }
  restText = restText.trim();

  if (isExpense) {
    let category = 'أخرى';
    if (restText.includes('حمالة')) category = 'أجور حمالة';
    else if (restText.includes('زيت') || restText.includes('صيانة')) category = 'تغيير زيت وصيانة';
    else if (restText.includes('مطابقة')) category = 'مصاريف مطابقة';
    else if (restText.includes('بنزين') || restText.includes('بترول')) category = 'بنزين';

    return {
      kind: 'transaction',
      type: 'expense',
      amount,
      area: matchedArea,
      expenseCategory: category,
      expenseDetail: restText || 'مصروف ميداني',
    };
  }

  if (isSettle) {
    return {
      kind: 'transaction',
      type: 'hq_settle',
      amount,
      area: matchedArea,
      notes: restText || `توريد للصندوق (${matchedArea})`,
    };
  }

  const txType: TransactionType = isDebit ? 'client_debit' : 'client_credit';
  let resolvedClient = restText;
  let isNewClient = false;

  if (restText) {
    const found = clients.find(
      (c) => c.name.includes(restText) || restText.includes(c.name)
    );
    if (found) {
      resolvedClient = found.name;
    } else {
      isNewClient = true;
    }
  }

  return {
    kind: 'transaction',
    type: txType,
    amount,
    area: matchedArea,
    clientName: resolvedClient,
    isNewClient,
  };
}
