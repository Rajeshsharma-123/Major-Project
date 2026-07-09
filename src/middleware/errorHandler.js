function errorHandler(err, req, res, _next) {
  console.error('[error]', err.message);

  if (res.headersSent) {
    return;
  }

  res.status(err.status || 500).json({
    success: false,
    error: err.code || 'INTERNAL_SERVER_ERROR',
    message: err.message || 'An unexpected error occurred',
  });
}

module.exports = { errorHandler };
