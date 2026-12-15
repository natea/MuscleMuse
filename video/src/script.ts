/** The voice-over, one line per scene, in order. `say` is how the voice should read it, when that differs from the caption. */
export const SCRIPT: readonly { id: string; text: string; say?: string }[] = [
  { id: "intro", say: "This is Muscle Muse: a workout game that uses your webcam to check every rep you do.", text: "This is MuscleMuse: a workout game that uses your webcam to check every rep you do." },
  { id: "pick", text: "Start by picking the muscle groups you want to train. It suggests the ones you haven't worked lately." },
  { id: "exercises", text: "Each muscle gets a recommended exercise from MuscleWiki, with a demo video and step-by-step instructions." },
  { id: "config", text: "Then set your reps per set, how many sets, and how long to rest in between." },
  { id: "pose", text: "When you press start, MediaPipe finds the joints of your body in every webcam frame. It all runs in your browser, so the video never leaves your computer." },
  { id: "angle", text: "Each exercise is judged by one joint angle. For a biceps curl, that's your elbow. A rep only counts when you curl all the way up, and lower all the way back down." },
  { id: "form", text: "It checks your form, too. Swing your back or let your elbows drift, and the rep doesn't count. The coach tells you what to fix." },
  { id: "voice", text: "A voice coach talks you through it: how to set up, every rep, and when to rest." },
  { id: "points", text: "Every clean rep earns ten points. Reps in a row add a combo bonus, and finishing sets and exercises earns more. Train a neglected muscle for fifty extra." },
  { id: "outro", text: "Your points build into levels and daily streaks. Pick your muscles, and get moving." },
];
export type SceneId = "intro" | "pick" | "exercises" | "config" | "pose" | "angle" | "form" | "voice" | "points" | "outro";
