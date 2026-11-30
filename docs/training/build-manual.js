// Builds "Reel Fishy Training: Adding Videos" (.docx) in the CFD training-guide style.
// node build-manual.js [pages.json]   pages.json maps bookmark ids to page numbers for the Contents.
const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType, ShadingType,
  AlignmentType, HeadingLevel, BorderStyle, Header, Footer, PageNumber, PositionalTab,
  PositionalTabAlignment, PositionalTabRelativeTo, PositionalTabLeader, LevelFormat, Bookmark,
  PageBreak, VerticalAlign, TableLayoutType, TabStopType,
} = require('docx');

const IMG = path.join(__dirname, 'img');
const PAGES = process.argv[2] && fs.existsSync(process.argv[2]) ? JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) : {};
const TITLE = 'Reel Fishy Training: Adding Videos';
const VERSION = 'Reel Fishy 1.2.0';
const PURPLE = '721A82', INK = '1F1F1C', CREAM = 'F7F3EF', RULE = 'D9D4CE', MUTED = '55524C';
const BODY = 'Calibri', HEAD = 'Arial', MONO = 'Consolas';
const CONTENT_W = 9360; // 6.5in in DXA

// ---------- inline markup: **bold**, *italic*, `code` ----------
function runs(text, base = {}) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), ...base }));
    const t = m[0];
    if (t.startsWith('**')) out.push(new TextRun({ text: t.slice(2, -2), bold: true, ...base }));
    else if (t.startsWith('`')) out.push(new TextRun({ text: t.slice(1, -1), font: MONO, size: 19, ...base }));
    else out.push(new TextRun({ text: t.slice(1, -1), italics: true, ...base }));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), ...base }));
  return out;
}

const P = (text, opts = {}) => new Paragraph({ children: runs(text, opts.run || {}), spacing: { after: 140 }, ...opts.para });
const label = (text) => new Paragraph({ children: runs(text, { bold: true }), spacing: { before: 120, after: 100 }, keepNext: true });

const toc = [];
let bm = 0;
function H1(text, pageBreak = true) {
  const id = '_TocRF' + String(++bm).padStart(2, '0');
  toc.push({ id, text });
  return new Paragraph({
    heading: HeadingLevel.HEADING_1, pageBreakBefore: pageBreak,
    children: [new Bookmark({ id, children: [new TextRun(text)] })],
  });
}
const H2 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(text)] });

let listN = 0;
const bullets = (items) => items.map((t) => new Paragraph({ children: runs(t), numbering: { reference: 'bullets', level: 0 }, spacing: { after: 80 } }));
function numbers(items) {
  const inst = ++listN;
  return items.map((t) => new Paragraph({ children: runs(t), numbering: { reference: 'steps', level: 0, instance: inst }, spacing: { after: 90 } }));
}
const checks = (items) => items.map((t) => new Paragraph({ children: runs('☐  ' + t), indent: { left: 360 }, spacing: { after: 80 } }));

function code(lines) {
  return lines.map((l, i) => new Paragraph({
    children: [new TextRun({ text: l === '' ? ' ' : l, font: MONO, size: 18 })],
    shading: { type: ShadingType.CLEAR, color: 'auto', fill: CREAM },
    border: { left: { style: BorderStyle.SINGLE, size: 18, color: PURPLE, space: 6 } },
    indent: { left: 140 },
    spacing: { after: i === lines.length - 1 ? 160 : 0, line: 252 },
    keepLines: true, keepNext: i < lines.length - 1,
  }));
}

function sizeOf(file) {
  const b = fs.readFileSync(file);
  if (b[0] === 0x89) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  let i = 2; // JPEG
  while (i < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const mk = b[i + 1], len = b.readUInt16BE(i + 2);
    if (mk >= 0xc0 && mk <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + len;
  }
  throw new Error('size ' + file);
}
function imgRun(name, widthIn) {
  const f = path.join(IMG, name), [w, h] = sizeOf(f), W = Math.round(widthIn * 96);
  return new ImageRun({ type: name.endsWith('.jpg') ? 'jpg' : 'png', data: fs.readFileSync(f), transformation: { width: W, height: Math.round(W * h / w) }, altText: { title: name, description: name, name } });
}
function img(name, widthIn, caption) {
  const out = [new Paragraph({ children: [imgRun(name, widthIn)], alignment: AlignmentType.CENTER, spacing: { before: 120, after: caption ? 60 : 160 }, keepNext: !!caption })];
  if (caption) out.push(new Paragraph({ children: runs(caption, { italics: true, size: 19, color: MUTED }), alignment: AlignmentType.CENTER, spacing: { after: 200 } }));
  return out;
}

const border = { style: BorderStyle.SINGLE, size: 4, color: RULE };
const borders = { top: border, bottom: border, left: border, right: border };
function table(headers, rows, widths, opts = {}) {
  const total = widths.reduce((a, b) => a + b, 0);
  const cell = (t, w, i, head, first) => new TableCell({
    width: { size: w, type: WidthType.DXA }, borders,
    shading: head ? { type: ShadingType.CLEAR, color: 'auto', fill: PURPLE } : (i % 2 ? { type: ShadingType.CLEAR, color: 'auto', fill: CREAM } : undefined),
    margins: { top: 60, bottom: 60, left: 110, right: 110 },
    children: String(t).split('\n').map((line) => new Paragraph({ children: runs(line, head ? { bold: true, color: 'FFFFFF', font: BODY } : (first && opts.boldFirst !== false ? { bold: true } : {})), spacing: { after: 0 } })),
  });
  return [new Table({
    width: { size: total, type: WidthType.DXA }, columnWidths: widths, layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({ tableHeader: true, cantSplit: true, children: headers.map((h, j) => cell(h, widths[j], 0, true)) }),
      ...rows.map((r, i) => new TableRow({ cantSplit: true, children: r.map((t, j) => cell(t, widths[j], i, false, j === 0)) })),
    ],
  }), new Paragraph({ children: [], spacing: { after: 120 } })];
}

// a critter tip: round photo with a name tag, beside a short note
function tip(file, name, text) {
  const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const nb = { top: none, bottom: none, left: none, right: none };
  return [new Paragraph({ children: [], spacing: { after: 60 } }), new Table({
    width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: [1500, CONTENT_W - 1500], layout: TableLayoutType.FIXED,
    rows: [new TableRow({ cantSplit: true, children: [
      new TableCell({ width: { size: 1500, type: WidthType.DXA }, borders: nb, shading: { type: ShadingType.CLEAR, color: 'auto', fill: CREAM }, verticalAlign: VerticalAlign.CENTER, margins: { top: 140, bottom: 120, left: 160, right: 60 },
        children: [new Paragraph({ children: [imgRun(file, 0.95)], alignment: AlignmentType.CENTER, spacing: { after: 40 } }),
          new Paragraph({ children: [new TextRun({ text: name, bold: true, size: 16, font: HEAD, color: INK })], alignment: AlignmentType.CENTER, spacing: { after: 0 } })] }),
      new TableCell({ width: { size: CONTENT_W - 1500, type: WidthType.DXA }, borders: nb, shading: { type: ShadingType.CLEAR, color: 'auto', fill: CREAM }, verticalAlign: VerticalAlign.CENTER, margins: { top: 140, bottom: 140, left: 140, right: 220 },
        children: [new Paragraph({ children: runs(text), spacing: { after: 0 } })] }),
    ] })],
  }), new Paragraph({ children: [], spacing: { after: 160 } })];
}

// ---------- content ----------
const C = [];
const add = (...xs) => xs.forEach((x) => (Array.isArray(x) ? C.push(...x) : C.push(x)));

// Cover
add(
  new Paragraph({ children: [imgRun('cover.png', 4.6)], alignment: AlignmentType.CENTER, spacing: { before: 400, after: 600 } }),
  new Paragraph({ children: [new TextRun({ text: 'Reel Fishy Training:', font: HEAD, bold: true, size: 52, color: INK })], alignment: AlignmentType.CENTER, spacing: { after: 0 } }),
  new Paragraph({ children: [new TextRun({ text: 'Adding Videos', font: HEAD, bold: true, size: 52, color: INK })], alignment: AlignmentType.CENTER, spacing: { after: 200 } }),
  new Paragraph({ children: [new TextRun({ text: 'For people who put videos on the site', size: 30, color: PURPLE })], alignment: AlignmentType.CENTER, spacing: { after: 360 } }),
  new Paragraph({ children: [new TextRun({ text: 'Reel Fishy 1.2.0 · 17 November 2026', size: 22, color: MUTED })], alignment: AlignmentType.CENTER, spacing: { after: 1400 } }),
  new Paragraph({ children: [new TextRun({ text: 'Chaotic Fish Design · Reel Fishy is licensed GPL-2.0-or-later', size: 20, color: MUTED })], alignment: AlignmentType.CENTER }),
);

// Contents (filled after the headings exist)
const contentsAt = C.length;

// ----- Start here
add(H1('Start here'),
  P('This guide is for the person who puts videos on the site: you add them to articles with the **Reel Fishy** editor button, and choose what visitors get with each one. No code needed. *Setting up the site* is for whoever runs the site.'),
  P('Reel Fishy turns one short tag in an article into a video player. Visitors get captions in their language, a transcript they can search and click, chapters, links to a moment or a clip, a mini player that follows them while they scroll or change pages, and a little sparkle along the way. It plays your own video files, and YouTube, Vimeo and TikTok videos behind a privacy screen. Every control works from the keyboard and with a screen reader.'),
  P('This edition covers **Reel Fishy 1.2.0**. New since 1.1.0: **Hover preview** (a silent preview over the poster), **Grab a frame** in the Share panel (step one frame at a time, save a frame as a picture), and end screen buttons that can send an email or make a call. Up to 1.0.1, Reel Fishy was called Bioluminescence; your tags didn\'t change.'),
  P('The examples use *Morning shift*, a 38-second video of the sanctuary\'s newest volunteer on her treadmill, from the Reel Fishy demo. Its files are in `images/videos/`.'),
  label('Where things are:'),
  table(['Where', 'What it\'s for'], [
    ['Reel Fishy button', 'In the article editor. TinyMCE: the **CMS Content** menu. Other editors: under the editor, with the Article and Image buttons. It opens the popup.'],
    ['The popup', 'Builds the tag, in four groups: Files, Look, Behavior and Advanced. Playlists too.'],
    ['Content → Media', 'Upload videos, posters and VTT files.'],
    ['System → Plugins → System - Reel Fishy', 'The site\'s settings: the starting point for every video (site admins).'],
    ['System → Plugins → Button - Reel Fishy', 'The editor button. Switch it off to hide the button.'],
  ], [3000, 6360]),
  label('Words used in this guide'),
  bullets([
    '**Tag:** the `{reelfishy …}` text in the article. The button writes it; visitors see the player instead.',
    '**VTT:** a plain text file (WebVTT) of times and text. Captions, chapters, hotspots and audio descriptions all use one. SRT files work for captions and transcripts.',
    '**Poster:** the picture shown before the video plays.',
    '**Transcript:** the captions laid out as text beside or below the video. Visitors can search it and click a line.',
    '**Video ID:** a short, stable name for a video, such as `morning-shift`. Share links and playlists use it.',
    '**Privacy screen:** what YouTube, Vimeo and TikTok videos show until a visitor presses play.',
    '**Mini player:** the small player in a corner, while scrolling (docked) or on the next page (carry-over).',
  ]),
);

// ----- Your first video
add(H1('Your first video'),
  P('Once its files are ready, a video with captions takes about five minutes. You need the video (MP4 or WebM), a poster picture (JPG or PNG), and a captions file (VTT or SRT).'),
  numbers([
    'Upload the files with the Media Manager (**Content → Media**) into one folder, such as `images/videos/`. Name them alike: `morning-shift.mp4`, `morning-shift.jpg`, `morning-shift.vtt`.',
    'Open the article, and put the cursor on an empty line where the video should go.',
    'Open the **CMS Content** menu on the editor\'s toolbar and choose **Reel Fishy**. In other editors, press the **Reel Fishy** button under the editor.',
  ]),
  img('cms-menu.png', 4.4, 'TinyMCE keeps Reel Fishy in the CMS Content menu.'),
  numbers([
    'In **Files**, press **Browse…** next to **Video**. Joomla\'s Media Manager opens. Click the video, then **Select**.',
    'Do the same for **Poster image** and **Captions**. Browse opens in the video\'s folder, so they\'re one click away.',
    'Type a **Name for screen readers**: what the video is, such as *Morning shift*. Screen readers announce it as "Morning shift video player".',
    'Check **Your tag** at the bottom of the popup, then press **Insert video**.',
    'Save the article and look at it on the site. Press play once to check.',
  ]),
  img('popup-files.png', 3.6, 'The Files group, editing the Morning shift tag. Your tag builds itself at the bottom.'),
  P('The tag it writes looks like this. You can also type one yourself:'),
  code(['{reelfishy src="images/videos/morning-shift.mp4"', '  poster="images/videos/morning-shift.jpg"', '  captions="images/videos/morning-shift.vtt" label="Morning shift"}']),
  P('**To change a video later,** select its whole tag in the editor (triple-click the paragraph) and open Reel Fishy again. The popup opens with that tag\'s settings, and its button says **Update tag**. Selecting a video path or a YouTube link before opening the popup fills it in for you.'),
  tip('baitu-c.png', 'Bai Tu approves.', '**Name the files alike.** `morning-shift.mp4`, `morning-shift.jpg`, `morning-shift.vtt`, `morning-shift-chapters.vtt`. Browse opens next to the video, and in a year you\'ll still find them together.'),
);

// ----- The popup
add(H1('The popup, group by group'),
  P('The popup starts from the site\'s settings. Only what you change goes into the tag, and changed fields are marked •, so the video keeps following the site for everything else. **Reset to site settings** clears your changes.'),
  P('Tags work in articles, and in Custom modules with **Prepare Content** turned on.'),
  H2('Files'),
  table(['Field', 'What it\'s for'], [
    ['Video', 'Required. An MP4 or WebM file (a path from the site root, or a full `https://` link), or a YouTube, Vimeo or TikTok link.'],
    ['Poster image', 'The picture before play. JPG or PNG, the same shape as the video.'],
    ['Captions (.vtt or .srt)', 'Captions, and the transcript. One file, or one per language: `en:clip.vtt; es:clip-es.vtt`'],
    ['Audio descriptions (.vtt)', 'Short descriptions of what\'s on screen, read aloud when a visitor turns on AD. Languages work like captions.'],
    ['Chapters (.vtt)', 'Named sections on the seek bar.'],
    ['Seek thumbnails (.vtt)', 'Optional pictures for the seek bar. Without it, video files show live previews.'],
    ['Hotspots (.vtt)', 'Clickable labels at set times.'],
    ['Separate transcript (.vtt or .srt)', 'Only when the transcript should differ from the captions.'],
    ['Transcript to download', 'A TXT, DOC, DOCX or PDF. Adds a Download transcript button. It isn\'t searchable.'],
    ['Name for screen readers', 'What the video is, such as *Barn tour*.'],
  ], [3000, 6360]),
  H2('Look'),
  img('popup-look.png', 3.4, 'The Look group.'),
  table(['Field', 'What it\'s for'], [
    ['Icon set', 'Fishy (wrasse), Classic or Minimal buttons.'],
    ['Ambient glow', 'A soft glow around the player, in the video\'s colours.'],
    ['Confetti at the end', 'When a video file finishes.'],
    ['Theater mode button', 'Dims the page and enlarges the player (W).'],
    ['Live seek previews', 'A picture of the moment when hovering the seek bar.'],
    ['Hover preview on the poster', '**New in 1.2.0.** A silent 6-second preview when a mouse rests on the video before it\'s played.'],
    ['Sparkles', 'Bursts on play and pause, and a shimmer on the progress bar.'],
    ['Shape', 'Automatic, 16:9, 9:16, 4:3 or 1:1. Automatic: Shorts and TikTok are tall, files use their own shape, the rest are wide. Use 9:16 for a vertical video posted as a regular YouTube link.'],
    ['Loading screen', 'Automatic, swimming fish, or a plain ring.'],
    ['Play button image\nLoading screen image', 'Your own PNG or SVG instead of the wrasse.'],
  ], [3000, 6360]),
  tip('tancho-c.png', 'Tancho approves.', '**The sparkles are on purpose.** A burst on play, a glow in the video\'s colours, confetti at the end. Turn them off for one video here in Look, or for the whole site in the plugin. Visitors whose device asks for less motion never see them anyway.'),
  H2('Behavior'),
  table(['Field', 'What it\'s for'], [
    ['Transcript open', 'The transcript shows from the start.'],
    ['Captions on', 'Captions show from the start.'],
    ['Resume where left off', 'Remembers each visitor\'s place, in their own browser.'],
    ['Dock while scrolling', 'The mini player, when a playing video scrolls away.'],
    ['Carry-over between pages', 'The video follows the visitor to other pages on the site.'],
    ['Picture-in-picture button', 'The browser\'s own floating video (video files).'],
    ['Frame tools (step, save PNG)', '**New in 1.2.0.** Grab a frame in the Share panel, and the , and . keys.'],
    ['Loop', 'Starts again at the end, or repeats the clip.'],
    ['Audio description on', 'Descriptions are read from the start.'],
    ['Load on click', 'Only the poster loads until play. For big files, and pages with several videos. It also turns off Hover preview.'],
    ['Dock corner', 'Bottom right or bottom left.'],
  ], [3000, 6360]),
  H2('Advanced'),
  img('popup-advanced.png', 3.4, 'Advanced, with an end screen: a page link and an email link.'),
  table(['Field', 'What it\'s for'], [
    ['Start at, End at', 'Play part of the video, in seconds or m:ss. With Loop, it repeats that clip.'],
    ['Playback speeds', 'The speeds offered, such as `0.5,1,1.5,2`.'],
    ['Search lead-in (seconds)', 'Jumping to a transcript match starts this early, so the sentence isn\'t cut off.'],
    ['End screen', 'On or off for this video.'],
    ['Show end screen early (seconds)', 'Fades in this many seconds before the end. 0: only at the end.'],
    ['End screen message\nButton 1 and 2: text and link', 'Empty fields use the site\'s. A link can be a page (`/visit`), another site (`https://…`), an email (`mailto:…`) or a phone number (`tel:…`).'],
    ['Video ID', 'A short, stable name such as `morning-shift`. Share links and playlists use it.'],
  ], [3000, 6360]),
);

// ----- Browse
add(H1('Finding files: Browse'),
  P('Every file field has a **Browse…** button. In the administrator, it opens Joomla\'s Media Manager, showing only the kind of file that field takes. Click a file, then **Select**. **Upload** and **Create New Folder** work here too.'),
  img('mm.png', 6.2, 'Browse for Captions: only the VTT and SRT files in the folder are listed.'),
  bullets([
    '**Where it opens:** the folder of the file already in the field, else the last folder you used for that kind of file, else the video\'s folder.',
    '**The simple picker:** on the front end, for people who can\'t manage media, or for file types the Media Manager isn\'t set up for, Browse opens Reel Fishy\'s own simple picker. It\'s also the **Simple picker** button in the Media Manager.',
    '**Typing works too.** Paths start from the site root, without a slash: `images/videos/morning-shift.mp4`.',
  ]),
  P('If Browse doesn\'t list your VTT files, the site admin needs to add them to the Media Manager (see *Setting up the site*).'),
);

// ----- VTT files
add(H1('Captions, chapters and other VTT files'),
  P('A VTT (WebVTT) file is plain text: a `WEBVTT` line, then blocks of a time span and its text, with a blank line between blocks. Write one in any text editor and save it as UTF-8 with a `.vtt` ending, or export one from a captioning tool. SRT files (numbered blocks, with commas in the times) work for captions and transcripts.'),
  H2('Captions'),
  code(['WEBVTT', '', '00:00:00.500 --> 00:00:04.000', 'Morning shift at the sanctuary.', '', '00:00:04.000 --> 00:00:09.000', 'Our newest volunteer reports for duty.']),
  bullets([
    'Keep each caption to one or two short lines, on screen long enough to read.',
    'The transcript is built from the same file, a line per caption. A phrase that runs across two captions is still found by search.',
    '**Several languages:** one file per language, each with its language code: `en:morning-shift.vtt; es:morning-shift-es.vtt`. The visitor\'s browser language picks the first one; the captions menu lists the rest, each named in its own language (English, Español). With a language already in the field, Browse adds another file as `xx:` for you to fill in.',
  ]),
  H2('Chapters'),
  code(['WEBVTT', '', '00:00:00.000 --> 00:00:09.000', 'Arrival', '', '00:00:09.000 --> 00:00:20.000', 'The treadmill']),
  P('Each chapter\'s text is its name. The seek bar splits at each chapter, and hovering shows its name. Search engines see chapters as key moments.'),
  H2('Hotspots'),
  code(['WEBVTT', '', '00:00:02.000 --> 00:00:20.000', 'Meet the crew | /crew | top-right', '', '00:01:05.000 --> 00:01:15.000', 'Skip to feeding time | t=2:30 | bottom-left']),
  bullets([
    'Each cue reads `Label | link | corner`. Corners: `top-left`, `top-right` (the default), `bottom-left`, `bottom-right`. Several at once stack.',
    'A page on your site opens there (and the video can follow in the mini player). Another site opens in a new tab. `mailto:` and `tel:` open the email or phone app. `t=2:30` jumps to that time.',
    'For YouTube, Vimeo and TikTok they show below the player, never on it.',
  ]),
  H2('Audio descriptions'),
  P('For visitors who can\'t see the screen: short descriptions of what\'s happening, read aloud by the visitor\'s browser when they turn on **AD** (or press D).'),
  code(['WEBVTT', '', '00:00:09.000 --> 00:00:13.500', 'A white-and-black cat climbs into a big wheel and starts to walk.']),
  bullets([
    'Put each one in a gap in the speech, and end its cue where the next speech starts.',
    'While a description is read, the video\'s volume drops to about a third. If it runs past its cue, the video pauses until it\'s done.',
  ]),
  H2('Seek thumbnails (optional)'),
  P('Video files show live previews when hovering the seek bar, so most videos don\'t need this. For YouTube, Vimeo or TikTok, or for a lighter preview, a thumbnails VTT points each time span at a picture, or at one spot in a sprite image: `sprite.jpg#xywh=0,0,160,90`.'),
  tip('cocoa-c.png', 'Cocoa approves.', '**Captions aren\'t only for people who can\'t hear.** Plenty of visitors watch with the sound off. One captions file also gives you the transcript, its search, and text that search engines can read.'),
);

// ----- YouTube etc.
add(H1('YouTube, Vimeo and TikTok'),
  P('Paste a YouTube, Vimeo or TikTok link into **Video**. The video plays in that service\'s own player, with its own controls, and the Reel Fishy bar sits below it. Your captions file, transcript, chapters, hotspots, clips, share links, resume and mini player all still work.'),
  img('emb-screen.png', 5.0, 'A YouTube video behind its privacy screen. Nothing loads from YouTube until play is pressed.'),
  H2('The privacy screen'),
  bullets([
    'Nothing loads from YouTube, Vimeo or TikTok (no player, script or picture) until the visitor presses play. The screen says where the video comes from and links to that service\'s privacy policy.',
    'Visitors can tick **Always load YouTube videos on this site**. Their browser remembers it, for each service separately.',
    'Videos play from youtube-nocookie.com, and in Vimeo\'s do-not-track mode, either way.',
    '**Add a Poster image.** Without one, the screen is a plain dark panel.',
  ]),
  H2('Links it understands'),
  table(['Service', 'Links'], [
    ['YouTube', '`youtube.com/watch?v=…`, `youtu.be/…`, `youtube.com/shorts/…`, `youtube.com/embed/…`, `youtube.com/live/…`'],
    ['Vimeo', '`vimeo.com/123456`, `vimeo.com/123456/abcdef` (unlisted), `player.vimeo.com/video/123456?h=abcdef`'],
    ['TikTok', '`tiktok.com/@name/video/123…`, `tiktok.com/embed/v2/123…`, `tiktok.com/player/v1/123…`. Paste a short `vm.tiktok.com` link into the popup, and it swaps it for the full link.'],
  ], [1600, 7760]),
  H2('What\'s different'),
  table(['', 'YouTube', 'Vimeo', 'TikTok'], [
    ['Speed', 'Yes', 'Some accounts only', 'No'],
    ['Volume', 'Yes', 'Yes', 'Mute only'],
    ['Their own captions', 'In their player', 'In their player', '—'],
    ['Your captions file', 'Below the player, and the transcript', 'Below the player, and the transcript', 'Below the player, and the transcript'],
    ['Shape', 'Wide; Shorts are tall', 'Wide, unless you pick a Shape', 'Tall'],
    ['Hover preview, Save frame, picture-in-picture, confetti', 'No', 'No', 'No'],
  ], [2760, 2200, 2200, 2200]),
  P('If a video\'s owner blocks embedding, the player says so and links to it. If the site admin has switched a service off, its videos show "YouTube videos are turned off on this site" with a link instead.'),
);

// ----- Playlists
add(H1('Playlists'),
  P('One player can hold several videos, with a track list under it. When a video ends, **Up next** counts down five seconds to the next one.'),
  numbers([
    'Open Reel Fishy with the cursor on an empty line, and tick **Playlist: several videos in one player**.',
    'Type a **Playlist title**, such as *Barn tour*.',
    'Fill in the first video (Video, Poster image, Captions, Name for screen readers), give it a **Video ID** under Advanced, and press **Add to playlist**.',
    'Repeat for each video. A playlist can mix files, YouTube, Vimeo and TikTok.',
    'Reorder with the arrows, change a video with **Edit**, or remove it with ×. Then press **Insert playlist**.',
  ]),
  img('popup-playlist.png', 2.9, 'A three-video playlist in the popup, ready to insert.'),
  bullets([
    'Look and Behavior apply to the whole playlist. Each video keeps its own files, captions, chapters, hotspots, Video ID, start and end.',
    'To change a playlist, select all of it, from `{reelfishy-playlist …}` to `{/reelfishy-playlist}`, and open Reel Fishy. The button says **Update playlist**.',
    'Give every video a Video ID. A share link then opens the right video, and the mini player keeps the right one.',
    'Visitors can press Shift+N and Shift+P for the next and previous video.',
  ]),
  img('upnext.png', 3.4, 'The end screen of a playlist video, with Up next counting down.'),
);

// ----- End screen
add(H1('The end screen'),
  P('When a video finishes, the end screen can show a message and up to two buttons, plus **Replay**. It fades in 2 seconds before the end, while the last moments play.'),
  img('endcard.png', 4.4, 'An end screen with two buttons, and confetti.'),
  bullets([
    'The site admin sets the site\'s message and buttons in the plugin. A video\'s own Advanced fields replace them one at a time: fill in only Button 2, and the site\'s message and Button 1 stay.',
    'To turn it off for one video, untick **End screen**. To hide just the site\'s Button 1 on one video, the tag needs `end-button=""`.',
    '**Button links:** a page (`/visit`), another site (`https://…`, which opens a new tab), an email (`mailto:hello@example.com`) or a phone number (`tel:+13045550100`). Email and phone links open the visitor\'s email or phone app. **New in 1.2.0.**',
    '**Show end screen early:** 0 to 15 seconds. 0 waits for the very end. Seeking back hides it again.',
    'For YouTube, Vimeo and TikTok the end screen sits below their player.',
  ]),
);

// ----- What visitors can do
add(H1('What visitors can do'),
  P('Knowing what visitors get helps you answer their questions, and check a video before it goes live.'),
  img('front.jpg', 3.4, 'The Morning shift article on the site, before play.'),
  img('anat.jpg', 5.6, 'Paused at 0:11, with captions on and the transcript open and searched.'),
  table(['To', 'Visitors'], [
    ['Play and pause', 'Click the video or the play button, or press Space or K.'],
    ['Move around', 'Click or drag the seek bar. J and L jump 10 seconds, ← and → 5 seconds, 0–9 jump to 0–90%. Hovering the seek bar shows the moment and the chapter.'],
    ['Captions', 'Tap **CC**. Hold it (or right-click it, or press ↑/↓ on it) for language, size and background. The choice is remembered across the site.'],
    ['Transcript', 'The transcript button, or T. Type in the search box and press Enter for the next match; click a line to jump to it.'],
    ['Speed', 'Tap the speed button to step through speeds; hold it for the list. < and > work too.'],
    ['Audio description', 'The **AD** button, or D, when the video has descriptions.'],
    ['Theater', 'The theater button or W dims the page and enlarges the player. Esc closes it.'],
    ['Fullscreen, mute, volume', 'F, M, and ↑/↓.'],
  ], [2400, 6960]),
  img('cc-menu.jpg', 4.8, 'Holding CC opens the captions menu.'),
  H2('Sharing a moment or a clip'),
  img('share.jpg', 4.8, 'The Share panel with a clip from 0:09 to 0:20. Grab a frame is at the bottom.'),
  bullets([
    '**Copy link at 0:14** copies a link to this moment. Opened, it scrolls to the video, jumps to that moment, and waits for one tap.',
    '**A clip:** set Start and End (**Now** fills in the current time; I and O do the same from the keyboard), tick **Loop this clip** if wanted, and press **Copy clip link**. The clip shows as a band on the seek bar.',
    'Each transcript line has its own link button (hover the line, or press S on it).',
    'Links end like `#rf=morning-shift&t=9,20&loop`. They use the Video ID; without one, they use the video\'s place on the page, which changes if a video is added above it.',
  ]),
  H2('Grab a frame (new in 1.2.0)'),
  bullets([
    '**‹ Frame** and **Frame ›** pause and step one frame back or forward. The , and . keys do the same.',
    '**Save frame** downloads the current frame as a full-size PNG, named after the video and the time: `morning-shift-0-14-5.png`.',
    'Video files only. A file hosted on another site can only be saved if that site allows it; otherwise the panel says so.',
  ]),
  H2('Hover preview (new in 1.2.0)'),
  P('Before a video has been played, resting a mouse on it fades in a silent preview over the poster: six seconds from the start (or from Start at), repeating until the mouse leaves. Pressing play starts the real video as usual. It doesn\'t happen on touch screens, for YouTube, Vimeo or TikTok, with Load on click, or for visitors whose device asks for less motion or to save data.'),
  P('To start the preview somewhere livelier, give the tag a time: `hover-preview="0:12"`. `hover-preview="off"` turns it off for one video.'),
  H2('The mini player'),
  img('docked.png', 3.2, 'The mini player, docked in the corner.'),
  bullets([
    '**Dock while scrolling:** when a playing video scrolls out of view, it docks to a corner and keeps playing. The arrow scrolls back to it; × closes it.',
    '**Carry-over:** if a video is playing when the visitor goes to another page on the site, it reopens there in the corner at the same moment and waits for one tap (browsers don\'t let sound start by itself). The arrow goes back to the page it came from.',
    '**Picture-in-picture:** in Chrome, Edge and Safari, the browser\'s own floating video (video files only).',
  ]),
  tip('kokido-c.png', 'Kokido approves.', '**"I found something."** Share links are the easiest way to point someone at the good part. Give the video a Video ID before anyone shares it, and their links keep working even when the page changes.'),
  H2('Keyboard'),
  P('These work once the player has focus (click it, or Tab to it):'),
  table(['Keys', 'Action'], [
    ['Space / K', 'Play / pause'], ['J / L', 'Back / forward 10 seconds'], ['← / →', 'Back / forward 5 seconds'], ['↑ / ↓', 'Volume'],
    ['0–9', 'Jump to 0–90%'], ['Home / End', 'Start / end'], ['< / >', 'Slower / faster'], [', / .', 'Back / forward one frame (video files)'],
    ['C · T · D', 'Captions · transcript · audio description'], ['/', 'Search the transcript'], ['Enter / Shift+Enter', 'Next / previous match'],
    ['S', 'Share panel (on a transcript line: copy a link to that line)'], ['I / O', 'Set the clip start / end to now'],
    ['F · M · W', 'Fullscreen · mute · theater mode'], ['Shift+N / Shift+P', 'Next / previous video in a playlist'], ['Esc', 'Clear the search, close the Share panel, or leave theater mode'],
  ], [2400, 6960]),
  H2('Accessibility'),
  bullets([
    'Every control is a labeled button that works from the keyboard, and screen readers hear what changes.',
    'Captions in several languages, with size and background the visitor controls.',
    'Audio description, read aloud by the browser.',
    'Sparkles and other animations switch off for visitors whose device asks for less motion.',
    '**Your part:** captions on every video with speech, a Name for screen readers, and descriptions where the picture carries meaning.',
  ]),
);

// ----- Site setup
add(H1('Setting up the site'),
  P('This chapter is for site admins.'),
  H2('Installing and updating'),
  numbers([
    '**System → Install → Extensions**, and upload `pkg_reelfishy-1.2.0.zip`.',
    'On a first install both plugins switch on by themselves: *System - Reel Fishy* and *Button - Reel Fishy*. The installer stops, and says why, on PHP below 8.2 or Joomla below 5.',
  ]),
  P('Updates arrive through Joomla: **System → Update → Extensions** offers new versions, and **System → Update Sites** lists one *Chaotic Fish Design* entry, shared by every CFD extension.'),
  P('**Moving from Bioluminescence.** Up to 1.0.1, Reel Fishy was called Bioluminescence, and Joomla sees the new name as a new extension. Install Reel Fishy anyway: it copies the old settings, switches the old plugins off, and shows a message. Then go to **System → Manage → Extensions**, search for *Bioluminescence*, and uninstall the package. Tags don\'t change.'),
  H2('The plugin\'s settings'),
  P('**System → Plugins → System - Reel Fishy.** These are the starting point for every video; a tag only carries what\'s different.'),
  img('plg-basic.png', 6.3, 'The Plugin tab: the effects, the new Hover preview and Frame tools, icons and loading.'),
  table(['Tab', 'What\'s there'], [
    ['Plugin', 'Sparkles, Ambient glow, Confetti at the end, Theater mode button, Live seek previews, Hover preview, Frame tools, Icon set, Loading screen, Play button image, Loading screen image, Loop videos, Load videos (with the page or on click), Resume where left off, Captions on by default, Playback speeds'],
    ['Transcript', 'Transcript open by default, Search lead-in'],
    ['Captions and descriptions', 'Caption size and background (visitors can change both), Audio description on'],
    ['End screen', 'The site\'s message, two buttons with links, and how many seconds early it shows. All empty: no end screen.'],
    ['Mini player', 'Dock while scrolling, Dock position, Carry-over between pages, Carry-over expires after (minutes), Picture-in-picture button'],
    ['YouTube, Vimeo, TikTok', 'Allow each service, Privacy screen, Offer "always load", YouTube thumbnail on the screen, Notice text'],
    ['Search engines', 'Video structured data, for videos in articles'],
    ['Editor button', 'Browse folders: the top-level folders the simple picker can open'],
    ['Colors', 'The four accent colours'],
  ], [2400, 6960]),
  img('plg-embeds.png', 5.4, 'The YouTube, Vimeo, TikTok tab.'),
  bullets([
    '**Hover preview and big files:** the preview downloads the start of the video while a mouse rests on it. With very large files, consider turning it off, or using Load on click on those videos.',
    '**Carry-over** loads the player script on every page, so a video can follow the visitor.',
    '**YouTube thumbnail on the screen** is off by default, because showing it contacts YouTube before the visitor presses play.',
  ]),
  H2('Setting up the Media Manager'),
  P('Browse uses the Media Manager wherever it can show the file type, and the simple picker everywhere else. These one-time settings let the Media Manager handle every field.'),
  numbers([
    '**Show the files folder** (if videos live there): **System → Plugins → Filesystem - Local**, and under **Directories** add `files`. Joomla 6 lists it already; Joomla 5 only lists `images`.',
    '**System → Global Configuration → Media:** add these file types, then Save.',
  ]),
  table(['File type', 'Allowed Extensions', 'Also add to', 'Used for'], [
    ['svg', 'Add', 'Allowed Image Extensions', 'Mascot images'],
    ['vtt, srt', 'Add', 'Allowed Document Extensions', 'Captions, chapters, transcripts'],
    ['docx', 'Add', 'Allowed Document Extensions', 'Transcript downloads'],
    ['webm', 'Already there', 'Allowed Video Extensions', 'WebM video'],
  ], [1500, 2000, 3060, 2800]),
  P('This is a guess, not yet tested: if Joomla still refuses a VTT or SRT upload, add `text/vtt` and `text/plain` to **Legal MIME Types**, or upload those files by FTP. Picking files that are already there works either way.'),
  H2('Content Security Policy'),
  P('If the site sends a Content Security Policy (Joomla\'s HTTP Headers plugin), YouTube, Vimeo and TikTok must be allowed. This list is a guess, not yet tested against a live policy: `script-src https://www.youtube.com https://player.vimeo.com`, `frame-src https://www.youtube-nocookie.com https://player.vimeo.com https://www.tiktok.com`, and `img-src https://i.ytimg.com` if YouTube thumbnails are on.'),
  tip('hawke-c.png', 'G. Hawke approves.', '**Set it once, change it rarely.** Every video starts from these settings, and a tag only carries what\'s different. Change the site\'s end screen here, and every video without its own gets it at once.'),
);

// ----- Checklist
add(H1('Before it goes live'),
  P('Reel Fishy takes care of keyboard use, screen readers and the privacy screen. What it can\'t check is whether the video is right, so run through this list.'),
  checks([
    'The video plays on the site, on a computer and on a phone.',
    'It has a **Poster image**.',
    'Captions on every video with speech, and their timing matches.',
    'Several caption files each start with a language code (`en:`, `es:`).',
    '**Name for screen readers** says what the video is.',
    'A **Video ID** on anything people may share or link to.',
    'End screen buttons have text and a working link.',
    'Hotspot links go where they should.',
    'Big files: **Load on click**, or a smaller copy.',
    'YouTube, Vimeo or TikTok: the privacy screen shows, and the video plays after pressing play.',
    'In a Custom module: **Prepare Content** is on.',
    'Keyboard only: Tab to the player, play it, and turn captions on.',
  ]),
);

// ----- FAQ
const faq = [
  ['The tag shows as text on the page.', '*System - Reel Fishy* is off (**System → Plugins**), or the tag is in a Custom module without Prepare Content. A tag inside a code block, or starting with a backslash (`\\{reelfishy …}`), shows as text on purpose.'],
  ['There\'s no Reel Fishy button.', 'In TinyMCE, look in the **CMS Content** menu rather than the toolbar. Otherwise *Button - Reel Fishy* is switched off.'],
  ['The video plays, but there\'s no CC button.', 'The captions path is wrong, or the file isn\'t VTT or SRT. Open the path in a browser tab: you should see the text, and a VTT starts with `WEBVTT`.'],
  ['Captions start in the wrong language.', 'The visitor\'s browser language picks first. Give each file its language code; after that, each visitor\'s choice is remembered.'],
  ['Browse doesn\'t list my VTT files.', 'The Media Manager isn\'t set up for them (see *Setting up the Media Manager*). Type the path, or use the **Simple picker**.'],
  ['"YouTube videos are turned off on this site."', 'That service is switched off in the plugin\'s **YouTube, Vimeo, TikTok** tab.'],
  ['A YouTube video says it can\'t be played here.', 'Its owner has blocked embedding. The Watch on YouTube link still works.'],
  ['A TikTok link shows a notice instead of a video.', 'Short `vm.tiktok.com` links don\'t include the video\'s number. Paste the link into the popup, which expands it.'],
  ['Vimeo won\'t change speed.', 'Vimeo only allows speed changes on some accounts. The player says so when Vimeo refuses.'],
  ['There\'s no hover preview.', 'It\'s skipped on touch screens, for YouTube, Vimeo and TikTok, with Load on click, and for visitors with reduced motion or data saving on. Check **Hover preview** in the popup and the plugin.'],
  ['Save frame says the site doesn\'t allow it.', 'The video file lives on another site that doesn\'t allow it. Use a copy on your own site.'],
  ['A share link opens the wrong video.', 'The video has no Video ID, and a video was added above it. Give it one; links made after that keep working.'],
  ['The mini player appears in the wrong place.', 'This is a guess: the template wraps the page in something with a CSS transform or filter, which pins the mini player to that box instead of the screen. Ask whoever looks after the template.'],
  ['My change doesn\'t show.', 'The page is cached: **System → Clear Cache**, then reload.'],
];
add(H1('FAQ and troubleshooting', false), ...faq.map(([q, a]) => new Paragraph({ children: [...runs('**' + q + '**'), new TextRun(' '), ...runs(a)], spacing: { after: 140 } })),
  tip('ziggy-c.png', 'Ziggy approves.', '**Still stuck?** Select the tag, open Reel Fishy, and read **Your tag** at the bottom. Most of the time, it\'s a path.'));

// Contents page
const contents = [
  new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: true, children: [new TextRun('Contents')] }),
  ...toc.map((t) => new Paragraph({
    spacing: { after: 80 }, tabStops: [{ type: TabStopType.RIGHT, position: CONTENT_W, leader: 'dot' }],
    children: [new TextRun(t.text), new TextRun('\t'), new TextRun('@@P:' + t.id + '@@')],
  })),
];
C.splice(contentsAt, 0, ...contents);
fs.writeFileSync(path.join(__dirname, 'toc.json'), JSON.stringify(toc.map((t) => ({ ...t, page: PAGES[t.id] || '' })), null, 1));

// ---------- document ----------
const smallRun = (text, extra = {}) => new TextRun({ text, size: 16, color: MUTED, ...extra });
const doc = new Document({
  creator: 'Chaotic Fish Design', title: TITLE, description: 'Training guide for Reel Fishy 1.2.0',
  styles: {
    default: { document: { run: { font: BODY, size: 22, color: INK } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: HEAD, size: 36, bold: true, color: PURPLE }, paragraph: { spacing: { before: 120, after: 200 }, keepNext: true, outlineLevel: 0 } },
      { id: 'RFFooter', name: 'RF Footer', basedOn: 'Normal', run: { size: 16, color: MUTED }, paragraph: { spacing: { after: 0 } } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: HEAD, size: 26, bold: true, color: PURPLE }, paragraph: { spacing: { before: 300, after: 120 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: { config: [
    { reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
    { reference: 'steps', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
  ] },
  sections: [{
    properties: { titlePage: true, page: { size: { width: 12240, height: 15840 }, margin: { top: 1300, bottom: 1200, left: 1440, right: 1440, header: 600, footer: 600 } } },
    headers: {
      first: new Header({ children: [new Paragraph({ children: [] })] }),
      default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: 'Chaotic Fish Design', bold: true, size: 16, color: PURPLE })] })] }),
    },
    footers: {
      first: new Footer({ children: [new Paragraph({ children: [] })] }),
      default: new Footer({ children: [new Paragraph({ style: 'RFFooter', tabStops: [{ type: TabStopType.RIGHT, position: CONTENT_W }], children: [
        smallRun(TITLE + ' · ' + VERSION + '\t'),
        new TextRun({ children: ['Page ', PageNumber.CURRENT, ' of ', PageNumber.TOTAL_PAGES], size: 16, color: MUTED }),
      ] })] }),
    },
    children: C,
  }],
});

Packer.toBuffer(doc).then((buf) => {
  const out = path.join(__dirname, 'raw.docx');
  fs.writeFileSync(out, buf);
  console.log('wrote', out, toc.length, 'sections');
});
