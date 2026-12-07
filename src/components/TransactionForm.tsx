import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, RotateCcw, Save } from 'lucide-react';
import { TRANSACTION_TYPE_LIST, TRANSACTION_TYPE_REGISTRY } from '../core/registry';
import { SaveTransactionInput } from '../hooks/useAccountingStore';
import {
  Client,
  SystemSettings,
  Transaction,
  TransactionStatus,
  TransactionType,
} from '../types/accounting';

interface TransactionFormProps {
  clients: Client[];
  settings: SystemSettings;
  editingTx: Transaction | null;
  preselectedClient?: string | null;
  preselectedType?: TransactionType | null;
  injectedAmount?: string | null;
  onClearInjectedAmount?: () => void;
  onOpenCalculator: () => void;
  onSave: (input: SaveTransactionInput) => void;
  onCancelEdit: () => void;
}

export const TransactionForm: React.FC<TransactionFormProps> = ({
  clients,
  settings,
  editingTx,
  preselectedClient,
  preselectedType,
  injectedAmount,
  onClearInjectedAmount,
  onOpenCalculator,
  onSave,
  onCancelEdit,
}) => {
  const today = new Date().toISOString().slice(0, 10);

  const [type, setType] = useState<TransactionType>('client_credit');
  const [date, setDate] = useState<string>(today);
  const [amount, setAmount] = useState<string>('');
  const [ref, setRef] = useState<string>('');
  const [channel, setChannel] = useState<string>(settings.channels[0] || 'نقد ميداني (عهدة)');
  const [clientSelect, setClientSelect] = useState<string>('');
  const [newClientName, setNewClientName] = useState<string>('');
  const [routeArea, setRouteArea] = useState<string>('');
  const [expenseCategory, setExpenseCategory] = useState<string>(
    settings.expenseCategories[0] || 'بنزين'
  );
  const [expenseArea, setExpenseArea] = useState<string>(settings.defaultArea);
  const [expenseDetail, setExpenseDetail] = useState<string>('');
  const [status, setStatus] = useState<TransactionStatus>('pending');
  const [notes, setNotes] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  const sortedClients = useMemo(
    () => [...clients].sort((a, b) => a.name.localeCompare(b.name, 'ar')),
    [clients]
  );

  useEffect(() => {
    if (!editingTx && !clientSelect && sortedClients.length > 0) {
      setClientSelect(sortedClients[0].name);
    }
  }, [sortedClients, editingTx, clientSelect]);

  useEffect(() => {
    if (editingTx) {
      setType(editingTx.type);
      setDate(editingTx.date);
      setAmount(String(editingTx.amount));
      setRef(editingTx.ref || '');
      setChannel(editingTx.channel || settings.channels[0] || 'نقد ميداني (عهدة)');
      setStatus(editingTx.status);
      setNotes(editingTx.notes || '');
      if (editingTx.type === 'client_credit' || editingTx.type === 'client_debit') {
        const exists = sortedClients.some((c) => c.name === editingTx.clientName);
        if (exists) {
          setClientSelect(editingTx.clientName);
          setNewClientName('');
        } else {
          setClientSelect('__new__');
          setNewClientName(editingTx.clientName);
        }
        const matched = sortedClients.find((c) => c.name === editingTx.clientName);
        setRouteArea(editingTx.area || matched?.area || '');
      } else if (editingTx.type === 'expense') {
        setExpenseDetail(editingTx.clientName);
        setExpenseArea(editingTx.area || settings.defaultArea);
        if (editingTx.category) setExpenseCategory(editingTx.category);
      }
      setFormError('');
    }
  }, [editingTx, settings, sortedClients]);

  useEffect(() => {
    if (preselectedType && !editingTx) {
      setType(preselectedType);
      setStatus(TRANSACTION_TYPE_REGISTRY[preselectedType].defaultStatus);
    }
  }, [preselectedType, editingTx]);

  useEffect(() => {
    if (preselectedClient && !editingTx) {
      const exists = sortedClients.some((c) => c.name === preselectedClient);
      if (exists) {
        setClientSelect(preselectedClient);
        setNewClientName('');
      } else {
        setClientSelect('__new__');
        setNewClientName(preselectedClient);
      }
    }
  }, [preselectedClient, editingTx, sortedClients]);

  useEffect(() => {
    if (injectedAmount) {
      setAmount(injectedAmount);
      onClearInjectedAmount?.();
    }
  }, [injectedAmount, onClearInjectedAmount]);

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    if (!editingTx) {
      setStatus(TRANSACTION_TYPE_REGISTRY[nextType].defaultStatus);
    }
    setFormError('');
  };

  const resetFields = () => {
    setType('client_credit');
    setDate(today);
    setAmount('');
    setRef('');
    setChannel(settings.channels[0] || 'نقد ميداني (عهدة)');
    setClientSelect(sortedClients[0]?.name || '__new__');
    setNewClientName('');
    setRouteArea('');
    setExpenseCategory(settings.expenseCategories[0] || 'بنزين');
    setExpenseArea(settings.defaultArea);
    setExpenseDetail('');
    setStatus('pending');
    setNotes('');
    setFormError('');
    onCancelEdit();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount);
    if (!date || Number.isNaN(numericAmount) || numericAmount <= 0) {
      setFormError('يرجى إدخال تاريخ ومبلغ صحيح أكبر من صفر');
      return;
    }

    let partyLabel = '';
    let resolvedArea = settings.defaultArea;
    let resolvedCategory: string | undefined;
    let finalNotes = notes.trim();

    if (channel && !finalNotes.includes(channel)) {
      finalNotes = finalNotes ? `${finalNotes} | قناة: ${channel}` : `قناة: ${channel}`;
    }

    if (type === 'client_credit' || type === 'client_debit') {
      if (clientSelect === '__new__') {
        if (!newClientName.trim()) {
          setFormError('يرجى كتابة اسم العميل الجديد');
          return;
        }
        partyLabel = newClientName.trim();
      } else {
        partyLabel = clientSelect || newClientName.trim();
      }
      const existingClient = sortedClients.find((c) => c.name === partyLabel);
      resolvedArea = routeArea.trim() || existingClient?.area || settings.defaultArea;
    } else if (type === 'expense') {
      resolvedCategory = expenseCategory;
      resolvedArea = expenseArea || settings.defaultArea;
      const detail = expenseDetail.trim();
      partyLabel = detail
        ? detail.includes(expenseCategory)
          ? detail
          : `${expenseCategory} - ${detail}`
        : expenseCategory;
      if (resolvedArea !== settings.defaultArea && !finalNotes.includes(resolvedArea)) {
        finalNotes = finalNotes ? `${finalNotes} | خط: ${resolvedArea}` : `خط: ${resolvedArea}`;
      }
    } else {
      partyLabel = 'الصندوق الرئيسي للشركة';
      resolvedArea = routeArea.trim() || settings.defaultArea;
    }

    onSave({
      id: editingTx?.id,
      date,
      type,
      clientName: partyLabel,
      amount: numericAmount,
      ref: ref.trim(),
      channel,
      area: resolvedArea,
      category: resolvedCategory,
      status,
      notes: finalNotes,
    });

    resetFields();
  };

  const activeDef = TRANSACTION_TYPE_REGISTRY[type];

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            {editingTx ? 'تعديل قيد محاسبي' : 'تسجيل قيد محاسبي جديد'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">{activeDef.description}</p>
        </div>
        <span className={`rounded-md px-2.5 py-1 text-xs font-semibold ${activeDef.badgeClass}`}>
          {activeDef.label}
        </span>
      </div>

      {/* Segmented Type Selector */}
      <div className="mb-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {TRANSACTION_TYPE_LIST.map((def) => {
          const isActive = type === def.type;
          return (
            <button
              key={def.type}
              type="button"
              onClick={() => handleTypeChange(def.type)}
              className={`rounded-lg border px-3 py-2.5 text-center text-xs font-bold transition-colors whitespace-nowrap truncate ${
                isActive
                  ? def.chipActiveClass
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {def.label}
            </button>
          );
        })}
      </div>

      {formError && (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">التاريخ</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 num focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              المبلغ ({settings.currencySymbol})
            </label>
            <div className="flex gap-1.5">
              <input
                type="number"
                step="any"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 num focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
              />
              <button
                type="button"
                onClick={onOpenCalculator}
                title="حاسبة"
                className="shrink-0 rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-slate-700 hover:bg-slate-100"
              >
                <Calculator className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              رقم السند / الحوالة / المرجع
            </label>
            <input
              type="text"
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              placeholder="مثال: سند 104 أو حوالة الحجي"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              قناة التحصيل / الصرف
            </label>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
            >
              {settings.channels.map((ch) => (
                <option key={ch} value={ch}>
                  {ch}
                </option>
              ))}
            </select>
          </div>
        </div>

        {(type === 'client_credit' || type === 'client_debit') && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                العميل (ضمن بند العملاء)
              </label>
              <select
                value={clientSelect}
                onChange={(e) => setClientSelect(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
              >
                {sortedClients.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
                <option value="__new__">+ عميل جديد...</option>
              </select>
            </div>

            {clientSelect === '__new__' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  اسم العميل الجديد
                </label>
                <input
                  type="text"
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                  placeholder="اكتب اسم الصيدلية أو العميل"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                الخط / المنطقة
              </label>
              <select
                value={routeArea}
                onChange={(e) => setRouteArea(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
              >
                <option value="">تلقائي من العميل / {settings.defaultArea}</option>
                {settings.areas.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {type === 'expense' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                بند المصروف الميداني
              </label>
              <select
                value={expenseCategory}
                onChange={(e) => setExpenseCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
              >
                {settings.expenseCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                الخط / المنطقة للمصروف
              </label>
              <select
                value={expenseArea}
                onChange={(e) => setExpenseArea(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
              >
                {settings.areas.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                البيان / تفصيل المصروف
              </label>
              <input
                type="text"
                value={expenseDetail}
                onChange={(e) => setExpenseDetail(e.target.value)}
                placeholder="مثال: تعبئة بترول، أجور حمالة..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              حالة القيد / السند
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TransactionStatus)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
            >
              <option value="pending">معلّق (تحت التسوية مع الصندوق الرئيسي)</option>
              <option value="settled">مسوّى / مرحّل للصندوق الرئيسي</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              ملاحظات / بيان محاسبي
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="تفاصيل إضافية أو اسم المستلم أو رقم الإيصال..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-800 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-900 whitespace-nowrap"
          >
            <Save className="h-4 w-4" />
            <span>{editingTx ? 'تحديث القيد' : 'حفظ القيد'}</span>
          </button>

          <button
            type="button"
            onClick={resetFields}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{editingTx ? 'إلغاء التعديل' : 'تفريغ الحقول'}</span>
          </button>
        </div>
      </form>
    </section>
  );
};
