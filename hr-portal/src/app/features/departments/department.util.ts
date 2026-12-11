/** Banner/icon colour for a department, picked from its id so it stays stable. */
const DEPT_GRADIENTS = [
  'linear-gradient(135deg, #0ea5e9 0%, var(--accent) 100%)',
  'linear-gradient(135deg, #8b5cf6 0%, var(--primary-light) 100%)',
  'linear-gradient(135deg, var(--success) 0%, #059669 100%)',
  'linear-gradient(135deg, var(--warning) 0%, #d97706 100%)'
];

export function deptGradient(id: number): string {
  return DEPT_GRADIENTS[(id || 0) % DEPT_GRADIENTS.length];
}
