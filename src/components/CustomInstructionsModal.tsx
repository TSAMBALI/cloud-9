import React, { useState } from 'react';
import { X, Save, Trash2 } from 'lucide-react';
import type { CustomInstructionProfile } from '../types';

interface CustomInstructionsModalProps {
  open: boolean;
  onClose: () => void;
  activeInstructions: string;
  profiles: CustomInstructionProfile[];
  onSaveInstructions: (text: string) => void;
  onSaveProfile: (name: string, text: string) => void;
  onDeleteProfile: (id: string) => void;
}

export const CustomInstructionsModal: React.FC<CustomInstructionsModalProps> = ({
  open,
  onClose,
  activeInstructions,
  profiles,
  onSaveInstructions,
  onSaveProfile,
  onDeleteProfile,
}) => {
  const [draft, setDraft] = useState(activeInstructions);
  const [profileName, setProfileName] = useState('');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/70"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl bg-[#111827] border border-slate-700 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-100">Custom Instructions</h2>
            <p className="text-xs text-slate-400">Define coding frameworks, coaching tone, or output style applied to Gemini endpoints</p>
          </div>
          <button onClick={onClose} aria-label="Close custom instructions" className="text-slate-400 hover:text-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <textarea
            rows={5}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Example: Prefer concise bulleted coaching takeaways, TypeScript strict mode, Tailwind CSS, and always separate observed data from recommendations."
            className="w-full p-3 text-sm bg-[#0B0F17] border border-slate-700 rounded-md text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-400"
          />

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder="Optional preset name (e.g. Cloud9 Coach Brief)"
              className="flex-1 px-3 py-2 text-xs bg-[#0B0F17] border border-slate-700 rounded-md text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-400"
            />
            <button
              onClick={() => {
                if (profileName.trim() && draft.trim()) {
                  onSaveProfile(profileName.trim(), draft.trim());
                  setProfileName('');
                }
              }}
              className="px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Save Preset
            </button>
            <button
              onClick={() => {
                onSaveInstructions(draft);
                onClose();
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              Apply Active Instructions
            </button>
          </div>

          {profiles.length > 0 && (
            <div className="border-t border-slate-800 pt-4 space-y-2">
              <div className="text-xs font-medium text-slate-400">Saved Presets</div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {profiles.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-[#0B0F17] border border-slate-800">
                    <button
                      onClick={() => setDraft(p.instructions)}
                      className="text-left flex-1 truncate"
                    >
                      <div className="text-xs font-medium text-slate-200">{p.name}</div>
                      <div className="text-[11px] text-slate-500 truncate">{p.instructions}</div>
                    </button>
                    <button
                      onClick={() => onDeleteProfile(p.id)}
                      aria-label={`Delete preset ${p.name}`}
                      className="text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
