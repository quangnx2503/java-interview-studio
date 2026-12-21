# Lesson player
Scene JSON (content/scenes/<id>.json):
{ "id", "title": {"vi","en"}, "level", "minutes", "svg": "<inline svg string or path>", "metrics":[{"id","label"}],
  "steps":[{ "id","label":{vi,en},"tag":"Problem|Idea|Fix|Case","title":{vi,en},"body":{vi,en},"keyIdea":{vi,en},
     "actions":[{"target":"#id","do":"show|hide|move|pulse|text","to":[x,y],"value":"..."}], "metrics":{"id":"value"} }] }
Player: Back/Next, step rail (click to jump), Play/Pause (Space), Replay (R), arrows, speed. Title region has aria-live="polite". Each step's actions are idempotent: jumping to step n replays steps 1..n instantly then animates n.
