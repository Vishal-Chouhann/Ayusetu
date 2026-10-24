import React, { useState, useEffect } from 'react';
import { X, Search, BookOpen, Globe, AlertCircle, Sparkles } from 'lucide-react';
import { api } from '../services/api';

interface TerminologyExplainerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTerm?: string;
}

export const TerminologyExplainerModal: React.FC<TerminologyExplainerModalProps> = ({
  isOpen,
  onClose,
  initialTerm = '',
}) => {
  const [searchTerm, setSearchTerm] = useState(initialTerm);
  const [selectedTerm, setSelectedTerm] = useState<any>(null);
  const [allTerms, setAllTerms] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadExplanations();
      if (initialTerm) {
        handleSearch(initialTerm);
      }
    }
  }, [isOpen, initialTerm]);

  const loadExplanations = async () => {
    try {
      setLoading(true);
      const res = await api.getAllExplanations();
      setAllTerms(res.terms || []);
      if (!initialTerm && res.terms && res.terms.length > 0) {
        setSelectedTerm(res.terms[0]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (query: string) => {
    setSearchTerm(query);
    if (!query.trim()) return;
    try {
      const res = await api.explainTerm(query);
      setSelectedTerm(res);
    } catch (err) {
      console.error(err);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full overflow-hidden border border-slate-200 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-brand-700 via-brand-800 to-teal-800 text-white flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-teal-300" />
            </div>
            <div>
              <h3 className="text-lg font-bold">Medical Terminology Explainer</h3>
              <p className="text-xs text-teal-100">Simple English & Telugu (తెలుగు) Patient Explanations</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Bar */}
        <div className="p-4 bg-slate-50 border-b border-slate-200">
          <div className="relative">
            <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search condition or medication (e.g. Hypertension, HbA1c, Metformin, Creatinine)..."
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
              className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 shadow-sm"
            />
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Quick list */}
          <div className="md:col-span-1 border-r border-slate-100 pr-4 space-y-1.5 max-h-[400px] overflow-y-auto">
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Popular Terms</div>
            {allTerms.map((t) => (
              <button
                key={t.term}
                onClick={() => setSelectedTerm(t)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  selectedTerm?.term === t.term
                    ? 'bg-brand-50 text-brand-700 font-bold border border-brand-200'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {t.term}
              </button>
            ))}
          </div>

          {/* Explanation Display */}
          <div className="md:col-span-2 space-y-4">
            {selectedTerm ? (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-teal-100 text-teal-800">
                      {selectedTerm.category || 'Clinical Concept'}
                    </span>
                    <h4 className="text-xl font-bold text-slate-900 mt-1">{selectedTerm.term}</h4>
                  </div>
                </div>

                {/* English Explanation */}
                <div className="bg-brand-50/50 p-4 rounded-xl border border-brand-100">
                  <div className="flex items-center space-x-2 text-xs font-bold text-brand-800 mb-1.5">
                    <Globe className="w-4 h-4 text-brand-600" />
                    <span>In Simple English</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {selectedTerm.simple_english}
                  </p>
                </div>

                {/* Telugu Explanation */}
                <div className="bg-emerald-50/50 p-4 rounded-xl border border-emerald-100">
                  <div className="flex items-center space-x-2 text-xs font-bold text-emerald-800 mb-1.5">
                    <Sparkles className="w-4 h-4 text-emerald-600" />
                    <span>తెలుగు వివరణ (Telugu Explanation)</span>
                  </div>
                  <p className="text-sm text-slate-800 leading-relaxed font-normal">
                    {selectedTerm.telugu}
                  </p>
                </div>

                {/* Lifestyle & Care Notes if available */}
                {selectedTerm.lifestyle_notes && (
                  <div className="bg-amber-50/50 p-3.5 rounded-xl border border-amber-100 text-xs text-amber-900">
                    <span className="font-bold">Self-Care & Monitoring Note: </span>
                    {selectedTerm.lifestyle_notes}
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-12 text-slate-400 text-sm">
                Search or select a term to see simple English and Telugu explanations.
              </div>
            )}
          </div>
        </div>

        {/* Footer Disclaimer */}
        <div className="px-6 py-3 bg-slate-100 border-t border-slate-200 flex items-center space-x-2 text-xs text-slate-500">
          <AlertCircle className="w-4 h-4 text-slate-400 flex-shrink-0" />
          <span>
            <strong>Disclaimer:</strong> This dictionary provides educational patient explanations and does not constitute formal medical diagnosis or advice. Always consult your treating physician.
          </span>
        </div>
      </div>
    </div>
  );
};
