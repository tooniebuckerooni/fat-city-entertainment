// The music bingo hub pages that aren't products, rebuilt around pictures and short words:
//   goldclubplaylists.html, printmusicbingocards.html, two older posts, and the top of store/c6.
//
//   node _tools/refresh-bingo-hubs.js [library|print|games|party|eighties|trivia] [--write]
//
// Names, pictures and one-liners come from _content/product-stories.json, so a game reads the
// same here as on its own page. Playlist links and song counts are kept from the page itself.
// Idempotent. Never touches the nav, comments, sidebar or anything outside its own block.
const fs = require("fs"), path = require("path");
const REPO = path.resolve(__dirname, "..");
const WRITE = process.argv.includes("--write");
const ONLY = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const S = JSON.parse(fs.readFileSync(path.join(REPO, "_content/product-stories.json"), "utf8"));
const UP = "/uploads/4/3/3/6/43362499/";
const has = (f) => fs.existsSync(path.join(REPO, UP, f));
const UTM = "https://bingocardgenerator.online/?utm_source=fatcityentertainment&amp;utm_medium=referral&amp;utm_campaign=onsite-upsell&amp;utm_content=print-cards-page";
const pagePath = (pid) => {
  const d = path.join(REPO, "store", pid);
  const f = fs.readdirSync(d).filter((x) => x.endsWith(".html")).find((x) => !/http-equiv="refresh"/i.test(fs.readFileSync(path.join(d, x), "utf8")));
  return `/store/${pid}/${f}`;
};
const pic = (n, alt, w, h, lazy = true) => `<picture><source srcset="${UP}${n}.webp" type="image/webp"><img src="${UP}${n}.jpg" width="${w}" height="${h}" alt="${alt}"${lazy ? ' loading="lazy" decoding="async"' : ""}></picture>`;
const lead = (pid) => (S[pid].lead || S[pid].story.picture).image;
const card = (pid, name, sub) => `<li><a href="${pagePath(pid)}">${pic(lead(pid) + "-card", `${name.replace(/"/g, "&quot;")} music bingo cards`, 480, 320)}<strong>${name}</strong><span>${sub}</span></a></li>`;
const between = (s, a, b, put, file) => {
  const i = s.indexOf(a), j = s.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error(`${file}: can't find ${i < 0 ? a : b}`);
  return s.slice(0, i) + put + s.slice(j);
};
const setHead = (s, { title, desc, image }) => {
  if (title) s = s.replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`).replace(/(<meta (?:property="og|name="twitter):title" content=")[^"]*/g, (_m, a) => a + title);
  if (desc) s = s.replace(/(<meta (?:property="og:|name="twitter:|name=")description" content=")[^"]*/g, (_m, a) => a + desc);
  if (image) {
    let first = true; const u = `https://www.fatcityentertainment.com${UP}${image}.jpg`;
    s = s.replace(/<meta property="og:image" content="[^"]*">\n?/g, () => (first ? ((first = false), `<meta property="og:image" content="${u}">\n`) : ""));
    s = s.replace(/(<meta name="twitter:image" content=")[^"]*/, (_m, a) => a + u);
  }
  return s;
};
const START = "<!-- fce:body -->", END = "<!-- /fce:body -->";
const steps = (list) => `<ol class="fce-steps">\n${list.map(([a, b]) => `<li><strong>${a}</strong><span>${b}</span></li>`).join("\n")}\n</ol>`;

// ---------------------------------------------------------------- playlist library
const SHORT = {
  "One Hit Wonders": "One giant song each, and that's the whole résumé.",
  "One Hit Wonders 2": "More bands everyone remembers for exactly one song.",
  "Movie Soundtracks 2": "Round two of name that movie. Comes in the 3-pack.",
  "Movie Soundtracks 3": "Round three, for a crowd that wants more. Comes in the 3-pack.",
  "Christmas Party": "The Christmas songs everyone sings along to.",
};
const library = (s, f) => {
  // read the 50 cards: from the original Gold section, or from our own grid on a re-run
  const src = s.slice(s.indexOf('id="golden-oldies"') - 60, s.indexOf("FAQ</h2>"));
  const cards = [...src.matchAll(/<div class="fce-pl-card[^"]*"[^>]* id="([^"]+)"[^>]*>|<div class="fce-pl-card" id="([^"]+)">/g)].map((m, i, all) => {
    const b = src.slice(m.index, i + 1 < all.length ? all[i + 1].index : src.length);
    const nm = b.match(/class="fce-pl-card-name" href="([^"]+)">(\d+)\. ([^<]+)</);
    return { id: m[1] || m[2], href: nm[1], n: +nm[2], name: nm[3], img: b.match(/<img src="([^"]+)"/)[1], webp: (b.match(/srcset="([^"]+)"/) || [])[1],
      badge: (b.match(/fce-pl-card-badge">([^<]+)</) || [])[1], songs: (b.match(/(\d+) songs/) || [])[1],
      sp: b.match(/href="(https:\/\/open\.spotify[^"]+)"/)[1], ap: b.match(/href="(https:\/\/(?:music|itunes)\.apple[^"]+)"/)[1] };
  });
  if (cards.length !== 50) throw new Error("expected 50 games, found " + cards.length);
  const BRONZE = [1, 3, 4, 5, 9, 10, 18, 21, 23, 50];
  const grid = cards.map((c) => {
    const pid = (c.href.match(/\/(p\d+)\//) || [])[1], st = S[pid], yr = c.name.match(/Was\.\.\. (\d{4})/);
    const own = st && st.lead && !yr && !/Soundtracks [23]/.test(c.name);
    const img = yr ? pic(`the-year-was-${yr[1]}-music-bingo-card`, `${yr[1]} music bingo`, 480, 320) : own ? pic(st.lead.image + "-card", `${c.name} music bingo`, 480, 320)
      : `<picture><source srcset="${c.webp}" type="image/webp"><img src="${c.img}" alt="${c.name} music bingo" loading="lazy" decoding="async"></picture>`;
    const blurb = yr ? `The #1 hits of ${yr[1]}. Comes in the 5-pack.` : SHORT[c.name] || (st && st.hook);
    if (!blurb) throw new Error("no line for " + c.name);
    return `<div class="fce-pl-card${BRONZE.includes(c.n) ? " is-starter" : ""}${c.n <= 25 ? " is-silver" : ""}" id="${c.id}">
${img}
<div class="fce-pl-card-body">${c.badge ? `\n<span class="fce-pl-card-badge">${c.badge}</span>` : ""}
<a class="fce-pl-card-name" href="${c.href}">${c.n}. ${c.name}</a>
<p class="fce-pl-card-blurb">${blurb}</p>${c.songs ? `\n<div class="fce-pl-card-meta">${c.songs} songs</div>` : ""}
<div class="fce-pl-card-links"><a href="${c.sp}" target="_blank" rel="noopener">Spotify</a><a href="${c.ap}" target="_blank" rel="noopener">Apple Music</a></div>
</div>
</div>`;
  }).join("\n");
  const club = (id, pid, img, name, games, price, per, line, bonus) => `<li id="${id}">${pic(img, `${name}: ${games}`, 480, 320)}<strong>${name}</strong><span>${line}</span><b><a href="${pagePath(pid)}" data-fce-price="${price}">$${price}</a> once, ${per} a game</b><span>${bonus}</span><a class="fce-cta" href="${pagePath(pid)}">Get ${games}</a></li>`;
  const faq = [
    ["What's the difference between the Starter Pack (Bronze), Silver Club, and Gold Club?", "Only the size. The Starter Pack is our 10 best sellers, Silver is the first 25 games on this page, and Gold is all 50."],
    ["Do I need Spotify or Apple Music to run these games?", "You need some way to play the songs. Our playlists are free to follow on Spotify and Apple Music, and Tune My Music copies them to other apps."],
    ["Can I buy just one game instead of a bundle?", "Yes. Most games on this page are $11.99 on their own. Click a game's name to see it. The Year Was games and Movie Soundtracks 2 and 3 come in packs."],
    ["Are the Starter Pack (Bronze), Silver Club, or Gold Club subscriptions?", "No, you pay once and keep the files. Silver comes with a free month of Bingo Card Generator 2.0 and Gold comes with a free year. Those two renew as a paid subscription afterward unless you cancel. Bronze comes with a Day Pass that just ends."],
    ["How many bingo cards does each game print?", "Up to 250 different cards a game, on regular letter paper, at home or at a print shop."],
  ];
  const body = `<div class="fce-pl-page">

<div class="fce-pl-hero">
<h1 class="wsite-content-title">The Complete Music Bingo Playlist Library</h1>
<div class="fce-pl-hero-pic">${pic("music-bingo-gold-club-50-games", "A gold record reading 50 games in front of a wall of music bingo game covers", 1080, 720, false)}</div>
<p class="fce-pl-hero-sub">Press play before you pay. All 50 of our music bingo games are here, with their playlists on Spotify and Apple Music.</p>
</div>

<div class="fce-pl-filter" role="radiogroup" aria-label="Show games">
<input type="radio" name="fce-pl-show" id="fce-pl-all" checked><label for="fce-pl-all">All 50 games</label>
<input type="radio" name="fce-pl-show" id="fce-pl-starter"><label for="fce-pl-starter">Best-selling 10</label>
<input type="radio" name="fce-pl-show" id="fce-pl-silver"><label for="fce-pl-silver">First 25</label>
</div>

<div class="fce-pl-grid fce-pl-grid-all">
${grid}
</div>

<h2 class="wsite-content-title fce-pl-h2">Found a few you like?</h2>
<p class="fce-pl-hero-sub">Get them together and pay less for each one. You pay once and the files are yours.</p>
<ul class="fce-pl-clubs">
${club("starter-pack", "p131", "music-bingo-bronze-club-10-games-card", "Starter Pack (Bronze)", "10 games", "79.00", "$7.90", "Our ten best sellers. A great first set.", "With a one-time Day Pass for Bingo Card Generator 2.0.")}
${club("set-1", "p130", "music-bingo-silver-club-25-games-card", "Silver Club", "25 games", "193.75", "$7.75", "The first 25 on this page. Almost six months of weekly nights.", "With 1 month free of Bingo Card Generator 2.0. It renews monthly after that unless you cancel.")}
${club("gold-50", "p112", "music-bingo-gold-club-50-games-card", "Gold Club", "50 games", "386.49", "$7.73", "Everything here. A different night almost every week of the year.", "With 1 year free of Bingo Card Generator 2.0. It renews yearly after that unless you cancel.")}
</ul>

<section class="fce-pl-faq">
<h2 class="wsite-content-title" style="text-align:center;">Playlist &amp; Pack FAQ</h2>

${faq.map(([q, a]) => `<details>\n<summary>${q}</summary>\n<p>${a}</p>\n</details>`).join("\n\n")}
</section>

</div>
`;
  const faqOpen = s.match(/<section[^>]*>\s*<h2 class="wsite-content-title" style="text-align:center;">Playlist &amp; Pack FAQ/);
  s = s.replace('<section class="fce-pl-faq">', faqOpen[0].split("\n")[0]); // no-op on a first run
  const i = s.indexOf('<div class="fce-pl-page">'), j = s.indexOf("</section>", s.indexOf("FAQ</h2>"));
  const k = s.indexOf("</div>", j) + 6;
  s = s.slice(0, i) + body.replace('<section class="fce-pl-faq">', faqOpen[0].split("\n")[0].trim()) .trimEnd() + s.slice(k);
  for (const [q, a] of faq) {
    const at = s.indexOf(`"name": ${JSON.stringify(q)}`); if (at < 0) throw new Error("FAQ not in JSON-LD: " + q);
    s = s.slice(0, at) + s.slice(at).replace(/("text": )"(?:[^"\\]|\\.)*"/, (_m, x) => x + JSON.stringify(a));
  }
  return setHead(s, { desc: "Hear all 50 of our music bingo games before you buy. Every playlist is here on Spotify and Apple Music, with song counts and a link to each game.", image: "music-bingo-gold-club-50-games" });
};

// ---------------------------------------------------------------- print page
const print = (s, f) => {
  const body = `${START}
<div class="fce-cards">
<h1 class="wsite-content-title">Print Music Bingo Cards: Formatting Tips &amp; Club Packs</h1>
<div class="fce-cards__hero">${pic("print-music-bingo-cards-at-home", "A home printer printing music bingo cards on yellow paper, beside a stack of colored sheets and two daubers", 1080, 720, false)}</div>
<p class="fce-cards__lead">Print tonight. Play tonight.</p>
<p>Our cards are a normal PDF. They come out two to a page on regular letter paper, from your own printer or the print shop down the road.</p>
<p class="fce-cards__btns"><a class="fce-cta" href="/store/c11/musicdoboff/">Get a ready-made game</a> <a class="fce-cta-secondary" href="${UTM}" target="_blank" rel="noopener">Make your own cards</a></p>

<h2>Five tips from a lot of printing</h2>
<ol class="fce-tips">
<li><strong>Print sideways.</strong> Landscape, two cards to a page. You use half the paper.</li>
<li><strong>Buy colored paper.</strong> It looks like a party before the music starts. Slightly thicker stock holds up better to daubers and drinks.</li>
<li><strong>Cut them, or don't.</strong> A cut card looks neat. A full sheet gives each guest two chances.</li>
<li><strong>Print a few extra.</strong> Somebody always brings a friend, or spills something.</li>
<li><strong>Keep the call sheet with you.</strong> It's how you check a winner in seconds.</li>
</ol>

<h2>How many sheets do you need?</h2>
<p>One card each, two cards to a sheet.</p>
<div class="fce-sheets"><table>
<thead><tr><th>Guests</th><th>1 game</th><th>3 games</th></tr></thead>
<tbody><tr><td>20</td><td>10 sheets</td><td>30 sheets</td></tr><tr><td>50</td><td>25 sheets</td><td>75 sheets</td></tr><tr><td>100</td><td>50 sheets</td><td>150 sheets</td></tr></tbody>
</table></div>
<p>Playing online? Skip the printer. Guests can open the PDF and mark their card on a phone, tablet or laptop.</p>

<h2>Ready to print now</h2>
<p>Each game is <a href="/store/c11/musicdoboff/" data-fce-price="11.99">$11.99</a> with 250 different cards, a call sheet and a playlist. New here? Read the <a href="/music-bingo-rules.html">music bingo rules</a> first.</p>
<ul class="fce-crowds">
${[["p144", "The 80s", "The loud one"], ["p113", "The 90s", "Millennials know every word"], ["p62", "Golden Oldies", "Fun for three generations"], ["p160", "90s R&amp;B", "Slow jams and dance floor fillers"], ["p63", "Hair Bands", "Air guitar for everyone"], ["p106", "Movie Soundtracks", "Name the movie"], ["p159", "Disco", "Bring good shoes"], ["p136", "St. Patrick's Day", "Next up, March 17"]].map((x) => card(...x)).join("\n")}
</ul>

<h2>Hosting every week?</h2>
<div class="fce-cards__hero">${pic("music-bingo-gold-club-50-games", "A gold record reading 50 games in front of a wall of music bingo game covers", 1080, 720)}</div>
<p>The <a href="/store/p112/GoldClub.html">Gold Club</a> is all 50 games for one payment. You can also start with our <a href="/store/p131/BronzeClub.html">ten best sellers</a> or the <a href="/store/p130/SilverClub.html">first 25</a>. <a href="/goldclubplaylists.html">Hear every playlist</a> before you pick.</p>

<h2>Got your own song list?</h2>
<p>We have two card makers. Both are free to try.</p>
<ul class="fce-makers">
<li><strong>Bingo Card Generator 2</strong><span>For any kind of bingo. Your own logo and colors, a live preview, and cards guests can play on their phones.</span><span>Free cards have a demo mark. A Day Pass is $6.99, Monthly is $24 and Annual is $116.</span><a class="fce-cta" href="${UTM}" target="_blank" rel="noopener">Try it free</a> <a href="${UTM}#pricing" target="_blank" rel="noopener">See passes</a></li>
<li><strong>Our original music bingo generator</strong><span>Simple on purpose. Type your songs, pick how many cards, download the PDF.</span><span>Free for up to 30 cards with a watermark. <a href="/store/p65/bingocardgeneratorpro.html" data-fce-price="74.50">Generator Pro</a> is $74.50 once, with no watermark and no limit.</span><a class="fce-cta-secondary" href="/bingocardgenerator.html">Use the free one</a> <a href="/bingocardgenerator2.html">Compare the two</a></li>
</ul>
</div>
${END}
`;
  if (s.includes(START)) s = between(s, START, END, body.trimEnd().slice(0, -END.length), f);
  else s = between(s, '<h1 class="wsite-content-title">Print Music Bingo Cards', "\t\t\t</div>\n\t\t</div>\n      </div>", body, f);
  return setHead(s, { desc: "How to print music bingo cards at home or at a print shop: paper, layout, how many sheets you need, and ready-made games you can print tonight.", image: "print-music-bingo-cards-at-home" });
};

// ---------------------------------------------------------------- posts
const post = (s, f, body, head, stop) => {
  const open = '<div class="blog-content">', put = `${START}\n<div class="fce-cards fce-post">\n${body}\n</div>\n${END}\n`;
  if (s.includes(START)) s = between(s, START, END, put.trimEnd().slice(0, -END.length), f);
  else { const i = s.indexOf(open) + open.length, j = s.indexOf(stop, i); if (i < 50 || j < 0) throw new Error(f + ": no post body"); s = s.slice(0, i) + "\n" + put + s.slice(j); }
  return setHead(s, head);
};
const games = (s, f) => {
  const L = [["p144", "The 80s", "Start here. A 25 year old and a 55 year old both know every word."], ["p62", "Golden Oldies", "The one grandparents win."], ["p113", "The 90s", "Grunge, pop and a lot of shouting."], ["p63", "Hair Bands", "Nobody can sit still for The Final Countdown."], ["p160", "90s R&amp;B", "Slow jams everybody still knows."], ["p141", "Rowdy Country", "Boots on the floor by song three."], ["p159", "Disco", "Leave room to dance."], ["p143", "Motown", "The feel-good one."], ["p106", "Movie Soundtracks", "Name the movie, not the singer."], ["p102", "TV Themes", "People sing the theme before you've hit pause."], ["p121", "Life's A Beach", "Summer, even in February."], ["p124", "Stadium Songs", "Stomp, stomp, clap."], ["p92", "Food Fight", "There's something to eat in every title."], ["p132", "Road Trip!", "Every car song you've ever yelled."], ["p111", "Girls Vs Boys", "Split the room in two."], ["p109", "Body Parts", "Cleaner than it sounds. Mostly."], ["p71", "Zoo Rock", "An animal in every title. Kids love it."], ["p116", "Anagrams", "For the trivia crowd. The names are scrambled."], ["p72", "Rocker Moms", "Save it for Mother's Day."]];
  if (L.length !== 19) throw new Error("the post promises 19");
  const body = `<div class="fce-cards__hero">${pic(lead("p144"), "The 80s music bingo cards and bright daubers beside a glowing record sleeve", 900, 600, false)}</div>
<p class="fce-cards__lead">Some rounds get polite clapping. These 19 get the whole room singing.</p>
<p>Pick by who's coming, not by what you like. That's the whole trick.</p>
<ul class="fce-crowds fce-crowds--list">
${L.map((x) => card(...x)).join("\n")}
</ul>

<h2>Why the decades keep winning</h2>
<p>People don't have to like a song to win with it. They only have to know it. A round of this month's hits leaves half the room out. An 80s round leaves out almost nobody.</p>
<p>Building your own? Stick to the big singles, not album tracks, and use the whole decade instead of one year.</p>

<h2>A month of nights, planned</h2>
${steps([["Week 1", "The 80s, with a big sing-along to finish."], ["Week 2", "Rowdy Country, then The 90s."], ["Week 3", "Whatever holiday is closest."], ["Week 4", "The 2000s, then Hair Bands."]])}

<h2>Want them all?</h2>
<p>The <a href="/store/p112/GoldClub.html">Gold Club</a> has every one of these and 31 more, for one payment. <a href="/goldclubplaylists.html">Hear the playlists first</a>, or make your own with our <a href="/bingocardgenerator.html">free bingo card generator</a>.</p>
<p class="fce-cards__btns"><a class="fce-cta" href="/store/p112/GoldClub.html">See the Gold Club</a> <a class="fce-cta-secondary" href="/store/c11/musicdoboff/">Shop single games</a></p>`;
  return post(s, f, body, { desc: "19 music bingo games that get the whole room singing, from The 80s to Anagrams, plus a four week plan you can copy.", image: lead("p144") }, "<!-- fce:uplink -->");
};
const party = (s, f) => {
  const body = `<div class="fce-cards__hero">${pic("music-bingo-party-in-3-steps", "A music bingo card, a phone playing an 80s playlist, and three bingo daubers, numbered 1, 2 and 3", 1080, 720, false)}</div>
<p class="fce-cards__lead">Cards, a playlist, and something to mark with. That's a music bingo party.</p>
<p>Your guests hear a song, find it on their card and mark it. Five in a row wins. You don't need to be a DJ and nobody needs to know music trivia.</p>

<h2>1. Print the cards</h2>
<p>Everyone needs a different card. Print them two to a page, on colored paper if you can. It costs a bit more and looks like a party.</p>
<p>Grab <a href="/store/c11/musicdoboff/">a ready-made game</a> with 250 cards and a playlist, or type your own songs into the <a href="/bingocardgenerator.html">free card generator</a>.</p>

<h2>2. Press play</h2>
<p>Every game we make has a playlist on Spotify and Apple Music. Put it on shuffle and play about a minute of each song. Here are four to listen to now.</p>
<ul class="fce-crowds">
${[["p62", "Golden Oldies", "For all ages"], ["p144", "The 80s", "The safe bet"], ["p159", "Disco", "For dancers"], ["p136", "St. Patrick's Day", "For March 17"]].map((x) => card(...x)).join("\n")}
</ul>

<h2>3. Hand out daubers</h2>
<p>Pens work fine. Bingo daubers are better. They're cheap, they're bright, and people start playing with them before you've said hello.</p>
<div class="fce-photos"><picture><source srcset="${UP}editor/img-20180520-161036-957-1.webp" type="image/webp"><img src="${UP}editor/img-20180520-161036-957-1.jpg" alt="Our own music bingo cards printed on pink, green, orange and yellow paper in a metal case" loading="lazy" decoding="async"></picture><picture><source srcset="${UP}published/20180422-172409.webp" type="image/webp"><img src="${UP}published/20180422-172409.jpg" alt="Bingo daubers, markers and prizes set out on a table for a music bingo night" loading="lazy" decoding="async"></picture></div>

<h2>Three things that make it better</h2>
<ul class="fce-wins"><li>Start with one line, finish with a full card</li><li>Give small prizes often</li><li>Keep the call sheet by the speaker</li></ul>
<p style="margin-top:14px">Running it somewhere bigger than your living room? Read <a href="/triviahostresources/how-to-run-a-music-bingo-night/">how to run a music bingo night</a>.</p>`;
  return post(s, f, body, { desc: "Host a music bingo party in three steps: print the cards, press play on a playlist, and hand out daubers. Here's exactly how we do it.", image: "music-bingo-party-in-3-steps" }, "<!-- fce:bingo-offer -->");
};
const eighties = (s, f) => {
  const g = S.p144;
  const body = `<div class="fce-cards__hero">${pic(lead("p144"), "The 80s music bingo cards and bright daubers beside a glowing record sleeve", 900, 600, false)}</div>
<p class="fce-cards__lead">Michael Jackson, Phil Collins, Queen and Wham!, all in one night.</p>
<p>If you only ever host one music bingo night, make it this one. Everybody has an 80s song, even the people who weren't born yet.</p>
<p class="fce-cards__btns"><a class="fce-cta" href="${pagePath("p144")}">Get The 80s game</a> <a class="fce-cta-secondary" href="${g.spotify}" target="_blank" rel="noopener">Hear the playlist</a></p>

<h2>Make it a real 80s party</h2>
${steps([["Light it up", "Neon and black. Print the cards on neon paper too."], ["Dress for it", "Leg warmers, ripped jeans, animal print, hot pink."], ["Feed them", "Bright drinks, and a bowl of Sour Patch Kids and Push Pops."], ["Win a cube", "A Rubik's Cube on every table, and one for the winner."]])}

<h2>Let them sing</h2>
<p>Leave some floor open. People will dance between songs, and the loudest table usually isn't the one that wins.</p>

<h2>Keep the decade going</h2>
<ul class="fce-crowds">
${[["p63", "Hair Bands", "The same years, louder"], ["p113", "The 90s", "Next week's party"], ["p115", "The 70s", "Flares and disco"], ["p147", "All five decades", "60s to 2000s in one pack"]].map((x) => card(...x)).join("\n")}
</ul>`;
  return post(s, f, body, { desc: "How to throw an 80s music bingo party: the songs, the neon, the outfits, the snacks and the prize. With a ready-made game and playlist.", image: lead("p144") }, "<!-- fce:crosslinks -->");
};

// ---------------------------------------------------------------- trivia shows list page: a picture-led opening
const TS = "<!-- fce:trivia-top -->", TE = "<!-- /fce:trivia-top -->";
const trivia = (s, f) => {
  const pk = (pid, name, sub) => card(pid, name, sub).replace(/ music bingo cards"/, ' trivia night"');
  const body = `${TS}
<div class="fce-cards fce-trivia-top">
<div class="fce-cards__hero">${pic(lead("p176"), S.p176.lead.alt, 900, 600, false)}</div>
<p class="fce-cards__lead">You bring the crowd. We wrote the questions.</p>
<p>There are two kinds of night here. Both are ready to host as soon as you download them.</p>
<ul class="fce-makers">
<li><strong>Print and play</strong><span>Five rounds and 50 questions on paper. No screen, no projector. About two hours with a break.</span><span>From <a href="${pagePath("p169")}" data-fce-price="11.99">$11.99</a> a night.</span></li>
<li><strong>Big screen game shows</strong><span>A PowerPoint game board for your TV or projector. Teams pick a square and risk their points.</span><span>From <a href="${pagePath("p9")}" data-fce-price="23.49">$23.49</a> a show.</span></li>
</ul>
<h2>Not sure? Start with one of these</h2>
<ul class="fce-crowds">
${pk("p169", "Night One: The Opener", "For a room that's never played")}
${pk("p171", "Night Three: The Mixer", "Food, TV and words")}
${pk("p9", "The Wild West", "For the whole family")}
${pk("p53", "St. Patrick's Day", "Trivia plus music bingo")}
</ul>
</div>
${TE}
`;
  if (s.includes(TS)) return s.slice(0, s.indexOf(TS)) + body.trimEnd() + s.slice(s.indexOf(TE) + TE.length);
  const m = s.match(/[ \t]*<h2[^>]*>\s*Pre-made Trivia Shows/); if (!m) throw new Error(f + ": no list heading");
  return s.slice(0, m.index) + body + s.slice(m.index);
};

const JOBS = {
  library: ["goldclubplaylists.html", library], print: ["printmusicbingocards.html", print],
  games: ["triviahostresources/19-music-bingo-games-our-crowds-cant-get-enough-of/index.html", games],
  party: ["triviahostresources/how-to-create-an-awesome-music-bingo-party-event-in-3-easy-steps/index.html", party],
  eighties: ["triviahostresources/1980s-music-bingo-is-here/index.html", eighties],
  trivia: ["store/c6/triviagameshows/index.html", trivia],
};
for (const [k, [f, fn]] of Object.entries(JOBS)) {
  if (ONLY.length && !ONLY.includes(k)) continue;
  const p = path.join(REPO, f), a = fs.readFileSync(p, "utf8"), b = fn(a, f);
  const own = b.includes(START) ? b.slice(b.indexOf(START), b.indexOf(END)) : b.includes(TS) ? b.slice(b.indexOf(TS), b.indexOf(TE)) : b.slice(b.indexOf('<div class="fce-pl-page">'), b.indexOf("fce:family"));
  if (/—|&mdash;/.test(own)) throw new Error(k + ": em-dash in customer copy");
  for (const m of own.matchAll(/(?:src|srcset)="\/uploads\/4\/3\/3\/6\/43362499\/([^"?]+)/g)) if (!has(decodeURIComponent(m[1]))) console.log(`  missing picture ${m[1]}`);
  console.log(`${a === b ? "same" : WRITE ? "wrote" : "would write"}  ${f}  ${a.length} -> ${b.length}`);
  if (WRITE && a !== b) fs.writeFileSync(p, b);
}
