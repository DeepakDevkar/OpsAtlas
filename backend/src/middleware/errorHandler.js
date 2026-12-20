export function notFoundHandler(request, _response, next) {
  const error = new Error(`Route not found: ${request.method} ${request.originalUrl}`);
  error.statusCode = 404;
  next(error);
}

export function errorHandler(error, _request, response, _next) {
  const statusCode =
    Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode < 600
      ? error.statusCode
      : 500;

  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return response.status(400).json({
      error: { status: 400, message: 'Invalid request data' },
    });
  }

  if (statusCode >= 500) {
    console.error(error);
  }

  response.status(statusCode).json({
    error: {
      status: statusCode,
      message: statusCode >= 500 ? 'An unexpected error occurred' : error.message,
    },
  });
}
