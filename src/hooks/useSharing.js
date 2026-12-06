import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MAX_SPECTATORS,
  PROTOCOL_VERSION,
  createSnapshotMessage,
  generateRoomCode,
  isValidRoomCode,
  roomCodeToPeerId,
  validateSnapshotMessage,
} from '../logic/sharing.js';

const ACTIVE_CODE_STORAGE_KEY = 'pgd_trebija_gamenight_share_code_v1';
const BROADCAST_THROTTLE_MS = 250;

function readSavedShareCode() {
  try {
    const code = window.localStorage.getItem(ACTIVE_CODE_STORAGE_KEY);
    return code && isValidRoomCode(code) ? code : null;
  } catch {
    return null;
  }
}

function saveShareCode(code) {
  try {
    if (code) window.localStorage.setItem(ACTIVE_CODE_STORAGE_KEY, code);
    else window.localStorage.removeItem(ACTIVE_CODE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

/**
 * Host live-sharing hook powered by PeerJS WebRTC DataChannels.
 * Lazy-imports `peerjs` only when sharing is actually started, so offline hosts make zero network calls.
 * Strictly read-only: ignores every message from spectators except `{ type: 'hello' }`.
 */
export function useHost(hostState) {
  const [status, setStatus] = useState('idle'); // 'idle' | 'starting' | 'active' | 'error'
  const [roomCode, setRoomCode] = useState(null);
  const [resumeCode, setResumeCode] = useState(readSavedShareCode);
  const [spectatorCount, setSpectatorCount] = useState(0);
  const [errorDetail, setErrorDetail] = useState(null);

  const peerRef = useRef(null);
  const connsRef = useRef(new Map()); // peerId -> DataConnection
  const stateRef = useRef(hostState);
  const throttleTimerRef = useRef(null);
  const lastBroadcastRef = useRef(0);

  stateRef.current = hostState;

  const updateCount = useCallback(() => {
    let openCount = 0;
    for (const conn of connsRef.current.values()) {
      if (conn.open) openCount += 1;
    }
    setSpectatorCount(openCount);
  }, []);

  const broadcastNow = useCallback(() => {
    const msg = createSnapshotMessage(stateRef.current);
    lastBroadcastRef.current = Date.now();
    for (const conn of connsRef.current.values()) {
      if (conn.open) {
        try {
          conn.send(msg);
        } catch {
          // ignore send errors on closing channels
        }
      }
    }
  }, []);

  const scheduleBroadcast = useCallback(() => {
    if (connsRef.current.size === 0) return;
    const elapsed = Date.now() - lastBroadcastRef.current;
    if (elapsed >= BROADCAST_THROTTLE_MS) {
      if (throttleTimerRef.current) {
        window.clearTimeout(throttleTimerRef.current);
        throttleTimerRef.current = null;
      }
      broadcastNow();
    } else if (!throttleTimerRef.current) {
      throttleTimerRef.current = window.setTimeout(() => {
        throttleTimerRef.current = null;
        broadcastNow();
      }, BROADCAST_THROTTLE_MS - elapsed);
    }
  }, [broadcastNow]);

  // Broadcast state changes whenever hostState updates while active
  useEffect(() => {
    if (status === 'active') {
      scheduleBroadcast();
    }
  }, [hostState, status, scheduleBroadcast]);

  const teardownPeer = useCallback(() => {
    if (throttleTimerRef.current) {
      window.clearTimeout(throttleTimerRef.current);
      throttleTimerRef.current = null;
    }
    for (const conn of connsRef.current.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    connsRef.current.clear();
    setSpectatorCount(0);

    if (peerRef.current) {
      try {
        peerRef.current.destroy();
      } catch {
        // ignore
      }
      peerRef.current = null;
    }
  }, []);

  const startSharing = useCallback(
    async (explicitCode = null) => {
      teardownPeer();
      const code =
        explicitCode && isValidRoomCode(explicitCode) ? explicitCode : generateRoomCode();

      setRoomCode(code);
      setResumeCode(null);
      setStatus('starting');
      setErrorDetail(null);

      try {
        const { Peer } = await import('peerjs');
        const peer = new Peer(roomCodeToPeerId(code), {
          debug: 0,
        });
        peerRef.current = peer;

        peer.on('open', () => {
          if (peerRef.current !== peer) return;
          saveShareCode(code);
          setStatus('active');
        });

        peer.on('connection', (conn) => {
          if (peerRef.current !== peer) return;

          // Enforce max spectator cap
          if (connsRef.current.size >= MAX_SPECTATORS) {
            conn.on('open', () => {
              try {
                conn.send({ v: PROTOCOL_VERSION, type: 'full', max: MAX_SPECTATORS });
              } catch {
                // ignore
              }
              window.setTimeout(() => {
                try {
                  conn.close();
                } catch {
                  // ignore
                }
              }, 250);
            });
            return;
          }

          connsRef.current.set(conn.peer, conn);

          const sendInitial = () => {
            if (!conn.open) return;
            try {
              conn.send(createSnapshotMessage(stateRef.current));
            } catch {
              // ignore
            }
            updateCount();
          };

          conn.on('open', sendInitial);

          // Host-side read-only enforcement: only respond to 'hello', ignore everything else
          conn.on('data', (incoming) => {
            if (incoming && typeof incoming === 'object' && incoming.type === 'hello') {
              sendInitial();
            }
          });

          const removeConn = () => {
            connsRef.current.delete(conn.peer);
            updateCount();
          };

          conn.on('close', removeConn);
          conn.on('error', removeConn);
        });

        peer.on('error', (err) => {
          if (peerRef.current !== peer) return;
          // If the requested room code ID is taken on the signaling server, retry with a fresh code
          if (err?.type === 'unavailable-id' && !explicitCode) {
            startSharing(null);
            return;
          }
          setErrorDetail(err?.type || 'error');
          setStatus('error');
        });

        peer.on('disconnected', () => {
          if (peerRef.current !== peer || peer.destroyed) return;
          try {
            peer.reconnect();
          } catch {
            // ignore
          }
        });
      } catch (err) {
        setErrorDetail(err instanceof Error ? err.message : 'init-error');
        setStatus('error');
      }
    },
    [teardownPeer, updateCount]
  );

  const stopSharing = useCallback(() => {
    teardownPeer();
    saveShareCode(null);
    setRoomCode(null);
    setResumeCode(null);
    setStatus('idle');
    setErrorDetail(null);
  }, [teardownPeer]);

  const dismissResume = useCallback(() => {
    saveShareCode(null);
    setResumeCode(null);
  }, []);

  // Cleanup on unmount
  useEffect(() => teardownPeer, [teardownPeer]);

  return {
    status,
    roomCode,
    resumeCode,
    spectatorCount,
    errorDetail,
    isActive: status === 'active',
    startSharing,
    stopSharing,
    dismissResume,
  };
}

/**
 * Spectator hook powered by PeerJS WebRTC DataChannels.
 * State lives strictly in memory (never writes to localStorage).
 * Includes automatic reconnect with backoff and manual retry.
 */
export function useSpectator(roomCode, enabled) {
  const [status, setStatus] = useState('connecting'); // 'connecting' | 'connected' | 'disconnected' | 'full' | 'error'
  const [remoteState, setRemoteState] = useState(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);
  const [attemptSeq, setAttemptSeq] = useState(0);

  const peerRef = useRef(null);
  const connRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const backoffRef = useRef(2000);
  const isFullRef = useRef(false);

  const cleanup = useCallback(() => {
    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (connRef.current) {
      try {
        connRef.current.close();
      } catch {
        // ignore
      }
      connRef.current = null;
    }
    if (peerRef.current) {
      try {
        peerRef.current.destroy();
      } catch {
        // ignore
      }
      peerRef.current = null;
    }
  }, []);

  const retry = useCallback(() => {
    isFullRef.current = false;
    backoffRef.current = 2000;
    setAttemptSeq((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enabled || !roomCode || !isValidRoomCode(roomCode)) {
      cleanup();
      if (enabled) {
        setStatus('error');
      }
      return undefined;
    }

    let cancelled = false;
    isFullRef.current = false;
    setStatus('connecting');

    const scheduleReconnect = () => {
      if (cancelled || isFullRef.current) return;
      if (reconnectTimerRef.current) return;
      const delay = backoffRef.current;
      backoffRef.current = Math.min(12000, Math.round(backoffRef.current * 1.6));
      reconnectTimerRef.current = window.setTimeout(() => {
        reconnectTimerRef.current = null;
        if (!cancelled) {
          setAttemptSeq((n) => n + 1);
        }
      }, delay);
    };

    async function connect() {
      cleanup();
      try {
        const { Peer } = await import('peerjs');
        if (cancelled) return;

        const peer = new Peer({ debug: 0 });
        peerRef.current = peer;

        peer.on('open', () => {
          if (cancelled || peerRef.current !== peer) return;
          const conn = peer.connect(roomCodeToPeerId(roomCode), { reliable: true });
          connRef.current = conn;

          // Timeout guard if host is unreachable or WebRTC ICE stalls
          const openTimeout = window.setTimeout(() => {
            if (!cancelled && connRef.current === conn && !conn.open) {
              setStatus('error');
              scheduleReconnect();
            }
          }, 9000);

          conn.on('open', () => {
            window.clearTimeout(openTimeout);
            if (cancelled || connRef.current !== conn) return;
            backoffRef.current = 2000;
            setStatus('connected');
            try {
              conn.send({ v: PROTOCOL_VERSION, type: 'hello' });
            } catch {
              // ignore
            }
          });

          conn.on('data', (incoming) => {
            if (cancelled) return;
            if (incoming && typeof incoming === 'object' && incoming.type === 'full') {
              isFullRef.current = true;
              setStatus('full');
              return;
            }
            const validated = validateSnapshotMessage(incoming);
            if (validated.valid) {
              setRemoteState(validated.state);
              setLastUpdatedAt(validated.sentAt || Date.now());
              setStatus('connected');
            }
          });

          conn.on('close', () => {
            window.clearTimeout(openTimeout);
            if (cancelled || isFullRef.current) return;
            setStatus('disconnected');
            scheduleReconnect();
          });

          conn.on('error', () => {
            window.clearTimeout(openTimeout);
            if (cancelled || isFullRef.current) return;
            setStatus('error');
            scheduleReconnect();
          });
        });

        peer.on('error', () => {
          if (cancelled || isFullRef.current) return;
          setStatus('error');
          scheduleReconnect();
        });
      } catch {
        if (!cancelled) {
          setStatus('error');
          scheduleReconnect();
        }
      }
    }

    connect();

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [roomCode, enabled, attemptSeq, cleanup]);

  return {
    status,
    remoteState,
    lastUpdatedAt,
    retry,
  };
}
