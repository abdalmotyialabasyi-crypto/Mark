import React from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { formatMoney } from '../core/calculations';
import { TRANSACTION_TYPE_REGISTRY } from '../core/registry';
import { AuditEntry, SystemSettings, TrashTransaction } from '../types/accounting';

interface AuditTrashPanelProps {
  auditLog: AuditEntry[];
  trash: TrashTransaction[];
  settings: SystemSettings;
  onRestoreTrash: (id: string) => void;
  onDeleteForever: (id: string) => void;
  onEmptyTrash: () => void;
}

const ACTION_LABELS: Record<AuditEntry['action'], string> = {
  create: 'إضافة قيد',
  update: 'تعديل قيد',
  delete: 'حذف / مهملات',
  restore: 'استعادة',
  settle: 'تسوية وترحيل',
  client: 'إدارة عملاء',
  period: 'فترة محاسبية',
  import: 'استيراد بيانات',
  settings: 'تحديث إعدادات',
};

export const AuditTrashPanel: React.FC<AuditTrashPanelProps> = ({
  auditLog,
  trash,
  settings,
  onRestoreTrash,
  onDeleteForever,
  onEmptyTrash,
}) => {
  return (
    <div className="space-y-6">
      {/* Trash Bin */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="text-base font-bold text-slate-900">سلة المهملات ({trash.length})</h2>
            <p className="text-xs text-slate-500">يمكنك استعادة أي قيد محذوف أو حذفه نهائياً</p>
          </div>
          {trash.length > 0 && (
            <button
              type="button"
              onClick={onEmptyTrash}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>إفراغ سلة المهملات</span>
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-2.5">التاريخ</th>
                <th className="px-4 py-2.5">النوع</th>
                <th className="px-4 py-2.5">العميل / البند</th>
                <th className="px-4 py-2.5">المبلغ</th>
                <th className="px-4 py-2.5">تاريخ الحذف</th>
                <th className="px-4 py-2.5">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {trash.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                    سلة المهملات فارغة.
                  </td>
                </tr>
              ) : (
                trash.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-2.5 text-xs text-slate-700 num">{t.date}</td>
                    <td className="px-4 py-2.5 text-xs font-semibold text-slate-700">
                      {TRANSACTION_TYPE_REGISTRY[t.type]?.shortLabel}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{t.clientName}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900 num">
                      {formatMoney(t.amount)} {settings.currencySymbol}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-500 num">{t.deletedAt}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onRestoreTrash(t.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-sky-800 hover:underline"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>استعادة</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteForever(t.id)}
                          className="text-xs font-semibold text-rose-700 hover:underline"
                        >
                          حذف نهائي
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

      {/* Immutable Audit Trail */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-base font-bold text-slate-900">سجل المراجعة والتدقيق المحاسبي</h3>
          <p className="text-xs text-slate-500">
            توثيق زمني آلي لجميع الإضافات والتعديلات والتسويات لضمان الشفافية وسهولة التطوير
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-2.5">الوقت</th>
                <th className="px-4 py-2.5">الإجراء</th>
                <th className="px-4 py-2.5">الهدف</th>
                <th className="px-4 py-2.5">التفاصيل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLog.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-sm text-slate-500">
                    لا توجد سجلات مراجعة بعد.
                  </td>
                </tr>
              ) : (
                auditLog.slice(0, 60).map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-2.5 text-xs text-slate-500 num whitespace-nowrap">
                      {new Date(entry.timestamp).toLocaleString('en-GB', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-semibold text-slate-800 whitespace-nowrap">
                      {ACTION_LABELS[entry.action] || entry.action}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-semibold text-sky-900">
                      {entry.targetLabel}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">{entry.details}</td>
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
