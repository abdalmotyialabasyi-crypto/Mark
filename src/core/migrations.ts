import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_AREAS,
  DEFAULT_CHANNELS,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_PERIOD_ID,
  createSeedState0312,
} from '../data/seedInventory0312';
import { AccountingState, Client, Transaction, TrashTransaction } from '../types/accounting';

export const STORAGE_KEY_V2 = 'rafeeq_accounting_pro_v2';
export const LEGACY_STORAGE_KEYS = ['rafeeq_accounting_pro_v1', 'rafeeq_unified_single_screen_v1'];

/**
 * Migrates any v1 / legacy / imported JSON payload into the versioned v2 AccountingState.
 * Guarantees backward compatibility for future updates.
 */
export function migrateToLatestSchema(rawInput: unknown): AccountingState {
  const base = createSeedState0312();
  if (!rawInput || typeof rawInput !== 'object') {
    return base;
  }

  const obj = rawInput as Record<string, unknown>;
  const rawClients = Array.isArray(obj.clients) ? obj.clients : [];
  const rawTx = Array.isArray(obj.transactions) ? obj.transactions : [];
  const rawTrash = Array.isArray(obj.trash) ? obj.trash : [];
  const rawPeriods = Array.isArray(obj.periods) ? obj.periods : base.periods;
  const rawSettings = (obj.settings && typeof obj.settings === 'object' ? obj.settings : {}) as Record<string, unknown>;
  const rawAudit = Array.isArray(obj.auditLog) ? obj.auditLog : base.auditLog;

  const activePeriodId =
    typeof rawSettings.activePeriodId === 'string' && rawSettings.activePeriodId
      ? rawSettings.activePeriodId
      : (rawPeriods[0] && typeof (rawPeriods[0] as { id?: string }).id === 'string'
          ? (rawPeriods[0] as { id: string }).id
          : DEFAULT_PERIOD_ID);

  const normalizeTx = (item: unknown, fallbackPeriodId: string): Transaction | null => {
    if (!item || typeof item !== 'object') return null;
    const t = item as Record<string, unknown>;
    const amount = Number(t.amount);
    if (!t.clientName && !t.id) return null;
    return {
      id: typeof t.id === 'string' ? t.id : `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date: typeof t.date === 'string' ? t.date : new Date().toISOString().slice(0, 10),
      type:
        t.type === 'client_credit' || t.type === 'client_debit' || t.type === 'expense' || t.type === 'hq_settle'
          ? t.type
          : 'client_credit',
      clientName: String(t.clientName || 'غير محدد'),
      amount: Number.isFinite(amount) ? amount : 0,
      ref: typeof t.ref === 'string' ? t.ref : '',
      channel: typeof t.channel === 'string' ? t.channel : undefined,
      area: typeof t.area === 'string' ? t.area : undefined,
      category: typeof t.category === 'string' ? t.category : undefined,
      status: t.status === 'pending' || t.status === 'settled' ? t.status : 'pending',
      notes: typeof t.notes === 'string' ? t.notes : '',
      periodId: typeof t.periodId === 'string' && t.periodId ? t.periodId : fallbackPeriodId,
      createdAt: typeof t.createdAt === 'string' ? t.createdAt : undefined,
      updatedAt: typeof t.updatedAt === 'string' ? t.updatedAt : undefined,
    };
  };

  const clients: Client[] = rawClients
    .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
    .map((c, idx) => ({
      id: typeof c.id === 'string' ? c.id : `c_mig_${idx}`,
      name: String(c.name || '').trim(),
      area: typeof c.area === 'string' && c.area.trim() ? c.area.trim() : 'ميداني',
      phone: typeof c.phone === 'string' ? c.phone : undefined,
      creditLimit: typeof c.creditLimit === 'number' ? c.creditLimit : undefined,
      notes: typeof c.notes === 'string' ? c.notes : undefined,
    }))
    .filter((c) => Boolean(c.name));

  const transactions: Transaction[] = rawTx
    .map((item) => normalizeTx(item, activePeriodId))
    .filter((t): t is Transaction => t !== null);

  const trash: TrashTransaction[] = rawTrash
    .map((item) => {
      const norm = normalizeTx(item, activePeriodId);
      if (!norm) return null;
      const rawObj = item as Record<string, unknown>;
      return {
        ...norm,
        deletedAt: typeof rawObj.deletedAt === 'string' ? rawObj.deletedAt : new Date().toISOString().slice(0, 10),
      };
    })
    .filter((t): t is TrashTransaction => t !== null);

  const ensureUniqueStrings = (val: unknown, fallback: string[]) => {
    if (!Array.isArray(val) || val.length === 0) return [...fallback];
    return Array.from(new Set(val.map((v) => String(v).trim()).filter(Boolean)));
  };

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    lastSavedAt: typeof obj.lastSavedAt === 'string' ? obj.lastSavedAt : new Date().toISOString(),
    settings: {
      entityName:
        typeof rawSettings.entityName === 'string' && rawSettings.entityName.trim()
          ? rawSettings.entityName
          : base.settings.entityName,
      repName:
        typeof rawSettings.repName === 'string' && rawSettings.repName.trim()
          ? rawSettings.repName
          : base.settings.repName,
      currencySymbol:
        typeof rawSettings.currencySymbol === 'string' && rawSettings.currencySymbol.trim()
          ? rawSettings.currencySymbol
          : base.settings.currencySymbol,
      defaultArea:
        typeof rawSettings.defaultArea === 'string' && rawSettings.defaultArea.trim()
          ? rawSettings.defaultArea
          : base.settings.defaultArea,
      areas: ensureUniqueStrings(rawSettings.areas, DEFAULT_AREAS),
      expenseCategories: ensureUniqueStrings(rawSettings.expenseCategories, DEFAULT_EXPENSE_CATEGORIES),
      channels: ensureUniqueStrings(rawSettings.channels, DEFAULT_CHANNELS),
      activePeriodId,
    },
    periods: rawPeriods as AccountingState['periods'],
    clients,
    transactions,
    trash,
    auditLog: rawAudit as AccountingState['auditLog'],
  };
}

export function loadPersistedAccountingState(): AccountingState {
  try {
    const v2Raw = localStorage.getItem(STORAGE_KEY_V2);
    if (v2Raw) {
      return migrateToLatestSchema(JSON.parse(v2Raw));
    }
    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      const legacyRaw = localStorage.getItem(legacyKey);
      if (legacyRaw) {
        const migrated = migrateToLatestSchema(JSON.parse(legacyRaw));
        localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(migrated));
        return migrated;
      }
    }
  } catch {
    // Fallback cleanly to seed state if storage is corrupted
  }
  return createSeedState0312();
}
