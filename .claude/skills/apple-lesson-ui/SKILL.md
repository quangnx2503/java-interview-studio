---
name: apple-lesson-ui
description: Design rules for java-interview-studio UI. Use when building or changing any screen, style or animation in web/. Blends an Apple-style marketing look (white/grey, large type, glass nav, pill buttons, scroll reveal) with a step-by-step animated lesson player (cream canvas, SVG scene, step rail).
---

# apple-lesson-ui

Two surfaces, one token set:
- **Studio** (home, dashboard, review, english): Apple-like. Big type, lots of space, alternating white and `#f5f5f7` sections, pill buttons, frosted sticky nav, scroll reveal.
- **Lesson** (animated explainers): warm cream canvas with a framed SVG scene, right panel "Step n/N", step rail below, keyboard control.

Read before editing:
- references/tokens.md   colours, type, radii, spacing
- references/motion.md   easing, durations, reveal, reduced motion
- references/lesson-player.md   scene JSON contract and player behaviour
- references/checklist.md   do/don't list; run before finishing a screen

Rules that never bend: every colour and font via a `:root` token; animate only transform and opacity; no `transition: all`; every animation has a `prefers-reduced-motion` fallback; content readable without animation; relative asset paths and hash routes (GitHub Pages project page); no Apple logo, no SF font files, no copied assets from reference sites.
Also run the Hallmark floor (`../hallmark/SKILL.md`); where it conflicts with this skill (tracked caps labels, status dots), this skill wins only for the Lesson step chips and must be noted in the code.
