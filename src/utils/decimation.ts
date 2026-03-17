import type { EquityPoint } from '../types';

/**
 * Downsample equity curve data to at most `maxPoints` using LTTB
 * (Largest-Triangle-Three-Buckets) algorithm for visual fidelity.
 */
export function decimateEquity(
  data: EquityPoint[],
  maxPoints: number = 1000
): EquityPoint[] {
  if (data.length <= maxPoints) return data;

  const bucketSize = (data.length - 2) / (maxPoints - 2);
  const result: EquityPoint[] = [data[0]]; // always keep first

  let prevIndex = 0;

  for (let i = 1; i < maxPoints - 1; i++) {
    const bucketStart = Math.floor((i - 1) * bucketSize) + 1;
    const bucketEnd = Math.min(Math.floor(i * bucketSize) + 1, data.length - 1);

    // Next bucket average for reference
    const nextBucketStart = Math.floor(i * bucketSize) + 1;
    const nextBucketEnd = Math.min(
      Math.floor((i + 1) * bucketSize) + 1,
      data.length - 1
    );
    let avgX = 0;
    let avgY = 0;
    let count = 0;
    for (let j = nextBucketStart; j < nextBucketEnd; j++) {
      avgX += j;
      avgY += data[j].equity;
      count++;
    }
    avgX /= count || 1;
    avgY /= count || 1;

    // Find point in current bucket with max triangle area
    let maxArea = -1;
    let maxIdx = bucketStart;

    const prevX = prevIndex;
    const prevY = data[prevIndex].equity;

    for (let j = bucketStart; j < bucketEnd; j++) {
      const area = Math.abs(
        (prevX - avgX) * (data[j].equity - prevY) -
        (prevX - j) * (avgY - prevY)
      );
      if (area > maxArea) {
        maxArea = area;
        maxIdx = j;
      }
    }

    result.push(data[maxIdx]);
    prevIndex = maxIdx;
  }

  result.push(data[data.length - 1]); // always keep last
  return result;
}
