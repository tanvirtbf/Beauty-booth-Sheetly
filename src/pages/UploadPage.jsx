import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as XLSX from 'xlsx'
import { useData } from '../context/DataContext'

export default function UploadPage() {
  const navigate = useNavigate()
  const { loadWorkbook } = useData()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const inputRef = useRef(null)

  const handleFile = (file) => {
    if (!file) return
    setError('')
    setLoading(true)

    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result)
        const workbook = XLSX.read(data, { type: 'array' })
        const allSheets = {}
        workbook.SheetNames.forEach((name) => {
          allSheets[name] = XLSX.utils.sheet_to_json(workbook.Sheets[name], {
            defval: '',
          })
        })
        loadWorkbook(allSheets, workbook.SheetNames, file.name)
        navigate('/edit')
      } catch (err) {
        setError('Could not parse file: ' + err.message)
        setLoading(false)
      }
    }
    reader.onerror = () => {
      setError('Could not read file.')
      setLoading(false)
    }
    reader.readAsArrayBuffer(file)
  }

  const onDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    handleFile(e.dataTransfer.files?.[0])
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-sm tracking-tight">
              ED
            </div>
            <div>
              <div className="font-semibold text-sm tracking-tight">
                Excel Data Editor
              </div>
              <div className="text-xs text-slate-500">
                Upload · Edit · Export
              </div>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-6 text-sm text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Client-side · Secure
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 pt-20 pb-16">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-medium text-slate-600 mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
            Excel · CSV · Multi-sheet workbooks
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 mb-4">
            Edit your spreadsheets,
            <br />
            <span className="text-slate-400">export beautiful invoices.</span>
          </h1>
          <p className="text-base text-slate-600 max-w-xl mx-auto leading-relaxed">
            Upload any Excel or CSV file, edit rows and columns in a clean
            interface, and export directly to Excel or a professional invoice
            PDF.
          </p>
        </div>

        <div
          onDrop={onDrop}
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onClick={() => !loading && inputRef.current?.click()}
          className={`relative rounded-2xl bg-white transition-all cursor-pointer group ${
            loading
              ? 'border-2 border-indigo-400 bg-indigo-50/40'
              : isDragging
              ? 'border-2 border-indigo-500 bg-indigo-50/60 shadow-lg shadow-indigo-100'
              : 'border-2 border-dashed border-slate-300 hover:border-slate-400 hover:shadow-md'
          }`}
        >
          <div className="px-8 py-14 text-center">
            <div
              className={`mx-auto w-16 h-16 rounded-2xl flex items-center justify-center mb-5 transition-colors ${
                loading
                  ? 'bg-indigo-100 text-indigo-600'
                  : 'bg-slate-100 text-slate-700 group-hover:bg-slate-900 group-hover:text-white'
              }`}
            >
              {loading ? (
                <svg
                  className="w-7 h-7 animate-spin"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <circle
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeOpacity="0.25"
                  />
                  <path
                    d="M22 12a10 10 0 0 1-10 10"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <svg
                  className="w-7 h-7"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
              )}
            </div>

            <h2 className="text-lg font-semibold text-slate-900 mb-1.5 tracking-tight">
              {loading
                ? 'Processing your file…'
                : isDragging
                ? 'Drop to upload'
                : 'Drop a file here or click to browse'}
            </h2>
            <p className="text-sm text-slate-500">
              Supports <span className="font-medium text-slate-700">.xlsx</span>,{' '}
              <span className="font-medium text-slate-700">.xls</span>, and{' '}
              <span className="font-medium text-slate-700">.csv</span> — up to a
              few thousand rows.
            </p>

            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(e) => handleFile(e.target.files?.[0])}
              className="hidden"
              disabled={loading}
            />
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200">
            <div className="flex-shrink-0 w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center text-xs font-bold">
              !
            </div>
            <div className="text-sm text-red-800">{error}</div>
          </div>
        )}

        <div className="mt-14 grid grid-cols-1 sm:grid-cols-3 gap-6">
          {[
            {
              title: 'Inline Editing',
              desc: 'Edit any cell, add or delete rows and columns in real time.',
            },
            {
              title: 'Auto Calculations',
              desc: 'Amount columns stay in sync with Quantity × Unit Price.',
            },
            {
              title: 'Invoice PDF',
              desc: 'Export a polished commercial invoice with one click.',
            },
          ].map((feat) => (
            <div
              key={feat.title}
              className="p-5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition"
            >
              <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center mb-3">
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <h3 className="font-semibold text-slate-900 mb-1 text-sm tracking-tight">
                {feat.title}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {feat.desc}
              </p>
            </div>
          ))}
        </div>
      </main>

      <footer className="border-t border-slate-200 mt-8">
        <div className="max-w-6xl mx-auto px-6 py-5 text-xs text-slate-500 flex items-center justify-between">
          <span>© {new Date().getFullYear()} Excel Data Editor</span>
          <span>All processing happens in your browser.</span>
        </div>
      </footer>
    </div>
  )
}
