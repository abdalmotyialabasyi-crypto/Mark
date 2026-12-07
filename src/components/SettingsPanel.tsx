import React, { useMemo, useState } from 'react';
import { Copy, Download, MessageCircle, Plus, RotateCcw, Upload, X } from 'lucide-react';
import { buildWhatsAppSummaryText } from '../core/exporters';
import { formatMoney } from '../core/calculations';
import { AccountingState, FiscalPeriod, SystemSettings, Transaction } from '../types/accounting';

interface SettingsPanelProps {
  state: AccountingState;
  periodTransactions: Transaction[];
  activePeriod?: FiscalPeriod;
  onUpdateSettings: (partial: Partial<SystemSettings>) => void;
  onSwitchPeriod: (periodId: string) => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onImportJson: (raw: unknown) => void;
  onResetSeed: () => void;
  onShowToast: (msg: string) => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  state,
  periodTransactions,
  activePeriod,
  onUpdateSettings,
  onSwitchPeriod,
  onExportJson,
  onExportCsv,
  onImportJson,
  onResetSeed,
  onShowToast,
}) => {
  const [entityName, setEntityName] = useState(state.settings.entityName);
  const [repName, setRepName] = useState(state.settings.repName);
  const [currencySymbol, setCurrencySymbol] = useState(state.settings.currencySymbol);
  const [newArea, setNewArea] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newChannel, setNewChannel] = useState('');

  const waSummary = useMemo(
    () => buildWhatsAppSummaryText(state, periodTransactions, activePeriod),
    [state, periodTransactions, activePeriod]
  );

  const waLink = useMemo(
    () => `https://wa.me/?text=${encodeURIComponent(waSummary)}`,
    [waSummary]
  );

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      entityName: entityName.trim() || state.settings.entityName,
      repName: repName.trim() || state.settings.repName,
      currencySymbol: currencySymbol.trim() || 'ر.ي',
    });
  };

  const addListItem = (
    key: 'areas' | 'expenseCategories' | 'channels',
    value: string,
    clearFn: () => void
  ) => {
    const clean = value.trim();
    if (!clean) return;
    const current = state.settings[key];
    if (current.includes(clean)) {
      onShowToast('العنصر موجود مسبقاً');
      return;
    }
    onUpdateSettings({ [key]: [...current, clean] });
    clearFn();
  };

  const removeListItem = (
    key: 'areas' | 'expenseCategories' | 'channels',
    itemToRemove: string
  ) => {
    const current = state.settings[key];
    if (current.length <= 1) {
      onShowToast('يجب الإبقاء على عنصر واحد على الأقل');
      return;
    }
    onUpdateSettings({ [key]: current.filter((x) => x !== itemToRemove) });
  };

  const handleJsonUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || ''));
        onImportJson(parsed);
      } catch {
        onShowToast('تعذر قراءة ملف JSON؛ تأكد من صحة الملف');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const copyWaText = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(waSummary)
        .then(() => onShowToast('تم نسخ ملخص واتساب'))
        .catch(() => onShowToast('تعذر النسخ التلقائي'));
    }
  };

  return (
    <div className="space-y-6">
      {/* General Entity & Currency Profile */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">إعدادات المنشأة والعملة</h2>
            <p className="text-xs text-slate-500">
              تظهر هذه البيانات في ترويسة طباعة A4 وملخصات واتساب · نسخة البيانات:{' '}
              <span className="num font-semibold">v{state.schemaVersion}</span>
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              اسم المؤسسة / الصندوق
            </label>
            <input
              type="text"
              value={entityName}
              onChange={(e) => setEntityName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">اسم المندوب</label>
            <input
              type="text"
              value={repName}
              onChange={(e) => setRepName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">رمز العملة</label>
            <input
              type="text"
              value={currencySymbol}
              onChange={(e) => setCurrencySymbol(e.target.value)}
              placeholder="ر.ي / SAR / USD"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-4">
            <button
              type="submit"
              className="rounded-lg bg-sky-800 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-900"
            >
              حفظ بيانات المنشأة
            </button>
          </div>
        </form>
      </section>

      {/* Dynamic Extensible Lists */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Areas */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-2 text-sm font-bold text-slate-900">الخطوط والمناطق الجغرافية</h3>
          <div className="mb-3 flex gap-1.5">
            <input
              type="text"
              value={newArea}
              onChange={(e) => setNewArea(e.target.value)}
              placeholder="إضافة خط جديد..."
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-sky-700 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => addListItem('areas', newArea, () => setNewArea(''))}
              className="shrink-0 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <ul className="divide-y divide-slate-100 text-xs">
            {state.settings.areas.map((item) => (
              <li key={item} className="flex items-center justify-between py-1.5">
                <span className="font-medium text-slate-800">{item}</span>
                <button
                  type="button"
                  onClick={() => removeListItem('areas', item)}
                  className="text-slate-400 hover:text-rose-700"
                  aria-label={`حذف ${item}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Expense Categories */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-2 text-sm font-bold text-slate-900">بنود المصروفات الميدانية</h3>
          <div className="mb-3 flex gap-1.5">
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="إضافة بند مصروف..."
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-sky-700 focus:outline-none"
            />
            <button
              type="button"
              onClick={() =>
                addListItem('expenseCategories', newCategory, () => setNewCategory(''))
              }
              className="shrink-0 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <ul className="divide-y divide-slate-100 text-xs">
            {state.settings.expenseCategories.map((item) => (
              <li key={item} className="flex items-center justify-between py-1.5">
                <span className="font-medium text-slate-800">{item}</span>
                <button
                  type="button"
                  onClick={() => removeListItem('expenseCategories', item)}
                  className="text-slate-400 hover:text-rose-700"
                  aria-label={`حذف ${item}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Channels */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-2 text-sm font-bold text-slate-900">قنوات التحصيل والصرف</h3>
          <div className="mb-3 flex gap-1.5">
            <input
              type="text"
              value={newChannel}
              onChange={(e) => setNewChannel(e.target.value)}
              placeholder="إضافة قناة تحصيل..."
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-sky-700 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => addListItem('channels', newChannel, () => setNewChannel(''))}
              className="shrink-0 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <ul className="divide-y divide-slate-100 text-xs">
            {state.settings.channels.map((item) => (
              <li key={item} className="flex items-center justify-between py-1.5">
                <span className="font-medium text-slate-800">{item}</span>
                <button
                  type="button"
                  onClick={() => removeListItem('channels', item)}
                  className="text-slate-400 hover:text-rose-700"
                  aria-label={`حذف ${item}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Fiscal Periods Switcher */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="mb-3 text-sm font-bold text-slate-900">الفترات المحاسبية وسجلات الجرد</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-2.5">اسم الفترة</th>
                <th className="px-3 py-2.5">تاريخ البدء</th>
                <th className="px-3 py-2.5">الرصيد الافتتاحي</th>
                <th className="px-3 py-2.5">الحالة</th>
                <th className="px-3 py-2.5">التحديد</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.periods.map((p) => {
                const isActive = p.id === state.settings.activePeriodId;
                return (
                  <tr key={p.id} className={isActive ? 'bg-sky-50/70' : ''}>
                    <td className="px-3 py-2.5 font-semibold text-slate-900">{p.name}</td>
                    <td className="px-3 py-2.5 text-xs text-slate-600 num">{p.startDate}</td>
                    <td className="px-3 py-2.5 text-xs font-semibold text-slate-800 num">
                      {formatMoney(p.openingCustodyBalance)}
                    </td>
                    <td className="px-3 py-2.5 text-xs font-semibold">
                      <span className={p.status === 'open' ? 'text-emerald-700' : 'text-slate-500'}>
                        {p.status === 'open' ? 'مفتوحة' : 'مقفلة'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      {isActive ? (
                        <span className="text-xs font-bold text-sky-800">الفترة النشطة</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSwitchPeriod(p.id)}
                          className="text-xs font-semibold text-sky-800 hover:underline"
                        >
                          تفعيل
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Backup, Restore & WhatsApp */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="mb-3 text-sm font-bold text-slate-900">النسخ الاحتياطي وتصدير واتساب</h3>

        <div className="mb-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-900 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>تصدير نسخة JSON</span>
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>تصدير جدول CSV</span>
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap">
            <Upload className="h-3.5 w-3.5" />
            <span>استيراد ملف JSON (يدعم النسخ السابقة)</span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleJsonUpload}
              className="hidden"
            />
          </label>

          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>فتح واتساب وإرسال الملخص</span>
          </a>

          <button
            type="button"
            onClick={copyWaText}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>نسخ ملخص واتساب</span>
          </button>

          <button
            type="button"
            onClick={onResetSeed}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>استعادة جرد 03/12/2026</span>
          </button>
        </div>

        <textarea
          readOnly
          rows={8}
          value={waSummary}
          className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800 focus:outline-none"
        />
      </section>
    </div>
  );
};
