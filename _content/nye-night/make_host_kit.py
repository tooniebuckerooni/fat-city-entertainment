# Builds the two free NYE Night PDFs (Dec 2026):
#   downloads/new-years-eve-trivia-night.pdf      free for everyone (/new-years-eve-trivia.html)
#   downloads/new-years-eve-music-bingo-kit.pdf   free with any purchase (checkout popup)
# Reads the two published season rounds and songs.json, so the PDFs and the site
# never disagree. No em-dashes: customer copy.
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


def footer(c, d):
    c.saveState(); c.setFont("Helvetica", 8); c.setFillColor(colors.HexColor("#888888"))
    c.drawCentredString(letter[0] / 2, 0.45 * inch, "Fat City Entertainment  |  " + SITE + "  |  Yours to use at your own party or venue")
    c.restoreState()

def build(name, title, story):
    out = os.path.join(REPO, "downloads", name)
    SimpleDocTemplate(out, pagesize=letter, leftMargin=0.9 * inch, rightMargin=0.9 * inch, topMargin=0.8 * inch, bottomMargin=0.8 * inch,
                      title=title, author="Fat City Entertainment").build(story, onFirstPage=footer, onLaterPages=footer)
    print("wrote", out)

SUB = ParagraphStyle("sub", parent=P, alignment=1, textColor=GOLD, fontSize=13)

# ---- Trivia: free for everyone ----
trivia = [Paragraph("New Year's Eve Trivia Night", H1),
          Paragraph("Free from Fat City Entertainment", SUB),
          Spacer(1, 14),
          para("Two rounds of New Year's Eve trivia with answers, a team answer sheet and a run of show that lands on midnight. Print this and you are ready."),
          Paragraph("What you need", H2),
          para("1. <b>The questions:</b> pages 2 and 3, answers included. Read each one twice."),
          para("2. <b>A screen (optional):</b> put the rounds on a TV with Trivia Show Maker: <b>" + SITE + "/trivia-show-maker/?round=new-years-eve-countdown</b> and <b>?round=new-years-eve-party-songs</b>."),
          para("3. <b>Answer sheets:</b> the last page, one per team, plus pens and a small prize or two."),
          Paragraph("Run of show (start at 10:30 PM)", H2),
          table([["Time", "What happens"],
                 ["10:30 PM", "Welcome, form teams of 2 to 6, hand out answer sheets"],
                 ["10:35 PM", "Round 1: Countdown to Midnight (10 questions)"],
                 ["11:00 PM", "Mark answers, read the scores, short break"],
                 ["11:10 PM", "Round 2: Party Songs (10 questions)"],
                 ["11:35 PM", "Final scores, crown the winners, pour the bubbly"],
                 ["11:59 PM", "Countdown from 10, then play \"Auld Lang Syne\""]], [1.1 * inch, 5.4 * inch]),
          Spacer(1, 10),
          Paragraph("Want to fill the hour before midnight? The New Year's Eve Music Bingo game (30 songs, printable cards and a Spotify playlist) is free with any order at " + SITE + ".", SMALL)]
for n, slug in ((1, "new-years-eve-countdown"), (2, "new-years-eve-party-songs")):
    r = rnd(slug)
    trivia += [PageBreak(), Paragraph(f"Round {n}: {r['name']}", H2), para("One point each. Read each question twice.")]
    trivia += [table([["#", "Question", "Answer"]] + [[str(i + 1), Paragraph(q["q"], P), Paragraph("<b>" + q["a"] + "</b>", P)] for i, q in enumerate(r["questions"])],
                     [0.35 * inch, 4.1 * inch, 2.05 * inch])]
sheet = [["#", "Round 1: Countdown to Midnight", "Round 2: Party Songs"]] + [[str(i), "", ""] for i in range(1, 11)] + [["", "Total:", "Total:"]]
t = table(sheet, [0.4 * inch, 3.05 * inch, 3.05 * inch]); t.setStyle(TableStyle([("ROWHEIGHT", (0, 1), (-1, -1), 26)]))
trivia += [PageBreak(), Paragraph("Team answer sheet", H2), para("Team name: ______________________________________"), Spacer(1, 10), t,
           Spacer(1, 18), Paragraph("Want another night? A third off games for your next party, through December 30. Use code PARTYTHIRD at " + SITE + ".", SMALL)]
build("new-years-eve-trivia-night.pdf", "New Year's Eve Trivia Night", trivia)

# ---- Music bingo: free with any purchase ----
bingo = [Paragraph("New Year's Eve Music Bingo", H1),
         Paragraph("Your free gift from Fat City Entertainment", SUB),
         Spacer(1, 14),
         para("A full game of New Year's Eve music bingo: 30 party songs, printable cards and a playlist that is ready to go."),
         Paragraph("What you need", H2),
         para("1. <b>Bingo cards:</b> open <b>" + SITE + "/cards/new-years-eve/</b>, choose how many players you have and print. Every card is different."),
         para("2. <b>The playlist:</b> all 30 songs are in the Spotify playlist \"New Year's Eve Music Bingo\", linked from your download page. Press shuffle."),
         para("3. <b>The song list:</b> page 2. Tick each song off as it plays so you can check a winning card."),
         Paragraph("How to play", H2),
         para("Play 30 to 45 seconds of each song. Players mark the song title when they hear it. First full line wins, then keep going for a full card. A game of 30 songs runs about 40 minutes."),
         Paragraph("Run of show (start at 11:00 PM)", H2),
         table([["Time", "What happens"],
                ["11:00 PM", "Hand out cards and pens, explain the rules"],
                ["11:05 PM", "Start the playlist on shuffle. First line wins"],
                ["11:30 PM", "Keep playing for a full card"],
                ["11:50 PM", "Crown the winners, pour the bubbly"],
                ["11:59 PM", "Countdown from 10, then play \"Auld Lang Syne\""]], [1.1 * inch, 5.4 * inch]),
         Spacer(1, 10),
         Paragraph("Pair it with the free New Year's Eve Trivia Night at " + SITE + "/new-years-eve-trivia.html for a full night from 10 PM.", SMALL),
         PageBreak(), Paragraph("Song list (30 songs)", H2),
         table([["Played", "Song", "Artist"]] + [["", s["title"], s["artist"]] for s in songs], [0.7 * inch, 3.3 * inch, 2.5 * inch])]
build("new-years-eve-music-bingo-kit.pdf", "New Year's Eve Music Bingo: Host Kit", bingo)
