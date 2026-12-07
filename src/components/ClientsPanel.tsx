import React, { useMemo, useState } from 'react';
import { Plus, Printer, Search } from 'lucide-react';
import { computeClientBalances, formatMoney } from '../core/calculations';
import { TRANSACTION_TYPE_REGISTRY } from '../core/registry';
import { Client, SystemSettings, Transaction } from '../types/accounting';

interface ClientsPanelProps {
  clients: Client[];
  transactions: Transaction[];
  settings: SystemSettings;
  onOpenAddClient: () => void;
  onOpenEditClient: (client: Client) => void;
  onQuickEntryForClient: (clientName: string) => void;
  onPrintClientStatement: (clientName: string, txs: Transaction[]) => void;
}

export const ClientsPanel: React.FC<ClientsPanelProps> = ({
  clients,
  transactions,
  settings,
  onOpenAddClient,
  onOpenEditClient,
  onQuickEntryForClient,
  onPrintClientStatement,
}) => {
  const [filterArea, setFilterArea] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedClientName, setSelectedClientName] = useState<string | null>(null);

  const clientBalances = useMemo(
    () => computeClientBalances(clients, transactions, settings.defaultArea),
    [clients, transactions, settings.defaultArea]
  );

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clientBalances.filter((c) => {
      if (filterArea !== 'all' && c.area !== filterArea) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.area.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [clientBalances, filterArea, search]);

  const selectedStatementTxs = useMemo(() => {
    if (!selectedClientName) return [];
    return transactions.filter(
      (t) =>
        t.clientName === selectedClientName &&
        (t.type === 'client_credit' || t.type === 'client_debit')
    );
  }, [selectedClientName, transactions]);

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">أرصدة العملاء وكشوف الحساب</h2>
            <p className="text-xs text-slate-500">
              إجمالي العملاء: <span className="num font-semibold">{filteredClients.length}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAddClient}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-900 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>إضافة عميل</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
            <label className="mb-1 block text-xs font-semibold text-slate-600">بحث باسم العميل</label>
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث عن صيدلية أو عميل..."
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
                <th className="px-3 py-3">العميل</th>
                <th className="px-3 py-3">المنطقة</th>
                <th className="px-3 py-3">إجمالي دائن (قبض)</th>
                <th className="px-3 py-3">إجمالي مدين (فواتير)</th>
                <th className="px-3 py-3">صافي الرصيد</th>
                <th className="px-3 py-3">معلّق للتسوية</th>
                <th className="px-3 py-3">كشف / تعديل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                    لا يوجد عملاء مطابقون.
                  </td>
                </tr>
              ) : (
                filteredClients.map((row) => {
                  const isSel = selectedClientName === row.name;
                  const existingObj = clients.find((c) => c.name === row.name) || {
                    id: `temp_${row.name}`,
                    name: row.name,
                    area: row.area,
                  };
                  return (
                    <tr
                      key={row.name}
                      className={isSel ? 'bg-sky-50/70' : 'hover:bg-slate-50/80'}
                    >
                      <td className="px-3 py-2.5 font-semibold text-slate-900">{row.name}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">{row.area}</td>
                      <td className="px-3 py-2.5 font-semibold text-emerald-700 num">
                        {formatMoney(row.credit)}
                      </td>
                      <td className="px-3 py-2.5 text-rose-700 num">{formatMoney(row.debit)}</td>
                      <td
                        className={`px-3 py-2.5 font-bold num whitespace-nowrap ${
                          row.net >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {formatMoney(Math.abs(row.net))} {row.net >= 0 ? '(دائن)' : '(مدين)'}
                      </td>
                      <td className="px-3 py-2.5 text-amber-700 num">{formatMoney(row.pending)}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedClientName(row.name)}
                            className="text-xs font-semibold text-sky-800 hover:underline"
                          >
                            كشف حساب
                          </button>
                          <span className="text-slate-300">·</span>
                          <button
                            type="button"
                            onClick={() => onOpenEditClient(existingObj)}
                            className="text-xs font-semibold text-slate-700 hover:underline"
                          >
                            تعديل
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

      {selectedClientName && (
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                كشف حساب العميل: {selectedClientName}
              </h3>
              <p className="text-xs text-slate-500">
                عدد الحركات: <span className="num font-semibold">{selectedStatementTxs.length}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onQuickEntryForClient(selectedClientName)}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-900 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>تسجيل قيد للعميل</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onPrintClientStatement(selectedClientName, selectedStatementTxs)
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>طباعة كشف العميل A4</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">التاريخ</th>
                  <th className="px-4 py-2.5">النوع</th>
                  <th className="px-4 py-2.5">المرجع</th>
                  <th className="px-4 py-2.5">البيان</th>
                  <th className="px-4 py-2.5">المبلغ</th>
                  <th className="px-4 py-2.5">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {selectedStatementTxs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                      لا توجد قيود مسجلة لهذا العميل في الفترة الحالية.
                    </td>
                  </tr>
                ) : (
                  selectedStatementTxs.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-2.5 text-xs text-slate-700 num">{t.date}</td>
                      <td className="px-4 py-2.5 text-xs font-semibold text-slate-700">
                        {TRANSACTION_TYPE_REGISTRY[t.type]?.shortLabel}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600 num">{t.ref || '-'}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">{t.notes || '-'}</td>
                      <td className="px-4 py-2.5 font-bold text-slate-900 num">
                        {formatMoney(t.amount)}
                      </td>
                      <td className="px-4 py-2.5 text-xs font-semibold">
                        <span className={t.status === 'pending' ? 'text-amber-700' : 'text-emerald-700'}>
                          {t.status === 'pending' ? 'معلّق' : 'مسوّى'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
