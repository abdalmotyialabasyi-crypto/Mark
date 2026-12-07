import React, { useMemo, useState } from 'react';
import { Download, Printer, Search } from 'lucide-react';
import { formatMoney, getAreaForTransaction } from '../core/calculations';
import { TRANSACTION_TYPE_LIST, TRANSACTION_TYPE_REGISTRY } from '../core/registry';
import { Client, SystemSettings, Transaction } from '../types/accounting';

interface LedgerPanelProps {
  transactions: Transaction[];
  clients: Client[];
  settings: SystemSettings;
  onEdit: (tx: Transaction) => void;
  onToggleStatus: (id: string) => void;
  onDelete: (id: string) => void;
  onPrintFiltered: (filtered: Transaction[], title: string) => void;
  onExportFilteredCsv: (filtered: Transaction[]) => void;
}

export const LedgerPanel: React.FC<LedgerPanelProps> = ({
  transactions,
  clients,
  settings,
  onEdit,
  onToggleStatus,
  onDelete,
  onPrintFiltered,
  onExportFilteredCsv,
}) => {
  const [filterType, setFilterType] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterArea, setFilterArea] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((t) => {
      if (filterType !== 'all' && t.type !== filterType) return false;
      if (filterStatus !== 'all' && t.status !== filterStatus) return false;
      const area = getAreaForTransaction(t, clients, settings.areas, settings.defaultArea);
      if (filterArea !== 'all' && area !== filterArea) return false;
      if (q) {
        const hay = `${t.clientName} ${t.ref || ''} ${t.notes || ''} ${t.date} ${area} ${t.channel || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, clients, settings, filterType, filterStatus, filterArea, searchQuery]);

  const filteredTotal = useMemo(
    () => filteredTransactions.reduce((sum, t) => sum + (Number(t.amount) || 0), 0),
    [filteredTransactions]
  );

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">سجل القيود واليومية المحاسبية</h2>
            <p className="text-xs text-slate-500">
              عدد القيود المعروضة: <span className="num font-semibold">{filteredTransactions.length}</span> · الإجمالي:{' '}
              <span className="num font-semibold text-slate-900">
                {formatMoney(filteredTotal)} {settings.currencySymbol}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onPrintFiltered(filteredTransactions, 'تقرير القيود والحركات المصفّى')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>طباعة التقرير A4</span>
            </button>
            <button
              type="button"
              onClick={() => onExportFilteredCsv(filteredTransactions)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>تصدير CSV</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">تصفية حسب النوع</label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
            >
              <option value="all">كل القيود</option>
              {TRANSACTION_TYPE_LIST.map((def) => (
                <option key={def.type} value={def.type}>
                  {def.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">تصفية حسب الحالة</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
            >
              <option value="all">كل الحالات</option>
              <option value="pending">معلّق</option>
              <option value="settled">مسوّى</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">الخط / المنطقة</label>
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
            <label className="mb-1 block text-xs font-semibold text-slate-600">بحث سريع</label>
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="عميل، مرجع، بيان..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-9 pl-3 text-sm focus:border-sky-700 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-3">#</th>
                <th className="px-3 py-3">التاريخ</th>
                <th className="px-3 py-3">النوع</th>
                <th className="px-3 py-3">العميل / البند</th>
                <th className="px-3 py-3">الخط</th>
                <th className="px-3 py-3">المرجع</th>
                <th className="px-3 py-3">المبلغ</th>
                <th className="px-3 py-3">الحالة</th>
                <th className="px-3 py-3">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-500">
                    لا توجد قيود مطابقة لمعايير التصفية الحالية.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((t, idx) => {
                  const area = getAreaForTransaction(
                    t,
                    clients,
                    settings.areas,
                    settings.defaultArea
                  );
                  const typeColor =
                    t.type === 'client_credit'
                      ? 'text-emerald-700'
                      : t.type === 'client_debit'
                        ? 'text-rose-700'
                        : t.type === 'expense'
                          ? 'text-amber-700'
                          : 'text-sky-800';

                  return (
                    <tr key={t.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2.5 text-xs text-slate-500 num">{idx + 1}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-700 num whitespace-nowrap">{t.date}</td>
                      <td className={`px-3 py-2.5 text-xs font-semibold whitespace-nowrap ${typeColor}`}>
                        {TRANSACTION_TYPE_REGISTRY[t.type]?.shortLabel}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900">{t.clientName}</div>
                        {t.notes && <div className="text-xs text-slate-500">{t.notes}</div>}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-700 whitespace-nowrap">{area}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-600 num whitespace-nowrap">{t.ref || '-'}</td>
                      <td className="px-3 py-2.5 font-bold text-slate-900 num whitespace-nowrap">
                        {formatMoney(t.amount)}
                      </td>
                      <td className="px-3 py-2.5 text-xs font-semibold whitespace-nowrap">
                        <span className={t.status === 'pending' ? 'text-amber-700' : 'text-emerald-700'}>
                          {t.status === 'pending' ? 'معلّق' : 'مسوّى'}
                        </span>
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
                            onClick={() => onToggleStatus(t.id)}
                            className="text-xs font-semibold text-slate-700 hover:underline"
                          >
                            {t.status === 'pending' ? 'تسوية' : 'تعليق'}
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
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
