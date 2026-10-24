import React, { useEffect, useState } from 'react';
import { Download, FileText, X } from 'lucide-react';
import { MedicalRecord } from '../types';
import { getToken } from '../services/api';

interface SecureRecordViewerProps {
  record: MedicalRecord;
  emergencyToken?: string;
  onClose: () => void;
}

export const SecureRecordViewer: React.FC<SecureRecordViewerProps> = ({ record, emergencyToken, onClose }) => {
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'original' | 'summary'>('original');

  useEffect(() => {
    let objectUrl: string | null = null;
    const controller = new AbortController();
    const loadDocument = async () => {
      try {
        const token = getToken();
        if (!token) throw new Error('Your session has expired. Sign in again to view this document.');
        const query = emergencyToken ? `?emergency_token=${encodeURIComponent(emergencyToken)}` : '';
        const response = await fetch(`/api/v1/records/download/${record.id}${query}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.detail || 'The document could not be retrieved.');
        }
        const blob = await response.blob();
        const expectedType = record.mime_type || blob.type;
        if (expectedType && blob.type && expectedType.split(';')[0] !== blob.type.split(';')[0]) {
          throw new Error('The document type does not match its record metadata. Preview is unavailable.');
        }
        objectUrl = URL.createObjectURL(blob);
        setFileUrl(objectUrl);
      } catch (loadError) {
        if (!controller.signal.aborted) setError(loadError instanceof Error ? loadError.message : 'The document could not be loaded.');
      }
    };
    void loadDocument();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [record.id, record.mime_type, emergencyToken]);

  const mimeType = record.mime_type?.split(';')[0].toLowerCase();
  const download = () => {
    if (!fileUrl) return;
    const link = document.createElement('a');
    link.href = fileUrl;
    link.download = record.file_name;
    link.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-2 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="record-viewer-title">
      <section className="flex max-h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 p-4 sm:p-6">
          <div className="min-w-0">
            <span className="text-xs font-semibold uppercase tracking-wide text-teal-700">{record.source_type === 'PATIENT' ? 'Personal upload' : record.hospital_name || 'Hospital record'}</span>
            <h2 id="record-viewer-title" className="mt-1 truncate text-lg font-bold text-slate-900 sm:text-xl">{record.title}</h2>
            <p className="mt-1 text-sm text-slate-500">{record.record_date} · {record.file_name}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close document viewer" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </header>
        <nav className="flex gap-2 border-b border-slate-200 px-4 sm:px-6" aria-label="Document views">
          <button type="button" onClick={() => setActiveTab('original')} className={`border-b-2 px-3 py-3 text-sm font-semibold ${activeTab === 'original' ? 'border-teal-600 text-teal-700' : 'border-transparent text-slate-500'}`}>Original Report</button>
          <button type="button" onClick={() => setActiveTab('summary')} className={`border-b-2 px-3 py-3 text-sm font-semibold ${activeTab === 'summary' ? 'border-teal-600 text-teal-700' : 'border-transparent text-slate-500'}`}>Extracted Summary</button>
        </nav>
        <div className="min-h-0 flex-1 overflow-auto bg-slate-100 p-3 sm:p-5">
          {activeTab === 'summary' ? (
            <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-5 text-sm leading-6 text-slate-700">
              <h3 className="font-bold text-slate-900">No reviewed summary available</h3>
              <p className="mt-2">This application has no extracted summary for this record. Refer to the original report; no medical details are inferred here.</p>
            </div>
          ) : error ? (
            <div className="mx-auto mt-10 max-w-xl rounded-xl border border-rose-200 bg-white p-6 text-center text-sm text-rose-800">{error}</div>
          ) : !fileUrl ? (
            <div className="flex h-64 items-center justify-center gap-3 text-sm text-slate-500"><FileText className="h-5 w-5" />Loading secure document…</div>
          ) : mimeType === 'application/pdf' ? (
            <iframe title={`Original report: ${record.title}`} src={fileUrl} className="h-[65vh] min-h-80 w-full rounded-lg border border-slate-300 bg-white" />
          ) : mimeType?.startsWith('image/') ? (
            <div className="flex min-h-64 justify-center"><img src={fileUrl} alt={`Original report: ${record.title}`} className="max-h-[65vh] max-w-full object-contain" /></div>
          ) : mimeType === 'text/plain' ? (
            <iframe title={`Original report: ${record.title}`} src={fileUrl} className="h-[65vh] min-h-80 w-full rounded-lg border border-slate-300 bg-white" />
          ) : (
            <div className="mx-auto mt-10 max-w-xl rounded-xl border border-amber-200 bg-white p-6 text-center text-sm text-amber-900">This file type cannot be previewed here. Download the original file to open it in a suitable application.</div>
          )}
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 sm:px-6">
          <p className="truncate text-xs text-slate-500">Source: {record.hospital_name || (record.source_type === 'PATIENT' ? 'Patient-entered' : 'Unknown')} · SHA-256: {record.file_hash || 'Unavailable'}</p>
          <button type="button" disabled={!fileUrl} onClick={download} className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"><Download className="h-4 w-4" />Download Original</button>
        </footer>
      </section>
    </div>
  );
};
