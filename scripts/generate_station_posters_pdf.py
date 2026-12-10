"""
Generate a separate 4-page A4 PDF with gameplay-only station posters for players
(designed to be printed and taped right next to each game station — no pre-tournament
setup instructions, distances, or equipment prep).

Output: public/pravila-za-postaje-pgd-trebija.pdf
"""

import os
import textwrap
import numpy as np
from PIL import Image
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.backends.backend_pdf import PdfPages
from matplotlib.patches import Circle, FancyArrowPatch, FancyBboxPatch, Rectangle

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOGO_PATH = os.path.join(ROOT, "src", "assets", "favicon.png")
OUT_PDF = os.path.join(ROOT, "public", "pravila-za-postaje-pgd-trebija.pdf")
PREVIEW_DIR = os.environ.get("POSTER_PREVIEW_DIR", "")

# A4 portrait in inches
A4_W, A4_H = 8.27, 11.69

# High-contrast print palette (readable in color and grayscale from standing distance)
C_RED = "#C81E1E"
C_RED_SOFT = "#FEF2F2"
C_EMBER = "#EA580C"
C_EMBER_SOFT = "#FFF7ED"
C_AMBER_BG = "#FFFBEB"
C_AMBER_BORDER = "#D97706"
C_DARK = "#111827"
C_TEXT = "#1F2937"
C_MUTED = "#4B5563"
C_BORDER = "#CBD5E1"
C_LIGHT_BG = "#F8FAFC"
C_GREEN = "#15803D"
C_GREEN_BG = "#F0FDF4"
C_BLUE = "#1D4ED8"
C_BLUE_BG = "#EFF6FF"
C_SLATE = "#475569"
C_SLATE_BG = "#F1F5F9"

plt.rcParams["font.family"] = "DejaVu Sans"
plt.rcParams["pdf.fonttype"] = 42  # Embed TrueType fonts cleanly (č, š, ž)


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


def draw_poster_header(ax, logo_arr, station_label, title, badges, accent_color):
    # Thick top bar in station accent color
    ax.add_patch(Rectangle((0, 138.4), 100, 3.0, facecolor=accent_color, edgecolor="none"))

    # Header card (y: 119.8 .. 136.4)
    ax.add_patch(
        FancyBboxPatch(
            (4.8, 119.8),
            90.4,
            16.6,
            boxstyle="round,pad=0.45,rounding_size=2.0",
            facecolor=C_LIGHT_BG,
            edgecolor=C_BORDER,
            linewidth=1.1,
        )
    )
    ax.add_patch(
        FancyBboxPatch(
            (4.8, 119.8),
            1.7,
            16.6,
            boxstyle="round,pad=0.0,rounding_size=0.75",
            facecolor=accent_color,
            edgecolor="none",
        )
    )

    # Official PGD Trebija emblem
    if logo_arr is not None:
        ax.imshow(logo_arr, extent=(7.6, 20.0, 121.9, 134.3), zorder=5)

    # Eyebrow
    ax.text(
        22.4,
        133.4,
        f"{station_label}  •  PRAVILA ZA IGRALCE",
        fontsize=9.2,
        fontweight="bold",
        color=accent_color,
        va="center",
    )

    # Big game title
    title_fs = 20.0 if len(title) <= 18 else 17.4
    ax.text(
        22.4,
        128.0,
        title,
        fontsize=title_fs,
        fontweight="bold",
        color=C_DARK,
        va="center",
    )

    # Measured pill badges
    fig = ax.figure
    fig.canvas.draw()
    renderer = fig.canvas.get_renderer()
    inv = ax.transData.inverted()

    bx = 22.4
    for badge_text, is_filled in badges:
        bg = accent_color if is_filled else "#FFFFFF"
        fg = "#FFFFFF" if is_filled else C_DARK
        ec = accent_color if is_filled else C_BORDER

        tmp = ax.text(bx, 122.4, badge_text, fontsize=8.1, fontweight="bold", alpha=0)
        bb = tmp.get_window_extent(renderer=renderer)
        tmp.remove()
        p0 = inv.transform((bb.x0, bb.y0))
        p1 = inv.transform((bb.x1, bb.y1))
        bw = (p1[0] - p0[0]) + 3.2

        ax.add_patch(
            FancyBboxPatch(
                (bx, 121.0),
                bw,
                3.2,
                boxstyle="round,pad=0.2,rounding_size=1.2",
                facecolor=bg,
                edgecolor=ec,
                linewidth=1.0,
            )
        )
        ax.text(
            bx + bw / 2.0,
            122.6,
            badge_text,
            fontsize=8.1,
            fontweight="bold",
            color=fg,
            ha="center",
            va="center",
        )
        bx += bw + 1.6

    # Standalone station footer
    ax.plot([4.8, 95.2], [7.4, 7.4], color=C_BORDER, linewidth=0.9)
    ax.text(
        4.8,
        4.6,
        "PGD Trebija  •  Zaključek operative 2026  •  Pravila na postaji",
        fontsize=8.1,
        color=C_MUTED,
        va="center",
    )
    ax.text(
        95.2,
        4.6,
        station_label,
        fontsize=8.4,
        fontweight="bold",
        color=accent_color,
        ha="right",
        va="center",
    )


def draw_score_cards(ax, y_top, cards, height=17.4):
    """
    Draw 3 or 4 bold, glanceable scoring/key-fact cards across the width.
    """
    n = len(cards)
    gap = 2.2
    total_w = 90.4
    card_w = (total_w - gap * (n - 1)) / n
    y_bot = y_top - height

    for idx, c in enumerate(cards):
        cx = 4.8 + idx * (card_w + gap)
        color = c["color"]
        bg = c["bg"]

        ax.add_patch(
            FancyBboxPatch(
                (cx, y_bot),
                card_w,
                height,
                boxstyle="round,pad=0.35,rounding_size=1.7",
                facecolor=bg,
                edgecolor=color,
                linewidth=1.4,
            )
        )
        # Top colored strip
        ax.add_patch(
            FancyBboxPatch(
                (cx, y_top - 2.1),
                card_w,
                2.1,
                boxstyle="round,pad=0.0,rounding_size=0.85",
                facecolor=color,
                edgecolor="none",
            )
        )

        val_fs = c.get("value_fs", 19.0 if n == 3 else 17.0)
        ax.text(
            cx + card_w / 2.0,
            y_top - 6.6,
            c["value"],
            fontsize=val_fs,
            fontweight="bold",
            color=color,
            ha="center",
            va="center",
        )
        ax.text(
            cx + card_w / 2.0,
            y_top - 10.9,
            c["title"],
            fontsize=9.5 if n == 3 else 8.7,
            fontweight="bold",
            color=C_DARK,
            ha="center",
            va="center",
        )
        if c.get("note"):
            ax.text(
                cx + card_w / 2.0,
                y_bot + 2.8,
                c["note"],
                fontsize=7.8 if n == 3 else 7.3,
                color=C_MUTED,
                ha="center",
                va="center",
                linespacing=1.22,
            )

    return y_bot


def draw_numbered_rules(ax, y_top, heading, steps, accent_color, font_size=9.6, wrap_width=82):
    """
    Draw a big, easy-to-read numbered rules section with circular step numbers
    and bold step titles. Returns y_bot.
    """
    line_h = 2.55
    title_line_h = 2.65
    step_gap = 1.9

    wrapped_steps = []
    content_h = 0.0
    for idx, (step_title, step_body) in enumerate(steps):
        lines = textwrap.wrap(step_body, width=wrap_width)
        wrapped_steps.append((idx + 1, step_title, lines))
        content_h += title_line_h + len(lines) * line_h
        if idx < len(steps) - 1:
            content_h += step_gap

    box_h = 7.6 + content_h + 1.8
    y_bot = y_top - box_h

    # Outer card
    ax.add_patch(
        FancyBboxPatch(
            (4.8, y_bot),
            90.4,
            box_h,
            boxstyle="round,pad=0.35,rounding_size=1.8",
            facecolor="#FFFFFF",
            edgecolor=C_BORDER,
            linewidth=1.1,
        )
    )
    ax.add_patch(
        FancyBboxPatch(
            (4.8, y_bot),
            1.6,
            box_h,
            boxstyle="round,pad=0.0,rounding_size=0.7",
            facecolor=accent_color,
            edgecolor="none",
        )
    )

    # Section title
    ax.text(
        8.6,
        y_top - 3.3,
        heading,
        fontsize=11.6,
        fontweight="bold",
        color=C_DARK,
        va="center",
    )
    ax.plot([8.6, 92.6], [y_top - 5.6, y_top - 5.6], color=C_BORDER, linewidth=0.8)

    cy = y_top - 8.5
    for num, step_title, lines in wrapped_steps:
        ax.add_patch(Circle((10.4, cy - 0.1), 1.9, facecolor=accent_color, edgecolor="none"))
        ax.text(
            10.4,
            cy - 0.15,
            str(num),
            fontsize=9.8,
            fontweight="bold",
            color="#FFFFFF",
            ha="center",
            va="center",
        )

        ax.text(
            13.9,
            cy,
            step_title,
            fontsize=font_size + 0.5,
            fontweight="bold",
            color=C_DARK,
            va="center",
        )
        cy -= title_line_h

        for line in lines:
            ax.text(
                13.9,
                cy,
                line,
                fontsize=font_size,
                color=C_TEXT,
                va="center",
            )
            cy -= line_h

        cy -= step_gap

    return y_bot


def draw_winner_banner(ax, y_bot, text, accent_color, soft_bg, wrap_width=82):
    """Draw a high-visibility Winner & Tie-breaker banner with exact auto-sized height."""
    lines = textwrap.wrap(text, width=wrap_width)
    line_h = 2.65
    height = 6.4 + len(lines) * line_h + 1.8

    ax.add_patch(
        FancyBboxPatch(
            (4.8, y_bot),
            90.4,
            height,
            boxstyle="round,pad=0.35,rounding_size=1.8",
            facecolor=soft_bg,
            edgecolor=accent_color,
            linewidth=1.6,
        )
    )
    ax.add_patch(
        FancyBboxPatch(
            (4.8, y_bot),
            1.8,
            height,
            boxstyle="round,pad=0.0,rounding_size=0.8",
            facecolor=accent_color,
            edgecolor="none",
        )
    )

    ax.text(
        8.6,
        y_bot + height - 3.1,
        "ZMAGOVALEC IN IZENAČENJE",
        fontsize=10.4,
        fontweight="bold",
        color=accent_color,
        va="center",
    )

    cy = y_bot + height - 6.3
    for line in lines:
        ax.text(
            8.6,
            cy,
            line,
            fontsize=9.5,
            fontweight="bold",
            color=C_DARK,
            va="center",
        )
        cy -= line_h

    return y_bot + height


# =============================================================================
# POSTER 1: CORNHOLE (ŠTRBUNK)
# =============================================================================
def build_poster_1(logo_arr):
    fig, ax = new_a4_page()
    draw_poster_header(
        ax,
        logo_arr,
        "POSTAJA 1",
        "CORNHOLE (ŠTRBUNK)",
        [("TOČNO 6 RUND", True), ("IZMENIČNO METANJE", False), ("VSE TOČKE SE SEŠTEVAJO", False)],
        accent_color=C_RED,
    )

    y = draw_score_cards(
        ax,
        116.8,
        [
            {
                "value": "3 TOČKE",
                "title": "Vrečka v luknji",
                "note": "Velja tudi po potisku ali odboju",
                "color": C_RED,
                "bg": C_RED_SOFT,
            },
            {
                "value": "1 TOČKA",
                "title": "Vrečka na deski",
                "note": "Ne sme se dotikati tal",
                "color": C_AMBER_BORDER,
                "bg": C_AMBER_BG,
            },
            {
                "value": "0 TOČK",
                "title": "Vrečka na tleh",
                "note": "Brez odštevanja med ekipama",
                "color": C_SLATE,
                "bg": C_SLATE_BG,
            },
        ],
    )

    y_rules_bot = draw_numbered_rules(
        ax,
        y - 2.8,
        "KAKO SE IGRA",
        [
            (
                "Trajanje in število vrečk",
                "Igra se točno 6 rund brez merjenja časa. Vsak član ekipe vrže po 1 vrečko na rundo — če imata ekipi različno število članov, imata v rundi vseeno enako število vrečk (manjša ekipa se pri dodatnem metu izmenjuje).",
            ),
            (
                "Metanje z iste strani (A – B – A – B …)",
                "V posamezni rundi obe ekipi stojita na isti strani in izmenično mečeta na isto nasprotno desko (1. član Ekipe A, 1. član Ekipe B, 2. član Ekipe A …).",
            ),
            (
                "Menjava strani po vsaki rundi",
                "Ko so vržene vse vrečke v rundi, seštejte točke. V naslednji rundi se ekipi prestavita na nasprotno desko in mečeta nazaj proti originalni deski.",
            ),
            (
                "Pravilo prestopa in točkovanje",
                "Pri metu vedno stoj za sprednjim robom svoje deske. Vse osvojene točke obeh ekip se sproti seštevajo (brez medsebojnega odštevanja). Velja tudi vrečka, ki se prej odbije od tal in ostane na deski ali pade v luknjo.",
            ),
        ],
        accent_color=C_RED,
        font_size=9.6,
        wrap_width=82,
    )

    win_top = draw_winner_banner(
        ax,
        y_bot=9.8,
        text="Zmaga ekipa z višjim skupnim seštevkom točk po 6 rundah. Ob izenačenju po 6. rundi se odigra največ 1 odločilna runda (enako število vrečk na ekipo) ali pa se zabeleži izenačenje.",
        accent_color=C_RED,
        soft_bg=C_RED_SOFT,
    )

    # Gameplay-only visual reminder box cleanly centered between rules card and winner banner
    box_top = y_rules_bot - 2.8
    box_bot = win_top + 2.8
    box_h = box_top - box_bot
    ax.add_patch(
        FancyBboxPatch(
            (4.8, box_bot),
            90.4,
            box_h,
            boxstyle="round,pad=0.35,rounding_size=1.8",
            facecolor=C_LIGHT_BG,
            edgecolor=C_BORDER,
            linewidth=1.1,
        )
    )
    ax.text(8.2, box_top - 3.0, "POTEK RUND NA KRATKO", fontsize=9.8, fontweight="bold", color=C_DARK, va="center")

    card_h = min(10.0, box_h - 6.8)
    mid_y = box_bot + (box_h - 4.6) / 2.0

    # Left pill: Odd rounds
    ax.add_patch(
        FancyBboxPatch(
            (8.0, mid_y - card_h / 2.0),
            36.8,
            card_h,
            boxstyle="round,pad=0.2,rounding_size=1.3",
            facecolor="#FFFFFF",
            edgecolor=C_RED,
            linewidth=1.3,
        )
    )
    ax.text(26.4, mid_y + 1.8, "1., 3., 5. RUNDA", fontsize=9.2, fontweight="bold", color=C_RED, ha="center", va="center")
    ax.text(26.4, mid_y - 1.6, "Obe ekipi z iste strani (A → B → A → B …)", fontsize=8.2, color=C_TEXT, ha="center", va="center")

    # Center switch arrows
    ax.add_patch(
        FancyArrowPatch(
            (45.8, mid_y + 1.3),
            (54.2, mid_y + 1.3),
            arrowstyle="-|>,head_length=5,head_width=3",
            color=C_EMBER,
            linewidth=1.8,
        )
    )
    ax.add_patch(
        FancyArrowPatch(
            (54.2, mid_y - 1.3),
            (45.8, mid_y - 1.3),
            arrowstyle="-|>,head_length=5,head_width=3",
            color=C_EMBER,
            linewidth=1.8,
        )
    )
    ax.text(50.0, mid_y - 3.6, "MENJAVA", fontsize=7.3, fontweight="bold", color=C_EMBER, ha="center", va="center")

    # Right pill: Even rounds
    ax.add_patch(
        FancyBboxPatch(
            (55.2, mid_y - card_h / 2.0),
            36.8,
            card_h,
            boxstyle="round,pad=0.2,rounding_size=1.3",
            facecolor="#FFFFFF",
            edgecolor=C_EMBER,
            linewidth=1.3,
        )
    )
    ax.text(73.6, mid_y + 1.8, "2., 4., 6. RUNDA", fontsize=9.2, fontweight="bold", color=C_EMBER, ha="center", va="center")
    ax.text(73.6, mid_y - 1.6, "Z nasprotne deske nazaj (A → B → A → B …)", fontsize=8.2, color=C_TEXT, ha="center", va="center")

    return fig


# =============================================================================
# POSTER 2: BEER PONG
# =============================================================================
def build_poster_2(logo_arr):
    fig, ax = new_a4_page()
    draw_poster_header(
        ax,
        logo_arr,
        "POSTAJA 2",
        "BEER PONG",
        [("NAJVEČ 6 RUND", True), ("MAKS. 1 ODBOJ", False), ("BREZ RE-RACK", False)],
        accent_color=C_EMBER,
    )

    y = draw_score_cards(
        ax,
        116.8,
        [
            {
                "value": "1 KOZAREC",
                "title": "Naravnost ali 1 odboj",
                "note": "Brez blokiranja nasprotnika!",
                "color": C_EMBER,
                "bg": C_EMBER_SOFT,
            },
            {
                "value": "0 TOČK",
                "title": "2 ali več odbojev",
                "note": "Kozarec ostane na mizi",
                "color": C_RED,
                "bg": C_RED_SOFT,
            },
            {
                "value": "BALLS BACK",
                "title": "Vsi meti v rundi zadeti",
                "note": "+1 bonus met (maks. 1× / rundo)",
                "color": C_GREEN,
                "bg": C_GREEN_BG,
                "value_fs": 16.2,
            },
        ],
    )

    y_rules_bot = draw_numbered_rules(
        ax,
        y - 2.8,
        "KAKO SE IGRA",
        [
            (
                "Trajanje in pravilo komolca",
                "Igra se največ 6 rund na ekipo. Vsak član vrže po 1 žogico na rundo (pri neenakih ekipah imata obe ekipi enako število metov). Komolec ne sme čez rob mize.",
            ),
            (
                "Način meta (največ 1 odboj)",
                "Sam se odloči, ali vržeš naravnost ali z odbojem od mize — zadetek vedno šteje 1 kozarec, blokiranje ni dovoljeno. Dovoljen je največ 1 odboj; pri več odbojih se šteje 0 točk in kozarec ostane.",
            ),
            (
                "Vračanje žogic (»Balls back«)",
                "Samo če zadenejo vsi meti ekipe v isti rundi, dobi ekipa žogice nazaj za 1 bonus met v isti rundi (največ enkrat na rundo). Ob delnih zadetkih se žogice ne vračajo.",
            ),
            (
                "Brez preurejanja (re-rack) in praznjenje",
                "Kozarci med igro ostanejo na svojih mestih. Zadeti kozarec se takoj umakne z mize, igralci pa ga spijejo izmenično.",
            ),
        ],
        accent_color=C_EMBER,
        font_size=9.6,
        wrap_width=84,
    )

    win_top = draw_winner_banner(
        ax,
        y_bot=9.8,
        text="Zmaga ekipa, ki prva zadene vse nasprotnikove kozarce, ali ekipa z več zadetimi kozarci po 6 rundah. Ob izenačenju po 6. rundi se odigra največ 1 odločilna runda ali pa se zabeleži izenačenje.",
        accent_color=C_EMBER,
        soft_bg=C_EMBER_SOFT,
    )

    # Gameplay-only visual reminder: 1 bounce OK vs 2+ bounces = 0
    box_top = y_rules_bot - 2.8
    box_bot = win_top + 2.8
    box_h = box_top - box_bot
    ax.add_patch(
        FancyBboxPatch(
            (4.8, box_bot),
            90.4,
            box_h,
            boxstyle="round,pad=0.35,rounding_size=1.8",
            facecolor=C_LIGHT_BG,
            edgecolor=C_BORDER,
            linewidth=1.1,
        )
    )
    ax.text(8.2, box_top - 3.0, "PRAVILO ODBOJA NA KRATKO", fontsize=9.8, fontweight="bold", color=C_DARK, va="center")
    card_h = min(10.4, box_h - 6.8)
    mid_y = box_bot + (box_h - 4.6) / 2.0

    # Left: Valid (0 or 1 bounce)
    ax.add_patch(
        FancyBboxPatch(
            (7.6, mid_y - card_h / 2.0),
            40.8,
            card_h,
            boxstyle="round,pad=0.2,rounding_size=1.3",
            facecolor=C_GREEN_BG,
            edgecolor=C_GREEN,
            linewidth=1.3,
        )
    )
    ax.text(28.0, mid_y + 2.0, "✓  VELJAVEN ZADETEK = 1 KOZAREC", fontsize=9.0, fontweight="bold", color=C_GREEN, ha="center", va="center")
    ax.text(28.0, mid_y - 1.6, "Naravnost po zraku ali natanko 1 odboj od mize\n(nasprotnik žogice ne sme blokirati)", fontsize=8.0, color=C_TEXT, ha="center", va="center", linespacing=1.25)

    # Right: Invalid (2+ bounces)
    ax.add_patch(
        FancyBboxPatch(
            (51.6, mid_y - card_h / 2.0),
            40.8,
            card_h,
            boxstyle="round,pad=0.2,rounding_size=1.3",
            facecolor=C_RED_SOFT,
            edgecolor=C_RED,
            linewidth=1.3,
        )
    )
    ax.text(72.0, mid_y + 2.0, "✕  NEVELJAVEN MET = 0 TOČK", fontsize=9.0, fontweight="bold", color=C_RED, ha="center", va="center")
    ax.text(72.0, mid_y - 1.6, "2 ali več odbojev od mize (tudi če pade v kozarec)\n→ kozarec ostane na mizi!", fontsize=8.0, color=C_TEXT, ha="center", va="center", linespacing=1.25)

    return fig


# =============================================================================
# POSTER 3: GASILSKO KEGLJANJE S CEVJO
# =============================================================================
def build_poster_3(logo_arr):
    fig, ax = new_a4_page()
    draw_poster_header(
        ax,
        logo_arr,
        "POSTAJA 3",
        "GASILSKO KEGLJANJE S CEVJO",
        [("TOČNO 3 RUNDE", True), ("STRIKE = 8 TOČK", False), ("OBE SPOJKI V ROKAH", False)],
        accent_color=C_GREEN,
    )

    y = draw_score_cards(
        ax,
        116.8,
        [
            {
                "value": "1 TOČKA",
                "title": "Vsaka podrta plastenka",
                "note": "Točke vseh 3 rund se seštevajo",
                "color": C_BLUE,
                "bg": C_BLUE_BG,
            },
            {
                "value": "8 TOČK",
                "title": "STRIKE (vseh 6 / 6)",
                "note": "6 točk + 2 bonus točki!",
                "color": C_GREEN,
                "bg": C_GREEN_BG,
            },
            {
                "value": "3 RUNDE",
                "title": "1 met na ekipo / rundo",
                "note": "Skupaj 3 meti na ekipo",
                "color": C_RED,
                "bg": C_RED_SOFT,
            },
        ],
    )

    y_rules_bot = draw_numbered_rules(
        ax,
        y - 2.8,
        "KAKO SE IGRA",
        [
            (
                "Trajanje in menjava metalcev",
                "Igra se točno 3 runde brez merjenja časa. V vsaki rundi vrže po 1 član iz vsake ekipe (skupaj 3 meti na ekipo), člani pa se pri metih izmenjujejo.",
            ),
            (
                "Pravilen met dvojno zvite C-cevi",
                "Na štartni črti primi dvojno zvito C-cev tako, da imaš obe spojki na dnu v rokah. Zviti del cevi z zamahom zalučaj naprej po tleh, da se cev med kotaljenjem razvije proti plastenkam — obe spojki morata ves čas ostati v rokah!",
            ),
            (
                "Vrstni red metov",
                "Ekipi se izmenjujeta po vsaki rundi (1. runda: Ekipa A nato Ekipa B; 2. runda: Ekipa A nato Ekipa B; 3. runda: Ekipa A nato Ekipa B).",
            ),
            (
                "Hitra menjava med meti",
                "Takoj po metu en član pobere podrte plastenke, drugi pa navije uporabljeno C-cev, medtem ko naslednji tekmovalec že meče z drugo pripravljeno cevjo.",
            ),
        ],
        accent_color=C_GREEN,
        font_size=9.6,
        wrap_width=82,
    )

    win_top = draw_winner_banner(
        ax,
        y_bot=9.8,
        text="Zmaga ekipa z višjim skupnim seštevkom točk po 3 rundah. Ob izenačenju po 3. rundi vsaka ekipa izvede še največ 1 odločilno rundo (izberejo enega člana, ki vrže) ali pa se zabeleži izenačenje.",
        accent_color=C_GREEN,
        soft_bg=C_GREEN_BG,
    )

    # Gameplay-only visual reminder: hose unroll + fast rotation
    box_top = y_rules_bot - 2.8
    box_bot = win_top + 2.8
    box_h = box_top - box_bot
    ax.add_patch(
        FancyBboxPatch(
            (4.8, box_bot),
            90.4,
            box_h,
            boxstyle="round,pad=0.35,rounding_size=1.8",
            facecolor=C_LIGHT_BG,
            edgecolor=C_BORDER,
            linewidth=1.1,
        )
    )
    ax.text(8.2, box_top - 3.0, "OPOMNIK MED IGRO", fontsize=9.8, fontweight="bold", color=C_DARK, va="center")

    card_h = min(10.6, box_h - 6.8)
    mid_y = box_bot + (box_h - 4.6) / 2.0

    # Left card: Keep couplings in hands
    ax.add_patch(
        FancyBboxPatch(
            (8.0, mid_y - card_h / 2.0),
            40.6,
            card_h,
            boxstyle="round,pad=0.2,rounding_size=1.3",
            facecolor="#FFFFFF",
            edgecolor=C_RED,
            linewidth=1.3,
        )
    )
    # Mini hose icon inside left card
    ax.add_patch(FancyBboxPatch((10.0, mid_y - 1.6), 2.3, 3.2, boxstyle="round,pad=0.08,rounding_size=0.3", facecolor="#94A3B8", edgecolor=C_DARK, linewidth=1.1))
    ax.plot([12.4, 21.6], [mid_y + 0.45, mid_y + 0.45], color=C_RED, linewidth=2.1)
    ax.plot([12.4, 21.6], [mid_y - 0.45, mid_y - 0.45], color=C_RED, linewidth=2.1)
    ax.add_patch(Circle((23.1, mid_y), 2.0, facecolor=C_RED_SOFT, edgecolor=C_RED, linewidth=1.5))
    ax.add_patch(Circle((23.1, mid_y), 0.9, facecolor="#FFFFFF", edgecolor=C_RED, linewidth=0.9))
    ax.text(26.8, mid_y + 1.8, "OBE SPOJKI V ROKAH!", fontsize=8.9, fontweight="bold", color=C_RED, ha="left", va="center")
    ax.text(26.8, mid_y - 1.6, "Cev se med kotaljenjem\nrazvije proti plastenkam", fontsize=7.9, color=C_TEXT, ha="left", va="center", linespacing=1.22)

    # Right card: Fast rotation
    ax.add_patch(
        FancyBboxPatch(
            (51.4, mid_y - card_h / 2.0),
            40.6,
            card_h,
            boxstyle="round,pad=0.2,rounding_size=1.3",
            facecolor=C_GREEN_BG,
            edgecolor=C_GREEN,
            linewidth=1.3,
        )
    )
    ax.text(71.7, mid_y + 1.9, "HITRA MENJAVA BREZ ČAKANJA", fontsize=8.9, fontweight="bold", color=C_GREEN, ha="center", va="center")
    ax.text(71.7, mid_y - 1.6, "1 član pobere plastenke  •  1 član navije cev\nNaslednji igralec že meče z 2. cevjo!", fontsize=8.0, color=C_TEXT, ha="center", va="center", linespacing=1.25)

    return fig


# =============================================================================
# POSTER 4: METANJE REŠEVALNE VRVI
# =============================================================================
def build_poster_4(logo_arr):
    fig, ax = new_a4_page()
    draw_poster_header(
        ax,
        logo_arr,
        "POSTAJA 4",
        "METANJE REŠEVALNE VRVI",
        [("TOČNO 3 RUNDE", True), ("CENTER = 5 (+1 BONUS)", False), ("KONEC VRVI NA ŠTARTU", False)],
        accent_color=C_BLUE,
    )

    y = draw_score_cards(
        ax,
        116.8,
        [
            {
                "value": "5 (+1)",
                "title": "Center tarče",
                "note": "Točen center = 6 točk!",
                "color": C_RED,
                "bg": C_RED_SOFT,
            },
            {
                "value": "3 TOČKE",
                "title": "Srednji krog",
                "note": "Srednja cona tarče",
                "color": C_EMBER,
                "bg": C_AMBER_BG,
            },
            {
                "value": "1 TOČKA",
                "title": "Zunanji krog",
                "note": "Zunanja cona tarče",
                "color": C_BLUE,
                "bg": C_BLUE_BG,
            },
            {
                "value": "0 TOČK",
                "title": "Izven tarče",
                "note": "Zgrešen met",
                "color": C_SLATE,
                "bg": C_SLATE_BG,
            },
        ],
    )

    y_rules_bot = draw_numbered_rules(
        ax,
        y - 2.8,
        "KAKO SE IGRA",
        [
            (
                "Trajanje (3 runde)",
                "Igra se točno 3 runde brez merjenja časa. V vsaki rundi ima vsak član ekipe po 1 met — če imata ekipi različno število članov, imata v rundi enako število metov (manjša ekipa se pri dodatnem metu izmenjuje).",
            ),
            (
                "Pravilen met reševalne vrvi",
                "Na štartni črti zalučaj reševalno vrv v vreči (metalko) proti tarči na tleh. Konec vrvi moraš ves čas obdržati v roki na štartu!",
            ),
            (
                "Točkovanje in bonus za točen center",
                "Vse točke ekipe se sproti seštevajo: center prinese 5 točk, srednji krog 3 točke, zunanji krog 1 točko, met izven tarče 0 točk. Če metalka zadene točno središče (center), ekipa dobi še +1 bonus točko (skupaj 6 točk).",
            ),
            (
                "Hitra menjava",
                "Po vsakem metu potegni vrv nazaj in jo hitro pospravi/stlači v vrečo (ali pa uporabi drugo že pripravljeno vrečo) za naslednjega tekmovalca.",
            ),
        ],
        accent_color=C_BLUE,
        font_size=9.6,
        wrap_width=82,
    )

    win_top = draw_winner_banner(
        ax,
        y_bot=9.8,
        text="Zmaga ekipa z višjim skupnim seštevkom točk po 3 rundah. Ob izenačenju po 3. rundi vsaka ekipa odigra največ 1 odločilno rundo (izberejo enega člana, ki vrže) ali pa se zabeleži izenačenje.",
        accent_color=C_BLUE,
        soft_bg=C_BLUE_BG,
    )

    # Gameplay-only visual reminder: Concentric scoring target (no setup measurements!) + rope reminder
    box_top = y_rules_bot - 2.8
    box_bot = win_top + 2.8
    box_h = box_top - box_bot
    ax.add_patch(
        FancyBboxPatch(
            (4.8, box_bot),
            90.4,
            box_h,
            boxstyle="round,pad=0.35,rounding_size=1.8",
            facecolor=C_LIGHT_BG,
            edgecolor=C_BORDER,
            linewidth=1.1,
        )
    )
    mid_y = box_bot + box_h / 2.0

    # Left: Concentric target graphic (pure scoring reference, zero setup distances)
    tcx, tcy = 21.0, mid_y
    r_outer = min(box_h * 0.42, 7.6)
    ax.add_patch(Circle((tcx, tcy), r_outer, facecolor=C_BLUE_BG, edgecolor=C_BLUE, linewidth=1.4))
    ax.add_patch(Circle((tcx, tcy), r_outer * 0.66, facecolor=C_AMBER_BG, edgecolor=C_EMBER, linewidth=1.3))
    ax.add_patch(Circle((tcx, tcy), r_outer * 0.34, facecolor=C_RED_SOFT, edgecolor=C_RED, linewidth=1.5))
    ax.text(tcx, tcy, "5+1", fontsize=7.6, fontweight="bold", color=C_RED, ha="center", va="center")
    ax.text(tcx, tcy + r_outer * 0.49, "3 t.", fontsize=7.2, fontweight="bold", color=C_EMBER, ha="center", va="center")
    ax.text(tcx, tcy + r_outer * 0.81, "1 t.", fontsize=7.2, fontweight="bold", color=C_BLUE, ha="center", va="center")

    # Right: Key gameplay callouts cleanly framed
    card_h = min(13.2, box_h - 3.6)
    ax.add_patch(
        FancyBboxPatch(
            (35.0, mid_y - card_h / 2.0),
            57.0,
            card_h,
            boxstyle="round,pad=0.2,rounding_size=1.3",
            facecolor="#FFFFFF",
            edgecolor=C_BLUE,
            linewidth=1.3,
        )
    )
    ax.text(38.2, mid_y + 3.4, "OPOMNIK PRI METU", fontsize=9.4, fontweight="bold", color=C_BLUE, va="center")
    ax.text(38.2, mid_y + 0.1, "•  Konec vrvi ves čas obdrži v roki na štartni črti!", fontsize=8.8, fontweight="bold", color=C_DARK, va="center")
    ax.text(38.2, mid_y - 3.1, "•  Točen zadetek centra prinese skupaj 6 točk (5 + 1 bonus).", fontsize=8.6, color=C_TEXT, va="center")

    return fig


def main():
    os.makedirs(os.path.dirname(OUT_PDF), exist_ok=True)
    logo_arr = load_logo()

    builders = [build_poster_1, build_poster_2, build_poster_3, build_poster_4]
    with PdfPages(OUT_PDF) as pdf:
        for idx, fn in enumerate(builders, start=1):
            fig = fn(logo_arr)
            pdf.savefig(fig, dpi=200)
            if PREVIEW_DIR:
                os.makedirs(PREVIEW_DIR, exist_ok=True)
                fig.savefig(os.path.join(PREVIEW_DIR, f"poster_{idx}.png"), dpi=140)
            plt.close(fig)

        meta = pdf.infodict()
        meta["Title"] = "Zaključek operative 2026 — Pravila za postaje (PGD Trebija)"
        meta["Author"] = "PGD Trebija"
        meta["Subject"] = "Kratki plakati s pravili za igralce na posameznih postajah (brez navodil za postavitev)"

    print(f"Generated {OUT_PDF} ({os.path.getsize(OUT_PDF)} bytes)")


if __name__ == "__main__":
    main()
