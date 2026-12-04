export const XPI_URL = '/extension/plylens-latest.xpi';

export type Install = { kind: 'firefox'; href: string } | { kind: 'unsupported' };

export const installFor = (userAgent: string): Install => (/\bFirefox\//.test(userAgent) ? { kind: 'firefox', href: XPI_URL } : { kind: 'unsupported' });
