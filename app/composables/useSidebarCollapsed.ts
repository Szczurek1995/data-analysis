export function useSidebarCollapsed() {
  return useState<boolean>('sidebar-collapsed', () => false);
}
