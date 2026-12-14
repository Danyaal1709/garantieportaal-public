// Shared brand styles for VOORBEELD claim emails. Keep in sync with src/index.css.
export const SITE_NAME = 'VOORBEELD Claims'
export const PUBLIC_BASE_URL = Deno.env.get('PUBLIC_BASE_URL') ?? 'https://example.com'
export const ADMIN_BASE_URL = Deno.env.get('ADMIN_BASE_URL') ?? PUBLIC_BASE_URL
export const APPEAL_EMAIL = 'claims@example.com'

export const main = {
  backgroundColor: '#ffffff',
  fontFamily: 'Arial, Helvetica, sans-serif',
  margin: 0,
  padding: 0,
}

export const container = {
  maxWidth: '560px',
  margin: '0 auto',
  padding: '32px 24px',
}

export const header = {
  borderBottom: '4px solid #c41a2a',
  paddingBottom: '16px',
  marginBottom: '24px',
}

export const brand = {
  fontSize: '20px',
  fontWeight: 'bold' as const,
  color: '#c41a2a',
  letterSpacing: '0.5px',
  margin: 0,
}

export const h1 = {
  fontSize: '22px',
  fontWeight: 'bold' as const,
  color: '#141414',
  margin: '0 0 16px',
}

export const text = {
  fontSize: '15px',
  color: '#3d3d3d',
  lineHeight: '1.6',
  margin: '0 0 16px',
}

export const muted = {
  fontSize: '13px',
  color: '#6b7280',
  lineHeight: '1.5',
  margin: '0 0 8px',
}

export const button = {
  backgroundColor: '#c41a2a',
  color: '#ffffff',
  padding: '12px 24px',
  borderRadius: '8px',
  textDecoration: 'none',
  fontWeight: 'bold' as const,
  fontSize: '14px',
  display: 'inline-block',
}

export const dataBox = {
  backgroundColor: '#f7f4f0',
  border: '1px solid #e8e2d8',
  borderRadius: '8px',
  padding: '16px 20px',
  margin: '16px 0 24px',
}

export const dataRow = {
  fontSize: '14px',
  color: '#141414',
  margin: '4px 0',
}

export const dataLabel = {
  color: '#6b7280',
  fontWeight: 'normal' as const,
}

export const quote = {
  borderLeft: '3px solid #c41a2a',
  padding: '4px 16px',
  margin: '16px 0 24px',
  fontSize: '15px',
  color: '#141414',
  lineHeight: '1.6',
  whiteSpace: 'pre-wrap' as const,
}

export const footer = {
  fontSize: '12px',
  color: '#9ca3af',
  marginTop: '32px',
  paddingTop: '16px',
  borderTop: '1px solid #e8e2d8',
  lineHeight: '1.5',
}
