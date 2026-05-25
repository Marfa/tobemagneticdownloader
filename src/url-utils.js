/** Страница входа (не путать с хостом login.tobemagnetic.com). */
function isLoginPageUrl(url) {
  try {
    const { pathname } = new URL(url);
    const path = pathname.toLowerCase();
    return path === '/login' || path.startsWith('/login/') || path.startsWith('/loginux');
  } catch {
    const match = String(url).match(/https?:\/\/[^/?#]+(\/[^?#]*)/i);
    const path = (match?.[1] || '').toLowerCase();
    return path === '/login' || path.startsWith('/login/') || path.startsWith('/loginux');
  }
}

function isTobemagneticOrKajabiHost(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host.includes('tobemagnetic.com') || host.includes('mykajabi.com');
  } catch {
    const lower = String(url).toLowerCase();
    return lower.includes('tobemagnetic.com') || lower.includes('mykajabi.com');
  }
}

module.exports = { isLoginPageUrl, isTobemagneticOrKajabiHost };
