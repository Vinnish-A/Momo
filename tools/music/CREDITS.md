# Music and sound: sources and licenses

All playlist music is original. It is composed in `tools/music/songs.py` and rendered by `tools/music/lofi.py`. The synthesized sounds come from `tools/sound/synth.py`. The rendered audio is ours; the sample libraries below only supply the instrument timbres. Rendering music with a sample library does not pass the library's license on to the music, but these are credited anyway.

| Library | Used for | License | Credit |
|---|---|---|---|
| Upright Piano KW (FreePats, 2022-02-21) | Piano | CC0 1.0 | none required |
| Salamander Grand Piano V3 (FreePats SF2 build, 2020-06-02) | Grand piano | CC-BY 3.0 | Alexander Holm, "Salamander Grand Piano" |
| Spanish Classical Guitar (FreePats, 2019-06-18) | Nylon guitar (guitar era) | CC0 1.0 | none required |
| FSS Steel String Guitar (FreePats, 2020-05-21) | Steel guitar (guitar era) | GPL with the FreePats sample exception | Gary Campion, modified by FreePats |
| Kalimba (FreePats, 2019-07-23) | Kalimba | CC0 1.0 | none required |
| GeneralUser GS v2.0.3 | Bass, drum kits, Rhodes, vibraphone, music box, pads, synths | Free for any music creation, private or commercial | S. Christian Collins |

The libraries are downloaded to `~/.cache/monika-audio/sf/`. They are not in the project.

- FreePats: https://freepats.zenvoid.org/
- GeneralUser GS: https://github.com/mrbumpy409/GeneralUser-GS

Found recordings and tracks (candidates only, not yet chosen) record their own source and license in `art/v5/audio/candidates/*/manifest.json`. Anything CC-BY that ends up on the site must be credited on the about page.
