export function errorHandler(error, req, res, _next) {
  if (res.headersSent) return _next(error);
  if (req.log) req.log.error({ err: error, requestId: req.id }, 'Request failed');
  else console.error(error);
  if (error?.type === 'entity.too.large') return res.status(413).json({ message: 'Request body is too large.' });
  if (error?.name === 'SyntaxError' && error?.status === 400) return res.status(400).json({ message: 'Request body must contain valid JSON.' });
  if (error?.code === 11000) return res.status(409).json({ message: 'A record with these details already exists.' });
  if (error?.name === 'ValidationError' || error?.name === 'CastError') {
    return res.status(400).json({ message: 'The provided data is invalid.' });
  }
  return res.status(500).json({ message: 'The server could not complete the request.' });
}
