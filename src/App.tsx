/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Level2SecretCodeModal,
  SignInGate,
  SignUpOnboardingModal,
} from './components/AuthAndCodeModals';
import { DeployModal } from './components/DeployModal';
import { TacticalHud } from './components/TacticalHud';
import { auth } from './firebase';
import { IronholdEngine } from './game/engine';
import { computeEffectiveLoadout, DEFAULT_EQUIPPED_LOADOUT } from './game/rpgCatalog';
import type { EquippedLoadout, HudSnapshot, MatchConfig, OperatorProfile } from './game/types';
import {
  createOperatorProfile,
  fetchOperatorProfile,
  recordMatchProgression,
  resolveLevel2SecretCode,
  signInWithGoogleAccount,
  signOutAccount,
  unlockAndEquipArmoryItem,
} from './services/profileService';

const DEFAULT_CONFIG: MatchConfig = {
  mode: 'tdm',
  difficulty: 'tactical',
  botCount: 5,
  killTarget: 25,
  sensitivity: 1.0,
  muted: false,
};

interface ErrorBoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950 p-6">
          <div className="max-w-md w-full bg-zinc-900 border border-red-500/40 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-white">Connection Error</h2>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Unable to sync your operator profile with the cloud database. Please check your connection and try reloading.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold"
            >
              Reload Arena
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function ArenaShell() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<IronholdEngine | null>(null);
  const profileRef = useRef<OperatorProfile | null>(null);

  const [config, setConfig] = useState<MatchConfig>(DEFAULT_CONFIG);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [showScoreboard, setShowScoreboard] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Firebase Auth & Cloud Operator Profile State
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<OperatorProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [authActionLoading, setAuthActionLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Armory & Progression Feedback State
  const [busyArmoryItemId, setBusyArmoryItemId] = useState<string | null>(null);
  const [armoryError, setArmoryError] = useState<string | null>(null);
  const [codeModalLoading, setCodeModalLoading] = useState(false);
  const [matchRewardSummary, setMatchRewardSummary] = useState<{
    won: boolean;
    levelsGained: number;
    xpEarned: number;
  } | null>(null);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const effectiveLoadout = useMemo(
    () => computeEffectiveLoadout(profile?.equipped ?? DEFAULT_EQUIPPED_LOADOUT),
    [profile?.equipped],
  );

  useEffect(() => {
    engineRef.current?.setLoadout(effectiveLoadout);
  }, [effectiveLoadout]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);
      if (!user) {
        setProfile(null);
        setAuthReady(true);
        return;
      }

      setProfileLoading(true);
      try {
        const fetched = await fetchOperatorProfile(user.uid);
        setProfile(fetched);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Failed to load profile.');
      } finally {
        setProfileLoading(false);
        setAuthReady(true);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleMatchEnd = useCallback(
    async (playerWon: boolean, kills: number, headshots: number, bestStreak: number) => {
      const currentProfile = profileRef.current;
      if (!currentProfile) return;

      try {
        const result = await recordMatchProgression(
          currentProfile,
          playerWon,
          kills,
          headshots,
          bestStreak,
        );
        setProfile(result.updated);
        setMatchRewardSummary({
          won: playerWon,
          levelsGained: result.levelsGained,
          xpEarned: result.xpEarned,
        });
      } catch (err) {
        setArmoryError(err instanceof Error ? err.message : 'Failed to save match rewards.');
      }
    },
    [],
  );

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    try {
      const engine = new IronholdEngine(
        container,
        DEFAULT_CONFIG,
        (snapshot) => setHud(snapshot),
        (won, kills, headshots, streak) => {
          void handleMatchEnd(won, kills, headshots, streak);
        },
        computeEffectiveLoadout(profileRef.current?.equipped ?? DEFAULT_EQUIPPED_LOADOUT),
      );
      engineRef.current = engine;
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'WebGL initialization failed.');
    }
  }, [handleMatchEnd]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        setShowScoreboard(true);
      } else if (e.code === 'KeyM') {
        setConfig((prev) => {
          const muted = !prev.muted;
          engineRef.current?.updateConfig({ muted });
          return { ...prev, muted };
        });
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        setShowScoreboard(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const handleGoogleSignIn = async () => {
    setAuthActionLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogleAccount();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in cancelled or failed.');
    } finally {
      setAuthActionLoading(false);
    }
  };

  const handleCreateProfile = async (callsign: string, secretCode: string) => {
    if (!firebaseUser) return;
    setAuthActionLoading(true);
    setAuthError(null);
    try {
      const created = await createOperatorProfile(firebaseUser.uid, callsign, secretCode);
      setProfile(created);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not create operator profile.');
    } finally {
      setAuthActionLoading(false);
    }
  };

  const handleResolveLevel2Code = async (secretCode: string) => {
    if (!profile) return;
    setCodeModalLoading(true);
    try {
      const updated = await resolveLevel2SecretCode(profile, secretCode);
      setProfile(updated);
    } catch (err) {
      setArmoryError(err instanceof Error ? err.message : 'Could not verify unlock code.');
    } finally {
      setCodeModalLoading(false);
    }
  };

  const handleUnlockOrEquip = async (
    itemId: string,
    costXp: number,
    equipPatch: Partial<EquippedLoadout>,
  ) => {
    if (!profile) return;
    setBusyArmoryItemId(itemId);
    setArmoryError(null);
    try {
      const updated = await unlockAndEquipArmoryItem(profile, itemId, costXp, equipPatch);
      setProfile(updated);
    } catch (err) {
      setArmoryError(err instanceof Error ? err.message : 'Unable to update loadout.');
    } finally {
      setBusyArmoryItemId(null);
    }
  };

  const handleSignOut = async () => {
    engineRef.current?.pauseMatch();
    await signOutAccount();
    setMatchRewardSummary(null);
  };

  const handleChangeConfig = (patch: Partial<MatchConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      engineRef.current?.updateConfig(patch);
      return next;
    });
  };

  const handleStartMatch = () => {
    setMatchRewardSummary(null);
    engineRef.current?.startNewMatch(config, effectiveLoadout);
  };

  const handleResumeMatch = () => {
    engineRef.current?.resumeMatch();
  };

  const handleToggleMute = () => {
    handleChangeConfig({ muted: !config.muted });
  };

  const showLevel2Prompt =
    Boolean(profile) &&
    profile!.level >= 2 &&
    !profile!.allUnlocked &&
    !profile!.level2CodeAsked &&
    (!hud || hud.phase !== 'playing');

  return (
    <div className="relative w-full h-full bg-zinc-950 overflow-hidden">
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full" />

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950 p-6">
          <div className="max-w-md bg-zinc-900 border border-zinc-800 rounded-xl p-6 text-center">
            <h2 className="font-display text-xl font-bold text-white">3D Renderer Unavailable</h2>
            <p className="text-sm text-zinc-400 mt-2">{webglError}</p>
          </div>
        </div>
      )}

      {(!authReady || profileLoading) && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-zinc-950/75">
          <div className="bg-zinc-950 border border-zinc-800 rounded-xl px-6 py-4 text-sm text-zinc-200">
            Syncing Operator Profile...
          </div>
        </div>
      )}

      {authReady && !firebaseUser && (
        <SignInGate
          loading={authActionLoading}
          error={authError}
          onGoogleSignIn={() => void handleGoogleSignIn()}
        />
      )}

      {authReady && firebaseUser && !profileLoading && profile === null && (
        <SignUpOnboardingModal
          defaultCallsign={firebaseUser.displayName ?? 'Commander'}
          loading={authActionLoading}
          error={authError}
          onCreateProfile={(callsign, code) => void handleCreateProfile(callsign, code)}
        />
      )}

      {hud && hud.phase === 'playing' && (
        <TacticalHud
          hud={hud}
          mode={config.mode}
          muted={config.muted}
          showScoreboard={showScoreboard}
          onToggleMute={handleToggleMute}
          onPause={() => engineRef.current?.pauseMatch()}
          onRequestLock={() => engineRef.current?.requestLock()}
        />
      )}

      {hud && profile && (
        <DeployModal
          phase={hud.phase}
          config={config}
          profile={profile}
          scoreboard={hud.scoreboard}
          winnerText={hud.winnerText}
          alphaScore={hud.alphaScore}
          bravoScore={hud.bravoScore}
          busyArmoryItemId={busyArmoryItemId}
          armoryError={armoryError}
          matchRewardSummary={matchRewardSummary}
          onChangeConfig={handleChangeConfig}
          onStartMatch={handleStartMatch}
          onResumeMatch={handleResumeMatch}
          onUnlockOrEquip={(id, cost, patch) => void handleUnlockOrEquip(id, cost, patch)}
          onSignOut={() => void handleSignOut()}
        />
      )}

      {showLevel2Prompt && (
        <Level2SecretCodeModal
          loading={codeModalLoading}
          onResolve={(code) => void handleResolveLevel2Code(code)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <ArenaShell />
    </AppErrorBoundary>
  );
}
