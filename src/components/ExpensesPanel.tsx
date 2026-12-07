import React, { useMemo, useState } from 'react';
import { Printer, Search } from 'lucide-react';
import {
  computeExpenseBreakdowns,
  formatMoney,
  getAreaForTransaction,
  inferExpenseCategory,
} from '../core/calculations';
import { Client, SystemSettings, Transaction } from '../types/accounting';

interface ExpensesPanelProps {
  transactions: Transaction[];
  clients: Client[];
  settings: SystemSettings;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
  onPrintExpenses: (expenses: Transaction[]) => void;
}

export const ExpensesPanel: React.FC<ExpensesPanelProps> = ({
  transactions,
  clients,
  settings,
  onEdit,
  onDelete,
  onPrintExpenses,
}) => {
  const [filterArea, setFilterArea] = useState<string>('all');
  const [search, setSearch] = useState<string>('');

  const allExpenses = useMemo(
    () => transactions.filter((t) => t.type === 'expense'),
    [transactions]
  );

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allExpenses.filter((t) => {
      const area = getAreaForTransaction(t, clients, settings.areas, settings.defaultArea);
      if (filterArea !== 'all' && area !== filterArea) return false;
      if (q) {
        const hay = `${t.clientName} ${t.ref || ''} ${t.notes || ''} ${t.date} ${area}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allExpenses, clients, settings, filterArea, search]);

  const breakdowns = useMemo(
    () =>
      computeExpenseBreakdowns(
        filteredExpenses,
        clients,
        settings.areas,
        settings.defaultArea
      ),
    [filteredExpenses, clients, settings]
  );

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">تقرير المصاريف الميدانية والتحليل</h2>
            <p className="text-xs text-slate-500">
              عدد البنود: <span className="num font-semibold">{filteredExpenses.length}</span> · الإجمالي:{' '}
              <span className="num font-semibold text-rose-700">
                {formatMoney(breakdowns.grandTotal)} {settings.currencySymbol}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onPrintExpenses(filteredExpenses)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>طباعة المصاريف A4</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              تصفية حسب الخط / المنطقة
            </label>
            <select
              value={filterArea}
              onChange={(e) => setFilterArea(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
            >
              <option value="all">كل الخطوط والمناطق</option>
              {settings.areas.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">بحث في المصاريف</label>
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بنزين، حمالة، مطابقة، بيان..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-9 pl-3 text-sm focus:border-sky-700 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Breakdowns */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-sm font-bold text-slate-900">توزيع المصاريف حسب البند</h3>
          {breakdowns.byCategory.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">لا توجد بيانات</p>
          ) : (
            <div className="space-y-3">
              {breakdowns.byCategory.map((b) => (
                <div key={b.label}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      {b.label} <span className="text-slate-400 num">({b.count})</span>
                    </span>
                    <span className="font-bold text-slate-900 num">
                      {formatMoney(b.total)} · {b.percentage.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-rose-600"
                      style={{ width: `${Math.min(100, b.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-sm font-bold text-slate-900">توزيع المصاريف حسب الخط / المنطقة</h3>
          {breakdowns.byArea.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">لا توجد بيانات</p>
          ) : (
            <div className="space-y-3">
              {breakdowns.byArea.map((b) => (
                <div key={b.label}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      {b.label} <span className="text-slate-400 num">({b.count})</span>
                    </span>
                    <span className="font-bold text-slate-900 num">
                      {formatMoney(b.total)} · {b.percentage.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-sky-700"
                      style={{ width: `${Math.min(100, b.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Expenses Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-3">#</th>
                <th className="px-3 py-3">التاريخ</th>
                <th className="px-3 py-3">البند / البيان</th>
                <th className="px-3 py-3">التصنيف</th>
                <th className="px-3 py-3">الخط</th>
                <th className="px-3 py-3">المرجع</th>
                <th className="px-3 py-3">المبلغ</th>
                <th className="px-3 py-3">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    لا توجد مصاريف مطابقة.
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((t, idx) => (
                  <tr key={t.id} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2.5 text-xs text-slate-500 num">{idx + 1}</td>
                    <td className="px-3 py-2.5 text-xs text-slate-700 num whitespace-nowrap">{t.date}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900">{t.clientName}</div>
                      {t.notes && <div className="text-xs text-slate-500">{t.notes}</div>}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-700 whitespace-nowrap">
                      {inferExpenseCategory(t)}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-700 whitespace-nowrap">
                      {getAreaForTransaction(t, clients, settings.areas, settings.defaultArea)}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600 num whitespace-nowrap">
                      {t.ref || '-'}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-rose-700 num whitespace-nowrap">
                      {formatMoney(t.amount)}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onEdit(t)}
                          className="text-xs font-semibold text-sky-800 hover:underline"
                        >
                          تعديل
                        </button>
                        <span className="text-slate-300">·</span>
                        <button
                          type="button"
                          onClick={() => onDelete(t.id)}
                          className="text-xs font-semibold text-rose-700 hover:underline"
                        >
                          حذف
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
