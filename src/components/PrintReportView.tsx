import React from 'react';
import { formatMoney, getAreaForTransaction } from '../core/calculations';
import { TRANSACTION_TYPE_REGISTRY } from '../core/registry';
import {
  AccountingState,
  AccountingSummary,
  FiscalPeriod,
  PrintReportRequest,
} from '../types/accounting';

interface PrintReportViewProps {
  request: PrintReportRequest | null;
  state: AccountingState;
  summary: AccountingSummary;
  activePeriod?: FiscalPeriod;
}

export const PrintReportView: React.FC<PrintReportViewProps> = ({
  request,
  state,
  summary,
  activePeriod,
}) => {
  if (!request) return <div id="print-area" />;

  const list = request.transactions;
  const listTotal = list.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const currency = state.settings.currencySymbol;

  return (
    <div id="print-area">
      <div className="mb-4 flex items-start justify-between border-b-2 border-sky-800 pb-3">
        <div>
          <h1 className="text-lg font-bold text-sky-900">
            {request.title || 'التقرير المحاسبي الموحد — جرد الصندوق والعهدة'}
          </h1>
          <div className="mt-1 text-xs text-slate-600">
            {state.settings.entityName} · المندوب: {state.settings.repName}
            {activePeriod ? ` · الفترة: ${activePeriod.name}` : ''}
          </div>
          <div className="mt-0.5 text-xs text-slate-600">
            عدد القيود: <span className="num font-semibold">{list.length}</span> · إجمالي التقرير:{' '}
            <span className="num font-semibold">
              {formatMoney(listTotal)} {currency}
            </span>
          </div>
        </div>
        <div className="text-left text-xs text-slate-600">
          <div>تاريخ الطباعة: <span className="num">{new Date().toLocaleDateString('en-CA')}</span></div>
          <div>العملة: {currency}</div>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-4 gap-2">
        <div className="rounded border border-slate-300 bg-slate-50 p-2">
          <div className="text-[11px] text-slate-500">إجمالي قبض العملاء (دائن)</div>
          <div className="mt-1 text-sm font-bold text-slate-900 num">
            {formatMoney(summary.totalCredit)}
          </div>
        </div>
        <div className="rounded border border-slate-300 bg-slate-50 p-2">
          <div className="text-[11px] text-slate-500">سندات قبض معلّقة</div>
          <div className="mt-1 text-sm font-bold text-slate-900 num">
            {formatMoney(summary.pendingCredit)}
          </div>
        </div>
        <div className="rounded border border-slate-300 bg-slate-50 p-2">
          <div className="text-[11px] text-slate-500">مصروفات ميدانية</div>
          <div className="mt-1 text-sm font-bold text-slate-900 num">
            {formatMoney(summary.totalExpense)}
          </div>
        </div>
        <div className="rounded border border-slate-300 bg-slate-50 p-2">
          <div className="text-[11px] text-slate-500">صافي العهدة المتبقية</div>
          <div className="mt-1 text-sm font-bold text-slate-900 num">
            {formatMoney(summary.cashInCustody)}
          </div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>التاريخ</th>
            <th>النوع</th>
            <th>العميل / البند</th>
            <th>الخط / المنطقة</th>
            <th>المرجع</th>
            <th>المبلغ</th>
            <th>الحالة</th>
            <th>ملاحظات</th>
          </tr>
        </thead>
        <tbody>
          {list.map((t, idx) => (
            <tr key={t.id}>
              <td className="num">{idx + 1}</td>
              <td className="num">{t.date}</td>
              <td>{TRANSACTION_TYPE_REGISTRY[t.type]?.shortLabel || t.type}</td>
              <td>{t.clientName}</td>
              <td>
                {getAreaForTransaction(
                  t,
                  state.clients,
                  state.settings.areas,
                  state.settings.defaultArea
                )}
              </td>
              <td className="num">{t.ref || '-'}</td>
              <td className="num font-semibold">{formatMoney(t.amount)}</td>
              <td>{t.status === 'pending' ? 'معلّق' : 'مسوّى'}</td>
              <td>{t.notes || '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
