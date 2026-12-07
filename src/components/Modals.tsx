import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Client } from '../types/accounting';

interface CalculatorModalProps {
  open: boolean;
  onClose: () => void;
  onApplyAmount: (val: string) => void;
}

export const CalculatorModal: React.FC<CalculatorModalProps> = ({
  open,
  onClose,
  onApplyAmount,
}) => {
  const [expr, setExpr] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!open) return null;

  const appendChar = (ch: string) => {
    setErrorMsg('');
    setExpr((prev) => prev + ch);
  };

  const appendOp = (op: string) => {
    setErrorMsg('');
    setExpr((prev) => {
      if (!prev) return prev;
      const last = prev.slice(-1);
      return '+-*/'.includes(last) ? prev.slice(0, -1) + op : prev + op;
    });
  };

  const evaluate = (): string | null => {
    if (!expr) return null;
    if (!/^[0-9+\-*/.() ]+$/.test(expr)) {
      setErrorMsg('صيغة غير صالحة');
      return null;
    }
    try {
      const result = Function(`"use strict"; return (${expr})`)();
      if (typeof result === 'number' && Number.isFinite(result)) {
        const rounded = String(Math.round(result * 100) / 100);
        setExpr(rounded);
        setErrorMsg('');
        return rounded;
      }
      setErrorMsg('تعذر الحساب');
      return null;
    } catch {
      setErrorMsg('عملية حسابية غير صحيحة');
      return null;
    }
  };

  const handleApply = () => {
    const res = evaluate() || expr;
    if (res && !Number.isNaN(Number(res))) {
      onApplyAmount(res);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">آلة حاسبة محاسبية</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-2 min-h-[54px] overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-left font-mono text-2xl font-semibold text-slate-900 num">
          {expr || '0'}
        </div>
        {errorMsg && <p className="mb-2 text-xs font-medium text-rose-600">{errorMsg}</p>}

        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => {
              setExpr('');
              setErrorMsg('');
            }}
            className="rounded-lg border border-rose-200 bg-rose-50 py-3 text-base font-bold text-rose-700 hover:bg-rose-100"
          >
            C
          </button>
          <button
            type="button"
            onClick={() => appendOp('/')}
            className="rounded-lg border border-sky-200 bg-sky-50 py-3 text-base font-bold text-sky-800 hover:bg-sky-100"
          >
            ÷
          </button>
          <button
            type="button"
            onClick={() => appendOp('*')}
            className="rounded-lg border border-sky-200 bg-sky-50 py-3 text-base font-bold text-sky-800 hover:bg-sky-100"
          >
            ×
          </button>
          <button
            type="button"
            onClick={() => setExpr((p) => p.slice(0, -1))}
            className="rounded-lg border border-slate-200 bg-slate-100 py-3 text-base font-bold text-slate-700 hover:bg-slate-200"
          >
            ⌫
          </button>

          {['7', '8', '9'].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => appendChar(n)}
              className="rounded-lg border border-slate-200 bg-white py-3 text-lg font-semibold text-slate-900 hover:bg-slate-50"
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            onClick={() => appendOp('-')}
            className="rounded-lg border border-sky-200 bg-sky-50 py-3 text-base font-bold text-sky-800 hover:bg-sky-100"
          >
            -
          </button>

          {['4', '5', '6'].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => appendChar(n)}
              className="rounded-lg border border-slate-200 bg-white py-3 text-lg font-semibold text-slate-900 hover:bg-slate-50"
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            onClick={() => appendOp('+')}
            className="rounded-lg border border-sky-200 bg-sky-50 py-3 text-base font-bold text-sky-800 hover:bg-sky-100"
          >
            +
          </button>

          {['1', '2', '3'].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => appendChar(n)}
              className="rounded-lg border border-slate-200 bg-white py-3 text-lg font-semibold text-slate-900 hover:bg-slate-50"
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            onClick={() => evaluate()}
            className="rounded-lg bg-emerald-700 py-3 text-lg font-bold text-white hover:bg-emerald-800"
          >
            =
          </button>

          <button
            type="button"
            onClick={() => appendChar('0')}
            className="col-span-2 rounded-lg border border-slate-200 bg-white py-3 text-lg font-semibold text-slate-900 hover:bg-slate-50"
          >
            0
          </button>
          <button
            type="button"
            onClick={() => appendChar('.')}
            className="rounded-lg border border-slate-200 bg-white py-3 text-lg font-semibold text-slate-900 hover:bg-slate-50"
          >
            .
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="rounded-lg bg-sky-800 py-3 text-xs font-bold text-white hover:bg-sky-900"
          >
            اعتماد
          </button>
        </div>
      </div>
    </div>
  );
};

interface ClientModalProps {
  open: boolean;
  mode: 'add' | 'edit';
  initialClient?: Client | null;
  areas: string[];
  defaultArea: string;
  onClose: () => void;
  onSubmit: (oldName: string | null, data: Omit<Client, 'id'>) => void;
}

export const ClientModal: React.FC<ClientModalProps> = ({
  open,
  mode,
  initialClient,
  areas,
  defaultArea,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [area, setArea] = useState(defaultArea);
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (open) {
      setName(initialClient?.name || '');
      setArea(initialClient?.area || defaultArea);
      setPhone(initialClient?.phone || '');
      setNotes(initialClient?.notes || '');
    }
  }, [open, initialClient, defaultArea]);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit(mode === 'edit' ? initialClient?.name || null : null, {
      name: name.trim(),
      area: area.trim() || defaultArea,
      phone: phone.trim() || undefined,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSave}
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            {mode === 'edit' ? 'تعديل بيانات العميل' : 'إضافة عميل جديد'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">اسم العميل</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: صيدلية الشفاء"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">الخط / المنطقة</label>
            <select
              value={areas.includes(area) ? area : defaultArea}
              onChange={(e) => setArea(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
            >
              {areas.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">رقم الهاتف (اختياري)</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="77xxxxxxx"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">ملاحظات العميل (اختياري)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="موقع الصيدلية أو ملاحظات التحصيل"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
            />
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="rounded-lg bg-sky-800 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-900"
          >
            {mode === 'edit' ? 'حفظ التعديل' : 'حفظ العميل'}
          </button>
        </div>
      </form>
    </div>
  );
};

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  tone?: 'danger' | 'primary' | 'warning';
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  message,
  confirmLabel = 'تأكيد',
  tone = 'primary',
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  const btnStyle =
    tone === 'danger'
      ? 'bg-rose-700 hover:bg-rose-800 text-white'
      : tone === 'warning'
        ? 'bg-amber-700 hover:bg-amber-800 text-white'
        : 'bg-sky-800 hover:bg-sky-900 text-white';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{message}</p>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onCancel();
            }}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${btnStyle}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
