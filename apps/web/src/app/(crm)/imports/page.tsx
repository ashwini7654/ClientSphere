'use client';

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  UploadCloud,
} from 'lucide-react';
import React, { useState } from 'react';
import { crmApi } from '@/lib/api-client';

type WizardStep = 1 | 2 | 3;

const SAMPLE_PREVIEW_ROWS = [
  {
    name: 'Elena Rostova',
    email: 'elena.rostova@northstarlogistics.io',
    company: 'Northstar Logistics',
    status: 'Duplicate',
    note: 'Matches existing contact cont-01',
  },
  {
    name: 'Carlos Mendez',
    email: 'cmendez@horizonfreight.com',
    company: 'Horizon Freight',
    status: 'Valid',
    note: 'Ready to create',
  },
  {
    name: 'Invalid Row',
    email: 'not-an-email',
    company: 'Unknown Corp',
    status: 'Error',
    note: 'Invalid email format',
  },
];

export default function ImportsPage() {
  const [step, setStep] = useState<WizardStep>(1);
  const [fileName, setFileName] = useState<string>('q4_enterprise_leads.csv');
  const [csvText, setCsvText] = useState<string | undefined>(undefined);
  const [mappings, setMappings] = useState({
    full_name: 'name',
    work_email: 'email',
    org_name: 'company',
  });
  const [importedSummary, setImportedSummary] = useState<{
    validRows: number;
    duplicateRows: number;
    errorRows: number;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFileName(file.name);
      void file.text().then((text) => setCsvText(text)).catch(() => undefined);
    }
  };

  const handleCommitImport = async () => {
    setIsSubmitting(true);
    try {
      const result = await crmApi.createImport({
        fileName,
        csvText,
        totalRows: 3,
        validRows: 1,
        duplicateRows: 1,
        errorRows: 1,
        idempotencyKey: `web-import-${fileName}-${Date.now()}`,
      });
      setImportedSummary({
        validRows: result.validRows,
        duplicateRows: result.duplicateRows,
        errorRows: result.errorRows,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Data Import Wizard</h1>
        <p className="text-sm text-slate-500">
          Upload CSV files, map CRM fields, and preview validation &amp; deduplication results.
        </p>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { num: 1, label: '1. Upload CSV' },
          { num: 2, label: '2. Field Mapping' },
          { num: 3, label: '3. Validation & Dedup' },
        ].map((item) => (
          <div
            key={item.num}
            className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
              step === item.num
                ? 'bg-indigo-600 text-white border-indigo-600'
                : step > item.num
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-white text-slate-500 border-slate-200'
            }`}
          >
            {step > item.num && <CheckCircle2 className="h-4 w-4" />}
            <span>{item.label}</span>
          </div>
        ))}
      </div>

      {/* Step 1: Upload */}
      {step === 1 && (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <UploadCloud className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Select a CSV file to import</h2>
            <p className="text-xs text-slate-500 mt-1">
              Supports UTF-8 CSV files up to 25MB with header rows.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
            <FileSpreadsheet className="h-4 w-4 text-indigo-600" />
            <span>Choose CSV File</span>
            <input type="file" accept=".csv" onChange={handleFileChange} className="hidden" />
          </label>
          <p className="text-xs text-slate-600">
            Selected file: <strong className="text-slate-900">{fileName}</strong>
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
            >
              Continue to Field Mapping
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Field Mapping */}
      {step === 2 && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900">Map CSV Columns to CRM Fields</h2>
          <div className="space-y-3">
            {Object.entries(mappings).map(([csvCol, crmField]) => (
              <div
                key={csvCol}
                className="grid sm:grid-cols-2 gap-3 items-center p-3 rounded-lg bg-slate-50 border border-slate-200"
              >
                <div className="text-xs">
                  <span className="text-slate-500">CSV Column:</span>{' '}
                  <strong className="font-mono text-slate-900">{csvCol}</strong>
                </div>
                <select
                  value={crmField}
                  onChange={(e) =>
                    setMappings((prev) => ({ ...prev, [csvCol]: e.target.value }))
                  }
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                >
                  <option value="name">Lead / Contact Full Name</option>
                  <option value="email">Work Email (Deduplication Key)</option>
                  <option value="company">Company Name</option>
                </select>
              </div>
            ))}
          </div>
          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium"
            >
              Preview Validation &amp; Dedup
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Validation & Dedup Preview */}
      {step === 3 && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Validation &amp; Deduplication Preview
            </h2>
            <span className="text-xs text-slate-500">
              1 valid • 1 duplicate skipped • 1 error
            </span>
          </div>

          {importedSummary && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-emerald-800">
              Import committed: {importedSummary.validRows} new record(s) created,{' '}
              {importedSummary.duplicateRows} duplicate(s) skipped, {importedSummary.errorRows}{' '}
              invalid row(s) exported to error report.
            </div>
          )}

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-3">Name</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Company</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {SAMPLE_PREVIEW_ROWS.map((row) => (
                  <tr key={row.email}>
                    <td className="p-3 font-medium text-slate-900">{row.name}</td>
                    <td className="p-3 text-slate-600">{row.email}</td>
                    <td className="p-3 text-slate-600">{row.company}</td>
                    <td className="p-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium ${
                          row.status === 'Valid'
                            ? 'bg-emerald-50 text-emerald-700'
                            : row.status === 'Duplicate'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {row.status === 'Error' && <AlertTriangle className="h-3 w-3" />}
                        {row.status}
                      </span>
                    </td>
                    <td className="p-3 text-slate-500">{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium"
            >
              Back
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void handleCommitImport()}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-medium"
            >
              {isSubmitting ? 'Committing...' : 'Commit Valid Records'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
