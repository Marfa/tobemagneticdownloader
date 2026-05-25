(function initTbmInputValidation(global) {
  function sanitizeUrl(value) {
    return String(value ?? '').replace(/[^\w:/?#.&=\-_%+@~]/gi, '');
  }

  function validateLessonInput(raw) {
    const value = sanitizeUrl(raw).trim();
    if (!value) {
      return { ok: false, messageKey: 'validation.courseUrlRequired' };
    }
    if (!/^https?:\/\//i.test(value)) {
      return { ok: false, messageKey: 'validation.urlProtocol' };
    }
    try {
      const host = new URL(value).hostname.toLowerCase();
      if (!host.includes('tobemagnetic.com') && !host.includes('mykajabi.com')) {
        return { ok: false, messageKey: 'validation.courseUrlInvalid' };
      }
    } catch {
      return { ok: false, messageKey: 'validation.courseUrlInvalid' };
    }
    return { ok: true, value };
  }

  function bindLessonInput(input, onChange) {
    const handler = () => {
      const sanitized = sanitizeUrl(input.value);
      if (sanitized !== input.value) input.value = sanitized;
      onChange?.();
    };
    input.addEventListener('input', handler);
    input.addEventListener('change', handler);
  }

  global.TbmInputValidation = {
    sanitizeUrl,
    validateLessonInput,
    bindLessonInput,
  };
})(window);
