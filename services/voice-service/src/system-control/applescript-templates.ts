/**
 * Escape a string for safe interpolation inside AppleScript double-quoted strings.
 * Prevents injection via quote-escaping, concatenation operators, and control characters.
 */
function escapeAS(str: string): string {
  if (!str || typeof str !== 'string') return '';
  return str
    .replace(/\\/g, '\\\\')       // Escape backslashes first
    .replace(/"/g, '\\"')          // Escape double quotes
    .replace(/&/g, '')             // Remove AppleScript concatenation operator
    .replace(/\r?\n/g, ' ')        // Remove newlines
    .replace(/[\x00-\x1f]/g, '')   // Remove control characters
    .slice(0, 200);                // Max length
}

export const AppleScriptTemplates = {
  // App control
  openApp: (appName: string) => `tell application "${escapeAS(appName)}" to activate`,
  quitApp: (appName: string) => `tell application "${escapeAS(appName)}" to quit`,

  // Spotify
  spotifyPlay: () => `tell application "Spotify" to play`,
  spotifyPause: () => `tell application "Spotify" to pause`,
  spotifyNext: () => `tell application "Spotify" to next track`,
  spotifyPrevious: () => `tell application "Spotify" to previous track`,
  spotifyCurrentTrack: () => `
    tell application "Spotify"
      set trackName to name of current track
      set artistName to artist of current track
      return trackName & " by " & artistName
    end tell`,

  // Apple Music
  musicPlay: () => `tell application "Music" to play`,
  musicPause: () => `tell application "Music" to pause`,
  musicNext: () => `tell application "Music" to next track`,
  musicPrevious: () => `tell application "Music" to previous track`,

  // System
  setVolume: (level: number) => {
    const clamped = Math.max(0, Math.min(100, Math.floor(level)));
    return `set volume output volume ${clamped}`;
  },
  getVolume: () => `output volume of (get volume settings)`,
  muteVolume: () => `set volume output muted true`,
  unmuteVolume: () => `set volume output muted false`,

  // Notifications
  sendNotification: (title: string, message: string) =>
    `display notification "${escapeAS(message)}" with title "${escapeAS(title)}"`,

  // Finder
  openFolder: (path: string) => `tell application "Finder" to open POSIX file "${escapeAS(path)}"`,

  // Open URL in a specific browser
  openURL: (url: string, browser?: string) => {
    const browserApp = browser ? escapeAS(browser) : 'Safari';
    return `tell application "${browserApp}"
      activate
      open location "${escapeAS(url)}"
    end tell`;
  },

  // Open URL in default browser
  openURLDefault: (url: string) => `open location "${escapeAS(url)}"`,

  // Terminal
  openTerminal: (command?: string) => command
    ? `tell application "Terminal"
        activate
        do script "${escapeAS(command)}"
      end tell`
    : `tell application "Terminal" to activate`,
};
