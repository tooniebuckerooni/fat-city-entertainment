# Builds downloads/new-years-eve-night-host-kit.pdf, the free NYE Music Bingo
# and Trivia Night (Dec 2026). Reads the two published season rounds and
# songs.json, so the PDF and the site never disagree. No em-dashes: customer copy.
#   python3 _content/nye-night/make_host_kit.py
import json, os
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
GOLD = colors.HexColor("#99790a"); DARK = colors.HexColor("#24242a"); LIGHT = colors.HexColor("#f7f7f5")
SITE = "fatcityentertainment.com"

ss = getSampleStyleSheet()
H1 = ParagraphStyle("H1", parent=ss["Title"], textColor=DARK, fontSize=26, leading=30)
H2 = ParagraphStyle("H2", parent=ss["Heading2"], textColor=GOLD, fontSize=16, spaceBefore=10)
P = ParagraphStyle("P", parent=ss["BodyText"], fontSize=11, leading=15)
SMALL = ParagraphStyle("S", parent=P, fontSize=9, textColor=colors.HexColor("#666666"))

def rnd(slug):
    return json.load(open(os.path.join(REPO, "_content/season-rounds", slug + ".json")))["round"]
songs = json.load(open(os.path.join(REPO, "_content/nye-night/songs.json")))

def table(rows, widths, header=True):
    t = Table(rows, colWidths=widths)
    st = [("FONT", (0, 0), (-1, -1), "Helvetica", 10), ("VALIGN", (0, 0), (-1, -1), "TOP"),
          ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT]),
          ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#cccccc"))]
    if header:
        st += [("BACKGROUND", (0, 0), (-1, 0), DARK), ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
               ("FONT", (0, 0), (-1, 0), "Helvetica-Bold", 10)]
    t.setStyle(TableStyle(st)); return t

def para(s): return Paragraph(s, P)

story = [Paragraph("New Year's Eve Music Bingo and Trivia Night", H1),
         Paragraph("Your free gift from Fat City Entertainment", ParagraphStyle("sub", parent=P, alignment=1, textColor=GOLD, fontSize=13)),
         Spacer(1, 14),
         para("Everything for a complete New Year's Eve: two rounds of trivia, a full game of music bingo and a run of show that lands on midnight. Print this, print your bingo cards, build the playlist and you are ready."),
         Paragraph("What you need", H2),
         para("1. <b>Bingo cards:</b> open <b>" + SITE + "/cards/new-years-eve/</b>, choose how many players you have and print. Every card is different."),
         para("2. <b>The playlist:</b> the 30 songs on page 4. They are all in the Spotify playlist \"New Year's Eve Music Bingo\", linked from your download page. Press shuffle."),
         para("3. <b>Trivia:</b> read the questions from pages 2 and 3, or put them on a screen: <b>" + SITE + "/trivia-show-maker/?round=new-years-eve-countdown</b> and <b>?round=new-years-eve-party-songs</b>."),
         para("4. <b>Answer sheets:</b> the last page, one per team, plus pens and a small prize or two."),
         Paragraph("Run of show (start at 10:00 PM)", H2),
         table([["Time", "What happens"],
                ["10:00 PM", "Welcome, form teams of 2 to 6, hand out answer sheets"],
                ["10:05 PM", "Trivia round 1: Countdown to Midnight (10 questions)"],
                ["10:25 PM", "Mark answers, read the scores, short break"],
                ["10:35 PM", "Trivia round 2: Party Songs (10 questions)"],
                ["10:55 PM", "Scores, hand out bingo cards"],
                ["11:00 PM", "Music bingo: play 30 to 45 seconds of each song. First line wins, then go for a full card"],
                ["11:50 PM", "Crown the winners, pour the bubbly"],
                ["11:59 PM", "Countdown from 10, then play \"Auld Lang Syne\""]], [1.1 * inch, 5.4 * inch]),
         Spacer(1, 8),
         Paragraph("Starting later? Keep the order and slide the times. The bingo game is the stretch to shorten so midnight lands on the countdown.", SMALL)]

for n, slug in ((1, "new-years-eve-countdown"), (2, "new-years-eve-party-songs")):
    r = rnd(slug)
    story += [PageBreak(), Paragraph(f"Trivia round {n}: {r['name']}", H2), para("One point each. Read each question twice.")]
    story += [table([["#", "Question", "Answer"]] + [[str(i + 1), Paragraph(q["q"], P), Paragraph("<b>" + q["a"] + "</b>", P)] for i, q in enumerate(r["questions"])],
                    [0.35 * inch, 4.1 * inch, 2.05 * inch])]

story += [PageBreak(), Paragraph("Music bingo song list (30 songs)", H2),
          para("These are the 30 songs printed on the cards. Shuffle them, and tick each one off as it plays so you can check a winning card."),
          table([["Played", "Song", "Artist"]] + [["", s["title"], s["artist"]] for s in songs], [0.7 * inch, 3.3 * inch, 2.5 * inch])]

sheet = [["#", "Round 1: Countdown to Midnight", "Round 2: Party Songs"]] + [[str(i), "", ""] for i in range(1, 11)] + [["", "Total:", "Total:"]]
t = table(sheet, [0.4 * inch, 3.05 * inch, 3.05 * inch]); t.setStyle(TableStyle([("ROWHEIGHT", (0, 1), (-1, -1), 26)]))
story += [PageBreak(), Paragraph("Team answer sheet", H2), para("Team name: ______________________________________"), Spacer(1, 10), t,
          Spacer(1, 18), Paragraph("Want another night? Every game at " + SITE + " is 44% off with code BOXINGDAY44 through December 30.", SMALL)]

def footer(c, d):
    c.saveState(); c.setFont("Helvetica", 8); c.setFillColor(colors.HexColor("#888888"))
    c.drawCentredString(letter[0] / 2, 0.45 * inch, "Fat City Entertainment  |  " + SITE + "  |  Yours to use at your own party or venue")
    c.restoreState()

out = os.path.join(REPO, "downloads/new-years-eve-night-host-kit.pdf")
SimpleDocTemplate(out, pagesize=letter, leftMargin=0.9 * inch, rightMargin=0.9 * inch, topMargin=0.8 * inch, bottomMargin=0.8 * inch,
                  title="New Year's Eve Music Bingo and Trivia Night: Host Kit", author="Fat City Entertainment").build(story, onFirstPage=footer, onLaterPages=footer)
print("wrote", out)
