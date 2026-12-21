# Motion
Ease `--ease: cubic-bezier(.22,1,.36,1)`. Durations: micro 160ms, ui 280ms, reveal 600ms, scene step 500-900ms.
Reveal: elements with `data-reveal` start `opacity:0; transform:translateY(24px)`; IntersectionObserver adds `.is-in`. Stagger via `--i` * 60ms.
Scroll-linked (hero): `animation-timeline: view()` inside `@supports`; otherwise static.
Lesson step change: crossfade panel text (opacity) + scene actors move with transform.
Reduced motion: `@media (prefers-reduced-motion: reduce)` disables reveal/transform transitions, scene jumps to final state of each step.
Never animate width/height/top/left. No `transition: all`.
