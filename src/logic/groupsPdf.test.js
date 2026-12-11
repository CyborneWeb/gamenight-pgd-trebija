import { describe, it, expect } from 'vitest';
import {
  buildGroupPdfEntries,
  buildPdfFromJpegPages,
  paginateGroupEntries,
} from './groupsPdf.js';

describe('Dynamic groups PDF layout & binary builder', () => {
  it('adds empty write-in slots for groups smaller than preferred group size', () => {
    const members = [
      { id: 'm1', name: 'Ana Urh' },
      { id: 'm2', name: 'Bojan Bogataj' },
      { id: 'm3', name: 'David Urh' },
      { id: 'm4', name: 'Grega Oblak' },
      { id: 'm5', name: 'Jaka Eržen' },
      { id: 'm6', name: 'Janja Štucin' },
      { id: 'm7', name: 'Luka Bogataj' },
    ];
    const groups = [
      { id: 'g1', name: 'Skupina 1', color: '#EC4899', memberIds: ['m1', 'm2', 'm3', 'm4'] }, // oversize (4 > 3)
      { id: 'g2', name: 'Skupina 2', color: '#22C55E', memberIds: ['m5', 'm6'] }, // undersize (2 < 3 -> 1 empty)
      { id: 'g3', name: 'Skupina 3', memberIds: ['m7'] }, // undersize (1 < 3 -> 2 empty)
      { id: 'g4', name: 'Skupina 4', memberIds: [] }, // empty (0 < 3 -> 3 empty)
    ];

    const entries = buildGroupPdfEntries(groups, members, 3);
    expect(entries).toHaveLength(4);
    expect(entries[0].color).toBe('#EC4899');
    expect(entries[1].color).toBe('#22C55E');
    expect(entries[2].color).toMatch(/^#[0-9A-F]{6}$/i);

    // Group 1 has 4 members (> preferred 3) -> 0 empty slots, all 4 shown
    expect(entries[0].filledCount).toBe(4);
    expect(entries[0].emptySlots).toBe(0);
    expect(entries[0].totalSlots).toBe(4);
    expect(entries[0].slots.every((s) => !s.isEmpty)).toBe(true);

    // Group 2 has 2 members (< preferred 3) -> 1 empty write-in slot
    expect(entries[1].filledCount).toBe(2);
    expect(entries[1].emptySlots).toBe(1);
    expect(entries[1].totalSlots).toBe(3);
    expect(entries[1].slots[2]).toEqual({ index: 3, name: null, isEmpty: true });

    // Group 3 has 1 member (< preferred 3) -> 2 empty write-in slots
    expect(entries[2].filledCount).toBe(1);
    expect(entries[2].emptySlots).toBe(2);
    expect(entries[2].totalSlots).toBe(3);

    // Group 4 has 0 members -> 3 empty write-in slots
    expect(entries[3].filledCount).toBe(0);
    expect(entries[3].emptySlots).toBe(3);
    expect(entries[3].totalSlots).toBe(3);
  });

  it('paginates many groups cleanly across multiple A4 pages', () => {
    const members = Array.from({ length: 48 }, (_, i) => ({
      id: `m${i + 1}`,
      name: `Član ${i + 1}`,
    }));
    const groups = Array.from({ length: 12 }, (_, gIdx) => ({
      id: `g${gIdx + 1}`,
      name: `Skupina ${gIdx + 1}`,
      memberIds: members.slice(gIdx * 4, gIdx * 4 + 4).map((m) => m.id),
    }));

    const entries = buildGroupPdfEntries(groups, members, 4);
    const pages = paginateGroupEntries(entries);
    expect(pages.length).toBeGreaterThan(1);

    const renderedCount = pages.reduce(
      (sum, pageRows) =>
        sum + pageRows.reduce((s, r) => s + (r.right ? 2 : 1), 0),
      0
    );
    expect(renderedCount).toBe(12);
  });

  it('builds a structurally valid multi-page PDF 1.4 binary', () => {
    const fakeJpeg1 = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
    const fakeJpeg2 = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x11, 0xff, 0xd9]);

    const pdfBytes = buildPdfFromJpegPages(
      [
        { bytes: fakeJpeg1, width: 100, height: 141 },
        { bytes: fakeJpeg2, width: 100, height: 141 },
      ],
      { title: 'Razporeditev skupin — ČŠŽ', author: 'PGD Trebija' }
    );

    const ascii = new TextDecoder('latin1').decode(pdfBytes);
    expect(ascii.startsWith('%PDF-1.4\n')).toBe(true);
    expect(ascii).toContain('/Type /Catalog /Pages 2 0 R');
    expect(ascii).toContain('/Type /Pages /Kids [4 0 R 7 0 R] /Count 2');
    expect(ascii).toContain('/MediaBox [0 0 595.28 841.89]');
    expect(ascii).toContain('/Filter /DCTDecode');
    expect(ascii).toContain('xref\n0 10\n');
    expect(ascii.trimEnd().endsWith('%%EOF')).toBe(true);
  });
});
