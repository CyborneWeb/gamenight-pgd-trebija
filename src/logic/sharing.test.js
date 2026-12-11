import { describe, it, expect } from 'vitest';
import {
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  roomCodeToPeerId,
  createSnapshotMessage,
  validateSnapshotMessage,
  encodeSnapshotToHashData,
  decodeSnapshotFromHashData,
  parseRouteFromHash,
} from './sharing.js';
import { createInitialState, matchKey } from './tournament.js';

describe('Room code generation and validation', () => {
  it('generates 6-character codes using only the unambiguous alphabet', () => {
    for (let i = 0; i < 50; i += 1) {
      const code = generateRoomCode();
      expect(code).toHaveLength(ROOM_CODE_LENGTH);
      expect(isValidRoomCode(code)).toBe(true);
      expect(code).not.toMatch(/[0O1I]/);
      for (const ch of code) {
        expect(ROOM_CODE_ALPHABET).toContain(ch);
      }
    }
  });

  it('rejects invalid room codes and normalizes input', () => {
    expect(isValidRoomCode('ABC123')).toBe(false); // contains '1'
    expect(isValidRoomCode('AB0DEF')).toBe(false); // contains '0'
    expect(isValidRoomCode('ABODEF')).toBe(false); // contains 'O'
    expect(isValidRoomCode('ABIDEF')).toBe(false); // contains 'I'
    expect(isValidRoomCode('SHORT')).toBe(false);
    expect(isValidRoomCode('K7M4PX')).toBe(true);
    expect(normalizeRoomCode(' k7m-4px ')).toBe('K7M4PX');
    expect(roomCodeToPeerId('k7m4px')).toBe('vzgn-K7M4PX');
  });
});

describe('Snapshot protocol validation and URL encode/decode', () => {
  function sampleState() {
    const state = createInitialState();
    state.members = [
      { id: 'm1', name: 'Janez Novak' },
      { id: 'm2', name: 'Maja Štrukelj' },
      { id: 'm3', name: 'Črt Žagar' },
      { id: 'm4', name: 'Ana Kovač' },
    ];
    state.games = [
      { id: 'game1', name: 'Pikado' },
      { id: 'game2', name: 'Šnops' },
    ];
    state.groups = [
      { id: 'g1', name: 'Skupina 1', memberIds: ['m1', 'm2'] },
      { id: 'g2', name: 'Skupina 2', memberIds: ['m3', 'm4'] },
    ];
    state.locked = true;
    state.results = {
      game1: { [matchKey('g1', 'g2')]: 'g1' },
      game2: { [matchKey('g1', 'g2')]: 'draw' },
    };
    return state;
  }

  it('creates and validates live snapshot messages', () => {
    const state = sampleState();
    const msg = createSnapshotMessage(state, 1700000000000);
    expect(msg.v).toBe(1);
    expect(msg.type).toBe('snapshot');

    const result = validateSnapshotMessage(msg);
    expect(result.valid).toBe(true);
    expect(result.state.members).toHaveLength(4);
    expect(result.state.members[2].name).toBe('Črt Žagar');
    expect(result.sentAt).toBe(1700000000000);
  });

  it('rejects malformed live snapshot messages', () => {
    expect(validateSnapshotMessage(null).valid).toBe(false);
    expect(validateSnapshotMessage({ v: 2, type: 'snapshot', state: {} }).valid).toBe(false);
    expect(validateSnapshotMessage({ v: 1, type: 'evil', state: {} }).valid).toBe(false);
    expect(
      validateSnapshotMessage({
        v: 1,
        type: 'snapshot',
        state: { members: 'not-an-array' },
      }).valid
    ).toBe(false);
    expect(
      validateSnapshotMessage({
        v: 1,
        type: 'snapshot',
        state: {
          members: [{ id: 123, name: 'Bad' }],
          games: [],
          groups: [],
          locked: false,
          results: {},
          tieBreakers: [],
          scoring: { win: 1, draw: 0.5, loss: 0 },
        },
      }).valid
    ).toBe(false);
  });

  it('round-trips state through compressed URL hash encoding', async () => {
    const state = {
      ...sampleState(),
      gameRounds: { cornhole: 4, 'beer-pong': 5, g1: 3 },
    };
    const ts = 1700001234567;
    const encoded = await encodeSnapshotToHashData(state, ts);
    expect(encoded.startsWith('z.') || encoded.startsWith('r.')).toBe(true);

    const decoded = await decodeSnapshotFromHashData(encoded);
    expect(decoded.valid).toBe(true);
    expect(decoded.timestamp).toBe(ts);
    expect(decoded.state.members).toEqual(state.members);
    expect(decoded.state.games).toEqual(state.games);
    expect(decoded.state.groups).toEqual(state.groups);
    expect(decoded.state.results).toEqual(state.results);
    expect(decoded.state.gameRounds.cornhole).toBe(4);
    expect(decoded.state.gameRounds['beer-pong']).toBe(5);
    expect(decoded.state.gameRounds.g1).toBe(3);
    expect(decoded.state.locked).toBe(true);
  });

  it('rejects corrupted or malformed URL hash snapshots cleanly', async () => {
    expect((await decodeSnapshotFromHashData('')).valid).toBe(false);
    expect((await decodeSnapshotFromHashData('x.abc123')).valid).toBe(false);
    expect((await decodeSnapshotFromHashData('z.!!!notbase64!!!')).valid).toBe(false);
    expect((await decodeSnapshotFromHashData('z.AAAA')).valid).toBe(false);
    // Valid base64url JSON but wrong schema
    const badJson = Buffer.from(JSON.stringify({ v: 1, state: { members: 42 } })).toString('base64url');
    expect((await decodeSnapshotFromHashData(`r.${badJson}`)).valid).toBe(false);
  });

  it('parses hash routes correctly', () => {
    expect(parseRouteFromHash('')).toEqual({ mode: 'host' });
    expect(parseRouteFromHash('#/')).toEqual({ mode: 'host' });
    expect(parseRouteFromHash('#/watch/k7m4px')).toEqual({ mode: 'watch', code: 'K7M4PX' });
    expect(parseRouteFromHash('#/snapshot/z.abc_123-XYZ')).toEqual({
      mode: 'snapshot',
      data: 'z.abc_123-XYZ',
    });
  });
});
