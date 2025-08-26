export function clamp(v: number, min = -1, max = 1) {
  return Math.min(max, Math.max(min, v));
}

// Map normalized sentiment score to semantic text color classes from the design system
export function sentimentToColor(score: number) {
  if (score > 0.25) return "text-success";
  if (score < -0.25) return "text-destructive";
  return "text-foreground";
}

// Compact, friendly label used in the overlay readout
export function sentimentEmoji(score: number | null | undefined): string {
  if (score == null) return "–";
  if (score > 0.5) return "😊";
  if (score > 0.1) return "🙂";
  if (score < -0.5) return "😡";
  if (score < -0.1) return "🙁";
  return "😐";
}
