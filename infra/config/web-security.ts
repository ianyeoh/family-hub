export const HSTS_MAX_AGE_SECONDS = 31536000

export const PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=()'

export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "connect-src 'self' https://cognito-idp.us-east-1.amazonaws.com https://family-hub-dev.auth.us-east-1.amazoncognito.com https://*.appsync-api.us-east-1.amazonaws.com wss://*.appsync-realtime-api.us-east-1.amazonaws.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')
