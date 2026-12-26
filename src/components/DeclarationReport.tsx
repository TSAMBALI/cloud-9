import React, { useState } from 'react';
import { Copy, Check, FileText, ExternalLink } from 'lucide-react';
import { ASSET_PATHS } from '../data/suiteData';

const GEMINI_LETTER = `Subject: Request for Technical Guidance — Google Gemini Interoperability with LLM_AGENT_SUITE

Good morning Google Gemini Developer Team,

My name is Arie-Ariadne Dewatson, Founder and Project Lead of LLM_AGENT_SUITE. I am developing a unified, evidence-led AI-assisted esports intelligence and strategic analytics console for the Cloud9 x JetBrains Sky's The Limit Hackathon 2026 (Category 2: League of Legends Macro Scouting & Draft Management System).

I am evaluating Google Gemini as a complementary reasoning, structured-output, and multimodal adapter within a model-independent architecture alongside optional Anthropic Claude integration, deterministic validation, and human coaching supervision.

I would appreciate technical guidance, documentation, and developer-community resources regarding:
- Gemini Interactions API integration and schema-validated structured outputs.
- Multimodal and vision-language evaluation workflows.
- Gemini Live API patterns for real-time voice assistance.
- Safe multi-agent orchestration and evaluation against deterministic ground truth.
- Security, privacy, and cost-efficient scaling practices.

This is an independent founder request for technical guidance. It does not represent or presume an existing partnership, official endorsement, or guaranteed prize outcome from Google, Anthropic, Cloud9, JetBrains, or Meta.

Thank you for your time and consideration.

Kind regards,
Arie-Ariadne Dewatson
Founder & Project Lead, LLM_AGENT_SUITE`;

const KPI_ROWS = [
  { metric: 'Data Correctness', definition: 'Validated telemetry fields matching source payload ÷ total ingested fields.' },
  { metric: 'Scouting Reliability', definition: 'Coach-verified insights supported by observed match data ÷ total surfaced insights.' },
  { metric: 'Draft Preparation Efficiency', definition: 'Median elapsed minutes to complete Bo3 Fearless Draft plan vs spreadsheet baseline.' },
  { metric: 'Macro Reproducibility', definition: 'Identical indicator outputs produced across repeated deterministic runs.' },
  { metric: 'AI Schema Validity', definition: 'Structured JSON responses passing strict schema validation ÷ total AI requests.' },
  { metric: 'Cost per Workflow', definition: 'Measured inference, hosting, and API cost ÷ completed coaching workflows.' },
];

export const DeclarationReport: React.FC = () => {
  const [copiedLetter, setCopiedLetter] = useState(false);

  const handleCopyLetter = async () => {
    try {
      await navigator.clipboard.writeText(GEMINI_LETTER);
      setCopiedLetter(true);
      setTimeout(() => setCopiedLetter(false), 2000);
    } catch {
      // Clipboard fallback
    }
  };

  return (
    <div className="space-y-8 max-w-5xl">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-slate-800 pb-6">
        <div>
          <p className="text-xs font-medium text-amber-300">Independent Founder Proposal · Governance &amp; Strategy</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-50">
            Executive, Scientific &amp; Strategic Declaration
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Prepared by <span className="text-slate-100 font-medium">Arie-Ariadne Dewatson</span> · Founder &amp; Project Lead, LLM_AGENT_SUITE · Cloud9 × JetBrains Sky’s The Limit Hackathon 2026
          </p>
        </div>

        <a
          href={ASSET_PATHS.attachedDeclarationPdf}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 self-start lg:self-auto px-4 py-2 text-xs font-medium text-slate-100 bg-[#111827] border border-slate-700 hover:border-sky-400 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <FileText className="w-3.5 h-3.5 text-sky-400" />
          Open Attached Reference PDF
          <ExternalLink className="w-3 h-3 text-slate-400" />
        </a>
      </div>

      {/* Compliance & Status Boundary */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-3">
        <h2 className="text-base font-semibold text-slate-100">01. Red-Line Disclosure &amp; Scope Boundaries</h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          This console is an independent founder’s development prototype for <span className="text-slate-100 font-medium">Category 2 — League of Legends Macro Scouting &amp; Draft Management System</span>. Proposed integrations (live GRID esports feeds, Qloo Taste Graph API keys, Nvidia Omniverse RTX sync, Claude adapter credentials, paid-tier Gemini Live/Veo/Lyria modules, and the 10,000-capability roadmap) are strictly distinguished between <span className="text-emerald-400">implemented features</span> and <span className="text-amber-300">staged design specifications</span>.
        </p>
        <p className="text-sm text-slate-300 leading-relaxed">
          The attached reference PDF (<em>AccessBridge Intelligence · UBC 2026</em>) informs governance principles — explicit human control, deterministic validation, bounded AI assistance, and truthful simulation labeling — while strictly separating Cloud9 × JetBrains submission requirements from any separate hackathon’s tracks or pre-existing code rules. No external company endorsement or prize outcome is claimed or guaranteed.
        </p>
      </div>

      {/* Research & Business Methodology */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-100">02. Scientific Research Methodology</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Analytical outputs explicitly separate <strong>observed data</strong>, <strong>calculated indicators</strong>, <strong>model-generated interpretations</strong>, and <strong>human strategic recommendations</strong>.
          </p>
          <ul className="text-xs text-slate-400 space-y-2 list-disc pl-4">
            <li><em>Newhart &amp; Patten, Understanding Research Methods (11th ed., 2023):</em> supports validity/reliability checks, sampling disclosure, and quantitative/qualitative rigor.</li>
            <li><em>Creswell &amp; Creswell, Research Design (6th ed.):</em> structures evaluation around explicit research questions, mixed-method evidence, and falsifiable coaching hypotheses.</li>
          </ul>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-100">03. Strategic Value &amp; Platform Architecture</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Digital transformation begins with coaching strategy before technology: eliminating fragmented scouting spreadsheets, organizing Bo3/Bo5 Fearless Draft preparation, and unifying spatial visualization (MetaXRStudio 3D town map &amp; EU civic plaza), developer tooling (VS Platform &amp; JetBrains Air/Junie), and inference economics (TensorRT &amp; Nebius Token Factory).
          </p>
          <p className="text-xs text-slate-400">
            No unsupported market-size, profitability, or adoption projections are asserted prior to empirical validation with coaches and users.
          </p>
        </div>
      </div>

      {/* Measurable KPI Matrix */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <div className="p-5 border-b border-slate-800">
          <h2 className="text-base font-semibold text-slate-100">04. Measurable Evaluation KPIs</h2>
          <p className="text-xs text-slate-400">Defined metrics for evaluating product quality, coaching impact, and responsible AI execution</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0E1420] text-xs font-medium text-slate-400">
                <th className="py-3 px-5">Metric</th>
                <th className="py-3 px-5">Operational Definition</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {KPI_ROWS.map((row) => (
                <tr key={row.metric}>
                  <td className="py-3 px-5 font-medium text-slate-100 whitespace-nowrap">{row.metric}</td>
                  <td className="py-3 px-5 text-slate-300">{row.definition}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Request for Gemini Developer Guidance Letter */}
      <div className="bg-[#111827] border border-sky-500/30 rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-100">05. Request for Google Gemini Developer Guidance</h2>
            <p className="text-xs text-slate-400">Independent executive letter ready for review and outreach</p>
          </div>
          <button
            onClick={handleCopyLetter}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            {copiedLetter ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedLetter ? 'Copied Letter' : 'Copy Letter'}
          </button>
        </div>
        <pre className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed font-sans bg-[#0B0F17] p-5 rounded-md border border-slate-800">
          {GEMINI_LETTER}
        </pre>
      </div>
    </div>
  );
};
