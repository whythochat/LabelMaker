/** A single object detection result in normalized [0..1] coordinates. */
export interface Detection {
  label: string;
  classId: number;
  confidence: number; // 0..1
  // Bounding box, normalized to the frame (0..1), origin top-left.
  x: number;
  y: number;
  width: number;
  height: number;
}
