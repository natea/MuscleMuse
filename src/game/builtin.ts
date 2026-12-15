import type { MovementId, MuscleId } from "./movements";
import type { Exercise } from "./workout";

const make = (muscle: MuscleId, name: string, movement: MovementId, ...steps: string[]): Exercise => ({
  id: `builtin:${muscle}:${name.toLowerCase().replace(/\W+/g, "-")}`, name, muscle, movement, steps, source: "builtin", hasDemo: false,
});

/** Used whenever MuscleWiki can't be reached. The wording is ours, not MuscleWiki's. */
export const BUILTIN: Exercise[] = [
  make("chest", "Push-up", "pushup", "Hands a little wider than your shoulders, body in one straight line.", "Lower until your elbows pass a right angle.", "Push the floor away until your arms are straight."),
  make("chest", "Knee push-up", "pushup", "Knees on the floor, straight line from shoulders to knees.", "Lower your chest toward the floor.", "Push back up until your arms are straight."),
  make("back", "Bent-over row", "row", "Hold weights or a loaded backpack and hinge forward with a flat back.", "Pull your elbows past your ribs.", "Lower until your arms are straight."),
  make("shoulders", "Overhead press", "press", "Hold the weights at your shoulders.", "Press straight up until your arms are long.", "Lower back to your shoulders."),
  make("shoulders", "Lateral raise", "lateralRaise", "Arms by your sides with a soft bend in the elbows.", "Raise them out to shoulder height.", "Lower slowly."),
  make("biceps", "Biceps curl", "curl", "Stand side-on with your arms straight and palms forward.", "Curl up without moving your elbows.", "Lower until your arms are straight."),
  make("biceps", "Hammer curl", "curl", "Stand side-on with your palms facing in.", "Curl up with your thumbs leading.", "Lower until your arms are straight."),
  make("triceps", "Overhead triceps extension", "tricepsExtension", "Hold one weight overhead with straight arms.", "Bend only your elbows to lower it behind your head.", "Straighten your arms again."),
  make("triceps", "Close-grip push-up", "pushup", "Hands under your shoulders, elbows close to your ribs.", "Lower with your body in one line.", "Push up until your arms are straight."),
  make("abs", "Sit-up", "situp", "Lie on your back with your knees bent and feet flat.", "Sit up until your chest is near your knees.", "Lower one section of your back at a time."),
  make("abs", "Lying leg raise", "legRaise", "Lie flat with your legs straight.", "Raise your legs until they point at the ceiling.", "Lower them slowly without arching your back."),
  make("quads", "Squat", "squat", "Feet at shoulder width, toes slightly out.", "Sit back and down until your thighs are close to level.", "Stand up tall."),
  make("quads", "Forward lunge", "lunge", "Stand tall, then take a long step forward.", "Drop until both knees are near a right angle.", "Push back to standing and switch legs."),
  make("glutes", "Glute bridge", "bridge", "Lie on your back with knees bent and feet flat.", "Lift your hips until shoulders, hips and knees line up.", "Lower slowly."),
  make("glutes", "Reverse lunge", "lunge", "Stand tall, then take a long step back.", "Drop until both knees are near a right angle.", "Drive through your front heel to stand."),
  make("hamstrings", "Romanian deadlift", "hinge", "Stand tall with the weights in front of your thighs.", "Push your hips back with a flat back and soft knees.", "Squeeze your glutes to stand tall."),
  make("hamstrings", "Good morning", "hinge", "Hands behind your head, soft knees.", "Push your hips back and tip forward with a flat back.", "Stand tall again."),
];
