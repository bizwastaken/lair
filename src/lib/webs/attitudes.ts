export const ATTITUDE_COLORS: Record<string, string> = {
  ally: '#9cc28a',
  friendly: '#b9d6a0',
  family: '#d6b56d',
  neutral: '#a9a596',
  rival: '#e0a86f',
  hostile: '#e08b7a',
};
export const attColor = (a: string) => ATTITUDE_COLORS[a] ?? ATTITUDE_COLORS.neutral;
