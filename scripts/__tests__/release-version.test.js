const { highestTag, nextVersion } = require('../release-version');

describe('nextVersion', () => {
  it('uses package.json for the first release', () => {
    expect(nextVersion({ latestTag: null, packageVersion: '3.0.0', messages: [] })).toBe('3.0.0');
  });

  it('bumps the patch by default', () => {
    expect(
      nextVersion({ latestTag: '3.0.4', packageVersion: '3.0.0', messages: ['Fix a typo'] }),
    ).toBe('3.0.5');
  });

  it('bumps minor or major on a marker in any message', () => {
    const base = { latestTag: '3.2.4', packageVersion: '3.0.0' };
    expect(nextVersion({ ...base, messages: ['Add receipts', 'Redesign #minor'] })).toBe('3.3.0');
    expect(nextVersion({ ...base, messages: ['#MAJOR new data model', '#minor'] })).toBe('4.0.0');
  });

  it('does not treat words that only start with the marker as one', () => {
    expect(
      nextVersion({ latestTag: '3.0.0', packageVersion: '3.0.0', messages: ['#minority report'] }),
    ).toBe('3.0.1');
  });

  it('uses a package.json version raised above the last tag', () => {
    expect(nextVersion({ latestTag: '3.4.1', packageVersion: '4.0.0', messages: [] })).toBe(
      '4.0.0',
    );
  });

  it('rejects versions that are not x.y.z', () => {
    expect(() => nextVersion({ latestTag: null, packageVersion: '3.0', messages: [] })).toThrow();
  });
});

describe('highestTag', () => {
  it('compares numerically and ignores other tags', () => {
    expect(highestTag(['v3.0.9', 'v3.0.10', 'flutter-final', 'v3.0.2'])).toBe('3.0.10');
  });

  it('is null with no version tags', () => {
    expect(highestTag(['flutter-final'])).toBeNull();
  });
});
