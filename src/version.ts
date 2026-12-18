/** The text and accessible name of the version beside the vault name (feature 005, contracts/ui.md). */
export function versionLabel(version: string): { text: string; label: string } {
  return version ? { text: version, label: `Version ${version}` } : { text: 'dev build', label: 'Development build' };
}
