// Handbook + seasonal offer box on the pages that rank for music bingo searches.
//
//   node _tools/add-bingo-offer-box.js            report only
//   node _tools/add-bingo-offer-box.js --write    apply (idempotent; re-run after editing BOX)
//   node _tools/add-bingo-offer-box.js --remove   take the box off every page
//
// Pages come from Ahrefs' 2 Dec 2026 new-keywords email (US):
//   what-is-music-bingo.html ............. #1 "how to play music bingo" (~300/mo)
//   music-bingo-rules.html ............... #1 "what is music bingo at a bar"
//   how-many-bingo-cards-do-you-need ..... #1 "how many different bingo cards do i need"
//   how-to-create-an-awesome-music-bingo-party-event-in-3-easy-steps
//                                          #11 "how to host music bingo"
//
// The box lives between <!-- fce:bingo-offer --> markers. Top-level pages: just
// before the closing .fce-cta row. Blog posts: at the end of .blog-content.
//
// The handbook card is permanent. Each line under it carries data-fce-until
// (visitor's local date, exclusive) and ships `hidden`; the inline script shows
// it only before that date, so a forgotten offer reads as nothing, never stale.
// No email gate anywhere (owner's rule, 15 Dec 2026). No em-dashes in copy.

'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

const PAGES = [
  'what-is-music-bingo.html',
  'music-bingo-rules.html',
  'triviahostresources/how-many-bingo-cards-do-you-need/index.html',
  'triviahostresources/how-to-create-an-awesome-music-bingo-party-event-in-3-easy-steps/index.html',
];

// Amazon listings, same as KDP_LINKS.handbook in assets/js/ls-links.js
// (paperback ASIN also matches KDP's 3 Aug 2026 "published" email).
const KINDLE = 'https://www.amazon.com/dp/B0HC4HFX3W';
const PAPERBACK = 'https://www.amazon.com/dp/B0HCQZ96CQ';

const START = '<!-- fce:bingo-offer -->';
const END = '<!-- /fce:bingo-offer -->';

const BOX = `${START}
<aside class="fce-bingo-offer" aria-label="The Music Bingo Handbook">
  <div class="fce-bingo-offer__book">
    <a class="fce-bingo-offer__cover" href="/musicbingohandbook.html"><picture><source srcset="/uploads/4/3/3/6/43362499/the-music-bingo-handbook-ebook-cover.webp" type="image/webp"><img src="/uploads/4/3/3/6/43362499/the-music-bingo-handbook-ebook-cover.jpeg" width="120" height="192" loading="lazy" decoding="async" alt="The Music Bingo Handbook by Dusty Ramsbottom, book cover"></picture></a>
    <div>
      <p class="fce-bingo-offer__kicker">Want the whole playbook?</p>
      <p class="fce-bingo-offer__title">The Music Bingo Handbook</p>
      <p>Everything we have learned running packed music bingo nights: the gear, the playlists, the hosting, and how to get booked. Read it tonight, host this month.</p>
      <p class="fce-bingo-offer__buttons"><a class="fce-cta" href="${KINDLE}" target="_blank" rel="noopener">Kindle edition</a> <a class="fce-cta-secondary" href="${PAPERBACK}" target="_blank" rel="noopener">Paperback</a></p>
      <p class="fce-bingo-offer__more"><a href="/musicbingohandbook.html">What's inside the book</a></p>
    </div>
  </div>
  <ul class="fce-bingo-offer__deals" hidden>
    <li data-fce-until="2027-01-01" hidden><strong>Free New Year's Eve Trivia.</strong> A full night, ready to print, no sign-up. <a href="/new-years-eve-trivia.html">Get it free</a></li>
    <li data-fce-until="2027-01-01" hidden><strong>Free New Year's Eve Music Bingo</strong> with any order, through New Year's Eve. <a href="/store/p191/newyearseve.html">See the game</a></li>
    <li data-fce-until="2027-01-08" hidden><strong>A third off select games</strong> through January 7. Use code <code>PARTYTHIRD</code> at checkout. <a href="/trivia-store.html">Browse the games</a></li>
  </ul>
  <script>(function(){var s=document.currentScript,box=s&&s.parentNode;if(!box)return;var d=new Date(),t=d.getFullYear()*1e4+(d.getMonth()+1)*100+d.getDate(),any=false;box.querySelectorAll('[data-fce-until]').forEach(function(li){if(t<+li.getAttribute('data-fce-until').replace(/-/g,'')){li.hidden=false;any=true;}});if(any)box.querySelector('.fce-bingo-offer__deals').hidden=false;})();</script>
</aside>
${END}
`;

const mode = process.argv.includes('--remove') ? 'remove' : process.argv.includes('--write') ? 'write' : 'report';

function strip(html) {
  const a = html.indexOf(START);
  if (a < 0) return html;
  const b = html.indexOf(END, a) + END.length;
  return html.slice(0, a) + html.slice(html[b] === '\n' ? b + 1 : b);
}

function insert(html, file) {
  if (file.includes('triviahostresources/')) {
    const social = html.indexOf('<div class="blog-social');
    if (social < 0) throw new Error('no .blog-social');
    let cut = social;
    const cross = html.lastIndexOf('<!-- fce:crosslinks -->', social);
    if (cross > html.lastIndexOf('<div class="blog-content">', social)) cut = cross;
    const close = html.lastIndexOf('</div>', cut);
    return html.slice(0, close) + BOX + html.slice(close);
  }
  const cta = html.indexOf('<div class="paragraph"><a class="fce-cta"');
  if (cta < 0) throw new Error('no .fce-cta row');
  const spacer = html.lastIndexOf('<div style="height: 24px; overflow: hidden;"></div>', cta);
  const at = spacer > cta - 80 && spacer >= 0 ? spacer : cta;
  return html.slice(0, at) + BOX + html.slice(at);
}

for (const rel of PAGES) {
  const file = path.join(ROOT, rel);
  const before = fs.readFileSync(file, 'utf8');
  const had = before.includes(START);
  let after = strip(before);
  if (mode !== 'remove') after = insert(after, rel);
  const changed = after !== before;
  console.log(`${changed ? (mode === 'report' ? 'would change' : 'changed') : 'ok'}  ${rel}${had ? ' (had box)' : ''}`);
  if (changed && mode !== 'report') fs.writeFileSync(file, after);
}
