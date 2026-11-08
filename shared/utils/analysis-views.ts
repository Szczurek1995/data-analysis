export const analysisViewPaths = { analyses: '/analysis', logs: '/analysis/logs' } as const;
export const analysisViews = [
  { id: 'analyses', to: analysisViewPaths.analyses, label: 'Analyses', icon: 'radix-icons:reader' },
  { id: 'logs', to: analysisViewPaths.logs, label: 'Analysis logs', icon: 'radix-icons:clock' },
] as const;
export function analysisLogPath(id: string) { return `${analysisViewPaths.logs}/${encodeURIComponent(id)}`; }
export function isAnalysisLogsPath(path: string) {
  const suffix = path.slice(analysisViewPaths.logs.length + 1);
  return path === analysisViewPaths.logs || (path.startsWith(analysisViewPaths.logs + '/') && !!suffix && !suffix.includes('/'));
}
export function isAnalysisPath(path: string) { return path === analysisViewPaths.analyses || isAnalysisLogsPath(path); }
