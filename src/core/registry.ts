import { TransactionType } from '../types/accounting';

export interface TransactionTypeDefinition {
  type: TransactionType;
  label: string;
  shortLabel: string;
  description: string;
  defaultStatus: 'pending' | 'settled';
  custodyEffect: 1 | -1 | 0;
  requiresClient: boolean;
  requiresExpenseMeta: boolean;
  badgeClass: string;
  chipActiveClass: string;
}

/**
 * Extensible Transaction Type Registry
 * Adding a new transaction type or accounting rule in future updates
 * starts by registering its behavior here.
 */
export const TRANSACTION_TYPE_REGISTRY: Record<TransactionType, TransactionTypeDefinition> = {
  client_credit: {
    type: 'client_credit',
    label: 'قبض عميل (دائن / معلق)',
    shortLabel: 'قبض عميل',
    description:
      'يُقيّد المبلغ الدائن للعميل ضمن بند العملاء ويُدرج كسند قبض معلّق تحت التسوية حتى ترحيله للصندوق الرئيسي.',
    defaultStatus: 'pending',
    custodyEffect: 1,
    requiresClient: true,
    requiresExpenseMeta: false,
    badgeClass: 'text-emerald-700 bg-emerald-50 border border-emerald-200',
    chipActiveClass: 'bg-emerald-50 border-emerald-600 text-emerald-800',
  },
  client_debit: {
    type: 'client_debit',
    label: 'فاتورة / مديونية عميل',
    shortLabel: 'مديونية عميل',
    description:
      'يسجّل مطالبة أو فاتورة مدينة على العميل لتتبع صافي رصيده مقابل المقبوضات الدائنة.',
    defaultStatus: 'settled',
    custodyEffect: 0,
    requiresClient: true,
    requiresExpenseMeta: false,
    badgeClass: 'text-rose-700 bg-rose-50 border border-rose-200',
    chipActiveClass: 'bg-rose-50 border-rose-600 text-rose-800',
  },
  expense: {
    type: 'expense',
    label: 'مصروف ميداني من العهدة',
    shortLabel: 'مصروف ميداني',
    description:
      'يسجّل مصروفاً ميدانياً من المقبوضات النقدية في العهدة ويُخصم تلقائياً من صافي العهدة المتبقية.',
    defaultStatus: 'settled',
    custodyEffect: -1,
    requiresClient: false,
    requiresExpenseMeta: true,
    badgeClass: 'text-amber-800 bg-amber-50 border border-amber-200',
    chipActiveClass: 'bg-amber-50 border-amber-600 text-amber-800',
  },
  hq_settle: {
    type: 'hq_settle',
    label: 'توريد / تسوية للصندوق الرئيسي',
    shortLabel: 'توريد للصندوق',
    description:
      'يسجّل توريداً أو تسوية مالية نحو الصندوق الرئيسي للشركة أو قنوات الصرافة والتحصيل.',
    defaultStatus: 'settled',
    custodyEffect: -1,
    requiresClient: false,
    requiresExpenseMeta: false,
    badgeClass: 'text-sky-800 bg-sky-50 border border-sky-200',
    chipActiveClass: 'bg-sky-50 border-sky-700 text-sky-900',
  },
};

export const TRANSACTION_TYPE_LIST = Object.values(TRANSACTION_TYPE_REGISTRY);
