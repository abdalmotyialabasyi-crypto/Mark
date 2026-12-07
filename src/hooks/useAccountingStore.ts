import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  STORAGE_KEY_V2,
  loadPersistedAccountingState,
  migrateToLatestSchema,
} from '../core/migrations';
import { computeAccountingSummary } from '../core/calculations';
import { createSeedState0312 } from '../data/seedInventory0312';
import {
  AccountingState,
  AuditActionType,
  Client,
  FiscalPeriod,
  SystemSettings,
  Transaction,
  TransactionType,
} from '../types/accounting';

export interface SaveTransactionInput {
  id?: string;
  date: string;
  type: TransactionType;
  clientName: string;
  amount: number;
  ref: string;
  channel: string;
  area: string;
  category?: string;
  status: 'pending' | 'settled';
  notes: string;
  isNewClient?: boolean;
}

export function useAccountingStore() {
  const [state, setState] = useState<AccountingState>(() => loadPersistedAccountingState());
  const [toastMessage, setToastMessage] = useState<string>('');

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(''), 2800);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state]);

  const activePeriod: FiscalPeriod | undefined = useMemo(() => {
    return (
      state.periods.find((p) => p.id === state.settings.activePeriodId) ||
      state.periods[0]
    );
  }, [state.periods, state.settings.activePeriodId]);

  const periodTransactions = useMemo(() => {
    const pid = activePeriod?.id;
    if (!pid) return state.transactions;
    return state.transactions.filter((t) => !t.periodId || t.periodId === pid);
  }, [state.transactions, activePeriod]);

  const summary = useMemo(
    () => computeAccountingSummary(periodTransactions, activePeriod),
    [periodTransactions, activePeriod]
  );

  const createAuditEntry = (
    action: AuditActionType,
    targetLabel: string,
    details: string
  ) => ({
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    action,
    targetLabel,
    details,
  });

  const saveTransaction = useCallback(
    (input: SaveTransactionInput) => {
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const pid = prev.settings.activePeriodId || prev.periods[0]?.id || 'period_default';
        let nextClients = [...prev.clients];
        const cleanName = input.clientName.trim();

        if (
          (input.type === 'client_credit' || input.type === 'client_debit') &&
          cleanName
        ) {
          const existingIdx = nextClients.findIndex((c) => c.name.trim() === cleanName);
          if (existingIdx === -1) {
            nextClients.push({
              id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              name: cleanName,
              area: input.area.trim() || prev.settings.defaultArea,
            });
          } else if (input.area.trim() && input.area !== prev.settings.defaultArea) {
            nextClients[existingIdx] = {
              ...nextClients[existingIdx],
              area: input.area.trim(),
            };
          }
        }

        if (input.id) {
          const updatedTx = prev.transactions.map((t) =>
            t.id === input.id
              ? {
                  ...t,
                  date: input.date,
                  type: input.type,
                  clientName: cleanName,
                  amount: input.amount,
                  ref: input.ref,
                  channel: input.channel,
                  area: input.area,
                  category: input.category,
                  status: input.status,
                  notes: input.notes,
                  updatedAt: nowIso,
                }
              : t
          );
          return {
            ...prev,
            lastSavedAt: nowIso,
            clients: nextClients,
            transactions: updatedTx,
            auditLog: [
              createAuditEntry('update', cleanName, `تعديل قيد بمبلغ ${input.amount}`),
              ...prev.auditLog.slice(0, 199),
            ],
          };
        }

        const newTx: Transaction = {
          id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          date: input.date,
          type: input.type,
          clientName: cleanName,
          amount: input.amount,
          ref: input.ref,
          channel: input.channel,
          area: input.area,
          category: input.category,
          status: input.status,
          notes: input.notes,
          periodId: pid,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        return {
          ...prev,
          lastSavedAt: nowIso,
          clients: nextClients,
          transactions: [newTx, ...prev.transactions],
          auditLog: [
            createAuditEntry('create', cleanName, `تسجيل قيد بمبلغ ${input.amount}`),
            ...prev.auditLog.slice(0, 199),
          ],
        };
      });

      showToast(input.id ? 'تم تحديث القيد بنجاح' : 'تم حفظ القيد بنجاح');
    },
    [showToast]
  );

  const toggleTransactionStatus = useCallback(
    (id: string) => {
      let nextStatusLabel = '';
      setState((prev) => {
        const nowIso = new Date().toISOString();
        const target = prev.transactions.find((t) => t.id === id);
        if (!target) return prev;
        const nextStatus = target.status === 'pending' ? 'settled' : 'pending';
        nextStatusLabel = nextStatus === 'settled' ? 'مسوّى' : 'معلّق';
        return {
          ...prev,
          lastSavedAt: nowIso,
          transactions: prev.transactions.map((t) =>
            t.id === id ? { ...t, status: nextStatus, updatedAt: nowIso } : t
          ),
          auditLog: [
            createAuditEntry('settle', target.clientName, `تغيير حالة السند إلى ${nextStatusLabel}`),
            ...prev.auditLog.slice(0, 199),
          ],
        };
      });
      showToast(nextStatusLabel === 'مسوّى' ? 'تم ترحيل السند كمسوّى' : 'تم إرجاع السند كمعلّق');
    },
    [showToast]
  );

  const settleAllPending = useCallback(() => {
    setState((prev) => {
      const pid = prev.settings.activePeriodId;
      const nowIso = new Date().toISOString();
      let count = 0;
      const nextTx = prev.transactions.map((t) => {
        if ((!pid || t.periodId === pid) && t.status === 'pending') {
          count += 1;
          return { ...t, status: 'settled' as const, updatedAt: nowIso };
        }
        return t;
      });
      if (count === 0) return prev;
      return {
        ...prev,
        lastSavedAt: nowIso,
        transactions: nextTx,
        auditLog: [
          createAuditEntry('settle', 'تسوية جماعية', `اعتماد وترحيل ${count} سند معلّق للصندوق`),
          ...prev.auditLog.slice(0, 199),
        ],
      };
    });
    showToast('تمت تسوية وترحيل كافة السندات المعلّقة');
  }, [showToast]);

  const deleteTransactionToTrash = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.transactions.find((t) => t.id === id);
        if (!target) return prev;
        const nowIso = new Date().toISOString();
        return {
          ...prev,
          lastSavedAt: nowIso,
          transactions: prev.transactions.filter((t) => t.id !== id),
          trash: [{ ...target, deletedAt: nowIso.slice(0, 10) }, ...prev.trash],
          auditLog: [
            createAuditEntry('delete', target.clientName, `نقل قيد بمبلغ ${target.amount} إلى سلة المهملات`),
            ...prev.auditLog.slice(0, 199),
          ],
        };
      });
      showToast('تم نقل القيد إلى سلة المهملات');
    },
    [showToast]
  );

  const restoreFromTrash = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.trash.find((t) => t.id === id);
        if (!target) return prev;
        const { deletedAt: _deleted, ...restored } = target;
        const nowIso = new Date().toISOString();
        return {
          ...prev,
          lastSavedAt: nowIso,
          trash: prev.trash.filter((t) => t.id !== id),
          transactions: [restored, ...prev.transactions],
          auditLog: [
            createAuditEntry('restore', target.clientName, `استعادة قيد بمبلغ ${target.amount}`),
            ...prev.auditLog.slice(0, 199),
          ],
        };
      });
      showToast('تمت استعادة القيد بنجاح');
    },
    [showToast]
  );

  const deleteForeverFromTrash = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        lastSavedAt: new Date().toISOString(),
        trash: prev.trash.filter((t) => t.id !== id),
      }));
      showToast('تم الحذف النهائي');
    },
    [showToast]
  );

  const emptyTrash = useCallback(() => {
    setState((prev) => ({
      ...prev,
      lastSavedAt: new Date().toISOString(),
      trash: [],
      auditLog: [
        createAuditEntry('delete', 'سلة المهملات', 'إفراغ سلة المهملات بالكامل'),
        ...prev.auditLog.slice(0, 199),
      ],
    }));
    showToast('تم إفراغ سلة المهملات');
  }, [showToast]);

  const addClient = useCallback(
    (clientInput: Omit<Client, 'id'>) => {
      const cleanName = clientInput.name.trim();
      if (!cleanName) return;
      setState((prev) => {
        if (prev.clients.some((c) => c.name.trim() === cleanName)) {
          return prev;
        }
        const nowIso = new Date().toISOString();
        return {
          ...prev,
          lastSavedAt: nowIso,
          clients: [
            ...prev.clients,
            {
              id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              name: cleanName,
              area: clientInput.area.trim() || prev.settings.defaultArea,
              phone: clientInput.phone?.trim() || undefined,
              notes: clientInput.notes?.trim() || undefined,
            },
          ],
          auditLog: [
            createAuditEntry('client', cleanName, `إضافة عميل جديد (${clientInput.area || prev.settings.defaultArea})`),
            ...prev.auditLog.slice(0, 199),
          ],
        };
      });
      showToast('تمت إضافة العميل في بند العملاء');
    },
    [showToast]
  );

  const updateClient = useCallback(
    (oldName: string, updated: Omit<Client, 'id'>) => {
      const newName = updated.name.trim();
      if (!newName) return;
      setState((prev) => {
        const nowIso = new Date().toISOString();
        const exists = prev.clients.some((c) => c.name === oldName);
        const nextClients = exists
          ? prev.clients.map((c) =>
              c.name === oldName
                ? {
                    ...c,
                    name: newName,
                    area: updated.area.trim() || prev.settings.defaultArea,
                    phone: updated.phone?.trim() || undefined,
                    notes: updated.notes?.trim() || undefined,
                  }
                : c
            )
          : [
              ...prev.clients,
              {
                id: `c_${Date.now()}`,
                name: newName,
                area: updated.area.trim() || prev.settings.defaultArea,
                phone: updated.phone?.trim() || undefined,
                notes: updated.notes?.trim() || undefined,
              },
            ];

        const nextTx =
          oldName !== newName
            ? prev.transactions.map((t) =>
                t.clientName === oldName ? { ...t, clientName: newName } : t
              )
            : prev.transactions;

        return {
          ...prev,
          lastSavedAt: nowIso,
          clients: nextClients,
          transactions: nextTx,
          auditLog: [
            createAuditEntry('client', newName, `تعديل بيانات العميل${oldName !== newName ? ` (سابقاً: ${oldName})` : ''}`),
            ...prev.auditLog.slice(0, 199),
          ],
        };
      });
      showToast('تم تحديث بيانات العميل');
    },
    [showToast]
  );

  const updateSettings = useCallback(
    (partial: Partial<SystemSettings>) => {
      setState((prev) => ({
        ...prev,
        lastSavedAt: new Date().toISOString(),
        settings: { ...prev.settings, ...partial },
        auditLog: [
          createAuditEntry('settings', 'إعدادات النظام', 'تحديث إعدادات المنشأة أو القوائم القابلة للتخصيص'),
          ...prev.auditLog.slice(0, 199),
        ],
      }));
      showToast('تم حفظ الإعدادات بنجاح');
    },
    [showToast]
  );

  const switchActivePeriod = useCallback(
    (periodId: string) => {
      setState((prev) => ({
        ...prev,
        lastSavedAt: new Date().toISOString(),
        settings: { ...prev.settings, activePeriodId: periodId },
      }));
      showToast('تم تبديل الفترة المحاسبية');
    },
    [showToast]
  );

  const createNewPeriodWithCarryOver = useCallback(
    (newName: string, carryForward: boolean) => {
      const cleanName = newName.trim();
      if (!cleanName) return;
      setState((prev) => {
        const nowIso = new Date().toISOString();
        const today = nowIso.slice(0, 10);
        const currentPeriod = prev.periods.find((p) => p.id === prev.settings.activePeriodId);
        const currentTx = prev.transactions.filter(
          (t) => !currentPeriod || !t.periodId || t.periodId === currentPeriod.id
        );
        const currentSummary = computeAccountingSummary(currentTx, currentPeriod);
        const newPeriodId = `period_${Date.now()}`;
        const openingBalance = carryForward ? currentSummary.cashInCustody : 0;

        const updatedPeriods = prev.periods.map((p) =>
          p.id === prev.settings.activePeriodId
            ? {
                ...p,
                status: 'closed' as const,
                endDate: today,
                closedAt: nowIso,
                closingCustodyBalance: currentSummary.cashInCustody,
              }
            : p
        );

        const nextPeriod: FiscalPeriod = {
          id: newPeriodId,
          name: cleanName,
          startDate: today,
          openingCustodyBalance: openingBalance,
          status: 'open',
        };

        return {
          ...prev,
          lastSavedAt: nowIso,
          periods: [nextPeriod, ...updatedPeriods],
          settings: { ...prev.settings, activePeriodId: newPeriodId },
          auditLog: [
            createAuditEntry(
              'period',
              cleanName,
              `بدء فترة جرد جديدة${carryForward ? ` مع ترحيل رصيد عهدة (${openingBalance})` : ''}`
            ),
            ...prev.auditLog.slice(0, 199),
          ],
        };
      });
      showToast('تم إنشاء الفترة المحاسبية الجديدة وتفعيلها');
    },
    [showToast]
  );

  const importJsonPayload = useCallback(
    (rawJson: unknown) => {
      const migrated = migrateToLatestSchema(rawJson);
      setState({
        ...migrated,
        lastSavedAt: new Date().toISOString(),
        auditLog: [
          createAuditEntry('import', 'استيراد JSON', `استيراد ${migrated.transactions.length} قيد بنجاح`),
          ...migrated.auditLog.slice(0, 199),
        ],
      });
      showToast('تمت استعادة البيانات وترقيتها بنجاح');
    },
    [showToast]
  );

  const resetToSeed0312 = useCallback(() => {
    const seed = createSeedState0312();
    setState(seed);
    showToast('تمت استعادة بيانات جرد 03/12/2026 الأصلية');
  }, [showToast]);

  return {
    state,
    activePeriod,
    periodTransactions,
    summary,
    toastMessage,
    showToast,
    saveTransaction,
    toggleTransactionStatus,
    settleAllPending,
    deleteTransactionToTrash,
    restoreFromTrash,
    deleteForeverFromTrash,
    emptyTrash,
    addClient,
    updateClient,
    updateSettings,
    switchActivePeriod,
    createNewPeriodWithCarryOver,
    importJsonPayload,
    resetToSeed0312,
  };
}
