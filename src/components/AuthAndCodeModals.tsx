import React, { useState } from 'react';
import { Crosshair, KeyRound, LogIn, ShieldCheck, Sparkles } from 'lucide-react';

interface SignInGateProps {
  loading: boolean;
  error: string | null;
  onGoogleSignIn: () => void;
}

export const SignInGate: React.FC<SignInGateProps> = ({ loading, error, onGoogleSignIn }) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-zinc-950/75">
      <div className="w-full max-w-md bg-zinc-950/95 border border-zinc-800 rounded-xl p-6 shadow-2xl">
        <div className="flex items-center gap-2.5">
          <Crosshair className="w-6 h-6 text-amber-400" />
          <h1 className="font-display text-2xl font-bold text-white">Ironhold: Tactical Arena</h1>
        </div>
        <p className="text-sm text-zinc-400 mt-2">
          Sign in with your Google account to save your XP, levels, vehicles, weapon modifications, and custom skins across devices.
        </p>

        {error && (
          <div className="mt-4 px-3 py-2 rounded-md bg-red-500/15 border border-red-500/40 text-xs text-red-300">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={onGoogleSignIn}
          className="mt-6 w-full py-3 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
        >
          <LogIn className="w-4 h-4" />
          <span>{loading ? 'Connecting...' : 'Sign in with Google'}</span>
        </button>
      </div>
    </div>
  );
};

interface SignUpOnboardingProps {
  defaultCallsign: string;
  loading: boolean;
  error: string | null;
  onCreateProfile: (callsign: string, secretCode: string) => void;
}

export const SignUpOnboardingModal: React.FC<SignUpOnboardingProps> = ({
  defaultCallsign,
  loading,
  error,
  onCreateProfile,
}) => {
  const [callsign, setCallsign] = useState(defaultCallsign.slice(0, 18) || 'Commander');
  const [secretCode, setSecretCode] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateProfile(callsign, secretCode);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-zinc-950/80">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-zinc-950/95 border border-zinc-800 rounded-xl p-6 shadow-2xl space-y-5"
      >
        <div>
          <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4" />
            <span>Operator Registration</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-white mt-1">Create Your Profile</h2>
          <p className="text-xs text-zinc-400 mt-1">
            Win 10 matches to level up and earn 10 XP per level for new guns, vehicles, and skins.
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Operator Callsign
          </label>
          <input
            type="text"
            required
            minLength={2}
            maxLength={24}
            value={callsign}
            onChange={(e) => setCallsign(e.target.value)}
            placeholder="e.g. Ghost-01"
            className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-900 border border-zinc-700 text-sm text-white focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="p-3.5 rounded-lg bg-zinc-900/75 border border-zinc-800 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
            <KeyRound className="w-3.5 h-3.5 text-amber-400" />
            <span>Secret Unlock Code (Optional)</span>
          </div>
          <p className="text-[11px] text-zinc-400">
            Have an access code to unlock all weapons, cars, modifications, and skins? You can enter it now—or once later if you reach Level 2.
          </p>
          <input
            type="text"
            maxLength={12}
            value={secretCode}
            onChange={(e) => setSecretCode(e.target.value)}
            placeholder="Enter secret code (or leave blank)"
            className="w-full px-3 py-2 rounded-md bg-zinc-950 border border-zinc-700 text-sm font-mono-num text-white focus:outline-none focus:border-amber-500"
          />
        </div>

        {error && (
          <div className="px-3 py-2 rounded-md bg-red-500/15 border border-red-500/40 text-xs text-red-300">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm transition-colors disabled:opacity-60"
        >
          {loading ? 'Creating Profile...' : 'Complete Sign Up'}
        </button>
      </form>
    </div>
  );
};

interface Level2SecretPromptProps {
  loading: boolean;
  onResolve: (code: string) => void;
}

export const Level2SecretCodeModal: React.FC<Level2SecretPromptProps> = ({
  loading,
  onResolve,
}) => {
  const [code, setCode] = useState('');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-zinc-950/80">
      <div className="w-full max-w-md bg-zinc-950 border border-amber-500/50 rounded-xl p-6 shadow-2xl space-y-4">
        <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold">
          <Sparkles className="w-4 h-4" />
          <span>Level 2 Milestone Reached</span>
        </div>
        <h2 className="font-display text-xl font-bold text-white">
          Final Secret Code Opportunity
        </h2>
        <p className="text-xs text-zinc-400 leading-relaxed">
          You reached Level 2. If you have the secret unlock code to open every gun, modification, drivable vehicle, equipment piece, and skin, enter it now. This prompt will never appear again.
        </p>

        <input
          type="text"
          maxLength={12}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Enter secret code"
          className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-900 border border-zinc-700 text-sm font-mono-num text-white focus:outline-none focus:border-amber-500"
        />

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => onResolve('')}
            className="px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-semibold text-zinc-300 hover:text-white transition-colors"
          >
            Skip Forever
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => onResolve(code)}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition-colors"
          >
            {loading ? 'Checking...' : 'Submit Code'}
          </button>
        </div>
      </div>
    </div>
  );
};
