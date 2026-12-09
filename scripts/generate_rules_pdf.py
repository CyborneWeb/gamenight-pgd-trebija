"""
Generate a print-ready 4-page A4 PDF rulebook with technical setup diagrams & distances
for PGD Trebija — Zaključek operative 2026.

Output: public/pravila-iger-pgd-trebija.pdf
"""

import os
import textwrap
import numpy as np
from PIL import Image
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.backends.backend_pdf import PdfPages
from matplotlib.patches import Circle, FancyArrowPatch, FancyBboxPatch, Polygon, Rectangle

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOGO_PATH = os.path.join(ROOT, "src", "assets", "favicon.png")
OUT_PDF = os.path.join(ROOT, "public", "pravila-iger-pgd-trebija.pdf")
PREVIEW_DIR = os.environ.get("PDF_PREVIEW_DIR", "")

# A4 portrait in inches
A4_W, A4_H = 8.27, 11.69

# Print-friendly firefighter palette (high contrast in both color and grayscale)
C_RED = "#C81E1E"
C_RED_SOFT = "#FEF2F2"
C_EMBER = "#EA580C"
C_AMBER_BG = "#FFFBEB"
C_AMBER_BORDER = "#D97706"
C_DARK = "#151922"
C_TEXT = "#1F2937"
C_MUTED = "#4B5563"
C_BORDER = "#CBD5E1"
C_LIGHT_BG = "#F8FAFC"
C_GREEN = "#15803D"
C_GREEN_BG = "#F0FDF4"
C_BLUE_BG = "#EFF6FF"
C_BLUE = "#1D4ED8"
C_WOOD = "#E7C9A9"
C_WOOD_BORDER = "#8B5E34"

plt.rcParams["font.family"] = "DejaVu Sans"
plt.rcParams["pdf.fonttype"] = 42  # Embed TrueType fonts cleanly (full č, š, ž support)


def load_logo():
    if os.path.exists(LOGO_PATH):
        return np.asarray(Image.open(LOGO_PATH).convert("RGBA"))
    return None


def new_a4_page():
    fig = plt.figure(figsize=(A4_W, A4_H), dpi=200)
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 141.4)
    ax.axis("off")
    fig.patch.set_facecolor("white")
    return fig, ax


def draw_header(ax, logo_arr, eyebrow, title, badges, page_num, total_pages=4):
    # Top crimson accent bar
    ax.add_patch(Rectangle((0, 138.8), 100, 2.6, facecolor=C_RED, edgecolor="none"))

    # Header card background
    ax.add_patch(
        FancyBboxPatch(
            (5.5, 122.4),
            89.0,
            13.6,
            boxstyle="round,pad=0.5,rounding_size=2.0",
            facecolor=C_LIGHT_BG,
            edgecolor=C_BORDER,
            linewidth=1.0,
        )
    )

    # Official PGD Trebija circular emblem on the left
    if logo_arr is not None:
        ax.imshow(logo_arr, extent=(7.4, 18.8, 123.5, 134.9), zorder=5)

    ax.text(
        21.2,
        133.1,
        eyebrow,
        fontsize=8.2,
        fontweight="bold",
        color=C_RED,
        va="center",
    )
    ax.text(
        21.2,
        128.4,
        title,
        fontsize=15.8,
        fontweight="bold",
        color=C_DARK,
        va="center",
    )

    # Compact pill badges measured accurately so they never clip the right edge
    fig = ax.figure
    fig.canvas.draw()
    renderer = fig.canvas.get_renderer()
    inv = ax.transData.inverted()

    bx = 21.2
    for badge_text, is_red in badges:
        bg = C_RED if is_red else "#FFFFFF"
        fg = "#FFFFFF" if is_red else C_DARK
        ec = C_RED if is_red else C_BORDER

        tmp = ax.text(bx, 124.2, badge_text, fontsize=7.3, fontweight="bold", alpha=0)
        bb = tmp.get_window_extent(renderer=renderer)
        tmp.remove()
        p0 = inv.transform((bb.x0, bb.y0))
        p1 = inv.transform((bb.x1, bb.y1))
        tw = p1[0] - p0[0]
        bw = tw + 3.0

        ax.add_patch(
            FancyBboxPatch(
                (bx, 123.0),
                bw,
                2.8,
                boxstyle="round,pad=0.2,rounding_size=1.1",
                facecolor=bg,
                edgecolor=ec,
                linewidth=0.9,
            )
        )
        ax.text(
            bx + bw / 2.0,
            124.4,
            badge_text,
            fontsize=7.3,
            fontweight="bold",
            color=fg,
            ha="center",
            va="center",
        )
        bx += bw + 1.5

    # Footer line & page number
    ax.plot([5.5, 94.5], [7.8, 7.8], color=C_BORDER, linewidth=0.8)
    ax.text(
        5.5,
        5.0,
        "PGD Trebija  •  Zaključek operative 2026  •  Pravila turnirja",
        fontsize=7.8,
        color=C_MUTED,
        va="center",
    )
    ax.text(
        94.5,
        5.0,
        f"Stran {page_num} / {total_pages}",
        fontsize=7.8,
        fontweight="bold",
        color=C_DARK,
        ha="right",
        va="center",
    )


def draw_rule_section(ax, y_top, heading, items, accent_color=C_RED, font_size=8.6, wrap_width=90):
    """Draw a cleanly wrapped rules card using exact rendered label widths."""
    fig = ax.figure
    fig.canvas.draw()
    renderer = fig.canvas.get_renderer()
    inv = ax.transData.inverted()

    line_h = 2.25
    item_gap = 1.25
    wrapped_blocks = []
    total_lines = 0

    for label, text in items:
        prefix = f"{label}: " if label else ""
        lines = textwrap.wrap(prefix + text, width=wrap_width)
        wrapped_blocks.append((label, lines))
        total_lines += len(lines)

    box_h = 5.6 + total_lines * line_h + max(0, len(items) - 1) * item_gap + 1.8
    y_bot = y_top - box_h

    ax.add_patch(
        FancyBboxPatch(
            (5.5, y_bot),
            89.0,
            box_h,
            boxstyle="round,pad=0.35,rounding_size=1.6",
            facecolor="#FFFFFF",
            edgecolor=C_BORDER,
            linewidth=1.0,
        )
    )
    ax.add_patch(
        FancyBboxPatch(
            (5.5, y_bot),
            1.35,
            box_h,
            boxstyle="round,pad=0.0,rounding_size=0.65",
            facecolor=accent_color,
            edgecolor="none",
        )
    )

    ax.text(
        9.0,
        y_top - 3.1,
        heading,
        fontsize=10.2,
        fontweight="bold",
        color=C_DARK,
        va="center",
    )

    cy = y_top - 6.4
    for label, lines in wrapped_blocks:
        ax.add_patch(Circle((9.6, cy + 0.05), 0.5, facecolor=accent_color, edgecolor="none"))
        for idx, line in enumerate(lines):
            if idx == 0 and label and line.startswith(f"{label}:"):
                rest = line[len(label) + 1 :].lstrip()
                lbl_obj = ax.text(
                    11.2,
                    cy,
                    f"{label}:",
                    fontsize=font_size,
                    fontweight="bold",
                    color=C_DARK,
                    va="center",
                )
                bb = lbl_obj.get_window_extent(renderer=renderer)
                end_x = inv.transform((bb.x1, bb.y0))[0]
                if rest:
                    ax.text(
                        end_x + 0.85,
                        cy,
                        rest,
                        fontsize=font_size,
                        color=C_TEXT,
                        va="center",
                    )
            else:
                ax.text(
                    11.2,
                    cy,
                    line,
                    fontsize=font_size,
                    color=C_TEXT,
                    va="center",
                )
            cy -= line_h
        cy -= item_gap

    return y_bot


def draw_dimension_arrow(ax, x1, y1, x2, y2, label, color=C_RED, text_offset_y=-2.8):
    arrow = FancyArrowPatch(
        (x1, y1),
        (x2, y2),
        arrowstyle="<|-|>,head_length=5.5,head_width=3.2",
        color=color,
        linewidth=1.5,
    )
    ax.add_patch(arrow)
    mx, my = (x1 + x2) / 2.0, (y1 + y2) / 2.0
    ax.text(
        mx,
        my + text_offset_y,
        label,
        fontsize=9.0,
        fontweight="bold",
        color=color,
        ha="center",
        va="center",
        bbox=dict(boxstyle="round,pad=0.22", facecolor="#FFFFFF", edgecolor=color, linewidth=1.0),
    )


# =============================================================================
# PAGE 1: GENERAL RULES & STATION OVERVIEW
# =============================================================================
def build_page_1(logo_arr):
    fig, ax = new_a4_page()
    draw_header(
        ax,
        logo_arr,
        "PGD TREBIJA  •  ZAKLJUČEK OPERATIVE 2026",
        "SPLOŠNA PRAVILA TURNIRJA",
        [("3 URADNE POSTAJE", True), ("VSAK Z VSAKIM", False), ("BREZ MERJENJA ČASA", False)],
        page_num=1,
    )

    y = draw_rule_section(
        ax,
        119.5,
        "POTEK IN SPLOŠNA PRAVILA",
        [
            (
                "Format turnirja",
                "Vsaka ekipa odigra proti vsaki drugi ekipi na vseh treh postajah (sistem vsak z vsakim), ne glede na skupno število ekip ali število članov v ekipi.",
            ),
            (
                "Brez merjenja časa",
                "Nobena igra ni časovno omejena s štoparico — namesto tega ima vsaka tekma vnaprej določeno največje število rund, kar zagotavlja hiter, tekoč in predvidljiv potek večera brez vlečenja v neskončnost.",
            ),
            (
                "Enakopravnost pri različni velikosti ekip",
                "Če ekipi nimata enakega števila članov, imata v posamezni rundi vedno enako število metov (manjša ekipa izmenično dopolni manjkajoči met, da nobena ekipa ni prikrajšana).",
            ),
            (
                "Rezultati in točkovanje",
                "Rezultati tekem se sproti beležijo v spletni aplikaciji turnirja (zmaga / izenačenje / poraz po nastavljeni lestvici točkovanja). Ob izenačenju na prvem mestu po vseh igrah odloča dodatna razrešitev.",
            ),
            (
                "Podaljšek ob izenačenju tekme",
                "Če je tekma po rednih rundah izenačena, se odigra največ 1 odločilna runda (po pravilih posamezne postaje) ali pa se zabeleži izenačenje.",
            ),
        ],
        accent_color=C_RED,
    )

    # 3 Station overview cards
    cards_top = y - 3.6
    ax.text(
        5.5,
        cards_top,
        "HITRI PREGLED POSTAJ",
        fontsize=10.4,
        fontweight="bold",
        color=C_DARK,
        va="center",
    )

    card_specs = [
        (
            "POSTAJA 1",
            "CORNHOLE",
            ["6 rund", "Razdalja: 6–8 m", "Luknja = 3 t.  |  Deska = 1 t.", "Brez odštevanja — vse se sešteva"],
            C_RED,
        ),
        (
            "POSTAJA 2",
            "BEER PONG",
            ["Največ 6 rund", "10 ali 15 kozarcev (1/4–1/3)", "Odbitek = 2 kozarca (blok dovoljen)", "Brez re-rack  |  Balls back le ob vseh"],
            C_EMBER,
        ),
        (
            "POSTAJA 3",
            "KEGLJANJE S CEVJO",
            ["3 runde (1 met / ekipo)", "Razdalja: 8–10 m  |  2× C-cev", "6 plastenk (1/4 vode/peska)", "1 plastenka = 1 t.  |  Strike = 8 t."],
            C_GREEN,
        ),
    ]

    card_w = 28.2
    card_h = 25.5
    card_y = cards_top - 2.8 - card_h
    for idx, (eyebrow, name, lines, col) in enumerate(card_specs):
        cx = 5.5 + idx * (card_w + 2.2)
        ax.add_patch(
            FancyBboxPatch(
                (cx, card_y),
                card_w,
                card_h,
                boxstyle="round,pad=0.25,rounding_size=1.5",
                facecolor=C_LIGHT_BG,
                edgecolor=C_BORDER,
                linewidth=1.0,
            )
        )
        ax.add_patch(
            FancyBboxPatch(
                (cx, card_y + card_h - 5.4),
                card_w,
                5.4,
                boxstyle="round,pad=0.25,rounding_size=1.3",
                facecolor=col,
                edgecolor="none",
            )
        )
        ax.text(cx + 1.6, card_y + card_h - 2.0, eyebrow, fontsize=7.2, fontweight="bold", color="#FFFFFF", alpha=0.9)
        ax.text(cx + 1.6, card_y + card_h - 4.2, name, fontsize=9.4, fontweight="bold", color="#FFFFFF")

        ly = card_y + card_h - 8.6
        for ln in lines:
            ax.text(cx + 1.6, ly, f"• {ln}", fontsize=7.6, color=C_TEXT, va="center")
            ly -= 4.0

    # Setup checklist box
    check_top = card_y - 3.6
    draw_rule_section(
        ax,
        check_top,
        "OPREMA ZA POSTAVITEV VSEH POSTAJ (KONTROLNI SEZNAM)",
        [
            ("Postaja 1 — Cornhole", "2× deska za cornhole, komplet vrečk v dveh barvah, meter ali oznaka razdalje 6–8 m."),
            ("Postaja 2 — Beer Pong", "Dolga miza, 20 do 30 plastičnih kozarcev (za postavitev 10 ali 15 na stran), žogice za namizni tenis, pijača za polnjenje do 1/4–1/3."),
            ("Postaja 3 — Kegljanje s cevjo", "6× plastenka (napolnjena do 1/4 z vodo ali peskom), 2× dvojno zvita gasilska C-cev, lepilni trak ali kreda za štartno črto (8–10 m do plastenk)."),
        ],
        accent_color=C_DARK,
    )

    return fig


# =============================================================================
# PAGE 2: POSTAJA 1 — CORNHOLE
# =============================================================================
def build_page_2(logo_arr):
    fig, ax = new_a4_page()
    draw_header(
        ax,
        logo_arr,
        "POSTAJA 1  •  URADNA PRAVILA IN SKICA POSTAVITVE",
        "CORNHOLE (ŠTRBUNK)",
        [("TOČNO 6 RUND", True), ("RAZDALJA 6–8 m", False), ("BREZ ODŠTEVANJA", False)],
        page_num=2,
    )

    diag_y = 77.5
    diag_h = 42.0
    ax.add_patch(
        FancyBboxPatch(
            (5.5, diag_y),
            89.0,
            diag_h,
            boxstyle="round,pad=0.35,rounding_size=1.6",
            facecolor=C_LIGHT_BG,
            edgecolor=C_BORDER,
            linewidth=1.0,
        )
    )
    ax.text(8.5, diag_y + diag_h - 3.0, "SKICA POSTAVITVE IN TOČKOVANJA", fontsize=10.2, fontweight="bold", color=C_DARK)

    # Left sub-diagram: Court side view (6-8 m)
    ax.text(35.0, diag_y + diag_h - 6.6, "Pogled od strani — razdalja med deskama", fontsize=8.2, fontweight="bold", color=C_MUTED, ha="center")

    ground_y = diag_y + 12.2
    ax.plot([8.5, 61.5], [ground_y, ground_y], color=C_DARK, linewidth=1.5)

    # Throwing zone highlights behind front edge
    ax.add_patch(Rectangle((9.0, ground_y - 3.0), 11.5, 3.0, facecolor=C_RED_SOFT, edgecolor=C_RED, linestyle="--", linewidth=0.9))
    ax.add_patch(Rectangle((49.5, ground_y - 3.0), 11.5, 3.0, facecolor=C_RED_SOFT, edgecolor=C_RED, linestyle="--", linewidth=0.9))
    ax.text(14.75, ground_y - 1.5, "Metno polje", fontsize=7.0, fontweight="bold", color=C_RED, ha="center", va="center")
    ax.text(55.25, ground_y - 1.5, "Metno polje", fontsize=7.0, fontweight="bold", color=C_RED, ha="center", va="center")

    # Board A & Board B
    board_a = Polygon([(11.5, ground_y), (20.5, ground_y), (20.5, ground_y + 1.5), (11.5, ground_y + 4.1)], facecolor=C_WOOD, edgecolor=C_WOOD_BORDER, linewidth=1.4)
    board_b = Polygon([(49.5, ground_y), (58.5, ground_y), (58.5, ground_y + 4.1), (49.5, ground_y + 1.5)], facecolor=C_WOOD, edgecolor=C_WOOD_BORDER, linewidth=1.4)
    ax.add_patch(board_a)
    ax.add_patch(board_b)
    ax.text(15.2, ground_y + 6.0, "Deska A", fontsize=8.2, fontweight="bold", color=C_DARK, ha="center")
    ax.text(55.4, ground_y + 6.0, "Deska B", fontsize=8.2, fontweight="bold", color=C_DARK, ha="center")

    # Front edge reference lines
    ax.plot([20.5, 20.5], [ground_y - 5.6, ground_y + 10.2], color=C_RED, linestyle=":", linewidth=1.1)
    ax.plot([49.5, 49.5], [ground_y - 5.6, ground_y + 10.2], color=C_RED, linestyle=":", linewidth=1.1)

    draw_dimension_arrow(ax, 20.5, ground_y - 4.8, 49.5, ground_y - 4.8, "6 – 8 m", color=C_RED, text_offset_y=-3.0)

    # Parabolic throw arcs showing alternating sides per round (A-B-A-B from same side)
    arc_odd = FancyArrowPatch(
        (17.5, ground_y + 9.2),
        (52.5, ground_y + 9.2),
        connectionstyle="arc3,rad=-0.32",
        arrowstyle="-|>,head_length=5.5,head_width=3.2",
        color=C_EMBER,
        linewidth=1.6,
        linestyle="--",
    )
    arc_even = FancyArrowPatch(
        (52.2, ground_y + 7.2),
        (17.8, ground_y + 7.2),
        connectionstyle="arc3,rad=0.22",
        arrowstyle="-|>,head_length=5.2,head_width=3.0",
        color=C_BLUE,
        linewidth=1.4,
        linestyle=":",
    )
    ax.add_patch(arc_odd)
    ax.add_patch(arc_even)
    ax.text(35.0, ground_y + 18.6, "Liha runda (1., 3., 5.): obe ekipi z iste strani (A–B–A–B…)", fontsize=7.3, fontweight="bold", color=C_EMBER, ha="center")
    ax.text(35.0, ground_y + 4.0, "Soda runda (2., 4., 6.): menjava strani ← nazaj", fontsize=7.1, fontweight="bold", color=C_BLUE, ha="center")

    # Divider
    ax.plot([64.5, 64.5], [diag_y + 2.8, diag_y + diag_h - 5.5], color=C_BORDER, linestyle="--", linewidth=1.0)

    # Right sub-diagram: Top-down board scoring
    ax.text(79.5, diag_y + diag_h - 6.6, "Točkovanje (tloris deske)", fontsize=8.2, fontweight="bold", color=C_MUTED, ha="center")

    ax.add_patch(
        FancyBboxPatch(
            (67.5, diag_y + 3.8),
            24.0,
            28.8,
            boxstyle="round,pad=0.2,rounding_size=1.2",
            facecolor="#FFFFFF",
            edgecolor=C_BORDER,
            linestyle=":",
            linewidth=1.0,
        )
    )
    ax.add_patch(
        FancyBboxPatch(
            (72.7, diag_y + 9.6),
            13.6,
            21.0,
            boxstyle="round,pad=0.2,rounding_size=0.8",
            facecolor=C_WOOD,
            edgecolor=C_WOOD_BORDER,
            linewidth=1.5,
        )
    )
    ax.add_patch(Circle((79.5, diag_y + 25.6), 2.7, facecolor=C_DARK, edgecolor="#FFFFFF", linewidth=1.2))
    ax.text(79.5, diag_y + 25.6, "3 t.", fontsize=7.8, fontweight="bold", color="#FFFFFF", ha="center", va="center")

    ax.add_patch(
        FancyBboxPatch(
            (76.3, diag_y + 13.8),
            6.4,
            4.2,
            boxstyle="round,pad=0.2,rounding_size=0.8",
            facecolor=C_AMBER_BG,
            edgecolor=C_AMBER_BORDER,
            linewidth=1.3,
        )
    )
    ax.text(79.5, diag_y + 15.9, "1 t.", fontsize=7.8, fontweight="bold", color=C_AMBER_BORDER, ha="center", va="center")

    ax.add_patch(
        FancyBboxPatch(
            (75.5, diag_y + 4.8),
            8.0,
            3.3,
            boxstyle="round,pad=0.2,rounding_size=0.7",
            facecolor="#E2E8F0",
            edgecolor=C_MUTED,
            linewidth=1.0,
        )
    )
    ax.text(79.5, diag_y + 6.45, "Tla: 0 t.", fontsize=7.4, fontweight="bold", color=C_MUTED, ha="center", va="center")

    # Rules sections below diagram
    y = draw_rule_section(
        ax,
        74.0,
        "POSTAVITEV, TRAJANJE IN METANJE",
        [
            ("Postavitev", "Dve deski stojita na razdalji 6 do 8 metrov (merjeno med sprednjima robovoma desk). Igralci vedno mečejo izza sprednjega roba deske, pri kateri stojijo."),
            ("Število vrečk", "Vsak član ekipe vrže po 1 vrečko na rundo. Če imata ekipi različno število članov, imata v vsaki rundi vseeno enako število vrečk (manjša ekipa se pri dodatnem metu izmenjuje)."),
            ("Trajanje", "Igra se točno 6 rund brez merjenja časa, da tekma poteka hitro in predvidljivo."),
            ("Način metanja in menjava strani", "V eni rundi obe ekipi stojita na isti strani in izmenično mečeta na isto nasprotno desko (vrstni red A–B–A–B…). V naslednji rundi se stran zamenja in vrečke se z nasprotne deske mečejo nazaj proti originalni."),
        ],
        accent_color=C_RED,
    )

    draw_rule_section(
        ax,
        y - 3.0,
        "TOČKOVANJE IN ZMAGOVALEC",
        [
            ("Vrečka v luknji = 3 točke", "Velja tudi, če vrečko v luknjo potisne naslednja vrečka ali če vanjo pade po odboju od tal."),
            ("Vrečka na deski = 1 točka", "Velja tudi, če se je vrečka pred pristankom odbila od tal in ostala na deski; vrečka pa se ne sme dotikati tal."),
            ("Vrečka na tleh = 0 točk", "Brez odštevanja točk med ekipama — vse osvojene točke obeh ekip se sproti seštevajo."),
            ("Zmagovalec", "Zmaga ekipa z višjim skupnim seštevkom po 6 rundah. Ob izenačenju po 6. rundi vsaka ekipa odigra največ 1 odločilno rundo (enako število vrečk na ekipo) ali pa se zabeleži izenačenje."),
        ],
        accent_color=C_EMBER,
    )

    return fig


# =============================================================================
# PAGE 3: POSTAJA 2 — BEER PONG
# =============================================================================
def draw_cup_triangle(ax, cx, cy, rows, radius, facing="right", color=C_RED):
    dx = radius * 1.95
    dy = radius * 2.15
    direction = 1 if facing == "right" else -1
    for r in range(rows):
        count = rows - r
        x = cx + direction * r * dx
        y_start = cy - ((count - 1) * dy) / 2.0
        for k in range(count):
            y = y_start + k * dy
            ax.add_patch(Circle((x, y), radius, facecolor="#FFFFFF", edgecolor=color, linewidth=1.3))
            ax.add_patch(Circle((x, y), radius * 0.62, facecolor=C_RED_SOFT if color == C_RED else C_AMBER_BG, edgecolor="none"))


def build_page_3(logo_arr):
    fig, ax = new_a4_page()
    draw_header(
        ax,
        logo_arr,
        "POSTAJA 2  •  URADNA PRAVILA IN SKICA POSTAVITVE",
        "BEER PONG",
        [("NAJVEČ 6 RUND", True), ("10 ALI 15 KOZARCEV", False), ("BREZ RE-RACK", False)],
        page_num=3,
    )

    diag_y = 77.5
    diag_h = 42.0
    ax.add_patch(
        FancyBboxPatch(
            (5.5, diag_y),
            89.0,
            diag_h,
            boxstyle="round,pad=0.35,rounding_size=1.6",
            facecolor=C_LIGHT_BG,
            edgecolor=C_BORDER,
            linewidth=1.0,
        )
    )
    ax.text(8.5, diag_y + diag_h - 3.0, "SKICA MIZE, POSTAVITVE KOZARCEV IN ODBITKA", fontsize=10.2, fontweight="bold", color=C_DARK)

    # Table top-down view (left/center)
    tx, ty, tw, th = 10.5, diag_y + 11.2, 57.5, 20.5
    ax.add_patch(
        FancyBboxPatch(
            (tx, ty),
            tw,
            th,
            boxstyle="round,pad=0.2,rounding_size=1.0",
            facecolor="#FFFFFF",
            edgecolor=C_DARK,
            linewidth=1.7,
        )
    )
    ax.plot([tx + tw / 2, tx + tw / 2], [ty, ty + th], color=C_BORDER, linestyle=":", linewidth=1.1)

    # Elbow lines neatly aligned inside card bounds
    ax.plot([tx, tx], [ty - 2.6, ty + th + 2.6], color=C_RED, linestyle="--", linewidth=1.4)
    ax.plot([tx + tw, tx + tw], [ty - 2.6, ty + th + 2.6], color=C_RED, linestyle="--", linewidth=1.4)
    ax.text(tx, ty + th + 4.3, "Rob mize (komolec zadaj!)", fontsize=7.3, fontweight="bold", color=C_RED, ha="left")
    ax.text(tx + tw, ty + th + 4.3, "Rob mize (komolec zadaj!)", fontsize=7.3, fontweight="bold", color=C_RED, ha="right")

    # Left: 10 cups (4-3-2-1)
    draw_cup_triangle(ax, tx + 3.0, ty + th / 2.0, rows=4, radius=1.18, facing="right", color=C_RED)
    ax.text(tx + 9.8, ty - 4.4, "Možnost A: 10 kozarcev\n(trikotnik 4 – 3 – 2 – 1)", fontsize=7.5, fontweight="bold", color=C_DARK, ha="center", va="center")

    # Right: 15 cups (5-4-3-2-1)
    draw_cup_triangle(ax, tx + tw - 2.8, ty + th / 2.0, rows=5, radius=1.05, facing="left", color=C_EMBER)
    ax.text(tx + tw - 10.5, ty - 4.4, "Možnost B: 15 kozarcev\n(trikotnik 5 – 4 – 3 – 2 – 1)", fontsize=7.5, fontweight="bold", color=C_DARK, ha="center", va="center")

    # Bounce trajectory arrow
    bounce_pt = (tx + tw * 0.51, ty + th * 0.53)
    ax.add_patch(Circle(bounce_pt, 0.95, facecolor=C_EMBER, edgecolor="#FFFFFF", linewidth=1.0, zorder=5))
    a1 = FancyArrowPatch((tx + 17.5, ty + th * 0.76), bounce_pt, connectionstyle="arc3,rad=-0.18", arrowstyle="-|>,head_length=5,head_width=3", color=C_EMBER, linewidth=1.4, linestyle="--")
    a2 = FancyArrowPatch(bounce_pt, (tx + tw - 14.0, ty + th * 0.58), connectionstyle="arc3,rad=-0.22", arrowstyle="-|>,head_length=5,head_width=3", color=C_EMBER, linewidth=1.4)
    ax.add_patch(a1)
    ax.add_patch(a2)
    ax.text(tx + tw * 0.5, ty + 3.0, "Odbitek (Bounce) = 2 kozarca\n(po odboju dovoljen blok!)", fontsize=7.3, fontweight="bold", color=C_EMBER, ha="center", va="center")

    # Right inset: Cup fill level
    ax.plot([72.0, 72.0], [diag_y + 3.2, diag_y + diag_h - 5.5], color=C_BORDER, linestyle="--", linewidth=1.0)
    ax.text(83.2, diag_y + diag_h - 6.6, "Polnjenje kozarca", fontsize=8.2, fontweight="bold", color=C_MUTED, ha="center")

    cup_x, cup_y = 77.8, diag_y + 11.2
    cup_poly = Polygon([(cup_x + 1.3, cup_y), (cup_x + 9.5, cup_y), (cup_x + 10.8, cup_y + 16.5), (cup_x, cup_y + 16.5)], facecolor="#FFFFFF", edgecolor=C_DARK, linewidth=1.5)
    liq_poly = Polygon([(cup_x + 1.3, cup_y), (cup_x + 9.5, cup_y), (cup_x + 9.95, cup_y + 5.2), (cup_x + 0.85, cup_y + 5.2)], facecolor="#FDE68A", edgecolor=C_AMBER_BORDER, linewidth=1.0)
    ax.add_patch(cup_poly)
    ax.add_patch(liq_poly)
    ax.text(cup_x + 5.4, cup_y + 2.6, "1/4 – 1/3", fontsize=7.8, fontweight="bold", color=C_DARK, ha="center", va="center")
    ax.text(83.2, diag_y + 6.4, "Zadeti kozarec se\ntakoj umakne z mize", fontsize=7.3, color=C_MUTED, ha="center", va="center")

    # Rules sections
    y = draw_rule_section(
        ax,
        74.0,
        "POSTAVITEV, TRAJANJE IN METANJE",
        [
            ("Postavitev", "Vsaka ekipa ima večji trikotnik kozarcev, napolnjenih do približno 1/4 ali 1/3 — 10 kozarcev (4–3–2–1) ali 15 kozarcev (5–4–3–2–1), odvisno od velikosti mize in kozarcev."),
            ("Trajanje", "Igra se največ 6 rund na ekipo, zato tekma poteka hitro in se ne vleče v neskončnost."),
            ("Metanje", "Na potezi vsak član ekipe vrže po 1 žogico (pri neenakih ekipah imata obe ekipi enako število metov v rundi). Komolec pri metu ne sme čez rob mize."),
        ],
        accent_color=C_RED,
    )

    draw_rule_section(
        ax,
        y - 3.0,
        "POSEBNA PRAVILA IN ZMAGOVALEC",
        [
            ("Vračanje žogic (»Balls back«)", "Samo če zadenejo vsi meti ekipe v isti rundi, dobi ekipa žogice nazaj za en bonus met znotraj iste runde (največ enkrat na rundo). Ob delnih zadetkih se žogice ne vračajo."),
            ("Odbitek (Bounce)", "Žogica, ki se pred zadetkom odbije od mize, šteje za 2 kozarca (nasprotnik izbere drugi kozarec). Po odboju jo nasprotnik sme odbiti stran."),
            ("Brez preurejanja (re-rack)", "Kozarci med igro ostanejo na svojih mestih. Zadeti kozarec se takoj umakne z mize, igralci pa ga spijejo izmenično."),
            ("Zmagovalec", "Zmaga ekipa, ki prva zadene vse nasprotnikove kozarce, ali ekipa, ki ima po zaključenih 6 rundah zadetih več kozarcev. Ob izenačenju po 6. rundi se odigra največ 1 odločilna runda ali se zabeleži izenačenje."),
        ],
        accent_color=C_EMBER,
    )

    return fig


# =============================================================================
# PAGE 4: POSTAJA 3 — GASILSKO KEGLJANJE S CEVJO
# =============================================================================
def build_page_4(logo_arr):
    fig, ax = new_a4_page()
    draw_header(
        ax,
        logo_arr,
        "POSTAJA 3  •  URADNA PRAVILA IN SKICA POSTAVITVE",
        "GASILSKO KEGLJANJE S CEVJO",
        [("TOČNO 3 RUNDE", True), ("RAZDALJA 8–10 m", False), ("6 PLASTENK", False), ("STRIKE = 8 TOČK", False)],
        page_num=4,
    )

    diag_y = 77.5
    diag_h = 42.0
    ax.add_patch(
        FancyBboxPatch(
            (5.5, diag_y),
            89.0,
            diag_h,
            boxstyle="round,pad=0.35,rounding_size=1.6",
            facecolor=C_LIGHT_BG,
            edgecolor=C_BORDER,
            linewidth=1.0,
        )
    )
    ax.text(8.5, diag_y + diag_h - 3.0, "SKICA STEZE, RAZDALJE IN POSTAVITVE PLASTENK", fontsize=10.2, fontweight="bold", color=C_DARK)

    # Lane rectangle
    lane_x, lane_y, lane_w, lane_h = 16.5, diag_y + 13.0, 56.5, 17.8
    ax.add_patch(
        FancyBboxPatch(
            (lane_x, lane_y),
            lane_w,
            lane_h,
            boxstyle="round,pad=0.2,rounding_size=1.0",
            facecolor="#FFFFFF",
            edgecolor=C_BORDER,
            linewidth=1.3,
        )
    )

    # Start line
    start_x = lane_x + 4.5
    ax.plot([start_x, start_x], [lane_y - 5.2, lane_y + lane_h + 2.4], color=C_RED, linestyle="--", linewidth=1.8)
    ax.text(start_x, lane_y + lane_h + 4.1, "ŠTARTNA ČRTA", fontsize=7.8, fontweight="bold", color=C_RED, ha="center")

    # Reserve C-hose coil behind start line
    ax.add_patch(Circle((11.2, lane_y + 12.2), 2.7, facecolor=C_RED_SOFT, edgecolor=C_RED, linewidth=1.5))
    ax.add_patch(Circle((11.2, lane_y + 12.2), 1.35, facecolor="#FFFFFF", edgecolor=C_RED, linewidth=1.0))
    ax.text(11.2, lane_y + 7.2, "2. C-cev\n(pripravljena)", fontsize=6.8, fontweight="bold", color=C_MUTED, ha="center", va="center")

    # Couplings + clean callout placed neatly to the left of the start line
    mid_y = lane_y + lane_h / 2.0
    ax.add_patch(FancyBboxPatch((start_x - 1.4, mid_y - 2.0), 2.5, 4.0, boxstyle="round,pad=0.1,rounding_size=0.4", facecolor="#94A3B8", edgecolor=C_DARK, linewidth=1.2, zorder=5))
    ax.text(
        7.4,
        lane_y - 2.2,
        "Obe spojki ostaneta\ngasilcu v rokah!",
        fontsize=6.6,
        fontweight="bold",
        color=C_DARK,
        ha="left",
        va="center",
        bbox=dict(boxstyle="round,pad=0.2", facecolor="#FFFFFF", edgecolor=C_BORDER, linewidth=0.8),
    )

    # Unrolling C-hose ribbon
    ax.plot([start_x + 1.1, lane_x + 34.5], [mid_y + 0.65, mid_y + 0.65], color=C_RED, linewidth=2.4)
    ax.plot([start_x + 1.1, lane_x + 34.5], [mid_y - 0.65, mid_y - 0.65], color=C_RED, linewidth=2.4)
    ax.add_patch(Circle((lane_x + 36.2, mid_y), 2.9, facecolor=C_RED_SOFT, edgecolor=C_RED, linewidth=1.7, zorder=5))
    ax.add_patch(Circle((lane_x + 36.2, mid_y), 1.4, facecolor="#FFFFFF", edgecolor=C_RED, linewidth=1.0, zorder=5))
    ax.add_patch(
        FancyArrowPatch(
            (lane_x + 39.6, mid_y),
            (lane_x + 45.8, mid_y),
            arrowstyle="-|>,head_length=5.5,head_width=3.2",
            color=C_EMBER,
            linewidth=1.9,
        )
    )
    ax.text(lane_x + 23.0, mid_y + 4.1, "Cev se med kotaljenjem razvije po tleh", fontsize=7.4, fontweight="bold", color=C_RED, ha="center")

    # 6 bottles in 3-2-1 triangle
    pin_lead_x = lane_x + 47.6
    pin_dx = 2.9
    pin_dy = 3.3
    for col_idx, count in enumerate([1, 2, 3]):
        px = pin_lead_x + col_idx * pin_dx
        py0 = mid_y - ((count - 1) * pin_dy) / 2.0
        for k in range(count):
            py = py0 + k * pin_dy
            ax.add_patch(Circle((px, py), 1.22, facecolor=C_BLUE_BG, edgecolor=C_BLUE, linewidth=1.4, zorder=5))
            ax.add_patch(Circle((px, py), 0.4, facecolor=C_BLUE, edgecolor="none", zorder=6))
    ax.text(lane_x + lane_w, lane_y + lane_h + 3.6, "6 plastenk (trikotnik 3–2–1)", fontsize=7.6, fontweight="bold", color=C_BLUE, ha="right")

    # Distance arrow: start line to lead bottle = 8 - 10 m
    ax.plot([pin_lead_x, pin_lead_x], [lane_y - 5.2, mid_y - 1.8], color=C_RED, linestyle=":", linewidth=1.1)
    draw_dimension_arrow(ax, start_x, lane_y - 4.6, pin_lead_x, lane_y - 4.6, "8 – 10 m", color=C_RED, text_offset_y=-3.0)

    # Right inset: Bottle fill + Strike badge
    ax.plot([76.2, 76.2], [diag_y + 3.0, diag_y + diag_h - 5.5], color=C_BORDER, linestyle="--", linewidth=1.0)
    ax.text(85.3, diag_y + diag_h - 6.6, "Plastenka", fontsize=8.2, fontweight="bold", color=C_MUTED, ha="center")

    bx, by = 82.5, diag_y + 16.5
    ax.add_patch(FancyBboxPatch((bx, by), 5.6, 12.6, boxstyle="round,pad=0.1,rounding_size=0.9", facecolor="#FFFFFF", edgecolor=C_BLUE, linewidth=1.4))
    ax.add_patch(Rectangle((bx + 1.7, by + 12.6), 2.2, 2.2, facecolor="#FFFFFF", edgecolor=C_BLUE, linewidth=1.4))
    ax.add_patch(FancyBboxPatch((bx + 0.2, by + 0.2), 5.2, 3.3, boxstyle="round,pad=0.0,rounding_size=0.5", facecolor="#BFDBFE", edgecolor="none"))
    ax.text(bx + 2.8, by + 1.85, "1/4", fontsize=7.4, fontweight="bold", color=C_BLUE, ha="center", va="center")
    ax.text(85.3, diag_y + 13.0, "Voda ali pesek\nza stabilnost", fontsize=7.0, color=C_MUTED, ha="center", va="center")

    ax.add_patch(
        FancyBboxPatch(
            (78.2, diag_y + 3.0),
            14.4,
            7.2,
            boxstyle="round,pad=0.2,rounding_size=1.0",
            facecolor=C_GREEN_BG,
            edgecolor=C_GREEN,
            linewidth=1.2,
        )
    )
    ax.text(85.4, diag_y + 8.0, "STRIKE (6/6)", fontsize=7.6, fontweight="bold", color=C_GREEN, ha="center", va="center")
    ax.text(85.4, diag_y + 5.1, "6 + 2 bonus\n= 8 TOČK", fontsize=7.4, fontweight="bold", color=C_DARK, ha="center", va="center")

    # Rules sections
    y = draw_rule_section(
        ax,
        74.0,
        "POSTAVITEV, TRAJANJE IN NAČIN META",
        [
            ("Postavitev", "6 plastenk (napolnjenih z vodo ali peskom do približno 1/4, da so stabilne) v trikotniku (3–2–1) na razdalji 8 do 10 metrov od štartne črte. Na štartni črti sta pripravljeni 2 dvojno zviti C-cevi."),
            ("Trajanje", "Igra se točno 3 runde (po 1 met na ekipo v posamezni rundi — skupaj 3 meti na ekipo). Člani ekipe se pri metih izmenjujejo."),
            ("Način meta", "Gasilec na štartni črti prime dvojno zvito C-cev tako, da ima obe spojki na dnu v rokah, nato pa zviti del cevi z zamahom vrže/zaluča naprej po tleh, da se cev med kotaljenjem razvije proti plastenkam, obe spojki pa ostaneta v rokah."),
        ],
        accent_color=C_RED,
    )

    draw_rule_section(
        ax,
        y - 3.0,
        "TOČKOVANJE, HITRA MENJAVA IN ZMAGOVALEC",
        [
            ("Točkovanje", "Vsaka podrta plastenka prinese 1 točko. Strike (vseh 6 podrtih z enim metom) prinese 6 točk + 2 bonus točki = skupaj 8 točk za to rundo."),
            ("Potek in hitra menjava", "Ekipi se izmenjujeta po vsaki rundi (1. runda: Ekipa A nato Ekipa B; 2. runda: Ekipa A nato Ekipa B itd.). Po metu en član pobere plastenke, drugi pa navije uporabljeno C-cev, medtem ko naslednji igralec že meče z drugo pripravljeno cevjo."),
            ("Zmagovalec", "Zmaga ekipa z višjim skupnim seštevkom točk po 3 rundah. Ob izenačenju vsaka ekipa izvede še največ 1 odločilno rundo (izberejo enega člana, ki vrže) ali pa se zabeleži izenačenje."),
        ],
        accent_color=C_GREEN,
    )

    return fig


def main():
    os.makedirs(os.path.dirname(OUT_PDF), exist_ok=True)
    logo_arr = load_logo()

    builders = [build_page_1, build_page_2, build_page_3, build_page_4]
    with PdfPages(OUT_PDF) as pdf:
        for idx, fn in enumerate(builders, start=1):
            fig = fn(logo_arr)
            pdf.savefig(fig, dpi=200)
            if PREVIEW_DIR:
                os.makedirs(PREVIEW_DIR, exist_ok=True)
                fig.savefig(os.path.join(PREVIEW_DIR, f"page_{idx}.png"), dpi=140)
            plt.close(fig)

        meta = pdf.infodict()
        meta["Title"] = "Zaključek operative 2026 — Pravila iger (PGD Trebija)"
        meta["Author"] = "PGD Trebija"
        meta["Subject"] = "Pravila in skice postavitev za Cornhole, Beer Pong in Gasilsko kegljanje s cevjo"

    print(f"Generated {OUT_PDF} ({os.path.getsize(OUT_PDF)} bytes)")


if __name__ == "__main__":
    main()
