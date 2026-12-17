// Prompt template and id helpers for the SaralHelp Image Catalogue (Blueprint v2 §13.3, §13.5).

export function buildPrompt({ subject_description, composition, light }) {
  return `Create a photorealistic editorial stock-style image, 16:9 landscape aspect ratio, highest resolution.
SUBJECT: ${subject_description}
SCENE AND COMPOSITION: ${composition}; main subject occupies the centre 60% of the frame; keep the outer 8% of every edge plain and uncluttered, and keep the bottom-right corner empty (no objects) for safe cropping.
STYLE: natural documentary look, soft real-world lighting (${light}), muted realistic colour, shallow but believable depth, authentic Indian setting where relevant, clean and uncluttered.
PEOPLE: no faces. If people are needed, show only hands, backs, or distant silhouettes.
NEGATIVE: no text, no letters, no numbers, no logos, no brand names, no watermarks, no flags, no national emblem or seals, no real person, no celebrity, no glossy 3D render look, no neon, no purple or magenta tint, no gradients, no lens flare, no sparkles, no futuristic holograms, no extra fingers or distorted hands, no cartoon.`;
}

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function imageId({ category, subject, descriptor, nnn }) {
  return `${category}--${subject}--${descriptor}--${String(nnn).padStart(3, '0')}`;
}
