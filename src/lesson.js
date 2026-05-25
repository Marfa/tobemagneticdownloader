/** Проверка, что строка — полная ссылка на курс. */
function parseLessonFromUrl(input) {
  const trimmed = String(input ?? '').trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

module.exports = { parseLessonFromUrl, parseLessonIdOrUrl: parseLessonFromUrl };
