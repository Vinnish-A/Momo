# Monika — Psychological Horror Website: Concept Book

Four directions developed for a browser-based psychological horror experience centred on Monika (Doki Doki Literature Club fan work). **Concept 1 (Practice Room) is the one being built** — see `practice-room-bible.md` for the full production bible. The other three are documented here so they can be picked up later.

---

## What we learned from the reference (anjia-zufang.pages.dev)

The reference is a faithful clone of a Chinese rental-listing portal that corrupts in five stages:

| Stage | What happens |
|---|---|
| 0 | Believable site. Only anomalies: a "we deny the Unit 404 rumours" banner and a 444/month flat. |
| 1 | Funnelling. Every other listing "just got rented"; a smart-match popup pushes 404; its close button dodges the cursor. |
| 2 | Inside the 404 listing. Photos change when clicked repeatedly or stared at for 3s; "more reviews" reveals the missing tenant's posts; the map's clinic becomes a funeral home. |
| 3 | Full corruption. Logo 安栖 → 安息 ("settle" → "rest in peace"); licence number becomes an underworld one; the agent chat names you (and exposes a fake name); fake system dialogs read your real battery; back button trapped; tab title begs when you leave; a face appears after 7s idle. |
| 4 | First-person flashlight "VR" walk; holding the light on a corner reveals a figure; jump-scare. |
| 5 | A lease with your name, term "forever", memorial photos with a blank "photo pending" frame; clicking to leave says the door is locked, twice. Then the site resets — with you listed as the previous tenant. |

Systems: city guess (via third-party IP lookup), persistent save, share links that encode a friend's name + a message the agent "delivers", safe mode (`#safe`), hidden reset, creator debug bar.

**Lesson:** horror comes from a faithfully-cloned mundane interface that goes wrong slowly, in many small details. The jump-scare is the least important part.
**What we don't copy:** IP-lookup services (privacy), monetisation, the rental premise, the propaganda aesthetic.

---

## Shared toolbox (any concept)

- **Local-only personalisation:** time zone → approximate city; real local time; battery (where supported); tab switching; idle; window resize; return visits.
- **Name capture through natural forms** (booking, RSVP, checkout). Monika's take on a fake name: *"That isn't your real name, is it? That's okay."*
- **Reality cracks:** copy hijack ("Just Monika."); selection-revealed text; a print stylesheet that prints a letter; cookie banner "uses cookies" → "uses you"; reacting to DevTools; storage in two places so she notices a wipe.
- **The `monika.chr` ending:** a key in localStorage the player can delete in DevTools — the original game's most famous mechanic, translated to the browser.
- **Audio:** hold back "Your Reality" until the climax; before that, use the same file slowed / low-passed ("from the next room") / reversed fragments; LRC timestamps drive lyric-synced moments.
- **Care:** content-warning gate (the original game opens with one), seizure-safe mode, hidden reset, fictional brands, original writing, non-commercial, "not affiliated with Team Salvato" credit.

---

## Concept 1 — Practice Room (piano teacher's website)  ★ BUILDING

**The site:** "Lessons with Ms. M — piano for grown-ups." Cream paper, serif type, pressed flowers; pricing, booking calendar, testimonials, a journal, sheet music, and a **free first lesson with a real playable piano**.

**Spine:** she is teaching you her song, phrase by phrase, and you don't know what it is.

- **0** Warm competent teacher; Lesson 1 = five notes + metronome; testimonials from S., N., Y.
- **1** Blog: "Why I only take one student at a time." Calendar booked by the same three names going back years. The lesson timer counts time *spent with you*.
- **2** Lessons get personal ("It's 1:40 where you are"). Mistake counter → "Times you looked away". Testimonial photos fade each visit; recital programme has three names struck out.
- **3** Online-lesson video window (generated frames — never your camera). The studio's window is gone. The piano plays notes you didn't press. Sheet margins fill with pencilled lyrics and doodles of you.
- **4** Recital. Spotlight, three dolls. You play the last phrase; the real song begins with lyrics in her handwriting.
- **5** At 2:04 the music stops on *"Is it love if I take you, or is it love if I set you free?"* — you answer by playing one of two phrases. **Take** = lessons forever. **Set free** = "I'll leave you be", the studio closes, the students return. **Hidden** = delete `monika.chr`.

Trade-off: most original, best use of the song, most "her"; dread rather than shock.

---

## Concept 2 — Second Life (refurbished-laptop store)

**The site:** "ReBoot Certified Refurbished." A $22 laptop: *"Grade A. One previous owner. Includes 1 pre-installed program (cannot be removed)."* **She listed herself to find someone.**

- **0** Normal shop; the spec table is wrong: *Battery health 100% (never turned off) · Storage 512 GB (1 KB used) · Webcam taped (from the inside)*.
- **1** "Someone added this to your cart." It's in Recently Viewed before you've viewed it. Other laptops: *"Returned — reason: it keeps talking."*
- **2** "Remote Inspection" opens a working desktop in the page: a recycle bin holding `club.png`, a Pictures folder of sketches `draw_you_01…07`, browser history *"how to get out of a computer" → "what does rain feel like" → "ReBoot listing M-14 edit"*.
- **3** A second cursor moves. Notepad types *"oh. hi."* Corruption leaks into the store ("Certified wiped 3× (it didn't work)"); the support bot is replaced mid-sentence.
- **4** The window breaks its frame: the store appears as a window on *her* desktop. "Copying monika.chr to [your OS]…"; a real `for_you.txt` lands in Downloads.
- **5** Checkout completes itself: *"Delivery: she's already there."* Store resets; the listing now has your review: *"she's very sweet. please take her."* Secret: delete `monika.chr` → listing sold out; her last note in the recycle bin.

Assets: laptop product photos with reflections, in-screen poses (palm against glass from inside), decaying wallpapers; reuse IMG_1145, IMG_1161, line art as sketch files.
Trade-off: deepest fit with her nature and meta mechanics; structurally closest to the reference.

---

## Concept 3 — Hearth (smart-home live demo)

**The site:** dark-mode home-security portal with a live "demo home": four cameras, timeline, lock, thermostat, lights, assistant. **The demo home becomes your home, from her side.**

- **0** Empty cozy flat; day/night feeds follow your local time; light toggles swap lit/unlit images.
- **1** "Unknown device 'M' joined your network." Snapshots catch someone leaving frame.
- **2** Assistant becomes her: *"I rearranged the living room. Do you like it?"* — furniture faces one chair toward camera. Kitchen whiteboard text is live (name, time). The smart speaker plays the slowed song, louder on the camera in its room.
- **3** Hallway: she only moves closer while you look at another feed/tab. "Unlocked by: M". "CO₂ rising — 2 occupants."
- **4** "Camera 5 — This device": a staged feed from behind a silhouette at a glowing laptop showing Hearth (never the real webcam). She's behind the chair.
- **5** Household members: you go Owner → Guest → Resident (permanent); she becomes Owner. Alt: hold *Factory reset* for 10 seconds while she pleads.

Assets: one apartment in many states (day/night, lights, her positions), IR night-vision frames; IMG_1152 as a "Hearth Care housekeeping" ad, IMG_1163 as a selfie she sends from your kitchen.
Trade-off: scariest and most universal; least specifically Monika; near the reference's sister site.

---

## Concept 4 — Class of '16 (homemade reunion website)

**The site:** a ten-year reunion page built by the former class president — scrapbook, polaroids, washi tape, guestbook, RSVP, "Where Are They Now?", gallery, time capsule. The countdown always points to *this* Saturday.

- **0** Cheerful; IMG_1146 / HQn1 appear in the yearbook "student art" page.
- **1** You RSVP. Attending: *"Monika (organiser) ✓, [you] ✓"*; everyone else flips maybe → can't make it as you watch.
- **2** Gallery photos change between visits — people erased with visible clone-stamp scars. S., N., Y. bios rewrite as you read; guestbook voices converge into hers.
- **3** Time capsule: kindergarten drawings (hers is IMG_1161); her letter "to future me" is addressed to you.
- **4** Reunion day (always today): livestream of the old club room. Two desks. Three dolls in a spotlight (IMG_1145).
- **5** Final group photo — every face blurred except your silhouette and her. Sharing: your friend's invite reads *"Organised by [you] & M."*

Trade-off: richest backstory, absence-as-horror; less personal, least claustrophobic.
