export type MotionPattern = {
  id: string;
  name: string;
  category: string;
  subject: string;
  frames: Keyframe[];
  duration: number;
};

export const motionPatterns: MotionPattern[];
