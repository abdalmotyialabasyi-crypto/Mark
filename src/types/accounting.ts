export type TransactionType = 'client_credit' | 'client_debit' | 'expense' | 'hq_settle';

export type TransactionStatus = 'pending' | 'settled';

export interface Transaction {
  id: string;
  date: string;
  type: TransactionType;
  clientName: string;
  amount: number;
  ref: string;
  channel?: string;
  area?: string;
  category?: string;
  status: TransactionStatus;
  notes: string;
  periodId: string;
  createdAt?: string;
  updatedAt?: string;
  customFields?: Record<string, string | number>;
}

export interface TrashTransaction extends Transaction {
  deletedAt: string;
}

export interface Client {
  id: string;
  name: string;
  area: string;
  phone?: string;
  creditLimit?: number;
  notes?: string;
}

export interface FiscalPeriod {
  id: string;
  name: string;
  startDate: string;
  endDate?: string;
  openingCustodyBalance: number;
  status: 'open' | 'closed';
  closedAt?: string;
  closingCustodyBalance?: number;
}

export type AuditActionType =
  | 'create'
  | 'update'
  | 'delete'
  | 'restore'
  | 'settle'
  | 'client'
  | 'period'
  | 'import'
  | 'settings';

export interface AuditEntry {
  id: string;
  timestamp: string;
  action: AuditActionType;
  targetLabel: string;
  details: string;
}

export interface SystemSettings {
  entityName: string;
  repName: string;
  currencySymbol: string;
  defaultArea: string;
  areas: string[];
  expenseCategories: string[];
  channels: string[];
  activePeriodId: string;
}

export interface AccountingState {
  schemaVersion: number;
  lastSavedAt: string;
  settings: SystemSettings;
  periods: FiscalPeriod[];
  clients: Client[];
  transactions: Transaction[];
  trash: TrashTransaction[];
  auditLog: AuditEntry[];
}

export type WorkspaceTab =
  | 'overview'
  | 'ledger'
  | 'expenses'
  | 'clients'
  | 'reconciliation'
  | 'audit'
  | 'settings';

export interface AccountingSummary {
  openingBalance: number;
  totalCredit: number;
  pendingCredit: number;
  settledCredit: number;
  totalDebit: number;
  totalExpense: number;
  totalHqSettle: number;
  cashInCustody: number;
  netClientBalance: number;
  pendingCount: number;
  expenseCount: number;
  transactionCount: number;
}

export interface PrintReportRequest {
  mode: 'active_view' | 'pending' | 'client' | 'expenses' | 'ledger';
  title?: string;
  clientName?: string;
  transactions: Transaction[];
}
