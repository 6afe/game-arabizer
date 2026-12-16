# Live OCR Overlay — Experimental Concept

Some players ask: "Can a tool read the text on screen while I play and
show Arabic over it, live?" This document describes that idea honestly —
what it would take, where it breaks, and where the legal/ToS lines are.
**game-arabizer does not ship an overlay and does not inject into games.**
The supported, reliable path is localizing the game's text files (see the
README). This page exists so the concept is documented rather than
promised.

## How an OCR overlay would work

1. **Capture** — screenshot a region of the screen (OS-level capture APIs,
   no game modification).
2. **OCR** — recognize English text in the captured frame.
3. **Translate** — send recognized strings through a translator like the
   one in this package, with caching so repeated UI text is instant.
4. **Overlay** — draw the Arabic translation in a transparent,
   always-on-top window aligned with the original text.

No step touches the game's process, memory, or files.

## Why it is hard in practice

- **Latency:** capture + OCR + translation takes hundreds of milliseconds
  to seconds; fast dialogue and combat text move on before the overlay
  updates.
- **OCR errors:** stylized game fonts, outlines, transparency, and
  animated text badly hurt recognition accuracy — and a wrong OCR read
  becomes a confidently wrong translation.
- **Layout:** Arabic is usually longer and right-to-left; overlay boxes
  rarely match the original UI, so text overlaps the game art and other
  UI elements.
- **Context:** OCR sees isolated fragments with no speaker, scene, or
  neighboring lines — exactly the situation that produces literal,
  wrong-sense translations ("right" -> يمينك). File-based localization
  keeps that context; OCR throws it away.
- **Cost/privacy:** sending screenshots to a cloud OCR/translation API
  costs money per frame and may capture chat, usernames, or other
  private on-screen content.

## Anti-cheat and Terms of Service — read this

- **Never use memory injection, DLL injection, or process patching** to
  translate (or for any other purpose) in games with anti-cheat. Those
  techniques are indistinguishable from cheating tools, will get
  accounts banned, and violate most games' terms of service.
  game-arabizer contains no such code and never will.
- Even passive overlays can violate some games' ToS or tournament rules,
  and some anti-cheat systems flag unknown overlay windows. If a game's
  rules say no third-party overlays, that means no translation overlay
  either.
- Modifying game files may also violate a game's EULA. Localize games
  you own the rights to, games that officially support mods/localization,
  or your own projects. When in doubt, ask the developer — many indie
  studios welcome community Arabic localization and will even merge it.

## The better path

If a game has localization files (JSON, CSV, PO, YAML, Ren'Py scripts,
RPG Maker data, Godot translations), game-arabizer translates them with
full context, glossary control, and QA — producing a real Arabic version
of the game instead of a fragile overlay. That is what this tool is for.
