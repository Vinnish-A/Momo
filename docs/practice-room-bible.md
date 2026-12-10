# The Practice Room: production bible

> **Superseded by `v3-plan.md`.** This is the v2 bible. The premise below (she learns you; the bar of rest) was replaced in v3 by: she is a drawn teacher who takes real parts from her students and, in the end, your self; lessons are video calls that open on the previous student's last chat; the recital asks 你看，我像不像你？. Kept for background only.

*A psychological horror website, made as Doki Doki Literature Club fan work. Concept 1 of four; the others are in `concepts.md`.*

## Premise

The player finds an ordinary small-business website for **Ms. M**, a piano teacher who offers a free trial lesson in the browser. The lessons are real: she teaches *Your Reality* one line at a time, from a score transcribed bar by bar from the published piano arrangement (`material/spectre`).

**Spine: she is learning you.** While you learn her song, she learns you:
- She records every review.
- She plays back your hesitations exactly.
- She writes down true details about you on a lesson-notes card.
- In the duet, she plays the notes you always stop on, a moment before you would.

The song's last line is "I'll leave you be", followed by a whole bar of rest. **That rest is the choice.**

**Rules of the production:**
- No glitches, flicker, static, jump scares, name reveals or a changing logo. The shop front never changes its words; only the light in the photographs changes, and only what she knows.
- Every detail serves the spine.
- She never says her name.

## Structure

`stage` equals the number of lessons completed (0–4). State is stored in localStorage `practice-room`. Her file is `monika.chr`, and a shadow copy is kept in `pr_shadow` (see Meta).

| Stage | What changes |
|---|---|
| 0 | Ordinary teacher site. Timetable: S (Tue 15:00), N (Thu 16:00), Y (Fri 17:00), each slot holding a weekly ▶ review recording. |
| 1 | New post: *Why I only take one student at a time*. The hero photo stays in afternoon light. |
| 2 | Testimonials read "· finished". The hero photo is in evening light. The programme lists S/N/Y as finished and adds you. New post: *Notes on a new student*, which quotes your real pause from the review recording. |
| 3 | Night photo. Your name fills a slot every day at the hour you first came, with your recording. More posts. |
| 4 | Every route leads to the Recital. |

The other students' recordings are synthesised from note data and identical every week, stumble included:
- **S** plays F♮ before F♯ in bar 3 of the Minuet.
- **N** plays G before G♯ in *Für Elise*.
- **Y** goes silent in the middle of the Gymnopédie phrase.

Paging back through the timetable shows the same waveform, week after week.

## The music (`js/score.js`)

- **Score data:** bars 1–12, 56–57 and 70–78, both hands, in a compact token format.
  - Melody is the top note; inner voices are best-effort.
  - The parser warns if a bar doesn't sum to four beats.
- **Engraver:** one staff with real rhythm: stems, beams per beat, flags, dots, ties, rests, ledger lines, 8va, bar numbers, note names, words and pencil marks. Her notes are grey.
- **`PR.perform` (wait mode):**
  - The playhead stops at each of your notes, and the accompaniment waits too ("I'll hold the beat for you" is literally true).
  - The key lights exactly when its beat arrives, so the light also teaches the rhythm.
  - Records lag and wrong notes per note.
  - Modes: `auto` (she plays), `replay` (she plays back a recording of you, hesitations and wrong notes included) and `anticipate` (she plays chosen notes of yours just before you would).

## The lessons (`js/lesson.js`)

Each lesson ends with a **lesson-notes card** (课后反馈) holding true details: the try on which you counted the rest, where you stopped and for how long, when you came.

1. **Trial lesson** (afternoon).
   - Name, then a sound check, then find C.
   - She plays line A (bars 5–7). She teaches the crotchet rest at the start of bar 5: press during it and you get "Rests need counting too", and the attempt restarts.
   - You play A with lit keys. Recorded.
2. **Review** (evening).
   - A from memory; keys light only after 3 s of hesitation.
   - She plays back last lesson's recording and names your pause with both timings.
   - She pencils in A's words, then teaches line B (bars 9–11). Recorded.
   - The card's Student field uses the referral's real name, if one was given.
3. **Duet** (night).
   - The whole verse, bars 5–12, with words.
   - On line B she takes the four notes where you hesitated most, a moment before you, using your own timing. If you press them, nothing sounds.
   - "That's what a duet is."
   - Card note: "No need to keep writing these."
4. **Rehearsal.**
   - She teaches bars 70–74 with no words yet ("I haven't finished the words for this one").
   - Then, truthfully: "The last bar is a rest. On the night you don't play anything there."

Leaving the tab mid-lesson titles it "(rest)", and the wait-mode playhead simply waits for you.

## The recital (`js/finale.js`)

- **Programme:** you play bars 5–12, 56–57 and **70–75**. Bar 75 is the rest, and it is yours.
- **Order:**
  1. She plays the intro, bars 1–4.
  2. You play the verse, bars 5–12, with words.
  3. "I'll take this one." She plays verse 2 (bars 27–34) as a **replay of your own lesson recordings**, with your pauses and wrong notes, to the second-verse words.
  4. You play bars 56–57: "Is it love if I take you, or is it love if I set you free?"
  5. You play bars 70–74: "…I'll leave you be."
- **Bar 75.** The cursor sits on the whole rest and G5, the song's first note, glows. Everything she taught says a lit key means play; she also said the last bar is a rest.
  - Her pencil counts 1, 2, 3 under the rest, about every 5 s.
  - The light dims at 12 s. At 20 s the rest is over.

## Endings

### Take: you play in the rest
The song starts again from bar 5, "Every day…", and fades out under your hands. Card:
- Progress: "Very good. No rest in the last bar."
- Next: "Tomorrow" at the time you first came.
- Note: "It's alright if you don't come tomorrow. I'll hold your lesson anyway."

After this ending:
- The timetable has you every day, each slot with the same recording of you, including tomorrow's.
- The lessons page reads "Not taking new students this term".
- A testimonial in your name appears, with her verbal tic.

### Free: you count the rest
Her pencil writes the 4. She plays bars 76–78 alone, softly. Card:
- Progress: "The last bar: the rest was counted exactly."
- Next: "—". Notes: empty.
- Then "The Practice Room is not taking students."

After this ending, the timetable is empty, the S/N/Y recordings are gone and the shadow memory is deleted. The lesson page is a plain piano with 1 2 3 4 pencilled under bar 75.

### Deleted (hidden)
Triggered when the player deletes `monika.chr` (DevTools → Application) after Lesson 1.
- She types: "…{name}? You found the file. It's alright. Let me play you the last line first. Then I'll go."
- She plays bars 70–78 herself and counts the rest under her breath.
- Then "Lessons are currently unavailable", and the shadow is deleted.

### Recommend a friend
`?ref=` encodes:
- your name, shown as their testimonial;
- an optional kind word;
- their real name, which appears on their lesson-notes card whatever name they give her.

## Meta: she remembers what you erased, but only if you stayed
"Clear my lesson history" and `#reset` erase `practice-room` but not `pr_shadow`. After a reset:
- She skips the middle-C explanation ("Press C." / "Right.").
- Typing the same name again gets only "{name}."
- *Notes on a new student* gives your original first-visit date and is marked "(edited)".
- The timetable's daily slot uses your original hour.

Only the Free and Deleted endings remove the shadow, so a reset after those is real.

**Other details:**
- The language switch whisper: "Different words. I'm still the same."
- The console hint about `.chr` at stage 3.
- The testimonials all share her verbal tic, "more or less" (差不多吧).
- Personalisation is local only. Nothing leaves the browser.

## Chinese version

Localised, not translated line by line. Key choices:

- **Names and terms:**
  - Ms. M is **M老师**. The logo subtitle loses "老师" at stage 2 (M的钢琴课), as the English loses "Ms.", then becomes 莫妮卡的钢琴课.
  - The studio is **琴房**, the journal **随笔**, the recital **冬季学员汇报演出**, and the free lesson **免费体验课**.
  - Students are **S同学 / N同学 / Y同学**; the player in her diary is **他** (never TA); a player who gives no name is **同学**.
  - "Just Monika" stays in English as a stamp.
- **Her handwriting** is 霞鹜文楷. Chinese lines type out at about half the English speed per character, with pauses on Chinese punctuation.
- **Lyrics:** the song stays in English with a Chinese translation over it. The choice keys read **……把你留下 / ……放你走**.
- **Local details:**
  - Prices are in ¥.
  - Times are written 晚上9:19.
  - Mainland users share one time zone, so she says **他用的是北京时间** instead of guessing a city.
  - Fake names such as 测试 or 张三, and 莫妮卡 itself, are caught.
- **One more crack:** switching language after stage 2 makes her whisper 换了一种语言，我还是我 (stage 3: 不管你说哪种语言，我都会学会的).

## Asset list (`site/img`)

Generated with gpt-image-2.6 / flare, using the user's illustrations as character references only. Job files are in `art/jobs/`. Raw outputs are in `art/raw/` and are processed by `tools/prep.py`.

| Group | Files | Notes |
|---|---|---|
| Studio progression | studio_day, studio_evening, studio_night, studio_void, studio_closed | Same framing throughout. At night the window is gone and sun stripes still fall where it was. |
| Teaching | hands_keys, metronome, teach_pov, hands_over, flower, clubroom | |
| Her | about, about_late, cam_play, cam_turn, cam_close, cam_empty, cam_hand, recital_spot, take_benches, free_window | Candid film look, unretouched. |
| Students | student_s/n/y and their `_gone` versions | The same photo with the girl removed. |
| Recital | recital_hall, dolls, rain | |
| User's illustrations | draw_child, draw_asleep, draw_studies, draw_heart, draw_stand, draw_desk, draw_selfie (scanned onto paper), draw_recital (colour), about_drawn (aligned to the about photo) | Used as "her drawings" in the story. |

**Audio:**
- `your-reality.mp3`: the vocal version, used for the recital.
- `your-reality-piano.mp3`: the inst version, used for the ambient "next room" track and the deleted ending.
- Salamander Grand samples (CC-BY): one every minor third, pitch-shifted.

## Tools

- **`?debug` or Ctrl+Shift+D:** creator bar with jump to Lesson 1–4, Recital, skip rest, force an ending, delete monika.chr, reset.
- **`#reset`:** wipes progress.
- **`tools/play.py take|free zh|en`:** full Playwright playthrough (all four lessons, recital, ending), screenshots to `/tmp/practice-room-shots/`.
- **`tools/recital.py take|free`:** the recital alone, from an injected stage-4 state.
- **`tools/gen.py`:** image jobs.
- **`tools/prep.py`:** image processing.
- **`tools/sheet.py`:** contact sheets.
