import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Calculator,
  CheckSquare,
  History,
  LayoutDashboard,
  Menu,
  Plus,
  Printer,
  Receipt,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { AuditTrashPanel } from './components/AuditTrashPanel';
import { ClientsPanel } from './components/ClientsPanel';
import { ExpensesPanel } from './components/ExpensesPanel';
import { LedgerPanel } from './components/LedgerPanel';
import { CalculatorModal, ClientModal, ConfirmModal } from './components/Modals';
import { OverviewPanel } from './components/OverviewPanel';
import { PrintReportView } from './components/PrintReportView';
import { ReconciliationPanel } from './components/ReconciliationPanel';
import { SettingsPanel } from './components/SettingsPanel';
import { downloadStateJSON, downloadTransactionsCSV } from './core/exporters';
import { formatMoney } from './core/calculations';
import { useAccountingStore } from './hooks/useAccountingStore';
import {
  Client,
  PrintReportRequest,
  Transaction,
  TransactionType,
  WorkspaceTab,
} from './types/accounting';

interface NavModuleItem {
  id: WorkspaceTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

interface ConfirmDialogState {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  tone: 'danger' | 'primary' | 'warning';
  onConfirm: () => void;
}

export default function App() {
  const {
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
  } = useAccountingStore();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Form / Edit state
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [preselectedClient, setPreselectedClient] = useState<string | null>(null);
  const [preselectedType, setPreselectedType] = useState<TransactionType | null>(null);
  const [injectedAmount, setInjectedAmount] = useState<string | null>(null);

  // Modals
  const [calcOpen, setCalcOpen] = useState(false);
  const [clientModalState, setClientModalState] = useState<{
    open: boolean;
    mode: 'add' | 'edit';
    client: Client | null;
  }>({ open: false, mode: 'add', client: null });

  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState>({
    open: false,
    title: '',
    message: '',
    confirmLabel: 'تأكيد',
    tone: 'primary',
    onConfirm: () => {},
  });

  // Print state
  const [printRequest, setPrintRequest] = useState<PrintReportRequest | null>(null);

  useEffect(() => {
    if (!printRequest) return;
    const id = window.setTimeout(() => {
      window.print();
    }, 80);
    return () => window.clearTimeout(id);
  }, [printRequest]);

  const navItems: NavModuleItem[] = [
    { id: 'overview', label: 'لوحة الجرد والقيود', icon: LayoutDashboard },
    { id: 'ledger', label: 'سجل اليومية', icon: BookOpen },
    { id: 'expenses', label: 'المصاريف والتحليل', icon: Receipt },
    { id: 'clients', label: 'أرصدة العملاء', icon: Users },
    {
      id: 'reconciliation',
      label: 'المطابقة والتسوية',
      icon: CheckSquare,
      badgeCount: summary.pendingCount > 0 ? summary.pendingCount : undefined,
    },
    { id: 'audit', label: 'المراجعة والمهملات', icon: History },
    { id: 'settings', label: 'الإعدادات والتطوير', icon: Settings },
  ];

  const activeNavTitle =
    navItems.find((n) => n.id === activeTab)?.label || 'لوحة الجرد والقيود';

  const handleNavigate = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const handleEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    setPreselectedClient(null);
    setPreselectedType(null);
    setActiveTab('overview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickEntryForClient = (clientName: string) => {
    setEditingTx(null);
    setPreselectedClient(clientName);
    setPreselectedType('client_credit');
    setActiveTab('overview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(`تم اختيار العميل: ${clientName}`);
  };

  const openConfirm = (
    title: string,
    message: string,
    confirmLabel: string,
    tone: 'danger' | 'primary' | 'warning',
    onConfirm: () => void
  ) => {
    setConfirmDialog({ open: true, title, message, confirmLabel, tone, onConfirm });
  };

  const triggerSettleAll = () => {
    if (summary.pendingCount === 0) {
      showToast('لا توجد سندات معلّقة حالياً');
      return;
    }
    openConfirm(
      'تسوية كافة السندات المعلّقة',
      `هل تريد اعتماد وترحيل ${summary.pendingCount} سند معلّق بإجمالي ${formatMoney(summary.pendingCredit)} ${state.settings.currencySymbol} إلى الصندوق الرئيسي؟`,
      'اعتماد الكل',
      'warning',
      settleAllPending
    );
  };

  const triggerDeleteTx = (id: string) => {
    openConfirm(
      'نقل إلى سلة المهملات',
      'سيتم نقل هذا القيد إلى سلة المهملات مع إمكانية استعادته لاحقاً.',
      'نقل للمهملات',
      'danger',
      () => deleteTransactionToTrash(id)
    );
  };

  const triggerDeleteForever = (id: string) => {
    openConfirm(
      'حذف نهائي',
      'سيتم حذف هذا القيد نهائياً ولا يمكن التراجع عن هذا الإجراء.',
      'حذف نهائي',
      'danger',
      () => deleteForeverFromTrash(id)
    );
  };

  const triggerEmptyTrash = () => {
    if (state.trash.length === 0) return;
    openConfirm(
      'إفراغ سلة المهملات',
      `هل تريد حذف جميع العناصر (${state.trash.length}) من سلة المهملات نهائياً؟`,
      'إفراغ السلة',
      'danger',
      emptyTrash
    );
  };

  const triggerResetSeed = () => {
    openConfirm(
      'استعادة جرد 03/12/2026',
      'سيتم استبدال البيانات الحالية بكشف جرد 03/12/2026 المرجعي الأصلي.',
      'استعادة الجرد الأصلي',
      'danger',
      () => {
        resetToSeed0312();
        setEditingTx(null);
      }
    );
  };

  const triggerPrintDefault = () => {
    if (activeTab === 'expenses') {
      setPrintRequest({
        mode: 'expenses',
        title: 'تقرير المصاريف الميدانية من العهدة',
        transactions: periodTransactions.filter((t) => t.type === 'expense'),
      });
    } else if (activeTab === 'reconciliation') {
      setPrintRequest({
        mode: 'pending',
        title: 'تقرير السندات المعلّقة للصندوق الرئيسي',
        transactions: periodTransactions.filter((t) => t.status === 'pending'),
      });
    } else {
      setPrintRequest({
        mode: 'active_view',
        title: 'التقرير المحاسبي الموحد — جرد الصندوق والعهدة والمصاريف والسندات',
        transactions: periodTransactions,
      });
    }
  };

  return (
    <>
      <div className="no-print flex min-h-screen bg-slate-50 text-slate-900">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col border-l border-slate-200 bg-white lg:flex">
          <div className="flex h-14 items-center border-b border-slate-200 px-5">
            <span className="text-base font-bold tracking-tight text-sky-950 whitespace-nowrap">
              رفيق المحاسبي
            </span>
          </div>

          <nav className="flex-1 space-y-1 p-3">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-sky-50 text-sky-900'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 ${isActive ? 'text-sky-800' : 'text-slate-400'}`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.badgeCount !== undefined && (
                    <span className="text-xs font-bold text-amber-700 num">
                      {item.badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="border-t border-slate-200 p-4 text-xs text-slate-500">
            <div className="font-semibold text-slate-800 truncate">{state.settings.repName}</div>
            <div className="mt-1 flex items-center justify-between">
              <span>صافي العهدة</span>
              <span className="font-bold text-sky-900 num">
                {formatMoney(summary.cashInCustody)}
              </span>
            </div>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-50 flex bg-slate-900/50 lg:hidden"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileMenuOpen(false);
            }}
          >
            <aside className="flex w-64 flex-col bg-white shadow-xl">
              <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
                <span className="text-base font-bold text-sky-950">رفيق المحاسبي</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                  aria-label="إغلاق القائمة"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="flex-1 space-y-1 p-3">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-semibold whitespace-nowrap ${
                        isActive
                          ? 'bg-sky-50 text-sky-900'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </span>
                      {item.badgeCount !== undefined && (
                        <span className="text-xs font-bold text-amber-700 num">
                          {item.badgeCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </aside>
          </div>
        )}

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Header */}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
                aria-label="فتح القائمة"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2 text-sm truncate">
                <span className="hidden font-medium text-slate-400 sm:inline whitespace-nowrap">
                  النظام المحاسبي
                </span>
                <span className="hidden text-slate-300 sm:inline">/</span>
                <h1 className="font-bold text-slate-900 truncate whitespace-nowrap">
                  {activeNavTitle}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                aria-label="الفترة المحاسبية النشطة"
                value={state.settings.activePeriodId}
                onChange={(e) => switchActivePeriod(e.target.value)}
                className="hidden rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 md:block focus:border-sky-700 focus:outline-none"
              >
                {state.periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setCalcOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                title="آلة حاسبة"
              >
                <Calculator className="h-4 w-4" />
                <span className="hidden sm:inline">حاسبة</span>
              </button>

              <button
                type="button"
                onClick={triggerPrintDefault}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                title="طباعة A4"
              >
                <Printer className="h-4 w-4" />
                <span className="hidden sm:inline">طباعة A4</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingTx(null);
                  setPreselectedClient(null);
                  setPreselectedType('client_credit');
                  setActiveTab('overview');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-900 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>قيد جديد</span>
              </button>
            </div>
          </header>

          {/* Workspace Body */}
          <main className="mx-auto w-full max-w-[1200px] flex-1 p-4 lg:p-6">
            {activeTab === 'overview' && (
              <OverviewPanel
                summary={summary}
                activePeriod={activePeriod}
                clients={state.clients}
                transactions={periodTransactions}
                settings={state.settings}
                editingTx={editingTx}
                preselectedClient={preselectedClient}
                preselectedType={preselectedType}
                injectedAmount={injectedAmount}
                onClearInjectedAmount={() => setInjectedAmount(null)}
                onSaveTransaction={(input) => {
                  saveTransaction(input);
                  setEditingTx(null);
                  setPreselectedClient(null);
                  setPreselectedType(null);
                }}
                onCancelEdit={() => {
                  setEditingTx(null);
                  setPreselectedClient(null);
                  setPreselectedType(null);
                }}
                onOpenCalculator={() => setCalcOpen(true)}
                onNavigateTab={handleNavigate}
                onEditTransaction={handleEditTransaction}
                onPrintActive={triggerPrintDefault}
                onExportCsv={() => {
                  downloadTransactionsCSV(periodTransactions, state);
                  showToast('تم تصدير ملف CSV بنجاح');
                }}
                onSettleAllPending={triggerSettleAll}
                onShowToast={showToast}
              />
            )}

            {activeTab === 'ledger' && (
              <LedgerPanel
                transactions={periodTransactions}
                clients={state.clients}
                settings={state.settings}
                onEdit={handleEditTransaction}
                onToggleStatus={toggleTransactionStatus}
                onDelete={triggerDeleteTx}
                onPrintFiltered={(filtered, title) =>
                  setPrintRequest({
                    mode: 'ledger',
                    title,
                    transactions: filtered,
                  })
                }
                onExportFilteredCsv={(filtered) => {
                  downloadTransactionsCSV(filtered, state);
                  showToast('تم تصدير ملف CSV بنجاح');
                }}
              />
            )}

            {activeTab === 'expenses' && (
              <ExpensesPanel
                transactions={periodTransactions}
                clients={state.clients}
                settings={state.settings}
                onEdit={handleEditTransaction}
                onDelete={triggerDeleteTx}
                onPrintExpenses={(expenses) =>
                  setPrintRequest({
                    mode: 'expenses',
                    title: 'تقرير المصاريف الميدانية من العهدة',
                    transactions: expenses,
                  })
                }
              />
            )}

            {activeTab === 'clients' && (
              <ClientsPanel
                clients={state.clients}
                transactions={periodTransactions}
                settings={state.settings}
                onOpenAddClient={() =>
                  setClientModalState({ open: true, mode: 'add', client: null })
                }
                onOpenEditClient={(client) =>
                  setClientModalState({ open: true, mode: 'edit', client })
                }
                onQuickEntryForClient={handleQuickEntryForClient}
                onPrintClientStatement={(clientName, txs) =>
                  setPrintRequest({
                    mode: 'client',
                    clientName,
                    title: `كشف حساب العميل: ${clientName}`,
                    transactions: txs,
                  })
                }
              />
            )}

            {activeTab === 'reconciliation' && (
              <ReconciliationPanel
                summary={summary}
                activePeriod={activePeriod}
                transactions={periodTransactions}
                clients={state.clients}
                settings={state.settings}
                onToggleStatus={toggleTransactionStatus}
                onSettleAllPending={triggerSettleAll}
                onCreateNewPeriod={(name, carryForward) => {
                  openConfirm(
                    'إقفال الفترة وبدء جرد جديد',
                    `سيتم إقفال الفترة الحالية (${activePeriod?.name}) وفتح فترة "${name}"${carryForward ? ` مع ترحيل رصيد العهدة (${formatMoney(summary.cashInCustody)})` : ''}.`,
                    'تأكيد الإقفال والبدء',
                    'primary',
                    () => createNewPeriodWithCarryOver(name, carryForward)
                  );
                }}
                onPrintPending={(pending) =>
                  setPrintRequest({
                    mode: 'pending',
                    title: 'تقرير السندات المعلّقة للصندوق الرئيسي',
                    transactions: pending,
                  })
                }
              />
            )}

            {activeTab === 'audit' && (
              <AuditTrashPanel
                auditLog={state.auditLog}
                trash={state.trash}
                settings={state.settings}
                onRestoreTrash={restoreFromTrash}
                onDeleteForever={triggerDeleteForever}
                onEmptyTrash={triggerEmptyTrash}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsPanel
                state={state}
                periodTransactions={periodTransactions}
                activePeriod={activePeriod}
                onUpdateSettings={updateSettings}
                onSwitchPeriod={switchActivePeriod}
                onExportJson={() => {
                  downloadStateJSON(state);
                  showToast('تم تصدير النسخة الاحتياطية JSON');
                }}
                onExportCsv={() => {
                  downloadTransactionsCSV(periodTransactions, state);
                  showToast('تم تصدير ملف CSV بنجاح');
                }}
                onImportJson={importJsonPayload}
                onResetSeed={triggerResetSeed}
                onShowToast={showToast}
              />
            )}
          </main>
        </div>

        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
            {toastMessage}
          </div>
        )}

        {/* Modals */}
        <CalculatorModal
          open={calcOpen}
          onClose={() => setCalcOpen(false)}
          onApplyAmount={(val) => {
            setInjectedAmount(val);
            setActiveTab('overview');
            showToast('تم اعتماد الناتج في حقل المبلغ');
          }}
        />

        <ClientModal
          open={clientModalState.open}
          mode={clientModalState.mode}
          initialClient={clientModalState.client}
          areas={state.settings.areas}
          defaultArea={state.settings.defaultArea}
          onClose={() => setClientModalState((prev) => ({ ...prev, open: false }))}
          onSubmit={(oldName, data) => {
            if (oldName) {
              updateClient(oldName, data);
            } else {
              addClient(data);
            }
          }}
        />

        <ConfirmModal
          open={confirmDialog.open}
          title={confirmDialog.title}
          message={confirmDialog.message}
          confirmLabel={confirmDialog.confirmLabel}
          tone={confirmDialog.tone}
          onConfirm={confirmDialog.onConfirm}
          onCancel={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
        />
      </div>

      {/* Hidden A4 Print Area */}
      <PrintReportView
        request={printRequest}
        state={state}
        summary={summary}
        activePeriod={activePeriod}
      />
    </>
  );
}
