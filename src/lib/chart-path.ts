/** Cubic interpolation with bounded tangents for equally spaced chart samples. */
export function chartPath(points: Array<{ x: number; y: number }>) {
  if (!points.length) return "";
  const slopes = points.slice(1).map((point, i) => (point.y - points[i].y) / (point.x - points[i].x));
  const tangent = points.map((_, i) => {
    if (!i) return slopes[0] ?? 0;
    if (i === points.length - 1) return slopes[i - 1];
    const a = slopes[i - 1], b = slopes[i];
    return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  });
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], third = (b.x - a.x) / 3;
    path += ` C ${a.x + third} ${a.y + tangent[i - 1] * third}, ${b.x - third} ${b.y - tangent[i] * third}, ${b.x} ${b.y}`;
  }
  return path;
}
