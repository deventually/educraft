/** The red thread (BDB/BKE step 7): the chapters read side by side, advice only. */
export const portfolioCoherence = {
  dropped:
    "LimeOnIt left out {n} points, because their quotes were not word for word in your text.",
  droppedOne: "LimeOnIt left out 1 point, because its quote was not word for word in your text.",
  errors: {
    failed: "That did not work. Please try again later.",
    notReady: "This works once at least two chapters have text.",
  },
  found: "{n} points found. Read them and decide for yourself what to change.",
  foundOne: "1 point found. Read it and decide for yourself what to change.",
  inChapter: "In {outcome}:",
  intro:
    "LimeOnIt reads your chapters side by side and looks for where they contradict each other, or where you promise something you do not deliver elsewhere. It is advice only: you decide what to change.",
  kinds: {
    contradiction: "Contradicts itself",
    promise: "Promise without evidence",
  },
  listLabel: "What LimeOnIt found",
  none: "No contradictions found. Still read your dossier once from start to finish.",
  open: "Go to {outcome}",
  pending: "LimeOnIt is reading your whole dossier…",
  rerun: "Search again",
  run: "Look for contradictions",
  title: "The red thread",
};
