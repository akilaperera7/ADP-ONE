// Device-only presentation choices. Keep legacy choices as a read-only default.
// Never overwrite a different user's choices when they sign into the same browser.
type Key = 'adp-desktop-pins' | 'adp-desktop-rail' | 'adp-calendar-default' | 'adp-motion' | 'adp-solid';
function scopedKey(key: Key, owner?: string) {
  return owner ? key + ':account:' + owner : key + ':preview';
}
export function getDevicePreference(key: Key, owner?: string) {
  try {
    return localStorage.getItem(scopedKey(key, owner)) ?? localStorage.getItem(key);
  } catch { return null; }
}
export function setDevicePreference(key: Key, owner: string | undefined, value: string) {
  localStorage.setItem(scopedKey(key, owner), value);
}
