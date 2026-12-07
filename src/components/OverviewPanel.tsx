import React, { useMemo, useState } from 'react';
import { ArrowLeft, Command, CornerDownLeft, Search } from 'lucide-react';
import { formatMoney } from '../core/calculations';
import { normalizeArabicSearch, parseQuickCommandInput } from '../core/commandParser';
import { TRANSACTION_TYPE_REGISTRY } from '../core/registry';
import { SaveTransactionInput } from '../hooks/useAccountingStore';
import {
  AccountingSummary,
  Client,
  FiscalPeriod,
  SystemSettings,
  Transaction,
  TransactionType,
  WorkspaceTab,
} from '../types/accounting';
import { TransactionForm } from './TransactionForm';

interface OverviewPanelProps {
  summary: AccountingSummary;
  activePeriod?: FiscalPeriod;
  clients: Client[];
  transactions: Transaction[];
  settings: SystemSettings;
  editingTx: Transaction | null;
  preselectedClient: string | null;
  preselectedType: TransactionType | null;
  injectedAmount: string | null;
  onClearInjectedAmount: () => void;
  onSaveTransaction: (input: SaveTransactionInput) => void;
  onCancelEdit: () => void;
  onOpenCalculator: () => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onEditTransaction: (tx: Transaction) => void;
  onPrintActive: () => void;
  onExportCsv: () => void;
  onSettleAllPending: () => void;
  onShowToast: (msg: string) => void;
}

interface QuickCommandItem {
  id: string;
  label: string;
  keywords: string;
  run: () => void;
}

export const OverviewPanel: React.FC<OverviewPanelProps> = ({
  summary,
  activePeriod,
  clients,
  transactions,
  settings,
  editingTx,
  preselectedClient,
  preselectedType,
  injectedAmount,
  onClearInjectedAmount,
  onSaveTransaction,
  onCancelEdit,
  onOpenCalculator,
  onNavigateTab,
  onEditTransaction,
  onPrintActive,
  onExportCsv,
  onSettleAllPending,
  onShowToast,
}) => {
  const [cmdInput, setCmdInput] = useState('');

  const commandCatalog: QuickCommandItem[] = useMemo(
    () => [
      {
        id: 'go_ledger',
        label: 'عرض سجل اليومية والقيود',
        keywords: 'سجل قيود يومية حركات تصفية بحث',
        run: () => onNavigateTab('ledger'),
      },
      {
        id: 'go_expenses',
        label: 'تحليل المصاريف الميدانية',
        keywords: 'مصاريف مصروفات بنزين حمالة تحليل',
        run: () => onNavigateTab('expenses'),
      },
      {
        id: 'go_clients',
        label: 'أرصدة العملاء وكشوف الحساب',
        keywords: 'عملاء ارصدة دائن مدين كشف حساب',
        run: () => onNavigateTab('clients'),
      },
      {
        id: 'go_recon',
        label: 'مطابقة وتسوية الصندوق',
        keywords: 'مطابقة تسوية سندات معلقة ترحيل صندوق',
        run: () => onNavigateTab('reconciliation'),
      },
      {
        id: 'settle_all',
        label: 'تسوية كافة السندات المعلّقة',
        keywords: 'تسوية كافة المعلق ترحيل الكل',
        run: () => onSettleAllPending(),
      },
      {
        id: 'print_a4',
        label: 'طباعة تقرير A4',
        keywords: 'طباعة تقرير a4 ورق',
        run: () => onPrintActive(),
      },
      {
        id: 'export_csv',
        label: 'تصدير جدول CSV',
        keywords: 'تصدير csv اكسل',
        run: () => onExportCsv(),
      },
      {
        id: 'open_calc',
        label: 'فتح الآلة الحاسبة',
        keywords: 'الة حاسبة حساب مبلغ',
        run: () => onOpenCalculator(),
      },
    ],
    [onExportCsv, onNavigateTab, onOpenCalculator, onPrintActive, onSettleAllPending]
  );

  const matchingCommands = useMemo(() => {
    const q = normalizeArabicSearch(cmdInput);
    if (!q) return commandCatalog;
    const terms = q.split(/\s+/).filter(Boolean);
    return commandCatalog.filter((cmd) => {
      const hay = normalizeArabicSearch(`${cmd.label} ${cmd.keywords}`);
      return terms.every((t) => hay.includes(t));
    });
  }, [cmdInput, commandCatalog]);

  const executeQuickCommand = () => {
    const raw = cmdInput.trim();
    if (!raw) {
      onShowToast('اكتب أمراً أو كلمة بحث أولاً');
      return;
    }

    const hasAmount = /([0-9]+(?:\.[0-9]+)?)/.test(raw);
    if (!hasAmount && matchingCommands.length > 0) {
      matchingCommands[0].run();
      setCmdInput('');
      return;
    }

    const parsed = parseQuickCommandInput(raw, clients, settings.areas, settings.defaultArea);

    if (parsed.kind === 'navigation') {
      if (parsed.actionId === 'tab_expenses') onNavigateTab('expenses');
      else if (parsed.actionId === 'tab_clients') onNavigateTab('clients');
      else if (parsed.actionId === 'tab_reconciliation') onNavigateTab('reconciliation');
      else if (parsed.actionId === 'tab_settings') onNavigateTab('settings');
      else if (parsed.actionId === 'tab_audit') onNavigateTab('audit');
      setCmdInput('');
      return;
    }

    if (parsed.kind === 'action') {
      if (parsed.actionId === 'settle_all') onSettleAllPending();
      else if (parsed.actionId === 'print_active') onPrintActive();
      else if (parsed.actionId === 'open_calc') onOpenCalculator();
      else if (parsed.actionId === 'export_csv') onExportCsv();
      setCmdInput('');
      return;
    }

    if (parsed.kind === 'transaction' && parsed.type && parsed.amount) {
      const today = new Date().toISOString().slice(0, 10);
      const area = parsed.area || settings.defaultArea;

      if (parsed.type === 'expense') {
        const cat = parsed.expenseCategory || 'أخرى';
        const detail = parsed.expenseDetail || 'مصروف ميداني';
        onSaveTransaction({
          date: today,
          type: 'expense',
          clientName: detail.includes(cat) ? detail : `${cat} - ${detail}`,
          amount: parsed.amount,
          ref: '',
          channel: settings.channels[0] || 'نقد ميداني (عهدة)',
          area,
          category: cat,
          status: 'settled',
          notes: `إدخال سريع${area !== settings.defaultArea ? ` | خط: ${area}` : ''}`,
        });
      } else if (parsed.type === 'hq_settle') {
        onSaveTransaction({
          date: today,
          type: 'hq_settle',
          clientName: 'الصندوق الرئيسي للشركة',
          amount: parsed.amount,
          ref: '',
          channel: settings.channels[0] || 'نقد ميداني (عهدة)',
          area,
          status: 'settled',
          notes: parsed.notes || 'توريد للصندوق الرئيسي',
        });
      } else {
        onSaveTransaction({
          date: today,
          type: parsed.type,
          clientName: parsed.clientName || 'عميل نقدي',
          amount: parsed.amount,
          ref: '',
          channel: settings.channels[0] || 'نقد ميداني (عهدة)',
          area,
          status: TRANSACTION_TYPE_REGISTRY[parsed.type].defaultStatus,
          notes: 'إدخال سريع من شريط الأوامر',
        });
      }
      setCmdInput('');
      return;
    }

    onShowToast(parsed.message || 'تعذر تنفيذ الأمر');
  };

  const recentTx = transactions.slice(0, 6);

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">صافي العهدة المتبقية</div>
          <div className="mt-2 text-2xl font-bold text-sky-900 num">
            {formatMoney(summary.cashInCustody)}
            <span className="mr-1.5 text-xs font-medium text-slate-500">{settings.currencySymbol}</span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            رصيد افتتاحي <span className="num font-medium">{formatMoney(summary.openingBalance)}</span> · صافي الحركة
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">إجمالي قبض العملاء (دائن)</div>
          <div className="mt-2 text-2xl font-bold text-emerald-700 num">
            {formatMoney(summary.totalCredit)}
            <span className="mr-1.5 text-xs font-medium text-slate-500">{settings.currencySymbol}</span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            مدين العملاء <span className="num font-medium">{formatMoney(summary.totalDebit)}</span> · صافي{' '}
            <span className="num font-medium">{formatMoney(summary.netClientBalance)}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">سندات قبض معلّقة للتسوية</div>
          <div className="mt-2 text-2xl font-bold text-amber-700 num">
            {formatMoney(summary.pendingCredit)}
            <span className="mr-1.5 text-xs font-medium text-slate-500">{settings.currencySymbol}</span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            <span className="num font-medium">{summary.pendingCount}</span> سند بانتظار الترحيل للصندوق
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">المصروفات الميدانية من العهدة</div>
          <div className="mt-2 text-2xl font-bold text-rose-700 num">
            {formatMoney(summary.totalExpense)}
            <span className="mr-1.5 text-xs font-medium text-slate-500">{settings.currencySymbol}</span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            <span className="num font-medium">{summary.expenseCount}</span> بنود · توريد للصندوق{' '}
            <span className="num font-medium">{formatMoney(summary.totalHqSettle)}</span>
          </div>
        </div>
      </section>

      {/* Formula Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-slate-900">معادلة العهدة ({activePeriod?.name || 'الفترة الحالية'}):</span>
          {summary.openingBalance !== 0 && (
            <>
              <span className="num font-semibold">{formatMoney(summary.openingBalance)}</span>
              <span>(افتتاحي) +</span>
            </>
          )}
          <span className="num font-semibold text-emerald-700">{formatMoney(summary.totalCredit)}</span>
          <span>(قبض) −</span>
          <span className="num font-semibold text-rose-700">{formatMoney(summary.totalExpense)}</span>
          <span>(مصاريف) −</span>
          <span className="num font-semibold text-sky-800">{formatMoney(summary.totalHqSettle)}</span>
          <span>(توريد) =</span>
          <span className="num font-bold text-slate-900">{formatMoney(summary.cashInCustody)} {settings.currencySymbol}</span>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('reconciliation')}
          className="inline-flex items-center gap-1 font-semibold text-sky-800 hover:text-sky-950 whitespace-nowrap"
        >
          <span>مطابقة الجرد الفعلي</span>
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Quick Command Bar */}
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <Command className="h-4 w-4 text-sky-800" />
            <span>مركز الأوامر الذكي والإدخال السريع</span>
          </div>
          <span className="text-xs text-slate-500">
            أمثلة: مصروف بنزين 15000 رداع · قبض الشفاء 50000 · توريد 100000
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={cmdInput}
              onChange={(e) => setCmdInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  executeQuickCommand();
                }
              }}
              placeholder="اكتب أمراً مباشراً بمبلغ أو ابحث عن إجراء (طباعة، مصاريف، تسوية، حاسبة)..."
              className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pr-9 pl-3 text-sm text-slate-900 focus:border-sky-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-700/15"
            />
          </div>
          <button
            type="button"
            onClick={executeQuickCommand}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <CornerDownLeft className="h-4 w-4" />
            <span>تنفيذ</span>
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {matchingCommands.map((cmd) => (
            <button
              key={cmd.id}
              type="button"
              onClick={cmd.run}
              className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-900 whitespace-nowrap"
            >
              {cmd.label}
            </button>
          ))}
        </div>
      </section>

      {/* Main Transaction Form */}
      <TransactionForm
        clients={clients}
        settings={settings}
        editingTx={editingTx}
        preselectedClient={preselectedClient}
        preselectedType={preselectedType}
        injectedAmount={injectedAmount}
        onClearInjectedAmount={onClearInjectedAmount}
        onOpenCalculator={onOpenCalculator}
        onSave={onSaveTransaction}
        onCancelEdit={onCancelEdit}
      />

      {/* Recent Transactions Preview */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-bold text-slate-900">أحدث القيود المسجلة</h3>
          <button
            type="button"
            onClick={() => onNavigateTab('ledger')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-sky-800 hover:text-sky-950 whitespace-nowrap"
          >
            <span>عرض السجل الكامل ({transactions.length})</span>
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
        </div>

        {recentTx.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            لا توجد قيود مسجلة في هذه الفترة بعد.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">التاريخ</th>
                  <th className="px-4 py-2.5">النوع</th>
                  <th className="px-4 py-2.5">العميل / البند</th>
                  <th className="px-4 py-2.5">المبلغ</th>
                  <th className="px-4 py-2.5">الحالة</th>
                  <th className="px-4 py-2.5">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentTx.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-2.5 text-xs text-slate-600 num whitespace-nowrap">{t.date}</td>
                    <td className="px-4 py-2.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {TRANSACTION_TYPE_REGISTRY[t.type]?.shortLabel}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{t.clientName}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900 num whitespace-nowrap">
                      {formatMoney(t.amount)}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-semibold whitespace-nowrap">
                      <span className={t.status === 'pending' ? 'text-amber-700' : 'text-emerald-700'}>
                        {t.status === 'pending' ? 'معلّق' : 'مسوّى'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onEditTransaction(t)}
                        className="text-xs font-semibold text-sky-800 hover:underline"
                      >
                        تعديل
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
