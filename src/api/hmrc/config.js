export const HMRC_CONFIG = {
  sandbox: {
    baseUrl: 'https://test-api.service.hmrc.gov.uk',
    authUrl: 'https://test-www.tax.service.gov.uk/oauth/authorize',
    tokenUrl: 'https://test-api.service.hmrc.gov.uk/oauth/token',
  },
  production: {
    baseUrl: 'https://api.service.hmrc.gov.uk',
    authUrl: 'https://www.tax.service.gov.uk/oauth/authorize',
    tokenUrl: 'https://api.service.hmrc.gov.uk/oauth/token',
  },
  scopes: 'read:self-assessment write:self-assessment',
  redirectUri: window.location.origin + '/hmrc-callback',
}

export const getConfig = () => {
  const mode = localStorage.getItem('hmrc_mode') || 'sandbox'
  return { ...HMRC_CONFIG[mode], mode }
}
