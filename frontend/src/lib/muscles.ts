import type { Exercise, MuscleId, RoutineDay } from "./types";

/** Every part that can light up on the body map. The ids are the mesh names in public/models/body.glb.
    `side` is the one side a part is seen from; without it the part shows on both. */
export const MUSCLES: { id: MuscleId; label: string; side?: "front" | "back" }[] = [
  { id: "chest", label: "Chest", side: "front" },
  { id: "shoulders", label: "Shoulders" },
  { id: "traps", label: "Traps" },
  { id: "back", label: "Back", side: "back" },
  { id: "lowerback", label: "Lower back", side: "back" },
  { id: "biceps", label: "Biceps", side: "front" },
  { id: "triceps", label: "Triceps" },
  { id: "forearms", label: "Forearms" },
  { id: "abs", label: "Abs", side: "front" },
  { id: "obliques", label: "Obliques", side: "front" },
  { id: "glutes", label: "Glutes" },
  { id: "quads", label: "Quads", side: "front" },
  { id: "hamstrings", label: "Hamstrings", side: "back" },
  { id: "adductors", label: "Inner thighs", side: "front" },
  { id: "calves", label: "Calves" },
];

export const muscleLabel = (id: MuscleId) => MUSCLES.find((item) => item.id === id)!.label;

// First match wins, so "leg curl" comes before "curl" and "tricep extension" before "overhead".
const RULES: [RegExp, MuscleId[]][] = [
  [/treadmill|cycling|bike|rowing machine|jump rope|skipping|cross ?trainer|elliptical|\brun\b|running|jog|stair|cardio|warm.?up|stretch|yoga|\bwalk\b/, []],
  [/leg curl|hamstring|nordic/, ["hamstrings"]],
  [/leg extension|quad|wall sit/, ["quads"]],
  [/glute|hip thrust|bridge|abduct/, ["glutes"]],
  [/adduct|inner thigh/, ["adductors"]],
  [/calf|calves/, ["calves"]],
  [/tricep|skull|push.?down|kick.?back|close.?grip bench/, ["triceps"]],
  [/\bdips?\b/, ["chest", "triceps"]],
  [/romanian|\brdl\b|good ?morning|stiff/, ["hamstrings", "glutes"]],
  [/dead ?lift/, ["lowerback", "glutes", "hamstrings"]],
  [/hyper ?extension|back extension|superman|lower back/, ["lowerback"]],
  [/squat|leg press|lunge|step.?up/, ["quads", "glutes"]],
  [/wrist|forearm|farmer|reverse curl|\bgrip\b/, ["forearms"]],
  [/twist|oblique|side plank|side bend|wood ?chop/, ["obliques"]],
  [/leg raise|knee raise|crunch|sit.?up|plank|\babs?\b|\bcore\b|mountain climber|hollow|rollout|flutter/, ["abs"]],
  [/shrug|trap\b|traps/, ["traps"]],
  [/upright row/, ["shoulders", "traps"]],
  [/lateral raise|side raise|front raise|shoulder|overhead press|military|arnold|face pull|delt|reverse fly/, ["shoulders"]],
  [/curl|bicep|hammer/, ["biceps"]],
  [/pull.?down|pull.?up|chin.?up|\brows?\b|\blats?\b|\bback\b|pull.?over/, ["back"]],
  [/bench|chest|fly|flies|push.?up|\bpecs?\b|cross.?over|incline|decline|press/, ["chest"]],
];

/** The parts an exercise works: the gym's own pick, or a guess from its name. */
export function musclesOf(exercise: Pick<Exercise, "name" | "muscles">): MuscleId[] {
  if (exercise.muscles) return exercise.muscles;
  const name = exercise.name.toLowerCase();
  return RULES.find(([pattern]) => pattern.test(name))?.[1] ?? [];
}

/** The parts worked on these days, in body order. */
export function dayMuscles(days: RoutineDay[]): MuscleId[] {
  const worked = new Set(days.flatMap((day) => day.exercises).flatMap(musclesOf));
  return MUSCLES.map((item) => item.id).filter((id) => worked.has(id));
}
