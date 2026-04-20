import { useEffect, useMemo, useState } from 'react'
import {
  DEFAULT_COMPANY,
  DEFAULT_BILL_TO,
  computeInvoiceTotal,
  generateInvoicePDF,
} from '../utils/invoicePdf'

const todayISO = () => {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export default function InvoiceMetaModal({ open, onClose, rows, fileName }) {
  const suggestedTotal = useMemo(() => {
    if (!open) return 0
    return computeInvoiceTotal(rows || [])
  }, [open, rows])

  const [companyName, setCompanyName] = useState(DEFAULT_COMPANY.name)
  const [companyLines, setCompanyLines] = useState(
    DEFAULT_COMPANY.lines.join('\n')
  )
  const [billToName, setBillToName] = useState(DEFAULT_BILL_TO.name)
  const [billToLines, setBillToLines] = useState(
    DEFAULT_BILL_TO.lines.join('\n')
  )
  const [invoiceNumber, setInvoiceNumber] = useState('INV-0001')
  const [date, setDate] = useState(todayISO())
  const [terms, setTerms] = useState('Net 30')
  const [currency, setCurrency] = useState('USD')
  const [balanceDue, setBalanceDue] = useState('')
  const [packages, setPackages] = useState('')
  const [grossWeight, setGrossWeight] = useState('')

  useEffect(() => {
    if (!open) return
    setBalanceDue('')
    setPackages('')
    setGrossWeight('')
    setInvoiceNumber('INV-0001')
    setDate(todayISO())
    setTerms('Net 30')
    setCurrency('USD')
  }, [open])

  if (!open) return null

  const handleGenerate = () => {
    const outputName =
      (fileName || 'invoice').replace(/\.[^.]+$/, '') + '-invoice.pdf'

    generateInvoicePDF({
      rows: rows || [],
      meta: {
        company: {
          name: companyName.trim(),
          lines: companyLines.split('\n').map((l) => l.trim()).filter(Boolean),
        },
        billTo: {
          name: billToName.trim(),
          lines: billToLines.split('\n').map((l) => l.trim()).filter(Boolean),
        },
        invoiceNumber: invoiceNumber.trim(),
        date: date.trim(),
        terms: terms.trim(),
        currency: currency.trim() || 'USD',
        balanceDue: balanceDue.trim(),
        packages: packages.trim(),
        grossWeight: grossWeight.trim(),
      },
      outputFileName: outputName,
    })

    onClose()
  }

  const inputCls =
    'w-full px-3 py-2 rounded-lg bg-white border border-slate-200 focus:border-slate-400 focus:ring-2 focus:ring-slate-100 outline-none text-sm text-slate-900 placeholder:text-slate-400'
  const labelCls =
    'block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-white/95 backdrop-blur border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">
              Invoice PDF Details
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Review and edit before generating. Fields pre-filled with defaults.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-xl leading-none transition"
            title="Close"
          >
            ×
          </button>
        </div>

        <div className="p-6 space-y-6">
          <section>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-slate-900" />
              Company (From)
            </h3>
            <div className="grid gap-3">
              <div>
                <label className={labelCls}>Company Name</label>
                <input
                  className={inputCls}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Address / Contact (one per line)</label>
                <textarea
                  rows={4}
                  className={inputCls}
                  value={companyLines}
                  onChange={(e) => setCompanyLines(e.target.value)}
                />
              </div>
            </div>
          </section>

          <section>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-slate-900" />
              Bill To
            </h3>
            <div className="grid gap-3">
              <div>
                <label className={labelCls}>Customer Name</label>
                <input
                  className={inputCls}
                  value={billToName}
                  onChange={(e) => setBillToName(e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Address (one per line)</label>
                <textarea
                  rows={3}
                  className={inputCls}
                  value={billToLines}
                  onChange={(e) => setBillToLines(e.target.value)}
                />
              </div>
            </div>
          </section>

          <section>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-slate-900" />
              Invoice Details
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Invoice #</label>
                <input
                  className={inputCls}
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Date</label>
                <input
                  type="date"
                  className={inputCls}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Terms</label>
                <input
                  className={inputCls}
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                  placeholder="e.g. Net 30"
                />
              </div>
              <div>
                <label className={labelCls}>Currency</label>
                <input
                  className={inputCls}
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  placeholder="USD, QAR, EUR, GBP..."
                />
              </div>
            </div>
          </section>

          <section>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-slate-900" />
              Summary & Packaging
            </h3>
            <div className="grid gap-3">
              <div>
                <label className={labelCls}>
                  Balance Due
                  <span className="ml-2 text-slate-400 normal-case tracking-normal font-normal">
                    (auto from AMOUNT column:{' '}
                    <span className="font-semibold text-slate-700">
                      {suggestedTotal.toFixed(2)}
                    </span>
                    {' '}— leave blank to use this)
                  </span>
                </label>
                <input
                  className={inputCls}
                  value={balanceDue}
                  onChange={(e) => setBalanceDue(e.target.value)}
                  placeholder={suggestedTotal.toFixed(2)}
                />
              </div>
              <div>
                <label className={labelCls}>Description of Packages</label>
                <textarea
                  rows={3}
                  className={inputCls}
                  value={packages}
                  onChange={(e) => setPackages(e.target.value)}
                  placeholder="e.g. 3 cartons, Beauty Products"
                />
              </div>
              <div>
                <label className={labelCls}>Gross Weight</label>
                <input
                  className={inputCls}
                  value={grossWeight}
                  onChange={(e) => setGrossWeight(e.target.value)}
                  placeholder="e.g. 45.5 KG"
                />
              </div>
            </div>
          </section>
        </div>

        <div className="sticky bottom-0 flex justify-end gap-2 px-6 py-4 bg-white/95 backdrop-blur border-t border-slate-200">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition text-sm font-medium text-slate-700"
          >
            Cancel
          </button>
          <button
            onClick={handleGenerate}
            className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white transition text-sm font-semibold shadow-sm"
          >
            Generate PDF
          </button>
        </div>
      </div>
    </div>
  )
}
