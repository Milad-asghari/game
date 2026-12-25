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
import { IronholdEngine, type MenuViewMode, type ShowcaseFocus } from './game/engine';
import type {
  PvpJoinProfilePayload,
  PvpRoomConfig,
  PvpRoomSnapshot,
  PvpTeam,
} from './game/pvpTypes';
import { computeEffectiveLoadout, DEFAULT_EQUIPPED_LOADOUT } from './game/rpgCatalog';
import type {
  EffectiveCombatLoadout,
  EquippedLoadout,
  GunCatalogId,
  HudSnapshot,
  MatchConfig,
  OperatorProfile,
} from './game/types';
import {
  createOperatorProfile,
  fetchOperatorProfile,
  recordMatchProgression,
  resolveLevel2SecretCode,
  signInWithGoogleAccount,
  signOutAccount,
  unlockAndEquipArmoryItem,
} from './services/profileService';
import {
  extractRoomCodeFromUrl,
  PvpSocketClient,
  type PvpConnectionState,
} from './services/pvpClient';

const DEFAULT_CONFIG: MatchConfig = {
  mapId: 'meridian',
  mode: 'tdm',
  difficulty: 'tactical',
  botCount: 5,
  killTarget: 25,
  sensitivity: 1.0,
  muted: false,
};

function buildJoinPayload(
  profile: OperatorProfile,
  loadout: EffectiveCombatLoadout,
): PvpJoinProfilePayload {
  return {
    callsign: profile.callsign,
    level: profile.level,
    skinTheme: loadout.skinTheme,
    carId: loadout.carId,
    primaryGunName: loadout.primarySpec.shortName,
    maxHealth: loadout.maxHealth,
    maxArmor: loadout.maxArmor,
    damageReduction: loadout.damageReduction,
  };
}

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
  const configRef = useRef<MatchConfig>(DEFAULT_CONFIG);
  const loadoutRef = useRef<EffectiveCombatLoadout>(
    computeEffectiveLoadout(DEFAULT_EQUIPPED_LOADOUT),
  );

  // PvP Socket Refs
  const pvpClientRef = useRef<PvpSocketClient | null>(null);
  const pvpRoomRef = useRef<PvpRoomSnapshot | null>(null);
  const pvpSelfIdRef = useRef<string | null>(null);
  const pvpMatchStartedRef = useRef<boolean>(false);
  const invitedCodeRef = useRef<string | null>(extractRoomCodeFromUrl());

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

  // PvP UI State
  const [pvpConnectionState, setPvpConnectionState] = useState<PvpConnectionState>('disconnected');
  const [pvpRoom, setPvpRoom] = useState<PvpRoomSnapshot | null>(null);
  const [pvpSelfId, setPvpSelfId] = useState<string | null>(null);
  const [pvpError, setPvpError] = useState<string | null>(null);

  // Hangar 3D Demo Showcase & Camera Studio State
  const [previewPatch, setPreviewPatch] = useState<Partial<EquippedLoadout>>({});
  const [previewGunId, setPreviewGunId] = useState<GunCatalogId | null>(null);
  const [menuViewMode, setMenuViewMode] = useState<MenuViewMode>('showcase');
  const [showcaseFocus, setShowcaseFocus] = useState<ShowcaseFocus>('kit');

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

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  const effectiveLoadout = useMemo(
    () =>
      computeEffectiveLoadout(
        profile?.equipped ?? DEFAULT_EQUIPPED_LOADOUT,
        profile?.unlockedItems ?? [],
        profile?.allUnlocked ?? false,
      ),
    [profile?.equipped, profile?.unlockedItems, profile?.allUnlocked],
  );

  const previewEquipped = useMemo<EquippedLoadout>(
    () => ({
      ...(profile?.equipped ?? DEFAULT_EQUIPPED_LOADOUT),
      ...previewPatch,
    }),
    [profile?.equipped, previewPatch],
  );

  const resolvedPreviewGun = previewGunId ?? previewEquipped.primaryGun;
  const isPreviewing = Object.keys(previewPatch).length > 0 || previewGunId !== null;

  useEffect(() => {
    loadoutRef.current = effectiveLoadout;
    engineRef.current?.setLoadout(effectiveLoadout);
  }, [effectiveLoadout]);

  useEffect(() => {
    engineRef.current?.setShowcasePreview(previewEquipped, resolvedPreviewGun);
  }, [previewEquipped, resolvedPreviewGun]);

  useEffect(() => {
    if (profile && pvpRoomRef.current) {
      pvpClientRef.current?.updateProfile(buildJoinPayload(profile, effectiveLoadout));
    }
  }, [profile, effectiveLoadout]);

  useEffect(() => {
    if (profile && invitedCodeRef.current && pvpClientRef.current) {
      const code = invitedCodeRef.current;
      invitedCodeRef.current = null;
      pvpClientRef.current.joinRoom(code, buildJoinPayload(profile, effectiveLoadout));
    }
  }, [profile, effectiveLoadout]);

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

  // Initialize WebGL Engine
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
        computeEffectiveLoadout(
          profileRef.current?.equipped ?? DEFAULT_EQUIPPED_LOADOUT,
          profileRef.current?.unlockedItems ?? [],
          profileRef.current?.allUnlocked ?? false,
        ),
        {
          onPvpStateBroadcast: (transform) => {
            pvpClientRef.current?.sendPlayerState(transform);
          },
          onPvpFire: (ox, oy, oz, dx, dy, dz, tracerColor) => {
            pvpClientRef.current?.sendPlayerFire(ox, oy, oz, dx, dy, dz, tracerColor);
          },
          onPvpHit: (targetId, damage, headshot, weapon) => {
            pvpClientRef.current?.sendPlayerHit(targetId, damage, headshot, weapon);
          },
          onPvpRocketState: (active, x, y, z, yaw, pitch) => {
            pvpClientRef.current?.sendRocketState(active, x, y, z, yaw, pitch);
          },
          onPvpRocketExplode: (x, y, z) => {
            pvpClientRef.current?.sendRocketExplode(x, y, z);
          },
        },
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

  // Initialize PvP WebSocket Client
  useEffect(() => {
    const client = new PvpSocketClient({
      onConnectionChange: (state) => setPvpConnectionState(state),
      onWelcome: (id) => {
        pvpSelfIdRef.current = id;
        setPvpSelfId(id);
      },
      onRoomError: (msg) => setPvpError(msg),
      onRoomSnapshot: (room) => {
        pvpRoomRef.current = room;
        setPvpRoom(room);
        setPvpError(null);

        if (!room) {
          if (pvpMatchStartedRef.current) {
            pvpMatchStartedRef.current = false;
            engineRef.current?.exitPvpMatch();
          }
          return;
        }

        const selfId = pvpSelfIdRef.current ?? client.getSelfId() ?? '';
        if (room.phase === 'lobby' && room.config.mapId) {
          engineRef.current?.setMap(room.config.mapId);
        }
        if (room.phase === 'playing') {
          if (!pvpMatchStartedRef.current) {
            pvpMatchStartedRef.current = true;
            setMatchRewardSummary(null);
            setPreviewPatch({});
            setPreviewGunId(null);
            engineRef.current?.startPvpMatch(
              room,
              selfId,
              configRef.current,
              loadoutRef.current,
            );
          } else {
            engineRef.current?.syncPvpRoomSnapshot(room, selfId);
          }
        } else if (room.phase === 'gameover') {
          if (pvpMatchStartedRef.current) {
            engineRef.current?.syncPvpRoomSnapshot(room, selfId);
            pvpMatchStartedRef.current = false;
          }
        } else if (room.phase === 'lobby') {
          if (pvpMatchStartedRef.current) {
            pvpMatchStartedRef.current = false;
            engineRef.current?.exitPvpMatch();
          }
        }
      },
      onPlayerFired: (evt) => {
        engineRef.current?.spawnRemoteTracer(
          evt.shooterId,
          evt.ox,
          evt.oy,
          evt.oz,
          evt.dx,
          evt.dy,
          evt.dz,
          evt.tracerColor,
        );
      },
      onPlayerDamaged: (evt) => {
        const selfId = pvpSelfIdRef.current ?? client.getSelfId();
        if (evt.victimId === selfId) {
          engineRef.current?.handleLocalDamagedFromPvp(
            evt.attackerX,
            evt.attackerZ,
            evt.damage,
            evt.killed,
          );
        }
      },
      onKillFeed: (entry) => {
        engineRef.current?.pushPvpKillFeed(entry);
      },
      onRocketUpdated: (evt) => {
        engineRef.current?.syncRemoteRocket(
          evt.ownerId,
          evt.active,
          evt.x,
          evt.y,
          evt.z,
          evt.yaw,
          evt.pitch,
        );
      },
      onRocketExploded: (evt) => {
        engineRef.current?.explodeRemoteRocket(evt.ownerId, evt.x, evt.y, evt.z);
      },
    });

    pvpClientRef.current = client;
    client.connect();

    return () => {
      client.dispose();
      pvpClientRef.current = null;
    };
  }, []);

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
    pvpClientRef.current?.leaveRoom();
    engineRef.current?.exitPvpMatch();
    await signOutAccount();
    setMatchRewardSummary(null);
  };

  const handleChangeConfig = (patch: Partial<MatchConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      engineRef.current?.updateConfig(patch);
      if (patch.mapId) {
        engineRef.current?.setMap(patch.mapId);
      }
      return next;
    });
  };

  const handleSelectPreview = (
    patch: Partial<EquippedLoadout>,
    focus: ShowcaseFocus,
    gunPreviewId?: GunCatalogId,
  ) => {
    setPreviewPatch((prev) => ({ ...prev, ...patch }));
    if (gunPreviewId) {
      setPreviewGunId(gunPreviewId);
    }
    setMenuViewMode('showcase');
    setShowcaseFocus(focus);
    engineRef.current?.setMenuViewMode('showcase');
    engineRef.current?.setShowcaseFocus(focus);
  };

  const handleResetPreview = () => {
    setPreviewPatch({});
    setPreviewGunId(null);
  };

  const handleChangeMenuView = (mode: MenuViewMode, focus?: ShowcaseFocus) => {
    setMenuViewMode(mode);
    engineRef.current?.setMenuViewMode(mode);
    if (mode === 'showcase' && focus) {
      setShowcaseFocus(focus);
      engineRef.current?.setShowcaseFocus(focus);
    }
  };

  const handleResetShowcaseCamera = () => {
    engineRef.current?.resetShowcaseCamera();
  };

  const handleStartMatch = () => {
    setMatchRewardSummary(null);
    setPreviewPatch({});
    setPreviewGunId(null);
    if (pvpRoomRef.current) {
      pvpMatchStartedRef.current = false;
      pvpClientRef.current?.leaveRoom();
      setPvpRoom(null);
    }
    engineRef.current?.startNewMatch(config, effectiveLoadout);
  };

  const handleResumeMatch = () => {
    engineRef.current?.resumeMatch();
  };

  const handleToggleMute = () => {
    handleChangeConfig({ muted: !config.muted });
  };

  // PvP Lobby Handlers
  const handleCreatePvpRoom = () => {
    if (!profile) return;
    setPvpError(null);
    pvpClientRef.current?.createRoom(buildJoinPayload(profile, effectiveLoadout), {
      mapId: config.mapId,
      mode: config.mode,
      difficulty: config.difficulty,
      killTarget: config.killTarget,
      fillBots: 0,
    });
  };

  const handleJoinPvpRoom = (code: string) => {
    if (!profile) return;
    setPvpError(null);
    pvpClientRef.current?.joinRoom(code, buildJoinPayload(profile, effectiveLoadout));
  };

  const handleLeavePvpRoom = () => {
    pvpMatchStartedRef.current = false;
    pvpClientRef.current?.leaveRoom();
    setPvpRoom(null);
    setPvpError(null);
    const url = new URL(window.location.href);
    if (url.searchParams.has('room')) {
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleUpdatePvpConfig = (patch: Partial<PvpRoomConfig>) => {
    pvpClientRef.current?.updateConfig(patch);
  };

  const handleSwitchPvpTeam = (team: PvpTeam) => {
    pvpClientRef.current?.switchTeam(team);
  };

  const handleStartPvpMatch = () => {
    setMatchRewardSummary(null);
    pvpClientRef.current?.startMatch();
  };

  const handleReturnPvpLobby = () => {
    pvpMatchStartedRef.current = false;
    pvpClientRef.current?.returnToLobby();
  };

  const handleExitPvpToMenu = () => {
    pvpMatchStartedRef.current = false;
    pvpClientRef.current?.leaveRoom();
    setPvpRoom(null);
    engineRef.current?.exitPvpMatch();
  };

  const showLevel2Prompt =
    Boolean(profile) &&
    profile!.level >= 2 &&
    !profile!.allUnlocked &&
    !profile!.level2CodeAsked &&
    (!hud || hud.phase !== 'playing');

  const activeHudMode = pvpRoom && hud?.phase === 'playing' ? pvpRoom.config.mode : config.mode;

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
          mode={activeHudMode}
          muted={config.muted}
          showScoreboard={showScoreboard}
          pvpRoomCode={pvpRoom?.code ?? null}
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
          pvpConnectionState={pvpConnectionState}
          pvpRoom={pvpRoom}
          pvpSelfId={pvpSelfId}
          pvpError={pvpError}
          previewEquipped={previewEquipped}
          previewGunId={resolvedPreviewGun}
          isPreviewing={isPreviewing}
          menuViewMode={menuViewMode}
          showcaseFocus={showcaseFocus}
          onSelectPreview={handleSelectPreview}
          onResetPreview={handleResetPreview}
          onChangeMenuView={handleChangeMenuView}
          onResetShowcaseCamera={handleResetShowcaseCamera}
          onChangeConfig={handleChangeConfig}
          onStartMatch={handleStartMatch}
          onResumeMatch={handleResumeMatch}
          onUnlockOrEquip={(id, cost, patch) => void handleUnlockOrEquip(id, cost, patch)}
          onSignOut={() => void handleSignOut()}
          onCreatePvpRoom={handleCreatePvpRoom}
          onJoinPvpRoom={handleJoinPvpRoom}
          onLeavePvpRoom={handleLeavePvpRoom}
          onUpdatePvpConfig={handleUpdatePvpConfig}
          onSwitchPvpTeam={handleSwitchPvpTeam}
          onStartPvpMatch={handleStartPvpMatch}
          onReturnPvpLobby={handleReturnPvpLobby}
          onExitPvpToMenu={handleExitPvpToMenu}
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
