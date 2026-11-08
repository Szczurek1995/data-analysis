export const settingsViewPaths = {
  personalization: '/settings/personalization', ai: '/settings/ai', configuration: '/settings/configuration',
} as const;
export const settingsViews = [
  { id: 'personalization', to: settingsViewPaths.personalization, label: 'Personalization', icon: 'radix-icons:person' },
  { id: 'ai', to: settingsViewPaths.ai, label: 'AI', icon: 'radix-icons:magic-wand' },
  { id: 'configuration', to: settingsViewPaths.configuration, label: 'Configuration', icon: 'radix-icons:gear' },
] as const;
export function settingsViewFromPath(path: string) { return settingsViews.find(view => view.to === path)?.id ?? 'personalization'; }
export function isSettingsPath(path: string) { return path === '/settings' || (Object.values(settingsViewPaths) as readonly string[]).includes(path); }
