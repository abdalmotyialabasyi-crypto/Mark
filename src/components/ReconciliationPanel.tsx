import React, { useMemo, useState } from 'react';
import { CheckCircle2, Printer } from 'lucide-react';
import { formatMoney, getAreaForTransaction } from '../core/calculations';
import { TRANSACTION_TYPE_REGISTRY } from '../core/registry';
import {
  AccountingSummary,
  Client,
  FiscalPeriod,
  SystemSettings,
  Transaction,
} from '../types/accounting';

interface ReconciliationPanelProps {
  summary: AccountingSummary;
  activePeriod?: FiscalPeriod;
  transactions: Transaction[];
  clients: Client[];
  settings: SystemSettings;
  onToggleStatus: (id: string) => void;
  onSettleAllPending: () => void;
  onCreateNewPeriod: (name: string, carryForward: boolean) => void;
  onPrintPending: (pending: Transaction[]) => void;
}

export const ReconciliationPanel: React.FC<ReconciliationPanelProps> = ({
  summary,
  activePeriod,
  transactions,
  clients,
  settings,
  onToggleStatus,
  onSettleAllPending,
  onCreateNewPeriod,
  onPrintPending,
}) => {
  const [actualCash, setActualCash] = useState<string>('');
  const [reconNote, setReconNote] = useState<string>('');
  const [newPeriodName, setNewPeriodName] = useState<string>(
    `جرد ${new Date().toISOString().slice(0, 10)}`
  );
  const [carryForward, setCarryForward] = useState<boolean>(true);

  const pendingItems = useMemo(
    () => transactions.filter((t) => t.status === 'pending'),
    [transactions]
  );

  const actualNumeric = actualCash.trim() === '' ? null : parseFloat(actualCash);
  const variance =
    actualNumeric !== null && !Number.isNaN(actualNumeric)
      ? actualNumeric - summary.cashInCustody
      : null;

  return (
    <div className="space-y-6">
      {/* Cash Count & Variance */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">مطابقة الجرد الفعلي مع رصيد النظام</h2>
            <p className="text-xs text-slate-500">
              صافي العهدة الدفتري الحالي:{' '}
              <span className="num font-bold text-sky-900">
                {formatMoney(summary.cashInCustody)} {settings.currencySymbol}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onPrintPending(pendingItems)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>طباعة المعلّق A4</span>
            </button>
            <button
              type="button"
              onClick={onSettleAllPending}
              disabled={pendingItems.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>تسوية كافة المعلّق ({pendingItems.length})</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              النقد / العهدة الفعلية المعدودة ({settings.currencySymbol})
            </label>
            <input
              type="number"
              step="any"
              value={actualCash}
              onChange={(e) => setActualCash(e.target.value)}
              placeholder={`مثال: ${summary.cashInCustody}`}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold num focus:border-sky-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              ملاحظة المطابقة
            </label>
            <input
              type="text"
              value={reconNote}
              onChange={(e) => setReconNote(e.target.value)}
              placeholder="مثال: مطابقة مع محاسب الصندوق"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
            />
          </div>
        </div>

        {variance !== null && (
          <div
            className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
              Math.abs(variance) < 0.01
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            {Math.abs(variance) < 0.01 ? (
              <div>
                <strong>مطابقة صحيحة 100%:</strong> الرصيد الفعلي (
                <span className="num font-bold">{formatMoney(actualNumeric!)}</span>) يطابق الرصيد الدفتري.
                {reconNote ? ` — ${reconNote}` : ''}
              </div>
            ) : (
              <div>
                <strong>يوجد فارق مطابقة:</strong> الفعلي{' '}
                <span className="num font-bold">{formatMoney(actualNumeric!)}</span> مقابل الدفتري{' '}
                <span className="num font-bold">{formatMoney(summary.cashInCustody)}</span> · الفارق:{' '}
                <span className="num font-bold">
                  {variance > 0 ? '+' : ''}
                  {formatMoney(variance)} {settings.currencySymbol}
                </span>
                {reconNote ? ` — ${reconNote}` : ''}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Pending Settlements Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-bold text-slate-900">
            السندات المعلّقة بانتظار الترحيل للصندوق الرئيسي ({pendingItems.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-3">التاريخ</th>
                <th className="px-3 py-3">النوع</th>
                <th className="px-3 py-3">العميل / البيان</th>
                <th className="px-3 py-3">الخط</th>
                <th className="px-3 py-3">المرجع</th>
                <th className="px-3 py-3">المبلغ</th>
                <th className="px-3 py-3">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pendingItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                    لا توجد سندات معلّقة حالياً؛ كافة السندات مرحّلة.
                  </td>
                </tr>
              ) : (
                pendingItems.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2.5 text-xs text-slate-700 num whitespace-nowrap">{t.date}</td>
                    <td className="px-3 py-2.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {TRANSACTION_TYPE_REGISTRY[t.type]?.shortLabel}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-slate-900">{t.clientName}</td>
                    <td className="px-3 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                      {getAreaForTransaction(t, clients, settings.areas, settings.defaultArea)}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600 num whitespace-nowrap">
                      {t.ref || '-'}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-amber-700 num whitespace-nowrap">
                      {formatMoney(t.amount)}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onToggleStatus(t.id)}
                        className="rounded-md bg-emerald-700 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        اعتماد وترحيل
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Close Period & Start New Inventory */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">إقفال الجرد الحالي وفتح فترة جديدة</h3>
        <p className="mt-1 text-xs text-slate-500">
          الفترة الحالية ({activePeriod?.name}) سيتم إقفالها وتجميد قيودها كمرجع تاريخي، مع إمكانية ترحيل صافي العهدة المتبقي (
          <span className="num font-semibold">{formatMoney(summary.cashInCustody)}</span>) كرصيد افتتاحي للفترة الجديدة.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">اسم الفترة الجديدة</label>
            <input
              type="text"
              value={newPeriodName}
              onChange={(e) => setNewPeriodName(e.target.value)}
              placeholder="مثال: جرد 10/12/2026"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
            />
          </div>
          <div className="flex items-end pb-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={carryForward}
                onChange={(e) => setCarryForward(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-sky-800"
              />
              <span>ترحيل صافي العهدة كرصيد افتتاحي</span>
            </label>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => {
                if (newPeriodName.trim()) {
                  onCreateNewPeriod(newPeriodName.trim(), carryForward);
                }
              }}
              className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              إقفال وبدء فترة جديدة
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
