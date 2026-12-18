import { describe, expect, it } from 'vitest';
import { versionLabel } from '../../src/version';

// contracts/ui.md (feature 005)
describe('versionLabel', () => {
  it('shows a release as its version', () => expect(versionLabel('v1.2.3')).toEqual({ text: 'v1.2.3', label: 'Version v1.2.3' }));
  it('marks a build without a version as a dev build', () => expect(versionLabel('')).toEqual({ text: 'dev build', label: 'Development build' }));
});
