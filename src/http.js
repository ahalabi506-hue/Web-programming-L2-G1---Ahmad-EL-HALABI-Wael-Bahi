export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function id(value, label = 'id') {
  const numeric = typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : value;
  if (!Number.isSafeInteger(numeric) || numeric < 1 || numeric > 2147483647) {
    throw new HttpError(400, `${label} must be a positive integer.`);
  }
  return numeric;
}

export function fields(body, allowed, required = []) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || !Object.keys(body).length) {
    throw new HttpError(400, 'Send a JSON object with at least one field.');
  }
  const unknown = Object.keys(body).find(key => !allowed.includes(key));
  if (unknown) throw new HttpError(400, `Unknown field: ${unknown}.`);
  for (const key of required) {
    if (!Object.hasOwn(body, key)) throw new HttpError(400, `Missing field: ${key}.`);
  }
  const result = {};
  for (const [key, value] of Object.entries(body)) {
    if (['startSceneId', 'storyId', 'choiceId', 'toSceneId'].includes(key)) {
      result[key] = value === null && key === 'startSceneId' ? null : id(value, key);
    } else if (key === 'isEnding') {
      if (typeof value !== 'boolean') throw new HttpError(400, 'isEnding must be true or false.');
      result[key] = value;
    } else {
      const limit = { title: 120, label: 160, summary: 800, body: 20000 }[key];
      if (typeof value !== 'string' || value.trim().length > limit) {
        throw new HttpError(400, `${key} must be text of at most ${limit} characters.`);
      }
      result[key] = value.trim();
      if (!result[key] && ['title', 'label'].includes(key)) throw new HttpError(400, `${key} cannot be blank.`);
    }
  }
  return result;
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof HttpError) return res.status(error.status).json({ error: error.message, details: error.details });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON.' });
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Request body is too large.' });
  const errors = {
    P2002: [409, 'A record with that unique value already exists.'],
    P2025: [404, 'The requested record does not exist.'],
    P2003: [409, 'Another record still depends on this one.'],
    P2034: [409, 'The data changed during this request. Refresh and retry.']
  };
  if (errors[error.code]) {
    const [status, message] = errors[error.code];
    return res.status(status).json({ error: message });
  }
  console.error(error);
  res.status(500).json({ error: 'The server could not complete this request.' });
}
